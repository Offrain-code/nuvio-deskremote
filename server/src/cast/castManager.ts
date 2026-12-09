import * as crypto from 'node:crypto';
import { EventEmitter } from 'node:events';
import { info, warn } from '../logger';
import type { Win32Bindings } from '../injection/win32';
import { discoverAllCastDevices } from './castDiscovery';
import { CastStreamMuxer } from './castMuxer';
import { ChromecastSession } from './chromecastProvider';
import { startDlnaCast, stopDlnaCast } from './dlnaProvider';
import { TvWebRtcCastSession } from './tvWebRtcCast';
import {
  type CastDevice,
  type CastProfile,
  type CastSessionState,
  type CastStreamStatus,
  isValidCastProfile,
} from './types';

export interface CastStartRequest {
  deviceId: string;
  profile?: CastProfile;
  monitor?: number;
  audio?: boolean;
  /** Optional explicit device descriptor (useful for tests or manual IP targets). */
  deviceOverride?: CastDevice;
  /** Optional synthetic video source for diagnostics/tests. */
  videoSource?: 'screen' | 'synthetic';
}

/**
 * High-level TV Cast coordinator (Phase 2).
 * Combines LAN discovery (DLNA + Chromecast + Web Receiver /tv), the FFmpeg muxer,
 * and protocol-specific playback controllers.
 */
export class CastManager extends EventEmitter {
  public readonly muxer: CastStreamMuxer;
  private readonly bind: Win32Bindings | null;
  private readonly getLanIp: () => string;
  private readonly getPort: () => number;
  private discovered: Map<string, CastDevice> = new Map();
  private activeDevice: CastDevice | null = null;
  private activeChromecast: ChromecastSession | null = null;
  private activeWebRtc: TvWebRtcCastSession | null = null;
  private webSessionToken: string | null = null;
  private activeVideoSource: 'screen' | 'synthetic' | undefined;
  private stateStatus: CastStreamStatus = 'idle';
  private activeProfile: CastProfile = '720p30';
  private activeMonitor = 1;
  private activeAudio = true;
  private lastDetail: string | null = null;

  constructor(deps: {
    bind: Win32Bindings | null;
    getLanIp: () => string;
    getPort: () => number;
    muxer?: CastStreamMuxer;
  }) {
    super();
    this.bind = deps.bind;
    this.getLanIp = deps.getLanIp;
    this.getPort = deps.getPort;
    this.muxer =
      deps.muxer ??
      new CastStreamMuxer({
        bind: deps.bind,
        getBaseUrl: () => `http://${this.getLanIp()}:${this.getPort()}`,
      });

    this.muxer.on('status', (snap) => {
      if (snap.status === 'error' && this.activeDevice) {
        this.stateStatus = 'error';
        this.lastDetail = snap.detail ?? 'Cast stream muxer failed';
        void this.teardownReceiverOnly();
        this.emitState();
      }
    });
  }

  public getWebReceiverUrl(): string {
    const base = `http://${this.getLanIp()}:${this.getPort()}/tv`;
    if (this.activeDevice?.protocol === 'web' && this.webSessionToken && (this.stateStatus === 'starting' || this.stateStatus === 'running')) {
      return `${base}?t=${this.webSessionToken}`;
    }
    return base;
  }

  public validateWebSessionToken(token: string | null | undefined): boolean {
    if (!token || !this.webSessionToken || token.length !== this.webSessionToken.length) {
      return false;
    }
    try {
      return crypto.timingSafeEqual(Buffer.from(token, 'utf8'), Buffer.from(this.webSessionToken, 'utf8'));
    } catch {
      return false;
    }
  }

  public getState(): CastSessionState {
    const snap = this.muxer.snapshot();
    return {
      status: this.stateStatus,
      device: this.activeDevice,
      profile: this.activeProfile,
      monitor: this.activeMonitor,
      audioEnabled: this.activeAudio,
      webReceiverUrl: this.getWebReceiverUrl(),
      hlsUrl: snap.urls.hls,
      mpegtsUrl: snap.urls.mpegts,
      detail: this.lastDetail,
    };
  }

  /** State exposed to the LAN-only `/tv` Web Receiver page (requires ephemeral token for stream URLs). */
  public getWebReceiverState(token?: string | null): {
    active: boolean;
    hlsReady: boolean;
    hlsUrl: string | null;
    profile: CastProfile;
    webrtcAvailable: boolean;
    authRequired: boolean;
  } {
    const isWebActive =
      this.activeDevice?.protocol === 'web' &&
      (this.stateStatus === 'starting' || this.stateStatus === 'running');
    if (!isWebActive) {
      return {
        active: false,
        hlsReady: false,
        hlsUrl: null,
        profile: this.activeProfile,
        webrtcAvailable: false,
        authRequired: false,
      };
    }
    if (!this.validateWebSessionToken(token)) {
      return {
        active: true,
        hlsReady: false,
        hlsUrl: null,
        profile: this.activeProfile,
        webrtcAvailable: false,
        authRequired: true,
      };
    }
    const snap = this.muxer.snapshot();
    return {
      active: true,
      hlsReady: snap.hlsReady,
      hlsUrl: snap.urls.hls,
      profile: this.activeProfile,
      webrtcAvailable: Boolean(this.webSessionToken),
      authRequired: false,
    };
  }

