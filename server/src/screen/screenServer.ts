import * as path from 'path';
import { Worker } from 'node:worker_threads';
import { Config, ScreenProfile, formatNodeDataChannelIceUrls, resolveIceServersAsync } from '../config';
import { info, warn } from '../logger';
import { GdiCapture } from './capture';
import {
  H264CodecId,
  H264StreamEncoder,
  MjpegCaptureMode,
  MjpegEncoder,
  probeDdaOutputs,
  resolveH264StreamCodec,
  warmUpCaptureCapabilities,
} from './encoder';
import { WebRtcScreenSession } from './webrtc';
import { AdaptiveBitrateController, WebRtcQualitySample } from './adaptiveBitrate';
import { AudioLoopbackStreamer } from './audioLoopback';
import { OpusAudioTranscoder } from './opusTranscoder';
import { Win32Bindings, attachToInteractiveDesktop } from '../injection/win32';

/**
 * On-demand screen streaming server (SPEC §5):
 * - Starts only when the "Screen" tab is opened on the client (screen_start);
 * - Stops immediately when leaving (screen_stop) or disconnecting the WebSocket;
 * - Off-event-loop capture with 3 automatic tiers: GPU ddagrab -> FFmpeg gdigrab -> GDI Worker.
 */

interface ProfileDims { width: number; height: number; fps: number }

export function profileDims(profile: ScreenProfile): ProfileDims {
  switch (profile) {
    case '720p30': return { width: 1280, height: 720, fps: 30 };
    case '720p60': return { width: 1280, height: 720, fps: 60 };
    case '1080p30': return { width: 1920, height: 1080, fps: 30 };
    case '1080p60': return { width: 1920, height: 1080, fps: 60 };
    default: return { width: 1280, height: 720, fps: 30 };
  }
}

type StatusCb = (status: 'starting' | 'running' | 'stopped' | 'error', profile?: ScreenProfile, detail?: string, monitor?: number) => void;
type FrameCb = (ownerId: string, jpg: Buffer, width: number, height: number, monitor: number, directCursorEmbedded: boolean) => void;
type AudioCb = (ownerId: string, pcmPacket: Buffer) => void;
type IceCandidateCb = (ownerId: string, candidate: string, mid: string) => void;

interface ScreenSession {
  ownerId: string;
  profile: ScreenProfile;
  monitor: number;
  isTunnel: boolean;
  rect: { x: number; y: number; width: number; height: number };
  outW: number;
  outH: number;
  mjpegOutW: number;
  mjpegOutH: number;
  mjpegFps: number;
  qscale: number;
  targetFps: number;
  h264BitrateKbps: number;
  h264Codec: H264CodecId;
  lastAbrRestartAt?: number;
  h264Tier: MjpegCaptureMode;
  hasH264Frame: boolean;
  h264StartupTimer: NodeJS.Timeout | null;
  h264: H264StreamEncoder;
  ddaOutputIdx: number | null;
  captureTier: MjpegCaptureMode;
  hasFrame: boolean;
  startupTimer: NodeJS.Timeout | null;
  fallbackTimer: NodeJS.Timeout | null;
  disconnectGraceTimer: NodeJS.Timeout | null;
  webrtcLive: boolean;
  webrtcEverLive: boolean;
  mjpeg: MjpegEncoder;
  worker: Worker | null;
  audio: AudioLoopbackStreamer | null;
  opus: OpusAudioTranscoder | null;
  webrtc: WebRtcScreenSession | null;
  abr: AdaptiveBitrateController | null;
}

export function shouldMarkTunnelWebRtcFailed(isTunnel: boolean, webrtcEverLive: boolean): boolean {
  return isTunnel && !webrtcEverLive;
}

export function profileBitrateKbps(profile: ScreenProfile, isTunnel = false): number {
  if (isTunnel) {
    switch (profile) {
      case '720p30': return 1800;
      case '720p60': return 2600;
      case '1080p30': return 2800;
      case '1080p60': return 3800;
      default: return 1800;
    }
  }
  switch (profile) {
    case '720p30': return 2500;
    case '720p60': return 4000;
    case '1080p30': return 3800;
    case '1080p60': return 5500;
    default: return 3000;
  }
}

export class ScreenServer {
  private cfg: Config;
  private bind: Win32Bindings;
  private session: ScreenSession | null = null;
  private statusCb: StatusCb | null = null;
  private frameCb: FrameCb | null = null;
  private audioCb: AudioCb | null = null;
  private iceCandidateCb: IceCandidateCb | null = null;
  private audioEnabled = true;
  private idCounter = 0;
  private currentMonitor = 1;
  private startGeneration = 0;
  private pendingOwnerId: string | null = null;
  private tunnelWebRtcFailedOwners = new Set<string>();
  private pendingRemoteCandidates: Array<{ ownerId: string; candidate: string; mid: string }> = [];

