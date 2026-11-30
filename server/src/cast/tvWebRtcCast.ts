import { spawn, type ChildProcess } from 'node:child_process';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as ndc from 'node-datachannel';
import { info, warn } from '../logger';
import { GdiCapture } from '../screen/capture';
import { getFfmpegPath, probeDdaOutputs } from '../screen/encoder';
import { H264AccessUnit, H264AccessUnitParser } from '../screen/h264FrameParser';
import { pickH264OfferCodec, pickPlayoutDelayExtId } from '../screen/webrtc';
import { attachToInteractiveDesktop, type Win32Bindings } from '../injection/win32';
import { type CastVideoEncoder, detectCastVideoEncoder } from './castMuxer';
import { type CastProfile, resolveCastProfile } from './types';

export interface TvWebRtcStartParams {
  offerSdp: string;
  profile: CastProfile;
  monitor: number;
  audio: boolean;
  bind: Win32Bindings | null;
  videoSource?: 'screen' | 'synthetic';
  onDisconnected?: (state: string) => void;
}

export interface OpusOfferCodec {
  mid: string;
  payloadType: number;
}

/** Extracts the Opus/48000/2 payloadType and mid from an offer SDP `m=audio` section. */
export function pickOpusOfferCodec(offerSdp: string): OpusOfferCodec | null {
  const audioMatch = /m=audio[^\r\n]*([\s\S]*?)(?=\r?\nm=|$)/.exec(offerSdp);
  if (!audioMatch) return null;
  const section = audioMatch[0];
  const midMatch = /a=mid:([^\r\n]+)/.exec(section);
  const mid = midMatch ? midMatch[1].trim() : '1';
  const ptMatch = /a=rtpmap:(\d+)\s+opus\/48000(?:\/2)?/i.exec(section);
  if (!ptMatch) return null;
  return { mid, payloadType: Number(ptMatch[1]) };
}

/**
 * Extracts raw Opus packets from an Ogg/Opus stream (`ffmpeg -c:a libopus -f ogg -page_duration 20000`).
 * Skips the initial `OpusHead` and `OpusTags` header packets.
 */
export class OggOpusPacketExtractor {
  private buf: Buffer = Buffer.alloc(0);
  private pendingPacket: Buffer[] = [];
  private readonly onPacket: (packet: Buffer) => void;

  constructor(onPacket: (packet: Buffer) => void) {
    this.onPacket = onPacket;
  }

  public push(chunk: Buffer): void {
    this.buf = this.buf.length > 0 ? Buffer.concat([this.buf, chunk]) : chunk;

    while (this.buf.length >= 27) {
      // Find OggS capture pattern (0x4f 0x67 0x67 0x53)
      const magicIdx = this.buf.indexOf('OggS', 0, 'ascii');
      if (magicIdx < 0) {
        this.buf = Buffer.alloc(0);
        return;
      }
      if (magicIdx > 0) {
        this.buf = this.buf.subarray(magicIdx);
      }
      if (this.buf.length < 27) return;

      const pageSegments = this.buf[26];
      const headerSize = 27 + pageSegments;
      if (this.buf.length < headerSize) return;

      let bodySize = 0;
      for (let i = 0; i < pageSegments; i += 1) {
        bodySize += this.buf[27 + i];
      }
      const pageSize = headerSize + bodySize;
      if (this.buf.length < pageSize) return;

      let dataOffset = headerSize;
      for (let i = 0; i < pageSegments; i += 1) {
        const segLen = this.buf[27 + i];
        if (segLen > 0) {
          this.pendingPacket.push(Buffer.from(this.buf.subarray(dataOffset, dataOffset + segLen)));
          dataOffset += segLen;
        }
        // Lacing value < 255 terminates the current packet
        if (segLen < 255) {
          if (this.pendingPacket.length > 0) {
            const pkt =
              this.pendingPacket.length === 1
                ? this.pendingPacket[0]
                : Buffer.concat(this.pendingPacket);
            this.pendingPacket = [];
            if (!isOpusHeaderPacket(pkt)) {
              this.onPacket(pkt);
            }
          }
        }
      }

      this.buf = this.buf.subarray(pageSize);
    }
  }
}