  /**
   * Upgrades an active `/tv` Web Receiver session to ultra-low-latency WebRTC (H.264 + Opus).
   * Stops the HLS fallback muxer first so only a single capture/audio pipeline runs, and restores
   * HLS automatically if WebRTC session creation fails.
   */
  public async acceptWebRtcOffer(
    token: string,
    offerSdp: string,
  ): Promise<{ ok: boolean; answerSdp?: string; hasAudio?: boolean; error?: string }> {
    if (this.activeDevice?.protocol !== 'web' || !this.webSessionToken) {
      return { ok: false, error: 'Web Receiver cast session is not active' };
    }
    if (!this.validateWebSessionToken(token)) {
      return { ok: false, error: 'Invalid cast session token' };
    }

    if (this.activeWebRtc) {
      this.activeWebRtc.stop();
      this.activeWebRtc = null;
    }
    // Release HLS muxer so ddagrab + WASAPI audio helper are not duplicated
    const hadHlsMuxer = this.muxer.isRunning();
    if (hadHlsMuxer) {
      this.muxer.stop('upgraded to WebRTC /tv');
    }

    try {
      const session = await TvWebRtcCastSession.create({
        offerSdp,
        profile: this.activeProfile,
        monitor: this.activeMonitor,
        audio: this.activeAudio,
        bind: this.bind,
        videoSource: this.activeVideoSource,
        onDisconnected: (st) => {
          if (this.activeWebRtc === session) {
            info(`cast-webrtc: client disconnected (${st})`);
            session.stop();
            this.activeWebRtc = null;
          }
        },
      });
      this.activeWebRtc = session;
      this.stateStatus = 'running';
      this.lastDetail = `WebRTC ativo no navegador da TV (${session.encoder})`;
      this.emitState();
      return { ok: true, answerSdp: session.answerSdp, hasAudio: session.hasAudio };
    } catch (err) {
      const msg = (err as Error).message || 'WebRTC offer failed';
      warn(`cast-webrtc: acceptWebRtcOffer failed: ${msg}`);
      if (hadHlsMuxer && this.activeDevice?.protocol === 'web') {
        try {
          this.muxer.start({
            profile: this.activeProfile,
            monitor: this.activeMonitor,
            audio: this.activeAudio,
            format: 'hls',
            videoSource: this.activeVideoSource,
          });
          this.stateStatus = 'running';
          this.lastDetail = 'Fallback HLS restaurado apos falha WebRTC';
          this.emitState();
        } catch (restoreErr) {
          warn(`cast-webrtc: failed to restore HLS fallback: ${(restoreErr as Error).message}`);
        }
      }
      return { ok: false, error: msg };
    }
  }

  public async discover(timeoutMs = 2500): Promise<{ devices: CastDevice[]; webReceiverUrl: string }> {
    const devices = await discoverAllCastDevices({
      lanIp: this.getLanIp(),
      port: this.getPort(),
      timeoutMs,
    });
    this.discovered.clear();
    for (const d of devices) {
      this.discovered.set(d.id, d);
    }
    info(`cast: discovered ${devices.length} target(s) on LAN`);
    return { devices, webReceiverUrl: this.getWebReceiverUrl() };
  }

