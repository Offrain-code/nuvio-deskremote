import { EventEmitter } from 'node:events';
import { info, warn } from '../logger';
import type { Win32Bindings } from '../injection/win32';
import { discoverAllCastDevices } from './castDiscovery';
import { CastStreamMuxer } from './castMuxer';
import { ChromecastSession } from './chromecastProvider';
import { startDlnaCast, stopDlnaCast } from './dlnaProvider';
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
  private readonly getLanIp: () => string;
  private readonly getPort: () => number;
  private discovered: Map<string, CastDevice> = new Map();
  private activeDevice: CastDevice | null = null;
  private activeChromecast: ChromecastSession | null = null;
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
    return `http://${this.getLanIp()}:${this.getPort()}/tv`;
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

  /** State exposed to the LAN-only `/tv` Web Receiver page. */
  public getWebReceiverState(): { active: boolean; hlsReady: boolean; hlsUrl: string | null; profile: CastProfile } {
    const isWebActive =
      this.activeDevice?.protocol === 'web' &&
      (this.stateStatus === 'starting' || this.stateStatus === 'running');
    const snap = this.muxer.snapshot();
    return {
      active: isWebActive,
      hlsReady: isWebActive && snap.hlsReady,
      hlsUrl: isWebActive ? snap.urls.hls : null,
      profile: this.activeProfile,
    };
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
      const dlnaRes = await startDlnaCast(target, mpegtsUrl, 'Nuvio DeskRemote', `${snap.width}x${snap.height}`);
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