  constructor(cfg: Config, bind: Win32Bindings) {
    this.cfg = cfg;
    this.bind = bind;
    warmUpCaptureCapabilities();
  }

  setStatusCb(cb: StatusCb): void {
    this.statusCb = cb;
  }

  setFrameCb(cb: FrameCb): void {
    this.frameCb = cb;
  }

  setAudioCb(cb: AudioCb): void {
    this.audioCb = cb;
  }

  setIceCandidateCb(cb: IceCandidateCb): void {
    this.iceCandidateCb = cb;
  }

  setAudioEnabled(enabled: boolean): void {
    this.audioEnabled = enabled;
    const s = this.session;
    if (!s) return;
    if (enabled) {
      if (s.isTunnel && s.webrtc?.hasAudioTrack() && !s.mjpeg.isRunning() && !s.opus) {
        s.opus = new OpusAudioTranscoder((opusPkt) => {
          if (this.session === s && this.audioEnabled) {
            s.webrtc?.feedOpusPacket(opusPkt);
          }
        });
        s.opus.start();
      }
      if (!s.audio) {
        const ownerId = s.ownerId;
        s.audio = new AudioLoopbackStreamer((pkt) => {
          this.handleLoopbackAudioPacket(ownerId, pkt);
        });
      }
      s.audio.start();
      info('screen: PC loopback audio enabled for Screen Share');
    } else {
      s.audio?.stop(true);
      s.opus?.stop();
      s.opus = null;
      info('screen: PC loopback audio muted for Screen Share');
    }
  }

  private handleLoopbackAudioPacket(ownerId: string, pkt: Buffer): void {
    const s = this.session;
    if (!s || s.ownerId !== ownerId || !this.audioEnabled) return;
    if (s.isTunnel && s.webrtc?.hasAudioTrack() && s.opus?.isRunning() && !s.mjpeg.isRunning()) {
      // Strip the 4-byte WS PCM header (0x06 0x01 lenHi lenLo) and feed raw 24kHz s16le PCM to Opus
      if (pkt.length > 4) {
        s.opus.writePcm(pkt.subarray(4));
      }
      return;
    }
    this.audioCb?.(ownerId, pkt);
  }

  isRunning(): boolean {
    return this.session !== null;
  }

  activeMonitor(): number {
    return this.session?.monitor ?? this.currentMonitor;
  }

  private lastCursor = { nx: 0.5, ny: 0.5, visible: false };
  private readonly cursorInfoBuf = Buffer.alloc(24);
  private readonly cursorPointBuf = Buffer.alloc(8);

  /** Normalized cursor position (0..1) within the streamed display, respecting Windows CURSOR_SHOWING visibility. */
  cursorNorm(): { nx: number; ny: number; visible: boolean } {
    const s = this.session;
    if (!s) return { nx: this.lastCursor.nx, ny: this.lastCursor.ny, visible: false };

    let isShowing = true;
    let hasPos = false;
    let x = 0;
    let y = 0;
    try {
      this.cursorInfoBuf.writeUInt32LE(24, 0); // cbSize = 24 on x64
      const ok = Number(this.bind.GetCursorInfo(this.cursorInfoBuf));
      if (ok !== 0) {
        const flags = this.cursorInfoBuf.readUInt32LE(4);
        isShowing = (flags & 1) !== 0; // CURSOR_SHOWING = 0x00000001
        x = this.cursorInfoBuf.readInt32LE(16);
        y = this.cursorInfoBuf.readInt32LE(20);
        hasPos = true;
      }
    } catch {
      // fallback to GetCursorPos below
    }

    if (!hasPos && Boolean(this.bind.GetCursorPos(this.cursorPointBuf))) {
      x = this.cursorPointBuf.readInt32LE(0);
      y = this.cursorPointBuf.readInt32LE(4);
      hasPos = true;
    }

    if (hasPos) {
      const nx = (x - s.rect.x) / Math.max(1, s.rect.width);
      const ny = (y - s.rect.y) / Math.max(1, s.rect.height);
      const inBounds = nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1;
      this.lastCursor = { nx: Math.max(0, Math.min(1, nx)), ny: Math.max(0, Math.min(1, ny)), visible: isShowing && inBounds };
      return this.lastCursor;
    }

    this.lastCursor.visible = false;
    return this.lastCursor;
  }