function isOpusHeaderPacket(pkt: Buffer): boolean {
  if (pkt.length < 8) return false;
  const tag = pkt.subarray(0, 8).toString('ascii');
  return tag === 'OpusHead' || tag === 'OpusTags';
}

function pickSsrc(seed: string): number {
  const h = crypto.createHash('sha1').update(seed).digest();
  return (h.readUInt32BE(0) || 0x22446688) >>> 0;
}

function waitForGatheringFast(pc: ndc.PeerConnection, timeoutMs: number): Promise<void> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve();
    };
    const timer = setTimeout(finish, timeoutMs);
    if (pc.gatheringState() === 'complete') {
      finish();
      return;
    }
    pc.onGatheringStateChange((st) => {
      if (st === 'complete') finish();
    });
    pc.onLocalCandidate(() => {
      setTimeout(finish, 40);
    });
  });
}

function resolveAudioHelperPath(): string {
  const byDir = path.resolve(__dirname, '..', '..', 'bin', 'nuvio-audio-capture.exe');
  if (fs.existsSync(byDir)) return byDir;
  return path.resolve(process.cwd(), 'bin', 'nuvio-audio-capture.exe');
}

/**
 * Ultra-low-latency WebRTC session for the LAN `/tv` Web Receiver (Smart TV / Android TV Box browsers).
 * Streams H.264 video (GPU hardware encoded when available) + Opus 20ms WASAPI loopback audio directly over LAN UDP.
 */
export class TvWebRtcCastSession {
  public readonly answerSdp: string;
  public readonly hasAudio: boolean;
  public readonly encoder: CastVideoEncoder;

  private pc: ndc.PeerConnection;
  private videoTrack: ndc.Track;
  private videoCfg: ndc.RtpPacketizationConfig;
  private audioTrack: ndc.Track | null;
  private audioCfg: ndc.RtpPacketizationConfig | null;
  private readonly videoBaseRtpTs: number;
  private readonly startPerfMs: number;
  private lastSentVideoRtpTs = -1;
  private readonly h264Parser: H264AccessUnitParser;
  private readonly opusExtractor: OggOpusPacketExtractor | null;
  private lastKeyFrameAu: Buffer | null = null;
  private videoProc: ChildProcess | null = null;
  private audioFfmpegProc: ChildProcess | null = null;
  private audioHelperProc: ChildProcess | null = null;
  private usedAudioHelper = false;
  private closed = false;

