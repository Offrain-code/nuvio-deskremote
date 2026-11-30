import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as http from 'node:http';
import * as os from 'node:os';
import * as path from 'node:path';
import { EventEmitter } from 'node:events';
import { info, warn } from '../logger';
import { GdiCapture } from '../screen/capture';
import { getFfmpegPath, probeDdaOutputs } from '../screen/encoder';
import { attachToInteractiveDesktop, type Win32Bindings } from '../injection/win32';
import {
  type CastFormat,
  type CastProfile,
  type CastStartOptions,
  type CastStreamSnapshot,
  type CastStreamStatus,
  resolveCastProfile,
} from './types';

const TS_PACKET_SIZE = 188;
const TS_SYNC_BYTE = 0x47;
const MAX_TS_PREBUFFER_BYTES = 512 * 1024; // Ceiling for latest-GOP live-edge ring buffer
const MAX_TS_CLIENTS = 6;
const MAX_TS_CLIENT_BACKLOG_BYTES = 1024 * 1024; // Drop slow/dead TV socket if backlog > 1 MiB

export type CastVideoEncoder = 'h264_amf' | 'h264_nvenc' | 'h264_qsv' | 'libx264';

let cachedEncoderProbe: { ffmpegPath: string; encoder: CastVideoEncoder } | null = null;

/**
 * Probes FFmpeg for a working GPU H.264 hardware encoder (AMD AMF -> NVIDIA NVENC -> Intel QSV),
 * verifying with a 1-frame dry-run before caching. Falls back cleanly to `libx264`.
 */
export function detectCastVideoEncoder(ffmpegPath: string): CastVideoEncoder {
  const override = (process.env.NUVIO_CAST_ENCODER ?? '').trim().toLowerCase();
  if (override === 'h264_amf' || override === 'h264_nvenc' || override === 'h264_qsv' || override === 'libx264') {
    return override;
  }
  if (cachedEncoderProbe && cachedEncoderProbe.ffmpegPath === ffmpegPath) {
    return cachedEncoderProbe.encoder;
  }

  let chosen: CastVideoEncoder = 'libx264';
  try {
    const list = spawnSync(ffmpegPath, ['-hide_banner', '-encoders'], {
      encoding: 'utf8',
      windowsHide: true,
      timeout: 3000,
    });
    const out = `${list.stdout ?? ''}\n${list.stderr ?? ''}`;
    const candidates: CastVideoEncoder[] = ['h264_amf', 'h264_nvenc', 'h264_qsv'];
    for (const enc of candidates) {
      if (!new RegExp(`\\b${enc}\\b`).test(out)) continue;
      const probe = spawnSync(
        ffmpegPath,
        [
          '-hide_banner',
          '-loglevel', 'error',
          '-f', 'lavfi',
          '-i', 'color=c=black:s=128x128:r=30',
          '-frames:v', '1',
          '-c:v', enc,
          '-pix_fmt', 'yuv420p',
          '-f', 'null',
          '-',
        ],
        { windowsHide: true, timeout: 4000 },
      );
      if (probe.status === 0) {
        chosen = enc;
        break;
      }
    }
  } catch {
    chosen = 'libx264';
  }

  cachedEncoderProbe = { ffmpegPath, encoder: chosen };
  return chosen;
}

interface ActiveCastSession {
  token: string;
  profile: CastProfile;
  monitor: number;
  audioEnabled: boolean;
  format: CastFormat;
  width: number;
  height: number;
  fps: number;
  startedAt: string;
  captureMode: 'ddagrab' | 'gdigrab' | 'synthetic';
  encoder: CastVideoEncoder;
  hlsDir: string | null;
  ffmpegProc: ChildProcess | null;
  audioProc: ChildProcess | null;
  usedAudioHelper: boolean;
  stderrTail: string;
  tsRemainder: Buffer;
  tsRingChunks: Buffer[];
  tsRingBytes: number;
  lastPatPacket: Buffer | null;
  lastPmtPacket: Buffer | null;
  pmtPid: number | null;
  tsClients: Set<http.ServerResponse>;
}