  addRemoteCandidate(candidate: string, mid = '0', ownerId?: string): void {
    if (!candidate) return;
    if (this.session?.webrtc && (!ownerId || this.session.ownerId === ownerId)) {
      this.session.webrtc.addRemoteCandidate(candidate, mid);
      return;
    }
    if (this.pendingOwnerId && (!ownerId || this.pendingOwnerId === ownerId)) {
      if (this.pendingRemoteCandidates.length < 64) {
        this.pendingRemoteCandidates.push({
          ownerId: ownerId ?? this.pendingOwnerId,
          candidate,
          mid,
        });
      }
    }
  }

  private ensureCursorInRect(rect: { x: number; y: number; width: number; height: number }): void {
    try {
      const pt = Buffer.alloc(8);
      const hasPos = Number(this.bind.GetCursorPos(pt)) !== 0;
      const curX = hasPos ? pt.readInt32LE(0) : -99999;
      const curY = hasPos ? pt.readInt32LE(4) : -99999;
      const insideTarget =
        curX >= rect.x &&
        curX < rect.x + rect.width &&
        curY >= rect.y &&
        curY < rect.y + rect.height;
      if (!insideTarget) {
        const centerX = Math.round(rect.x + rect.width / 2);
        const centerY = Math.round(rect.y + rect.height / 2);
        this.bind.SetCursorPos(centerX, centerY);
      }
    } catch {
      // ignore
    }
  }