  public static async create(params: TvWebRtcStartParams): Promise<TvWebRtcCastSession> {
    if (!params.offerSdp || !params.offerSdp.includes('m=video')) {
      throw new Error('Offer SDP missing m=video section');
    }

    const spec = resolveCastProfile(params.profile);
    const id = `tv-webrtc-${crypto.randomBytes(4).toString('hex')}`;
    const pc = new ndc.PeerConnection(id, {
      iceServers: [], // LAN-only direct host candidates
    });

    let videoTrack: ndc.Track | null = null;
    let audioTrack: ndc.Track | null = null;
    let audioCfg: ndc.RtpPacketizationConfig | null = null;

    try {
      const videoMidMatch = /m=video[\s\S]*?a=mid:([^\r\n]+)/.exec(params.offerSdp);
      const videoMid = videoMidMatch ? videoMidMatch[1].trim() : '0';
      const h264Codec = pickH264OfferCodec(params.offerSdp);
      const playoutDelayId = pickPlayoutDelayExtId(params.offerSdp);

      const video = new ndc.Video(videoMid, 'SendOnly');
      video.addH264Codec(h264Codec.payloadType, h264Codec.fmtp);
      if (playoutDelayId !== null) {
        video.parseSdpLine(`a=extmap:${playoutDelayId} http://www.webrtc.org/experiments/rtp-hdrext/playout-delay`);
      }
      videoTrack = pc.addTrack(video);

      const videoCfg = new ndc.RtpPacketizationConfig(
        pickSsrc(`${id}-v`),
        'nuvio-tv-video',
        h264Codec.payloadType,
        90000,
      );
      if (playoutDelayId !== null) {
        videoCfg.playoutDelayId = playoutDelayId;
        videoCfg.playoutDelayMin = 0;
        videoCfg.playoutDelayMax = 0;
      }
      const h264Packetizer = new ndc.H264RtpPacketizer('StartSequence', videoCfg, 1180);
      const videoSr = new ndc.RtcpSrReporter(videoCfg);
      const videoNack = new ndc.RtcpNackResponder(512);
      h264Packetizer.addToChain(videoSr);
      videoSr.addToChain(videoNack);
      videoTrack.setMediaHandler(h264Packetizer);

      const opusCodec = params.audio ? pickOpusOfferCodec(params.offerSdp) : null;
      const canUseAudioHelper =
        Boolean(opusCodec) &&
        ((params.videoSource === 'synthetic') || (process.platform === 'win32' && fs.existsSync(resolveAudioHelperPath())));

      if (opusCodec && canUseAudioHelper) {
        const audio = new ndc.Audio(opusCodec.mid, 'SendOnly');
        audio.addOpusCodec(opusCodec.payloadType);
        audioTrack = pc.addTrack(audio);
        audioCfg = new ndc.RtpPacketizationConfig(
          pickSsrc(`${id}-a`),
          'nuvio-tv-audio',
          opusCodec.payloadType,
          48000,
        );
        const audioPkt = new ndc.RtpPacketizer(audioCfg);
        const audioSr = new ndc.RtcpSrReporter(audioCfg);
        audioPkt.addToChain(audioSr);
        audioTrack.setMediaHandler(audioPkt);
      }

      let sessionRef: TvWebRtcCastSession | null = null;
      videoTrack.onOpen(() => {
        info(`cast-webrtc: video track open (pt=${h264Codec.payloadType}, playoutDelay=${playoutDelayId ?? 'none'})`);
        sessionRef?.flushCachedKeyFrame();
      });
      videoTrack.onError((msg: string) => warn(`cast-webrtc: video track error: ${msg}`));
      audioTrack?.onOpen(() => {
        info(`cast-webrtc: audio track open (opus pt=${opusCodec?.payloadType})`);
      });
      audioTrack?.onError((msg: string) => warn(`cast-webrtc: audio track error: ${msg}`));

      pc.onStateChange((st) => {
        info(`cast-webrtc: pc state ${st}`);
        if (st === 'failed' || st === 'disconnected' || st === 'closed') {
          params.onDisconnected?.(st);
        }
      });

      pc.setRemoteDescription(params.offerSdp, 'offer');
      await waitForGatheringFast(pc, 450);

      const answer = pc.localDescription();
      if (!answer || !answer.sdp) {
        throw new Error('WebRTC negotiation failed (empty localDescription)');
      }

      const ff = getFfmpegPath();
      const encoder = detectCastVideoEncoder(ff.path);

      const session = new TvWebRtcCastSession({
        pc,
        videoTrack,
        videoCfg,
        audioTrack,
        audioCfg,
        answerSdp: answer.sdp,
        encoder,
      });
      sessionRef = session;

      await session.startPipelines({
        ff,
        spec,
        monitorIdx: params.monitor,
        bind: params.bind,
        videoSource: params.videoSource,
        enableAudio: Boolean(audioTrack),
      });

      return session;
    } catch (err) {
      try { videoTrack?.close(); } catch { /* ignore */ }
      try { audioTrack?.close(); } catch { /* ignore */ }
      try { pc.close(); } catch { /* ignore */ }
      throw err;
    }
  }