/**
 * Synchronized Windows screen + WASAPI loopback audio muxer for TV casting (Phase 1).
 *
 * Produces on-demand LAN-only streams from a single FFmpeg H.264 + AAC encode:
 * - HLS (`index.m3u8` + `.ts` segments) for Chromecast Default Media Receiver and browsers;
 * - Continuous MPEG-TS (`stream.ts`) for DLNA / UPnP MediaRenderers (e.g. Panasonic VIErA, Android TV Box).
 */
export class CastStreamMuxer extends EventEmitter {
  private readonly bind: Win32Bindings | null;
  private readonly getBaseUrl: () => string;
  private session: ActiveCastSession | null = null;
  private status: CastStreamStatus = 'idle';
  private lastDetail: string | null = null;

  constructor(deps: { bind: Win32Bindings | null; getBaseUrl: () => string }) {
    super();
    this.bind = deps.bind;
    this.getBaseUrl = deps.getBaseUrl;
  }

  public isRunning(): boolean {
    return this.session !== null && (this.status === 'starting' || this.status === 'running');
  }

  public getToken(): string | null {
    return this.session?.token ?? null;
  }

  public validateToken(candidate: string): boolean {
    const active = this.session?.token;
    if (!active || !candidate || active.length !== candidate.length) {
      return false;
    }
    try {
      return crypto.timingSafeEqual(Buffer.from(active, 'utf8'), Buffer.from(candidate, 'utf8'));
    } catch {
      return false;
    }
  }

  public getHlsDir(): string | null {
    return this.session?.hlsDir ?? null;
  }

  public hasHlsPlaylistReady(): boolean {
    const dir = this.session?.hlsDir;
    if (!dir) return false;
    try {
      const playlistPath = path.join(dir, 'index.m3u8');
      if (!fs.existsSync(playlistPath)) return false;
      const content = fs.readFileSync(playlistPath, 'utf8');
      return content.includes('.ts');
    } catch {
      return false;
    }
  }

  public snapshot(): CastStreamSnapshot {
    const s = this.session;
    if (!s) {
      return {
        status: this.status,
        profile: '720p30',
        monitor: 1,
        audioEnabled: true,
        format: 'both',
        width: 1280,
        height: 720,
        fps: 30,
        startedAt: null,
        activeTsClients: 0,
        hlsReady: false,
        urls: { hls: null, mpegts: null },
        detail: this.lastDetail,
      };
    }
    const base = this.getBaseUrl().replace(/\/+$/, '');
    const hlsUrl =
      s.format === 'hls' || s.format === 'both'
        ? `${base}/api/v1/cast/hls/${s.token}/index.m3u8`
        : null;
    const mpegtsUrl =
      s.format === 'mpegts' || s.format === 'both'
        ? `${base}/api/v1/cast/ts/${s.token}/stream.ts`
        : null;
    return {
      status: this.status,
      profile: s.profile,
      monitor: s.monitor,
      audioEnabled: s.audioEnabled,
      format: s.format,
      width: s.width,
      height: s.height,
      fps: s.fps,
      startedAt: s.startedAt,
      activeTsClients: s.tsClients.size,
      hlsReady: this.hasHlsPlaylistReady(),
      urls: { hls: hlsUrl, mpegts: mpegtsUrl },
      detail: this.lastDetail,
    };
  }

  private static resolveAudioHelperPath(): string {
    const byDir = path.resolve(__dirname, '..', '..', 'bin', 'nuvio-audio-capture.exe');
    if (fs.existsSync(byDir)) return byDir;
    return path.resolve(process.cwd(), 'bin', 'nuvio-audio-capture.exe');
  }

