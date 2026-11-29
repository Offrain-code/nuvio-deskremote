import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import https from 'node:https';
import type { ClientRequest } from 'node:http';
import path from 'node:path';
import { userConfigDir } from './config';
import { info, warn } from './logger';

export type TunnelStatus = 'off' | 'downloading' | 'starting' | 'active' | 'error';

export interface TunnelSnapshot {
  status: TunnelStatus;
  url: string | null;
  error: string | null;
}

const CLOUDFLARED_DOWNLOAD_URL =
  'https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe';
const ALLOWED_DOWNLOAD_HOSTS = new Set([
  'github.com',
  'objects.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'github-releases.githubusercontent.com',
]);
const MAX_REDIRECTS = 5;
const MAX_DOWNLOAD_BYTES = 120 * 1024 * 1024;
const DOWNLOAD_TIMEOUT_MS = 90_000;

export function isAllowedCloudflaredUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) {
      return false;
    }
    const host = parsed.hostname.toLowerCase();
    if (!ALLOWED_DOWNLOAD_HOSTS.has(host)) return false;
    if (host === 'github.com') {
      return parsed.pathname.toLowerCase().startsWith('/cloudflare/cloudflared/releases/');
    }
    return true;
  } catch {
    return false;
  }
}

export class TunnelManager {
  private proc: ChildProcess | null = null;
  private activeDownloadReq: ClientRequest | null = null;
  private url: string | null = null;
  private status: TunnelStatus = 'off';
  private errorCode: string | null = null;
  private stopped = false;
  private restartTimer: NodeJS.Timeout | null = null;
  private readonly port: number;
  private readonly onUpdateCallback: (snapshot: TunnelSnapshot) => void;

  constructor(port: number, onUpdate: (snapshot: TunnelSnapshot) => void) {
    this.port = port;
    this.onUpdateCallback = onUpdate;
  }

  public getUrl(): string | null {
    return this.url;
  }

  public getStatus(): TunnelStatus {
    return this.status;
  }

  public getError(): string | null {
    return this.errorCode;
  }

  public getSnapshot(): TunnelSnapshot {
    return {
      status: this.status,
      url: this.url,
      error: this.errorCode,
    };
  }

  public start(): void {
    this.stopped = false;
    this.errorCode = null;
    void this.ensureAndSpawn();
  }