  async start(
    profile: ScreenProfile,
    offerSdp: string,
    ownerId: string,
    monitorIndex?: number | string,
    isTunnel?: boolean,
    audioEnabled?: boolean,
  ): Promise<{ ok: boolean; detail: string; answerSdp?: string }> {
    let monIdx = this.currentMonitor;
    if (typeof monitorIndex === 'number' && Number.isFinite(monitorIndex)) {
      monIdx = monitorIndex;
    } else if (typeof monitorIndex === 'string') {
      const parsed = parseInt(monitorIndex.replace(/\D/g, ''), 10);
      if (Number.isFinite(parsed) && parsed > 0) monIdx = parsed;
    }
    this.currentMonitor = monIdx;
    const onTunnel = Boolean(isTunnel);
    if (typeof audioEnabled === 'boolean') {
      this.audioEnabled = audioEnabled;
    }

    if (
      this.session &&
      this.session.ownerId === ownerId &&
      this.session.profile === profile &&
      this.session.monitor === monIdx &&
      this.session.isTunnel === onTunnel &&
      (this.session.mjpeg.isRunning() || this.session.h264.isRunning()) &&
      !offerSdp
    ) {
      this.setAudioEnabled(this.audioEnabled);
      this.statusCb?.('running', profile, this.session.webrtcLive ? 'webrtc-h264' : 'mjpeg', monIdx);
      return { ok: true, detail: 'already-running' };
    }

    if (this.session) {
      // Suppress transient "stopped" broadcast and keep PC speakers muted when audio continues into the new monitor/profile.
      this.stop('replacing previous session (new screen_start)', {
        silentStatus: true,
        restorePcSpeakers: !this.audioEnabled,
      });
    }
    const gen = ++this.startGeneration;
    this.pendingOwnerId = ownerId;
    this.pendingRemoteCandidates = this.pendingRemoteCandidates.filter((c) => c.ownerId === ownerId);
    let webrtc: WebRtcScreenSession | null = null;
    try {
      attachToInteractiveDesktop(this.bind);
      const dims = profileDims(profile);
      const monitors = GdiCapture.listMonitors(this.bind);
      const targetMon = monitors.find((m) => m.index === monIdx) ?? monitors[0] ?? {
        index: 1,
        label: 'Primary',
        x: 0,
        y: 0,
        width: Number(this.bind.GetSystemMetrics(0)) || 1920,
        height: Number(this.bind.GetSystemMetrics(1)) || 1080,
        primary: true,
      };

      const native = {
        x: targetMon.x,
        y: targetMon.y,
        width: targetMon.width,
        height: targetMon.height,
      };

      this.ensureCursorInRect(native);

      this.idCounter += 1;
      const peerId = `nuvio-screen-${Date.now()}-${this.idCounter}`;

      let ddaPromise: Promise<{ supported: boolean; outputs: Array<{ idx: number; width: number; height: number }> }> | null = null;
      if (monIdx !== 0) {
        ddaPromise = probeDdaOutputs();
      }
      const h264CodecPromise = offerSdp.trim() ? resolveH264StreamCodec() : Promise.resolve<'h264_amf' | 'libx264'>('libx264');

      let sessionRef: ScreenSession | null = null;
      const skipWebRtcForOwner = onTunnel && this.tunnelWebRtcFailedOwners.has(ownerId);
      if (offerSdp && offerSdp.trim() && !skipWebRtcForOwner) {
        try {
          const iceUrls = onTunnel ? formatNodeDataChannelIceUrls(await resolveIceServersAsync(this.cfg)) : [];
          webrtc = await WebRtcScreenSession.create(peerId, {
            offerSdp,
            fps: dims.fps,
            width: dims.width,
            height: dims.height,
            portRangeBegin: this.cfg.screen.portRangeBegin,
            portRangeEnd: this.cfg.screen.portRangeEnd,
            iceServers: iceUrls,
            isTunnel: onTunnel,
            enableAudio: onTunnel,
            onLocalCandidate: (candidate, mid) => {
              if (this.startGeneration === gen) {
                this.iceCandidateCb?.(ownerId, candidate, mid);
              }
            },
            onTrackOpen: () => {
              const cur = sessionRef;
              if (!cur || this.session !== cur) return;
              cur.webrtcEverLive = true;
              this.tunnelWebRtcFailedOwners.delete(cur.ownerId);
              if (cur.disconnectGraceTimer) {
                clearTimeout(cur.disconnectGraceTimer);
                cur.disconnectGraceTimer = null;
              }
              // Track open: re-arm fallback timeout while waiting for the first decoded frame on the client
              if (cur.fallbackTimer) {
                clearTimeout(cur.fallbackTimer);
              }
              if (!cur.webrtcLive && !cur.mjpeg.isRunning()) {
                cur.fallbackTimer = setTimeout(() => {
                  cur.fallbackTimer = null;
                  if (this.session === cur && !cur.webrtcLive && !cur.mjpeg.isRunning()) {
                    warn('screen: WebRTC had no confirmed frame after track open; enabling MJPEG fallback');
                    this.ensureMjpegFallback(cur);
                  }
                }, 1500);
                cur.fallbackTimer.unref?.();
              }
            },
            onDisconnected: (st) => {
              const cur = sessionRef;
              if (!cur || this.session !== cur || !cur.webrtc) return;
              cur.webrtcLive = false;
              if (cur.mjpeg.isRunning()) return;
              if (st === 'disconnected' && cur.webrtcEverLive) {
                // Transient disconnect or monitor switch in progress (~80ms before new screen_start):
                // wait briefly before falling back, and never ban WebRTC when TURN already succeeded.
                if (!cur.disconnectGraceTimer) {
                  cur.disconnectGraceTimer = setTimeout(() => {
                    cur.disconnectGraceTimer = null;
                    if (this.session !== cur || cur.webrtcLive || cur.mjpeg.isRunning() || cur.webrtc?.isOpen()) {
                      return;
                    }
                    warn('screen: WebRTC remained disconnected after grace period; stopping H.264 and enabling MJPEG fallback');
                    this.teardownWebRtcToMjpeg(cur);
                  }, 1200);
                  cur.disconnectGraceTimer.unref?.();
                }
                return;
              }
              if (!cur.fallbackTimer && (st === 'failed' || st === 'disconnected')) {
                warn(`screen: WebRTC ${st}; stopping H.264 and enabling MJPEG fallback`);
                this.teardownWebRtcToMjpeg(cur);
              }
            },
          });
        } catch (err) {
          warn(`screen: WebRTC unavailable (${(err as Error).message}); falling back to direct WS MJPEG stream`);
          webrtc = null;
        }
      }

      if (gen !== this.startGeneration) {
        webrtc?.close();
        return { ok: false, detail: 'superseded by newer screen_start or stop' };
      }

      this.statusCb?.('starting', profile, undefined, monIdx);

      const maxW = profile.startsWith('1080p') ? 1920 : 1280;
      const maxH = profile.startsWith('1080p') ? 1080 : 800;
      const ratio = Math.min(maxW / native.width, maxH / native.height, 1);
      const outW = Math.max(2, Math.round(native.width * ratio) & ~1);
      const outH = Math.max(2, Math.round(native.height * ratio) & ~1);
      // Over remote TCP tunnel, cap MJPEG fallback to 720p@20fps q=10 to avoid saturating 4G and spiking ping.
      const mjpegMaxW = onTunnel ? 1280 : maxW;
      const mjpegMaxH = onTunnel ? 720 : maxH;
      const mjpegRatio = Math.min(mjpegMaxW / native.width, mjpegMaxH / native.height, 1);
      const mjpegOutW = Math.max(2, Math.round(native.width * mjpegRatio) & ~1);
      const mjpegOutH = Math.max(2, Math.round(native.height * mjpegRatio) & ~1);
      const mjpegFps = onTunnel ? Math.min(dims.fps, 20) : dims.fps;
      const qscale = onTunnel ? 10 : 5;

      let ddaOutputIdx: number | null = null;
      if (ddaPromise) {
        const dda = await ddaPromise;
        if (gen !== this.startGeneration) {
          webrtc?.close();
          return { ok: false, detail: 'superseded by newer screen_start or stop' };
        }
        if (dda.supported) {
          const matches = dda.outputs.filter((o) => o.width === native.width && o.height === native.height);
          if (matches.length === 1) {
            ddaOutputIdx = matches[0].idx;
          } else if (matches.length > 1) {
            const sameResMonitors = monitors.filter((m) => m.width === native.width && m.height === native.height);
            const ord = sameResMonitors.findIndex((m) => m.index === targetMon.index);
            if (ord >= 0 && ord < matches.length) {
              ddaOutputIdx = matches[ord].idx;
            }
          }
        }
      }

      const initialTier: MjpegCaptureMode = ddaOutputIdx !== null ? 'ddagrab' : 'gdigrab';
      const h264Codec = await h264CodecPromise;
      if (gen !== this.startGeneration) {
        webrtc?.close();
        return { ok: false, detail: 'superseded by newer screen_start or stop' };
      }

      let audio: AudioLoopbackStreamer | null = null;
      let opus: OpusAudioTranscoder | null = null;
      if (this.audioEnabled) {
        if (onTunnel && webrtc?.hasAudioTrack()) {
          opus = new OpusAudioTranscoder((opusPkt) => {
            if (this.session === sessionRef && this.audioEnabled) {
              sessionRef?.webrtc?.feedOpusPacket(opusPkt);
            }
          });
          opus.start();
        }
        audio = new AudioLoopbackStreamer((pkt) => {
          this.handleLoopbackAudioPacket(ownerId, pkt);
        });
        audio.start();
      }

      const initialBitrate = profileBitrateKbps(profile, onTunnel);
      const session: ScreenSession = {
        ownerId,
        profile,
        monitor: monIdx,
        isTunnel: onTunnel,
        rect: native,
        outW,
        outH,
        mjpegOutW,
        mjpegOutH,
        mjpegFps,
        qscale,
        targetFps: dims.fps,
        h264BitrateKbps: initialBitrate,
        h264Codec,
        h264Tier: initialTier,
        hasH264Frame: false,
        h264StartupTimer: null,
        h264: new H264StreamEncoder(),
        ddaOutputIdx,
        captureTier: initialTier,
        hasFrame: false,
        startupTimer: null,
        fallbackTimer: null,
        disconnectGraceTimer: null,
        webrtcLive: false,
        webrtcEverLive: false,
        mjpeg: new MjpegEncoder(),
        worker: null,
        audio,
        opus,
        webrtc,
        abr: onTunnel ? new AdaptiveBitrateController(initialBitrate, initialBitrate) : null,
      };
      sessionRef = session;
      this.session = session;
      if (webrtc && this.pendingRemoteCandidates.length > 0) {
        const queued = this.pendingRemoteCandidates.filter((c) => c.ownerId === ownerId);
        this.pendingRemoteCandidates = [];
        for (const item of queued) {
          webrtc.addRemoteCandidate(item.candidate, item.mid);
        }
      }

      let encDetail: string;
      if (webrtc) {
        encDetail = this.launchH264Tier(session, initialTier, h264Codec);
        const fallbackMs = onTunnel ? 4500 : 1500;
        // Enable MJPEG fallback only if WebRTC does not confirm a decoded frame within fallbackMs
        session.fallbackTimer = setTimeout(() => {
          session.fallbackTimer = null;
          if (this.session === session && !session.webrtcLive && !session.mjpeg.isRunning()) {
            warn(`screen: WebRTC still has no confirmed frame after ${fallbackMs}ms; enabling MJPEG fallback`);
            this.teardownWebRtcToMjpeg(session);
          }
        }, fallbackMs);
        session.fallbackTimer.unref?.();
        this.statusCb?.('running', profile, 'webrtc-h264', monIdx);
      } else {
        encDetail = this.launchCaptureTier(session, initialTier);
        this.statusCb?.('running', profile, 'mjpeg', monIdx);
      }
      info(`screen: streaming ${profile} monitor=${monIdx} active (${native.width}x${native.height}@(${native.x},${native.y}) -> ${outW}x${outH}, ${encDetail})`);
      return { ok: true, detail: encDetail, answerSdp: webrtc?.answer.sdp };
    } finally {
      if (this.startGeneration === gen) {
        this.pendingOwnerId = null;
      }
    }
  }