  public async start(opts: CastStartOptions = {}): Promise<CastStreamSnapshot> {
    if (this.session) {
      this.stop('replacing previous cast stream');
    }

    const spec = resolveCastProfile(opts.profile);
    const monitorIdx = typeof opts.monitor === 'number' && Number.isFinite(opts.monitor) && opts.monitor > 0
      ? Math.floor(opts.monitor)
      : 1;
    const format: CastFormat = opts.format ?? 'both';
    const drawMouse = Boolean(opts.drawMouse ?? false);

    if (this.bind) {
      try {
        attachToInteractiveDesktop(this.bind);
      } catch {
        // ignore if already attached
      }
    }

    const monitors = this.bind ? GdiCapture.listMonitors(this.bind) : [];
    const matchedMon = monitors.find((m) => m.index === monitorIdx) ?? monitors[0] ?? null;
    const hasMonitorRect = matchedMon !== null;
    const targetMon = matchedMon ?? {
      index: 1,
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      primary: true,
    };

    const ff = getFfmpegPath();
    let captureMode: 'ddagrab' | 'gdigrab' | 'synthetic' = opts.videoSource === 'synthetic' ? 'synthetic' : 'gdigrab';
    let ddaOutputIdx = 0;

    if (captureMode !== 'synthetic' && ff.supportsDdagrab) {
      const dda = await probeDdaOutputs();
      if (dda.supported && dda.outputs.length > 0) {
        const matched = dda.outputs[targetMon.index - 1] ?? dda.outputs[0];
        if (matched) {
          captureMode = 'ddagrab';
          ddaOutputIdx = matched.idx;
        }
      }
    }

    const token = crypto.randomBytes(24).toString('hex');
    let hlsDir: string | null = null;
    if (format === 'hls' || format === 'both') {
      hlsDir = path.join(os.tmpdir(), `nuvio-cast-${token.slice(0, 12)}`);
      fs.mkdirSync(hlsDir, { recursive: true });
    }

    const wantAudio = opts.audio !== false;
    const audioHelperPath = CastStreamMuxer.resolveAudioHelperPath();
    const canUseAudioHelper = wantAudio && process.platform === 'win32' && fs.existsSync(audioHelperPath);

    if (wantAudio && !canUseAudioHelper) {
      warn(`cast: audio helper not found at ${audioHelperPath}; falling back to silent AAC track`);
    }

    const encoder = detectCastVideoEncoder(ff.path);

    const args = this.buildFfmpegArgs({
      captureMode,
      encoder,
      ddaOutputIdx,
      hasMonitorRect,
      srcX: targetMon.x,
      srcY: targetMon.y,
      srcWidth: targetMon.width,
      srcHeight: targetMon.height,
      spec,
      format,
      hlsDir,
      useAudioPipe: canUseAudioHelper,
      drawMouse,
      supportsFpsMode: ff.supportsFpsMode,
    });

    const session: ActiveCastSession = {
      token,
      profile: spec.profile,
      monitor: targetMon.index,
      audioEnabled: canUseAudioHelper,
      format,
      width: spec.width,
      height: spec.height,
      fps: spec.fps,
      startedAt: new Date().toISOString(),
      captureMode,
      encoder,
      hlsDir,
      ffmpegProc: null,
      audioProc: null,
      usedAudioHelper: canUseAudioHelper,
      stderrTail: '',
      tsRemainder: Buffer.alloc(0),
      tsRingChunks: [],
      tsRingBytes: 0,
      lastPatPacket: null,
      lastPmtPacket: null,
      pmtPid: null,
      tsClients: new Set(),
    };

    this.session = session;
    this.status = 'starting';
    this.lastDetail = `${captureMode} ${encoder} ${spec.width}x${spec.height}@${spec.fps}fps format=${format} audio=${canUseAudioHelper ? 'wasapi' : 'silent'}`;
    this.emitStatus();

    const ffmpegProc = spawn(ff.path, args, {
      cwd: hlsDir ?? undefined,
      windowsHide: true,
      stdio: [canUseAudioHelper ? 'pipe' : 'ignore', format === 'hls' ? 'ignore' : 'pipe', 'pipe'],
    });
    session.ffmpegProc = ffmpegProc;

    if (canUseAudioHelper) {
      const audioProc = spawn(audioHelperPath, [], {
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
      session.audioProc = audioProc;

      audioProc.stdout?.on('data', (pcm: Buffer) => {
        if (this.session !== session) return;
        const stdin = ffmpegProc.stdin;
        if (stdin && !stdin.destroyed && stdin.writable) {
          try {
            stdin.write(pcm);
          } catch {
            // ignore EPIPE on shutdown
          }
        }
      });
      audioProc.on('error', (err) => {
        if (this.session !== session) return;
        warn(`cast: audio helper error: ${err.message}`);
      });
      audioProc.on('close', (code) => {
        if (this.session !== session) return;
        if (code !== 0 && code !== null) {
          warn(`cast: audio helper exited unexpectedly (code=${code})`);
        }
      });
    }

    ffmpegProc.stdin?.on('error', () => {
      // ignore EPIPE when FFmpeg exits
    });

    ffmpegProc.stdout?.on('data', (chunk: Buffer) => {
      if (this.session !== session) return;
      if (this.status === 'starting') {
        this.status = 'running';
        this.emitStatus();
      }
      this.ingestMpegTsChunk(session, chunk);
    });

    ffmpegProc.stderr?.on('data', (chunk: Buffer) => {
      if (this.session !== session) return;
      session.stderrTail = (session.stderrTail + chunk.toString('utf8')).slice(-600);
    });

    ffmpegProc.on('error', (err) => {
      if (this.session !== session) return;
      warn(`cast: ffmpeg spawn error: ${err.message}`);
      this.status = 'error';
      this.lastDetail = err.message;
      this.cleanupSession(session);
      this.session = null;
      this.emitStatus();
    });

    ffmpegProc.on('close', (code) => {
      if (this.session !== session) return;
      const detail = session.stderrTail.trim() || `ffmpeg exited (code=${code ?? '?'})`;
      warn(`cast: ffmpeg stopped unexpectedly: ${detail}`);
      this.status = 'error';
      this.lastDetail = detail;
      this.cleanupSession(session);
      this.session = null;
      this.emitStatus();
    });

    // For HLS-only mode (no stdout MPEG-TS), mark running as soon as FFmpeg stays alive briefly or playlist appears.
    if (format === 'hls') {
      const checkTimer = setTimeout(() => {
        if (this.session === session && this.status === 'starting' && session.ffmpegProc && session.ffmpegProc.exitCode === null) {
          this.status = 'running';
          this.emitStatus();
        }
      }, 800);
      checkTimer.unref?.();
    }

    info(`cast: started muxer (${this.lastDetail})`);
    return this.snapshot();
  }

  public stop(reason = 'requested'): void {
    const s = this.session;
    this.session = null;
    this.status = 'idle';
    this.lastDetail = reason;
    if (s) {
      info(`cast: stopping muxer (${reason})`);
      this.cleanupSession(s);
    }
    this.emitStatus();
  }

  /** Attaches an HTTP response to the live MPEG-TS broadcast stream. */
  public attachMpegTsClient(res: http.ServerResponse): boolean {
    const s = this.session;
    if (!s || (s.format !== 'mpegts' && s.format !== 'both')) {
      return false;
    }
    if (s.tsClients.size >= MAX_TS_CLIENTS) {
      return false;
    }
    s.tsClients.add(res);

    // Flush recent TS packets so DLNA renderers lock onto PAT/PMT/IDR quickly.
    for (const buffered of s.tsRingChunks) {
      if (res.writableEnded || res.destroyed) break;
      try {
        res.write(buffered);
      } catch {
        break;
      }
    }

    const detach = () => {
      s.tsClients.delete(res);
    };
    res.once('close', detach);
    res.once('error', detach);
    res.once('finish', detach);
    return true;
  }

  /** Waits up to timeoutMs for the HLS playlist to have at least one segment ready. */
  public async waitForHlsReady(timeoutMs = 6000): Promise<boolean> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
      if (!this.session) return false;
      if (this.hasHlsPlaylistReady()) return true;
      await new Promise((r) => setTimeout(r, 150));
    }
    return this.hasHlsPlaylistReady();
  }