  public stop(): void {
    this.stopped = true;
    this.url = null;
    this.status = 'off';
    this.errorCode = null;
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.activeDownloadReq) {
      try {
        this.activeDownloadReq.destroy();
      } catch {
        // ignore
      }
      this.activeDownloadReq = null;
    }
    const proc = this.proc;
    this.proc = null;
    if (proc) {
      try {
        proc.kill();
      } catch {
        // ignore
      }
    }
  }

  private emitState(status: TunnelStatus, url: string | null, errorCode: string | null): void {
    const changed = this.status !== status || this.url !== url || this.errorCode !== errorCode;
    this.status = status;
    this.url = url;
    this.errorCode = errorCode;
    if (changed) {
      this.onUpdateCallback(this.getSnapshot());
    }
  }

  private resolveCloudflaredExe(): string | null {
    const localAppData = process.env.LOCALAPPDATA ?? '';
    const programFiles = process.env.ProgramFiles ?? 'C:\\Program Files';
    const programFilesX86 = process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)';
    const managedBin = path.join(userConfigDir(), 'bin', 'cloudflared.exe');
    const candidates = [
      path.resolve(__dirname, '..', 'bin', 'cloudflared.exe'),
      path.resolve(process.cwd(), 'bin', 'cloudflared.exe'),
      managedBin,
      localAppData ? path.join(localAppData, 'Microsoft', 'WinGet', 'Links', 'cloudflared.exe') : '',
      path.join(programFiles, 'cloudflared', 'cloudflared.exe'),
      path.join(programFilesX86, 'cloudflared', 'cloudflared.exe'),
    ];
    for (const candidate of candidates) {
      if (candidate && fs.existsSync(candidate)) {
        return candidate;
      }
    }

    const pathEnv = process.env.PATH ?? '';
    for (const dir of pathEnv.split(path.delimiter)) {
      const clean = dir.trim();
      if (!clean) continue;
      const inPath = path.join(clean, 'cloudflared.exe');
      if (fs.existsSync(inPath)) {
        return inPath;
      }
    }
    return null;
  }

  private async ensureAndSpawn(): Promise<void> {
    if (this.stopped) return;
    let exe = this.resolveCloudflaredExe();
    if (!exe) {
      this.emitState('downloading', null, null);
      info('tunnel: cloudflared.exe not found locally; downloading official Windows binary on demand');
      try {
        exe = await this.downloadCloudflared();
        if (this.stopped) return;
        info(`tunnel: cloudflared downloaded to ${exe}`);
      } catch (err) {
        if (this.stopped) return;
        warn(`tunnel: failed to download cloudflared: ${(err as Error).message}`);
        this.emitState('error', null, 'download_failed');
        return;
      }
    }
    if (this.stopped) return;
    this.spawnTunnel(exe);
  }

  private downloadCloudflared(): Promise<string> {
    const binDir = path.join(userConfigDir(), 'bin');
    fs.mkdirSync(binDir, { recursive: true });
    const finalPath = path.join(binDir, 'cloudflared.exe');
    const partPath = path.join(binDir, 'cloudflared.exe.part');

    const cleanupPart = () => {
      try {
        if (fs.existsSync(partPath)) fs.unlinkSync(partPath);
      } catch {
        // ignore
      }
    };

    const follow = (targetUrl: string, hops: number): Promise<string> =>
      new Promise((resolve, reject) => {
        if (this.stopped) {
          cleanupPart();
          reject(new Error('cancelled'));
          return;
        }
        if (hops > MAX_REDIRECTS) {
          reject(new Error('Too many redirects downloading cloudflared'));
          return;
        }
        if (!isAllowedCloudflaredUrl(targetUrl)) {
          reject(new Error('Blocked untrusted redirect URL for cloudflared'));
          return;
        }

        const req = https.get(
          targetUrl,
          {
            headers: { 'User-Agent': 'NuvioDeskRemote-Companion' },
            timeout: DOWNLOAD_TIMEOUT_MS,
          },
          (res) => {
            const code = res.statusCode ?? 0;
            if (code >= 300 && code < 400 && res.headers.location) {
              res.resume();
              const nextUrl = new URL(res.headers.location, targetUrl).toString();
              follow(nextUrl, hops + 1).then(resolve, reject);
              return;
            }
            if (code !== 200) {
              res.resume();
              reject(new Error(`HTTP ${code} downloading cloudflared`));
              return;
            }

            cleanupPart();
            const out = fs.createWriteStream(partPath);
            let received = 0;
            let settled = false;

            const fail = (err: Error) => {
              if (settled) return;
              settled = true;
              res.destroy();
              out.destroy();
              cleanupPart();
              reject(err);
            };

            res.on('data', (chunk: Buffer) => {
              if (this.stopped) {
                fail(new Error('cancelled'));
                return;
              }
              received += chunk.length;
              if (received > MAX_DOWNLOAD_BYTES) {
                fail(new Error('cloudflared download exceeded size limit'));
              }
            });

            res.on('error', (err) => fail(err));
            out.on('error', (err) => fail(err));
            out.on('finish', () => {
              out.close(() => {
                if (settled) return;
                if (this.stopped || received < 1024 * 1024) {
                  cleanupPart();
                  settled = true;
                  reject(new Error(this.stopped ? 'cancelled' : 'Incomplete cloudflared binary'));
                  return;
                }
                try {
                  if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath);
                  fs.renameSync(partPath, finalPath);
                  settled = true;
                  this.activeDownloadReq = null;
                  resolve(finalPath);
                } catch (err) {
                  cleanupPart();
                  settled = true;
                  reject(err as Error);
                }
              });
            });

            res.pipe(out);
          },
        );

        this.activeDownloadReq = req;
        req.on('timeout', () => {
          req.destroy(new Error('Download timed out'));
        });
        req.on('error', (err) => {
          this.activeDownloadReq = null;
          cleanupPart();
          reject(err);
        });
      });

    return follow(CLOUDFLARED_DOWNLOAD_URL, 0);
  }

  private spawnTunnel(exe: string): void {
    if (this.stopped) return;
    this.emitState('starting', null, null);

    try {
      const child = spawn(
        exe,
        ['tunnel', '--url', `http://127.0.0.1:${this.port}`, '--no-autoupdate'],
        {
          stdio: ['ignore', 'pipe', 'pipe'],
          windowsHide: true,
        },
      );
      this.proc = child;

      const parseChunk = (chunk: Buffer) => {
        const text = chunk.toString('utf8');
        const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
        if (match && match[0]) {
          const foundUrl = match[0].toLowerCase();
          if (this.url !== foundUrl || this.status !== 'active') {
            info(`tunnel: Remote Tunnel active: ${foundUrl}`);
            this.emitState('active', foundUrl, null);
          }
        }
      };

      child.stdout?.on('data', parseChunk);
      child.stderr?.on('data', parseChunk);

      child.on('error', (err) => {
        if (this.proc !== child) return;
        const errCode = (err as NodeJS.ErrnoException).code;
        if (errCode === 'ENOENT') {
          this.stopped = true;
          this.proc = null;
          warn('tunnel: cloudflared not found in server/bin, user data, or PATH');
          this.emitState('error', null, 'missing_cloudflared');
          return;
        }
        warn(`tunnel: cloudflared error: ${err.message}`);
        this.emitState('error', null, 'process_error');
      });

      child.on('close', (code) => {
        if (this.proc !== child) return;
        this.proc = null;
        if (!this.stopped) {
          warn(`tunnel: cloudflared exited (code=${code ?? '?'}); restarting in 5s`);
          this.emitState('starting', null, null);
          this.restartTimer = setTimeout(() => void this.ensureAndSpawn(), 5000);
          this.restartTimer.unref?.();
        }
      });
    } catch (err) {
      warn(`tunnel: failed to start cloudflared: ${(err as Error).message}`);
      this.emitState('error', null, 'process_error');
    }
  }
}