  /** Adjusts off-LAN H.264 encoder bitrate with hysteresis/cooldown to avoid destructive FFmpeg restarts. */
  reportWebRtcStats(ownerId: string, sample: WebRtcQualitySample): void {
    const s = this.session;
    if (!s || s.ownerId !== ownerId || !s.isTunnel || !s.webrtcLive || !s.abr || !s.webrtc?.isOpen()) {
      return;
    }
    const nextKbps = s.abr.evaluate(sample);
    if (nextKbps === null || nextKbps === s.h264BitrateKbps) return;
    const prevKbps = s.h264BitrateKbps;
    const relChange = Math.abs(nextKbps - prevKbps) / Math.max(prevKbps, 1);
    const now = Date.now();
    const cooldownMs = 15_000;
    s.h264BitrateKbps = nextKbps;

    // Only restart FFmpeg on major sustained bitrate drops/recoveries (>= 30%) outside the cooldown window
    if (relChange >= 0.30 && (!s.lastAbrRestartAt || now - s.lastAbrRestartAt >= cooldownMs)) {
      s.lastAbrRestartAt = now;
      this.launchH264Tier(s, s.h264Tier, s.h264Codec);
      info(
        `screen: ABR restarted H.264 encoder ${prevKbps} -> ${nextKbps} kbps ` +
        `(loss=${sample.lossPct.toFixed(1)}%, rtt=${Math.round(sample.rttMs)}ms, jitter=${Math.round(sample.jitterMs)}ms)`,
      );
    } else {
      info(
        `screen: ABR updated target bitrate ${prevKbps} -> ${nextKbps} kbps without restarting FFmpeg ` +
        `(loss=${sample.lossPct.toFixed(1)}%, rtt=${Math.round(sample.rttMs)}ms)`,
      );
    }
  }