  private ingestMpegTsChunk(session: ActiveCastSession, chunk: Buffer): void {
    const data = session.tsRemainder.length > 0 ? Buffer.concat([session.tsRemainder, chunk]) : chunk;

    // Align to 188-byte MPEG-TS packet boundaries starting with 0x47 sync byte.
    let start = 0;
    while (start < data.length && data[start] !== TS_SYNC_BYTE) {
      start += 1;
    }
    const usableLen = Math.floor((data.length - start) / TS_PACKET_SIZE) * TS_PACKET_SIZE;
    if (usableLen <= 0) {
      session.tsRemainder = start < data.length ? Buffer.from(data.subarray(start)) : Buffer.alloc(0);
      return;
    }

    const aligned = Buffer.from(data.subarray(start, start + usableLen));
    const tailOffset = start + usableLen;
    session.tsRemainder = tailOffset < data.length ? Buffer.from(data.subarray(tailOffset)) : Buffer.alloc(0);

    // Keep live-edge GOP ring buffer anchored on PAT + PMT + latest IDR keyframe (RAI=1)
    // so DLNA TVs lock immediately without inheriting stale prebuffer latency.
    let latestKeyframeOffset = -1;
    for (let i = 0; i + TS_PACKET_SIZE <= aligned.length; i += TS_PACKET_SIZE) {
      if (aligned[i] !== TS_SYNC_BYTE) continue;
      const pid = ((aligned[i + 1] & 0x1f) << 8) | aligned[i + 2];
      const pusi = (aligned[i + 1] & 0x40) !== 0;
      const afc = (aligned[i + 3] >> 4) & 0x03;

      if (pid === 0x0000) {
        session.lastPatPacket = Buffer.from(aligned.subarray(i, i + TS_PACKET_SIZE));
        if (pusi && (afc === 1 || afc === 3)) {
          const payloadStart = afc === 3 ? i + 5 + aligned[i + 4] : i + 4;
          const pointer = payloadStart < i + TS_PACKET_SIZE ? aligned[payloadStart] : 0;
          const secStart = payloadStart + 1 + pointer;
          if (secStart + 12 <= i + TS_PACKET_SIZE && aligned[secStart] === 0x00) {
            const pmtCandidate = ((aligned[secStart + 10] & 0x1f) << 8) | aligned[secStart + 11];
            if (pmtCandidate > 0 && pmtCandidate < 0x1fff) {
              session.pmtPid = pmtCandidate;
            }
          }
        }
      } else if (session.pmtPid !== null && pid === session.pmtPid) {
        session.lastPmtPacket = Buffer.from(aligned.subarray(i, i + TS_PACKET_SIZE));
      } else if ((afc === 2 || afc === 3) && aligned[i + 4] > 0 && (aligned[i + 5] & 0x40) !== 0) {
        // Random Access Indicator (RAI=1) marks an IDR keyframe start
        latestKeyframeOffset = i;
      }
    }

    if (latestKeyframeOffset >= 0) {
      const freshChunks: Buffer[] = [];
      let freshBytes = 0;
      if (session.lastPatPacket) {
        freshChunks.push(session.lastPatPacket);
        freshBytes += session.lastPatPacket.length;
      }
      if (session.lastPmtPacket) {
        freshChunks.push(session.lastPmtPacket);
        freshBytes += session.lastPmtPacket.length;
      }
      const fromKeyframe = Buffer.from(aligned.subarray(latestKeyframeOffset));
      freshChunks.push(fromKeyframe);
      freshBytes += fromKeyframe.length;
      session.tsRingChunks = freshChunks;
      session.tsRingBytes = freshBytes;
    } else {
      session.tsRingChunks.push(aligned);
      session.tsRingBytes += aligned.length;
    }

    while (session.tsRingBytes > MAX_TS_PREBUFFER_BYTES && session.tsRingChunks.length > 1) {
      const removed = session.tsRingChunks.shift();
      if (removed) session.tsRingBytes -= removed.length;
    }

    for (const client of session.tsClients) {
      if (client.writableEnded || client.destroyed) {
        session.tsClients.delete(client);
        continue;
      }
      if (client.writableLength > MAX_TS_CLIENT_BACKLOG_BYTES) {
        warn('cast: dropping slow MPEG-TS client (backlog exceeded)');
        session.tsClients.delete(client);
        try {
          client.destroy();
        } catch {
          // ignore
        }
        continue;
      }
      try {
        client.write(aligned);
      } catch {
        session.tsClients.delete(client);
      }
    }
  }

