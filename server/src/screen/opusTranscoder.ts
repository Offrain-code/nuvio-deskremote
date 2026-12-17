import { ChildProcessWithoutNullStreams, spawn } from 'node:child_process';
import { getFfmpegPath } from './encoder';
import { OggOpusPacketExtractor } from '../cast/tvWebRtcCast';
import { warn } from '../logger';

/**
 * Transcodes raw 24 kHz s16le stereo PCM chunks (from AudioLoopbackStreamer)
 * into 20 ms 48 kHz Opus packets (~80 kbps) for WebRTC RTP audio transport.
 */
export class OpusAudioTranscoder {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private readonly onPacket: (opusPacket: Buffer) => void;
  private readonly bitrateKbps: number;

  constructor(onPacket: (opusPacket: Buffer) => void, bitrateKbps = 80) {
    this.onPacket = onPacket;
    this.bitrateKbps = bitrateKbps;
  }

  start(): boolean {
    if (this.proc) return true;
    const ff = getFfmpegPath();
    const args = [
      '-hide_banner', '-loglevel', 'error',
      '-fflags', 'nobuffer', '-probesize', '32', '-analyzeduration', '0',
      '-f', 's16le', '-ar', '24000', '-ac', '2', '-i', 'pipe:0',
      '-c:a', 'libopus', '-b:a', `${this.bitrateKbps}k`, '-ar', '48000', '-ac', '2',
      '-frame_duration', '20', '-application', 'lowdelay',
      '-f', 'ogg', '-page_duration', '20000', '-flush_packets', '1',
      'pipe:1',
    ];
    try {
      const proc = spawn(ff.path, args, {
        windowsHide: true,
        stdio: ['pipe', 'pipe', 'pipe'],
      });
      const extractor = new OggOpusPacketExtractor((pkt) => {
        if (this.proc === proc) {
          this.onPacket(pkt);
        }
      });
      this.proc = proc;

      proc.stdout.on('data', (chunk: Buffer) => {
        if (this.proc === proc) {
          extractor.push(chunk);
        }
      });
      proc.stdin.on('error', () => {
        // ignore EPIPE during teardown
      });
      proc.stderr.on('data', (d: Buffer) => {
        const msg = d.toString('utf8').trim();
        if (msg) warn(`screen-opus: ${msg.slice(0, 200)}`);
      });
      proc.on('close', () => {
        if (this.proc === proc) {
          this.proc = null;
        }
      });
      return true;
    } catch (err) {
      warn(`screen-opus: failed to start FFmpeg libopus (${(err as Error).message})`);
      this.stop();
      return false;
    }
  }

  writePcm(pcm: Buffer): boolean {
    const proc = this.proc;
    if (!proc || proc.killed || proc.stdin.destroyed || !proc.stdin.writable) {
      return false;
    }
    try {
      proc.stdin.write(pcm);
      return true;
    } catch {
      return false;
    }
  }

  isRunning(): boolean {
    return Boolean(this.proc && !this.proc.killed && this.proc.stdin.writable);
  }

  stop(): void {
    const proc = this.proc;
    this.proc = null;
    if (!proc) return;
    try { proc.stdin.end(); } catch { /* ignore */ }
    try { proc.kill(); } catch { /* ignore */ }
  }
}