  /** Android client confirms SurfaceViewRenderer decoded and displayed a real H.264 frame -> stops MJPEG TCP stream. */
  setWebRtcLive(ownerId: string, live: boolean): void {
    const s = this.session;
    if (!s || s.ownerId !== ownerId) return;
    if (live) {
      if (s.fallbackTimer) {
        clearTimeout(s.fallbackTimer);
        s.fallbackTimer = null;
      }
      if (s.disconnectGraceTimer) {
        clearTimeout(s.disconnectGraceTimer);
        s.disconnectGraceTimer = null;
      }
      s.webrtcEverLive = true;
      if (!s.webrtcLive) {
        s.webrtcLive = true;
        this.tunnelWebRtcFailedOwners.delete(ownerId);
        this.stopMjpegOnly(s);
        this.statusCb?.('running', s.profile, 'webrtc-h264', s.monitor);
        info('screen: WebRTC H.264 live on client (MJPEG fallback paused; TCP channel free)');
      }
    } else if (s.webrtcLive) {
      s.webrtcLive = false;
      this.ensureMjpegFallback(s);
    }
  }

  private teardownWebRtcToMjpeg(session: ScreenSession): void {
    if (this.session !== session) return;
    if (session.disconnectGraceTimer) {
      clearTimeout(session.disconnectGraceTimer);
      session.disconnectGraceTimer = null;
    }
    if (shouldMarkTunnelWebRtcFailed(session.isTunnel, session.webrtcEverLive)) {
      this.markTunnelWebRtcFailed(session.ownerId);
    }
    if (session.isTunnel) {
      this.stopH264Only(session);
      session.opus?.stop();
      session.opus = null;
      const oldRtc = session.webrtc;
      session.webrtc = null;
      oldRtc?.close();
    }
    this.ensureMjpegFallback(session);
  }

  private ensureMjpegFallback(session: ScreenSession): void {
    if (this.session !== session || session.mjpeg.isRunning()) return;
    const detail = this.launchCaptureTier(session, session.captureTier);
    this.statusCb?.('running', session.profile, 'mjpeg', session.monitor);
    info(`screen: MJPEG fallback active (${detail})`);
  }