  private buildFfmpegArgs(params: {
    captureMode: 'ddagrab' | 'gdigrab' | 'synthetic';
    encoder: CastVideoEncoder;
    ddaOutputIdx: number;
    hasMonitorRect: boolean;
    srcX: number;
    srcY: number;
    srcWidth: number;
    srcHeight: number;
    spec: ReturnType<typeof resolveCastProfile>;
    format: CastFormat;
    hlsDir: string | null;
    useAudioPipe: boolean;
    drawMouse: boolean;
    supportsFpsMode: boolean;
  }): string[] {
    const { spec } = params;
    const sw = Math.max(2, spec.width - (spec.width % 2));
    const sh = Math.max(2, spec.height - (spec.height % 2));
    // 1-second GOP for live MPEG-TS (DLNA) lowers TV buffering while staying safe for hardware decoders;
    // keep 2-second GOP aligned with hls_time=2 for HLS.
    const gop = params.format === 'mpegts' ? spec.fps : spec.fps * 2;

    const args: string[] = [
      '-hide_banner',
      '-loglevel', 'warning',
    ];

    // Input 0: Video (Windows screen capture or synthetic diagnostic pattern)
    if (params.captureMode === 'synthetic') {
      args.push(
        '-re',
        '-f', 'lavfi',
        '-i', `testsrc2=size=${sw}x${sh}:rate=${spec.fps}`,
      );
    } else if (params.captureMode === 'ddagrab') {
      args.push(
        '-thread_queue_size', '512',
        '-f', 'lavfi',
        '-i', `ddagrab=output_idx=${params.ddaOutputIdx}:framerate=${spec.fps}:draw_mouse=${params.drawMouse ? 1 : 0}:dup_frames=1:allow_fallback=1`,
      );
    } else {
      args.push(
        '-thread_queue_size', '512',
        '-f', 'gdigrab',
        '-draw_mouse', params.drawMouse ? '1' : '0',
        '-framerate', String(spec.fps),
      );
      if (params.hasMonitorRect && params.srcWidth > 0 && params.srcHeight > 0) {
        args.push(
          '-offset_x', String(params.srcX),
          '-offset_y', String(params.srcY),
          '-video_size', `${params.srcWidth}x${params.srcHeight}`,
        );
      }
      args.push('-i', 'desktop');
    }

    // Input 1: Audio (WASAPI loopback 24kHz s16le stereo on pipe:0, or silent anullsrc)
    if (params.useAudioPipe) {
      args.push(
        '-thread_queue_size', '1024',
        '-f', 's16le',
        '-ar', '24000',
        '-ac', '2',
        '-i', 'pipe:0',
      );
    } else {
      args.push(
        '-f', 'lavfi',
        '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000',
      );
    }

    const vfChain = params.captureMode === 'ddagrab'
      ? `hwdownload,format=bgra,scale=${sw}:${sh}:flags=fast_bilinear,setsar=1:1,format=yuv420p`
      : params.captureMode === 'synthetic'
        ? 'setsar=1:1,format=yuv420p'
        : `scale=${sw}:${sh}:flags=fast_bilinear,setsar=1:1,format=yuv420p`;

    args.push(
      '-map', '0:v:0',
      '-map', '1:a:0',
      '-vf', vfChain,
      ...(params.supportsFpsMode ? ['-fps_mode', 'cfr'] : ['-vsync', 'cfr']),
      '-r', String(spec.fps),
    );

    if (params.encoder === 'h264_amf') {
      args.push(
        '-c:v', 'h264_amf',
        '-usage', 'transcoding',
        '-quality', 'speed',
        '-profile:v', 'main',
        '-level', '4.0',
        '-pix_fmt', 'yuv420p',
        '-g', String(gop),
        '-bf', '0',
        '-forced_idr', 'true',
        '-header_spacing', String(gop),
        '-rc', 'cbr',
        '-b:v', `${spec.videoBitrateKbps}k`,
        '-maxrate', `${spec.videoBitrateKbps}k`,
        '-bufsize', `${Math.max(1500, Math.round(spec.videoBitrateKbps * 0.5))}k`,
      );
    } else if (params.encoder === 'h264_nvenc') {
      args.push(
        '-c:v', 'h264_nvenc',
        '-preset', 'p1',
        '-tune', 'ull',
        '-profile:v', 'main',
        '-level', '4.0',
        '-pix_fmt', 'yuv420p',
        '-g', String(gop),
        '-bf', '0',
        '-forced-idr', '1',
        '-rc', 'cbr',
        '-b:v', `${spec.videoBitrateKbps}k`,
        '-maxrate', `${spec.videoBitrateKbps}k`,
        '-bufsize', `${Math.max(1500, Math.round(spec.videoBitrateKbps * 0.5))}k`,
      );
    } else if (params.encoder === 'h264_qsv') {
      args.push(
        '-c:v', 'h264_qsv',
        '-preset', 'veryfast',
        '-low_power', '1',
        '-profile:v', 'main',
        '-level', '4.0',
        '-pix_fmt', 'yuv420p',
        '-g', String(gop),
        '-bf', '0',
        '-b:v', `${spec.videoBitrateKbps}k`,
        '-maxrate', `${spec.maxRateKbps}k`,
        '-bufsize', `${spec.bufSizeKbps}k`,
      );
    } else {
      args.push(
        '-c:v', 'libx264',
        '-preset', spec.preset,
        '-tune', 'zerolatency',
        '-profile:v', 'main',
        '-level', '4.0',
        '-pix_fmt', 'yuv420p',
        '-g', String(gop),
        '-keyint_min', String(gop),
        '-sc_threshold', '0',
        '-bf', '0',
        '-b:v', `${spec.videoBitrateKbps}k`,
        '-maxrate', `${spec.maxRateKbps}k`,
        '-bufsize', `${spec.bufSizeKbps}k`,
      );
    }

    if (params.useAudioPipe) {
      args.push('-af', 'aresample=async=1000:min_hard_comp=0.100:first_pts=0');
    }

    args.push(
      '-c:a', 'aac',
      '-b:a', `${spec.audioBitrateKbps}k`,
      '-ar', '48000',
      '-ac', '2',
    );

    if (params.format === 'mpegts') {
      args.push(
        '-f', 'mpegts',
        '-mpegts_flags', '+resend_headers+pat_pmt_at_frames',
        '-muxdelay', '0',
        '-muxpreload', '0',
        '-flush_packets', '1',
        'pipe:1',
      );
    } else if (params.format === 'hls' && params.hlsDir) {
      args.push(
        '-f', 'hls',
        '-hls_time', '2',
        '-hls_list_size', '5',
        '-hls_flags', 'delete_segments+independent_segments+omit_endlist',
        '-hls_segment_filename', 'seg_%05d.ts',
        'index.m3u8',
      );
    } else if (params.format === 'both' && params.hlsDir) {
      // Single H.264 + AAC encode fanned out to both MPEG-TS (stdout) and HLS (cwd = hlsDir) via tee muxer.
      // Relative filenames in cwd avoid Windows drive-letter colon escaping inside tee slave options.
      const teeTarget =
        '[f=mpegts:mpegts_flags=+resend_headers+pat_pmt_at_frames]pipe\\:1|' +
        '[f=hls:hls_time=2:hls_list_size=5:hls_flags=delete_segments+independent_segments+omit_endlist:hls_segment_filename=seg_%05d.ts]index.m3u8';
      args.push(
        '-f', 'tee',
        teeTarget,
      );
    }

    return args;
  }