  private constructor(deps: {
    pc: ndc.PeerConnection;
    videoTrack: ndc.Track;
    videoCfg: ndc.RtpPacketizationConfig;
    audioTrack: ndc.Track | null;
    audioCfg: ndc.RtpPacketizationConfig | null;
    answerSdp: string;
    encoder: CastVideoEncoder;
  }) {
    this.pc = deps.pc;
    this.videoTrack = deps.videoTrack;
    this.videoCfg = deps.videoCfg;
    this.audioTrack = deps.audioTrack;
    this.audioCfg = deps.audioCfg;
    this.answerSdp = deps.answerSdp;
    this.encoder = deps.encoder;
    this.hasAudio = deps.audioTrack !== null;
    this.videoBaseRtpTs = (deps.videoCfg.timestamp ?? 0) >>> 0;
    this.startPerfMs = performance.now();
    this.h264Parser = new H264AccessUnitParser((au) => this.handleVideoAccessUnit(au));
    this.opusExtractor = deps.audioTrack ? new OggOpusPacketExtractor((pkt) => this.handleOpusPacket(pkt)) : null;
  }

  private async startPipelines(opts: {
    ff: ReturnType<typeof getFfmpegPath>;
    spec: ReturnType<typeof resolveCastProfile>;
    monitorIdx: number;
    bind: Win32Bindings | null;
    videoSource?: 'screen' | 'synthetic';
    enableAudio: boolean;
  }): Promise<void> {
    const { ff, spec } = opts;
    if (opts.bind) {
      try {
        attachToInteractiveDesktop(opts.bind);
      } catch {
        // ignore if already attached
      }
    }

    const monitors = opts.bind ? GdiCapture.listMonitors(opts.bind) : [];
    const matchedMon = monitors.find((m) => m.index === opts.monitorIdx) ?? monitors[0] ?? null;
    const targetMon = matchedMon ?? { index: 1, x: 0, y: 0, width: 0, height: 0, primary: true };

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

    const sw = Math.max(2, spec.width - (spec.width % 2));
    const sh = Math.max(2, spec.height - (spec.height % 2));
    const gop = spec.fps;

    const videoArgs: string[] = ['-hide_banner', '-loglevel', 'error'];
    if (captureMode === 'synthetic') {
      videoArgs.push('-re', '-f', 'lavfi', '-i', `testsrc2=size=${sw}x${sh}:rate=${spec.fps}`);
    } else if (captureMode === 'ddagrab') {
      videoArgs.push(
        '-f', 'lavfi',
        '-i', `ddagrab=output_idx=${ddaOutputIdx}:framerate=${spec.fps}:draw_mouse=1:dup_frames=1:allow_fallback=1`,
      );
    } else {
      videoArgs.push('-f', 'gdigrab', '-draw_mouse', '1', '-framerate', String(spec.fps));
      if (matchedMon && targetMon.width > 0 && targetMon.height > 0) {
        videoArgs.push(
          '-offset_x', String(targetMon.x),
          '-offset_y', String(targetMon.y),
          '-video_size', `${targetMon.width}x${targetMon.height}`,
        );
      }
      videoArgs.push('-i', 'desktop');
    }

    const vfChain =
      captureMode === 'ddagrab'
        ? `hwdownload,format=bgra,scale=${sw}:${sh}:flags=fast_bilinear,setsar=1:1,format=yuv420p`
        : captureMode === 'synthetic'
          ? 'setsar=1:1,format=yuv420p'
          : `scale=${sw}:${sh}:flags=fast_bilinear,setsar=1:1,format=yuv420p`;

    videoArgs.push(
      '-vf', vfChain,
      ...(ff.supportsFpsMode ? ['-fps_mode', 'passthrough'] : ['-vsync', '0']),
    );

    if (this.encoder === 'h264_amf') {
      videoArgs.push(
        '-c:v', 'h264_amf',
        '-usage', 'transcoding',
        '-quality', 'speed',
        '-profile:v', 'constrained_baseline',
        '-level', '4.0',
        '-pix_fmt', 'yuv420p',
        '-g', String(gop),
        '-bf', '0',
        '-forced_idr', 'true',
        '-header_spacing', String(gop),
        '-rc', 'cbr',
        '-b:v', `${spec.videoBitrateKbps}k`,
        '-maxrate', `${spec.videoBitrateKbps}k`,
        '-bufsize', `${Math.max(1200, Math.round(spec.videoBitrateKbps * 0.4))}k`,
      );
    } else if (this.encoder === 'h264_nvenc') {
      videoArgs.push(
        '-c:v', 'h264_nvenc',
        '-preset', 'p1',
        '-tune', 'ull',
        '-profile:v', 'baseline',
        '-level', '4.0',
        '-pix_fmt', 'yuv420p',
        '-g', String(gop),
        '-bf', '0',
        '-forced-idr', '1',
        '-rc', 'cbr',
        '-b:v', `${spec.videoBitrateKbps}k`,
        '-maxrate', `${spec.videoBitrateKbps}k`,
        '-bufsize', `${Math.max(1200, Math.round(spec.videoBitrateKbps * 0.4))}k`,
      );
    } else if (this.encoder === 'h264_qsv') {
      videoArgs.push(
        '-c:v', 'h264_qsv',
        '-preset', 'veryfast',
        '-low_power', '1',
        '-profile:v', 'baseline',
        '-level', '4.0',
        '-pix_fmt', 'yuv420p',
        '-g', String(gop),
        '-bf', '0',
        '-b:v', `${spec.videoBitrateKbps}k`,
        '-maxrate', `${spec.maxRateKbps}k`,
        '-bufsize', `${spec.bufSizeKbps}k`,
      );
    } else {
      videoArgs.push(
        '-c:v', 'libx264',
        '-preset', 'ultrafast',
        '-tune', 'zerolatency',
        '-profile:v', 'baseline',
        '-level', '3.1',
        '-pix_fmt', 'yuv420p',
        '-x264-params', 'repeat-headers=1:annexb=1',
        '-g', String(gop),
        '-keyint_min', String(Math.max(10, Math.floor(gop / 2))),
        '-bf', '0',
        '-b:v', `${spec.videoBitrateKbps}k`,
        '-maxrate', `${spec.maxRateKbps}k`,
        '-bufsize', `${spec.bufSizeKbps}k`,
      );
    }

    videoArgs.push('-f', 'h264', 'pipe:1');

    const videoProc = spawn(ff.path, videoArgs, {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    this.videoProc = videoProc;
    videoProc.stdout?.on('data', (chunk: Buffer) => {
      if (!this.closed) this.h264Parser.push(chunk);
    });
    videoProc.stderr?.on('data', (d: Buffer) => {
      const msg = d.toString('utf8').trim();
      if (msg) warn(`cast-webrtc video stderr: ${msg.slice(0, 240)}`);
    });

    if (opts.enableAudio && this.opusExtractor) {
      const syntheticAudio = opts.videoSource === 'synthetic';
      const audioArgs = syntheticAudio
        ? [
            '-hide_banner', '-loglevel', 'error',
            '-re', '-f', 'lavfi', '-i', 'anullsrc=r=24000:cl=stereo',
            '-c:a', 'libopus', '-b:a', '128k', '-ar', '48000', '-ac', '2',
            '-frame_duration', '20', '-application', 'lowdelay',
            '-f', 'ogg', '-page_duration', '20000', '-flush_packets', '1',
            'pipe:1',
          ]
        : [
            '-hide_banner', '-loglevel', 'error',
            '-f', 's16le', '-ar', '24000', '-ac', '2', '-i', 'pipe:0',
            '-c:a', 'libopus', '-b:a', '128k', '-ar', '48000', '-ac', '2',
            '-frame_duration', '20', '-application', 'lowdelay',
            '-f', 'ogg', '-page_duration', '20000', '-flush_packets', '1',
            'pipe:1',
          ];

      const audioFf = spawn(ff.path, audioArgs, {
        windowsHide: true,
        stdio: [syntheticAudio ? 'ignore' : 'pipe', 'pipe', 'pipe'],
      });
      this.audioFfmpegProc = audioFf;
      audioFf.stdout?.on('data', (chunk: Buffer) => {
        if (!this.closed) this.opusExtractor?.push(chunk);
      });
      audioFf.stdin?.on('error', () => {
        // ignore EPIPE on shutdown
      });

      if (!syntheticAudio) {
        const helperPath = resolveAudioHelperPath();
        if (fs.existsSync(helperPath)) {
          const helper = spawn(helperPath, [], {
            windowsHide: true,
            stdio: ['ignore', 'pipe', 'pipe'],
          });
          this.audioHelperProc = helper;
          this.usedAudioHelper = true;
          helper.stdout?.on('data', (pcm: Buffer) => {
            if (this.closed) return;
            if (audioFf.stdin && !audioFf.stdin.destroyed && audioFf.stdin.writable) {
              try {
                audioFf.stdin.write(pcm);
              } catch {
                // ignore
              }
            }
          });
        }
      }
    }

    info(
      `cast-webrtc: started (${captureMode} ${this.encoder} ${sw}x${sh}@${spec.fps}fps audio=${opts.enableAudio ? 'opus' : 'off'})`,
    );
  }

  private handleVideoAccessUnit(au: H264AccessUnit): void {
    if (this.closed) return;
    if (au.isKeyFrame) {
      this.lastKeyFrameAu = au.auBuffer;
    }
    if (!this.videoTrack.isOpen()) return;
    const elapsedTicks = Math.floor((performance.now() - this.startPerfMs) * 90);
    let rtpTs = (this.videoBaseRtpTs + elapsedTicks) >>> 0;
    if (rtpTs === this.lastSentVideoRtpTs) {
      rtpTs = (rtpTs + 1) >>> 0;
    }
    this.lastSentVideoRtpTs = rtpTs;
    try {
      this.videoCfg.timestamp = rtpTs;
      this.videoTrack.sendMessageBinary(au.auBuffer);
    } catch {
      // ignore transient send error during teardown
    }
  }

  private flushCachedKeyFrame(): void {
    if (this.closed || !this.lastKeyFrameAu || !this.videoTrack.isOpen()) return;
    try {
      const elapsedTicks = Math.floor((performance.now() - this.startPerfMs) * 90);
      this.videoCfg.timestamp = (this.videoBaseRtpTs + elapsedTicks) >>> 0;
      this.videoTrack.sendMessageBinary(this.lastKeyFrameAu);
    } catch {
      // ignore
    }
  }

  private handleOpusPacket(pkt: Buffer): void {
    if (this.closed || !this.audioTrack || !this.audioCfg || !this.audioTrack.isOpen()) return;
    try {
      // Each Opus 20ms frame advances the 48 kHz RTP clock by 960 samples
      this.audioCfg.timestamp = ((this.audioCfg.timestamp ?? 0) + 960) >>> 0;
      this.audioTrack.sendMessageBinary(pkt);
    } catch {
      // ignore
    }
  }

  public stop(): void {
    if (this.closed) return;
    this.closed = true;
    this.lastKeyFrameAu = null;

    if (this.audioHelperProc) {
      try { this.audioHelperProc.kill(); } catch { /* ignore */ }
      this.audioHelperProc = null;
    }
    if (this.audioFfmpegProc) {
      try { this.audioFfmpegProc.stdin?.end(); } catch { /* ignore */ }
      try { this.audioFfmpegProc.kill(); } catch { /* ignore */ }
      this.audioFfmpegProc = null;
    }
    if (this.videoProc) {
      try { this.videoProc.kill(); } catch { /* ignore */ }
      this.videoProc = null;
    }
    if (this.usedAudioHelper) {
      this.usedAudioHelper = false;
      const helperPath = resolveAudioHelperPath();
      if (fs.existsSync(helperPath)) {
        try {
          const unmuter = spawn(helperPath, ['--unmute'], { stdio: 'ignore', windowsHide: true });
          unmuter.unref();
        } catch { /* ignore */ }
      }
    }
    try { this.videoTrack.close(); } catch { /* ignore */ }
    try { this.audioTrack?.close(); } catch { /* ignore */ }
    try { this.pc.close(); } catch { /* ignore */ }
  }
}