  private launchH264Tier(session: ScreenSession, tier: MjpegCaptureMode, codec: H264CodecId): string {
    this.stopH264Only(session);
    session.h264Tier = tier;
    session.h264Codec = codec;
    session.hasH264Frame = false;

    const encRes = session.h264.start(
      {
        mode: tier,
        codec,
        width: session.rect.width,
        height: session.rect.height,
        srcX: session.rect.x,
        srcY: session.rect.y,
        ddaOutputIdx: session.ddaOutputIdx ?? 0,
        fps: session.targetFps,
        scaleTo: { width: session.outW, height: session.outH },
        bitrateKbps: session.h264BitrateKbps,
      },
      (chunk) => {
        if (this.session !== session) return;
        if (!session.hasH264Frame) {
          session.hasH264Frame = true;
          if (session.h264StartupTimer) {
            clearTimeout(session.h264StartupTimer);
            session.h264StartupTimer = null;
          }
        }
        session.webrtc?.feedAnnexBChunk(chunk);
      },
      (reason) => {
        if (this.session !== session) return;
        this.fallbackH264Capture(session, reason);
      },
    );

    if (tier !== 'pipe') {
      session.h264StartupTimer = setTimeout(() => {
        if (this.session === session && !session.hasH264Frame) {
          this.fallbackH264Capture(session, `${tier}/${codec} produced no frames after 1.5s`);
        }
      }, 1500);
      session.h264StartupTimer.unref?.();
    } else if (!session.worker) {
      this.startWorkerCapture(session);
    }

    return `${encRes.detail} (mon=${session.monitor}${session.isTunnel ? ', tunnel' : ', lan'})`;
  }

  private markTunnelWebRtcFailed(ownerId: string): void {
    if (this.tunnelWebRtcFailedOwners.size > 64) {
      this.tunnelWebRtcFailedOwners.clear();
    }
    this.tunnelWebRtcFailedOwners.add(ownerId);
  }

  private fallbackH264Capture(session: ScreenSession, reason: string): void {
    if (this.session !== session) return;
    if (session.h264Codec === 'h264_amf') {
      warn(`screen: H.264 AMF failed (${reason}); switching to libx264`);
      this.launchH264Tier(session, session.h264Tier, 'libx264');
      return;
    }
    if (session.h264Tier === 'ddagrab') {
      warn(`screen: H.264 ddagrab failed (${reason}); switching to gdigrab`);
      this.launchH264Tier(session, 'gdigrab', 'libx264');
      return;
    }
    if (session.h264Tier === 'gdigrab') {
      warn(`screen: H.264 gdigrab failed (${reason}); switching to GDI Worker`);
      this.launchH264Tier(session, 'pipe', 'libx264');
      return;
    }
    warn(`screen: H.264 stopped (${reason}); ensuring MJPEG fallback`);
    this.stopH264Only(session);
    this.ensureMjpegFallback(session);
  }

  private launchCaptureTier(session: ScreenSession, tier: MjpegCaptureMode): string {
    this.stopMjpegOnly(session);
    session.captureTier = tier;
    session.hasFrame = false;

    const encRes = session.mjpeg.start(
      {
        mode: tier,
        width: session.rect.width,
        height: session.rect.height,
        srcX: session.rect.x,
        srcY: session.rect.y,
        ddaOutputIdx: session.ddaOutputIdx ?? 0,
        fps: session.mjpegFps,
        scaleTo: { width: session.mjpegOutW, height: session.mjpegOutH },
        qscale: session.qscale,
      },
      (jpg) => {
        if (this.session !== session) return;
        if (!session.hasFrame) {
          session.hasFrame = true;
          if (session.startupTimer) {
            clearTimeout(session.startupTimer);
            session.startupTimer = null;
          }
        }
        this.frameCb?.(
          session.ownerId,
          jpg,
          session.mjpeg.outWidth,
          session.mjpeg.outHeight,
          session.monitor,
          session.mjpeg.isDirectCapture,
        );
      },
      (reason) => {
        if (this.session !== session) return;
        this.fallbackCapture(session, reason);
      },
    );

    if (tier !== 'pipe') {
      session.startupTimer = setTimeout(() => {
        if (this.session === session && !session.hasFrame) {
          this.fallbackCapture(session, `${tier} produced no frames after 1.5s`);
        }
      }, 1500);
      session.startupTimer.unref?.();
    } else if (!session.worker) {
      this.startWorkerCapture(session);
    }

    return `${encRes.detail} (mon=${session.monitor}${session.isTunnel ? ', tunnel-opt' : ', lan'})`;
  }