  private cleanupSession(s: ActiveCastSession): void {
    for (const client of s.tsClients) {
      try {
        client.end();
      } catch {
        // ignore
      }
    }
    s.tsClients.clear();
    s.tsRingChunks = [];
    s.tsRingBytes = 0;

    if (s.audioProc) {
      try {
        s.audioProc.kill();
      } catch {
        // ignore
      }
      s.audioProc = null;
    }

    if (s.ffmpegProc) {
      try {
        s.ffmpegProc.stdin?.end();
      } catch {
        // ignore
      }
      try {
        s.ffmpegProc.kill();
      } catch {
        // ignore
      }
      s.ffmpegProc = null;
    }

    if (s.usedAudioHelper) {
      const helper = CastStreamMuxer.resolveAudioHelperPath();
      if (fs.existsSync(helper)) {
        try {
          const unmuter = spawn(helper, ['--unmute'], {
            stdio: 'ignore',
            windowsHide: true,
          });
          unmuter.unref();
        } catch {
          // ignore
        }
      }
    }

    if (s.hlsDir) {
      const dirToRemove = s.hlsDir;
      s.hlsDir = null;
      // Delay slightly so FFmpeg releases file handles on Windows before rmdir.
      const removeTimer = setTimeout(() => {
        try {
          fs.rmSync(dirToRemove, { recursive: true, force: true });
        } catch {
          // ignore
        }
      }, 300);
      removeTimer.unref?.();
    }
  }

  private emitStatus(): void {
    this.emit('status', this.snapshot());
  }
}