  public async start(req: CastStartRequest): Promise<{ ok: boolean; state: CastSessionState; error?: string }> {
    let target = req.deviceOverride ?? this.discovered.get(req.deviceId) ?? null;

    if (!target && req.deviceId === 'web:lan') {
      target = {
        id: 'web:lan',
        name: `Navegador da TV (${this.getLanIp()}:${this.getPort()}/tv)`,
        protocol: 'web',
        host: this.getLanIp(),
        port: this.getPort(),
        manufacturer: 'Nuvio DeskRemote',
        model: 'Web Receiver LAN',
      };
    }

    if (!target) {
      // Run one quick discovery attempt in case the client sent a cached deviceId
      await this.discover(1800);
      target = this.discovered.get(req.deviceId) ?? null;
    }

    if (!target) {
      return { ok: false, state: this.getState(), error: `Cast device "${req.deviceId}" not found on LAN` };
    }

    await this.stop('replacing previous cast session');

    const profile: CastProfile = isValidCastProfile(req.profile) ? req.profile : '720p30';
    const monitor = typeof req.monitor === 'number' && Number.isFinite(req.monitor) && req.monitor > 0
      ? Math.floor(req.monitor)
      : 1;
    const audio = req.audio !== false;

    this.activeDevice = target;
    this.activeProfile = profile;
    this.activeMonitor = monitor;
    this.activeAudio = audio;
    this.activeVideoSource = req.videoSource;
    this.webSessionToken = target.protocol === 'web' ? crypto.randomBytes(24).toString('hex') : null;
    this.stateStatus = 'starting';
    this.lastDetail = `Iniciando stream para ${target.name}...`;
    this.emitState();

    const format = target.protocol === 'dlna' ? 'mpegts' : 'hls';
    const snap = await this.muxer.start({
      profile,
      monitor,
      audio,
      format,
      videoSource: req.videoSource,
    });

    if (target.protocol === 'web') {
      this.stateStatus = 'running';
      this.lastDetail = `Abra ${this.getWebReceiverUrl()} no navegador da TV`;
      this.emitState();
      return { ok: true, state: this.getState() };
    }

    if (target.protocol === 'dlna') {
      const mpegtsUrl = snap.urls.mpegts;
      if (!mpegtsUrl) {
        await this.stop('MPEG-TS URL unavailable');
        return { ok: false, state: this.getState(), error: 'MPEG-TS stream URL unavailable' };
      }
      const dlnaRes = await startDlnaCast(target, mpegtsUrl, 'Nuvio DeskRemote');
      if (!dlnaRes.ok) {
        warn(`cast: ${dlnaRes.detail}`);
        this.stateStatus = 'error';
        this.lastDetail = dlnaRes.detail;
        this.muxer.stop('DLNA start failed');
        this.activeDevice = null;
        this.emitState();
        return { ok: false, state: this.getState(), error: dlnaRes.detail };
      }
      this.stateStatus = 'running';
      this.lastDetail = dlnaRes.detail;
      this.emitState();
      return { ok: true, state: this.getState() };
    }

    if (target.protocol === 'chromecast') {
      const hlsUrl = snap.urls.hls;
      if (!hlsUrl) {
        await this.stop('HLS URL unavailable');
        return { ok: false, state: this.getState(), error: 'HLS stream URL unavailable' };
      }
      // Wait for first HLS segment so Google Default Media Receiver loads cleanly without 404
      const ready = await this.muxer.waitForHlsReady(8000);
      if (!ready) {
        const errMsg = 'HLS playlist did not become ready in time for Chromecast';
        warn(`cast: ${errMsg}`);
        this.stateStatus = 'error';
        this.lastDetail = errMsg;
        this.muxer.stop('HLS timeout');
        this.activeDevice = null;
        this.emitState();
        return { ok: false, state: this.getState(), error: errMsg };
      }
      const cc = new ChromecastSession();
      this.activeChromecast = cc;
      const ccRes = await cc.start(target, hlsUrl, 'Nuvio DeskRemote');
      if (!ccRes.ok) {
        warn(`cast: ${ccRes.detail}`);
        this.activeChromecast = null;
        this.stateStatus = 'error';
        this.lastDetail = ccRes.detail;
        this.muxer.stop('Chromecast start failed');
        this.activeDevice = null;
        this.emitState();
        return { ok: false, state: this.getState(), error: ccRes.detail };
      }
      this.stateStatus = 'running';
      this.lastDetail = ccRes.detail;
      this.emitState();
      return { ok: true, state: this.getState() };
    }

    return { ok: false, state: this.getState(), error: 'Unsupported cast protocol' };
  }

  public async stop(reason = 'requested'): Promise<CastSessionState> {
    await this.teardownReceiverOnly();
    this.activeDevice = null;
    this.stateStatus = 'idle';
    this.lastDetail = reason;
    this.muxer.stop(reason);
    this.emitState();
    return this.getState();
  }

  private async teardownReceiverOnly(): Promise<void> {
    const dev = this.activeDevice;
    const cc = this.activeChromecast;
    this.activeChromecast = null;
    const webrtc = this.activeWebRtc;
    this.activeWebRtc = null;
    this.webSessionToken = null;

    if (webrtc) {
      try {
        webrtc.stop();
      } catch {
        // ignore
      }
    }
    if (cc) {
      try {
        await cc.stop();
      } catch {
        // ignore
      }
    }
    if (dev?.protocol === 'dlna') {
      try {
        await stopDlnaCast(dev);
      } catch {
        // ignore
      }
    }
  }

  private emitState(): void {
    this.emit('status', this.getState());
  }
}