  private startWorkerCapture(session: ScreenSession): void {
    const frameBytes = session.rect.width * session.rect.height * 4;
    const sab = new SharedArrayBuffer(frameBytes * 2);
    const slots = [
      Buffer.from(sab, 0, frameBytes),
      Buffer.from(sab, frameBytes, frameBytes),
    ];

    const worker = new Worker(path.join(__dirname, 'captureWorker.js'), {
      workerData: {
        width: session.rect.width,
        height: session.rect.height,
        srcX: session.rect.x,
        srcY: session.rect.y,
        fps: session.mjpegFps,
        frameBytes,
        sab,
      },
    });
    session.worker = worker;

    worker.on('message', (msg: { type?: string; slot?: number; detail?: string }) => {
      if (this.session !== session) return;
      if (msg.type === 'frame' && typeof msg.slot === 'number') {
        const buf = slots[msg.slot];
        if (buf) {
          if (session.h264.isRunning()) session.h264.writeFrame(buf);
          if (session.mjpeg.isRunning()) session.mjpeg.writeFrame(buf);
        }
      } else if (msg.type === 'error') {
        warn(`screen: captureWorker failed: ${msg.detail ?? 'error'}`);
        this.stop('captureWorker failed');
      }
    });
    worker.on('error', (err) => {
      if (this.session !== session) return;
      const msg = err instanceof Error ? err.message : String(err);
      warn(`screen: captureWorker error: ${msg}`);
      this.stop('captureWorker error');
    });
  }

  private fallbackCapture(session: ScreenSession, reason: string): void {
    if (this.session !== session) return;
    if (session.captureTier === 'ddagrab') {
      warn(`screen: ddagrab failed (${reason}); switching to native gdigrab`);
      this.launchCaptureTier(session, 'gdigrab');
      return;
    }
    if (session.captureTier === 'gdigrab') {
      warn(`screen: gdigrab failed (${reason}); switching to off-main-thread GDI Worker`);
      this.launchCaptureTier(session, 'pipe');
      return;
    }
    warn(`screen: worker-GDI encoder exited (${reason})`);
    if (!session.h264.isRunning()) {
      this.stop('mjpeg encoder stopped');
    }
  }

  private stopH264Only(session: ScreenSession): void {
    if (session.h264StartupTimer) {
      clearTimeout(session.h264StartupTimer);
      session.h264StartupTimer = null;
    }
    session.h264.stop();
  }

  private stopMjpegOnly(session: ScreenSession): void {
    if (session.startupTimer) {
      clearTimeout(session.startupTimer);
      session.startupTimer = null;
    }
    session.mjpeg.stop();
  }

  private stopSessionCaptureOnly(session: ScreenSession): void {
    if (session.fallbackTimer) {
      clearTimeout(session.fallbackTimer);
      session.fallbackTimer = null;
    }
    if (session.disconnectGraceTimer) {
      clearTimeout(session.disconnectGraceTimer);
      session.disconnectGraceTimer = null;
    }
    this.stopH264Only(session);
    this.stopMjpegOnly(session);
    const w = session.worker;
    session.worker = null;
    if (w) {
      try {
        w.postMessage('stop');
        setTimeout(() => {
          void w.terminate().catch(() => undefined);
        }, 250);
      } catch {
        void w.terminate().catch(() => undefined);
      }
    }
  }

  /** Stops immediately (Screen tab closed or WebSocket disconnected). */
  stop(reason: string, opts?: { silentStatus?: boolean; restorePcSpeakers?: boolean }): boolean {
    this.startGeneration += 1;
    this.pendingOwnerId = null;
    this.pendingRemoteCandidates = [];
    const s = this.session;
    if (!s) return false;
    this.session = null;
    this.stopSessionCaptureOnly(s);
    s.audio?.stop(opts?.restorePcSpeakers ?? true);
    s.opus?.stop();
    s.opus = null;
    s.webrtc?.close();
    if (!opts?.silentStatus) {
      this.emit('stopped', s.profile, reason);
    }
    info(`screen: stopped (${reason})`);
    return true;
  }

  stopIfOwner(ownerId: string, reason = 'client disconnected'): boolean {
    if (!ownerId) return false;
    this.tunnelWebRtcFailedOwners.delete(ownerId);
    this.pendingRemoteCandidates = this.pendingRemoteCandidates.filter((c) => c.ownerId !== ownerId);
    if (this.pendingOwnerId === ownerId) {
      this.startGeneration += 1;
      this.pendingOwnerId = null;
    }
    if (this.session && this.session.ownerId === ownerId) {
      this.stop(reason);
      return true;
    }
    return false;
  }

  private emit(status: 'starting' | 'running' | 'stopped' | 'error', profile?: ScreenProfile, detail?: string): void {
    this.statusCb?.(status, profile, detail);
  }
}

