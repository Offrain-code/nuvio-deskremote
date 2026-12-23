import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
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

export const CLOUDFLARED_PINNED_VERSION = '2026.12.2';

export const CLOUDFLARED_PINNED_SHA256: Readonly<Record<string, string>> = Object.freeze({
  'win32-amd64': '6957105acaf646bd45a85f651057bde93738a7124dc41d6324f8abfe530a7264',
  'linux-amd64': '758796d8fdea3c095a6899865e50a7a80b99d12d63a6e0e881ac14dcb1da51c2',
  'linux-arm64': '4dcab96c353485a9b7f3919c2762f2875560553469460c821a696b6f16e2d947',
});

export interface CloudflaredDownloadSpec {
  binName: string;
  assetName: string;
  url: string;
  expectedSha256: string;
}

export function verifyCloudflaredSha256(actualDigestHex: string, expectedSha256Hex: string | null | undefined): boolean {
  if (!expectedSha256Hex || !/^[a-f0-9]{64}$/i.test(expectedSha256Hex)) return false;
  if (!actualDigestHex || !/^[a-f0-9]{64}$/i.test(actualDigestHex)) return false;
  const actualBuf = Buffer.from(actualDigestHex.toLowerCase(), 'hex');
  const expectedBuf = Buffer.from(expectedSha256Hex.toLowerCase(), 'hex');
  return actualBuf.length === expectedBuf.length && crypto.timingSafeEqual(actualBuf, expectedBuf);
}

export function resolveCloudflaredDownloadSpec(
  platform: NodeJS.Platform = process.platform,
  arch: string = process.arch,
): CloudflaredDownloadSpec | null {
  const base = `https://github.com/cloudflare/cloudflared/releases/download/${CLOUDFLARED_PINNED_VERSION}`;
  const envSha = (process.env.NUVIO_CLOUDFLARED_SHA256 ?? '').trim().toLowerCase();
  const overrideSha = /^[a-f0-9]{64}$/.test(envSha) ? envSha : null;

  let platformKey: string | null = null;
  let binName = '';
  let assetName = '';
  if (platform === 'win32' && (arch === 'x64' || arch === 'amd64')) {
    platformKey = 'win32-amd64';
    binName = 'cloudflared.exe';
    assetName = 'cloudflared-windows-amd64.exe';
  } else if (platform === 'linux' && arch === 'arm64') {
    platformKey = 'linux-arm64';
    binName = 'cloudflared';
    assetName = 'cloudflared-linux-arm64';
  } else if (platform === 'linux' && (arch === 'x64' || arch === 'amd64')) {
    platformKey = 'linux-amd64';
    binName = 'cloudflared';
    assetName = 'cloudflared-linux-amd64';
  } else {
    return null;
  }

  const expectedSha256 = overrideSha ?? CLOUDFLARED_PINNED_SHA256[platformKey];
  if (!expectedSha256) return null;
  return { binName, assetName, url: `${base}/${assetName}`, expectedSha256 };
}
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
  private generation = 0;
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
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.proc) {
      const old = this.proc;
      this.proc = null;
      try { old.kill(); } catch { /* ignore */ }
    }
    this.generation += 1;
    const gen = this.generation;
    this.stopped = false;
    this.errorCode = null;
    void this.ensureAndSpawn(gen);
  }

  public stop(): void {
    this.generation += 1;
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
    const isWin = process.platform === 'win32';
    const binName = isWin ? 'cloudflared.exe' : 'cloudflared';
    const managedBin = path.join(userConfigDir(), 'bin', binName);
    const candidates: string[] = [
      path.resolve(__dirname, '..', 'bin', binName),
      path.resolve(process.cwd(), 'bin', binName),
      managedBin,
    ];
    if (isWin) {
      const localAppData = process.env.LOCALAPPDATA ?? '';
      const programFiles = process.env.ProgramFiles ?? 'C:\\Program Files';
      const programFilesX86 = process.env['ProgramFiles(x86)'] ?? 'C:\\Program Files (x86)';
      if (localAppData) {
        candidates.push(path.join(localAppData, 'Microsoft', 'WinGet', 'Links', binName));
      }
      candidates.push(
        path.join(programFiles, 'cloudflared', binName),
        path.join(programFilesX86, 'cloudflared', binName),
      );
    } else {
      candidates.push('/usr/local/bin/cloudflared', '/usr/bin/cloudflared');
    }
    for (const candidate of candidates) {
      if (candidate && fs.existsSync(candidate)) {
        return candidate;
      }
    }

    const pathEnv = process.env.PATH ?? '';
    for (const dir of pathEnv.split(path.delimiter)) {
      const clean = dir.trim();
      if (!clean) continue;
      const inPath = path.join(clean, binName);
      if (fs.existsSync(inPath)) {
        return inPath;
      }
    }
    return null;
  }

  private async ensureAndSpawn(gen: number): Promise<void> {
    if (this.stopped || gen !== this.generation) return;
    let exe = this.resolveCloudflaredExe();
    if (!exe) {
      const spec = resolveCloudflaredDownloadSpec();
      if (!spec) {
        warn(`tunnel: automatic cloudflared download is not supported on ${process.platform}/${process.arch}`);
        this.emitState('error', null, 'unsupported_platform');
        return;
      }
      this.emitState('downloading', null, null);
      info(`tunnel: ${spec.binName} not found locally; downloading pinned ${CLOUDFLARED_PINNED_VERSION} (${spec.assetName})`);
      try {
        exe = await this.downloadCloudflared(spec);
        if (this.stopped || gen !== this.generation) return;
        info(`tunnel: cloudflared downloaded to ${exe}`);
      } catch (err) {
        if (this.stopped || gen !== this.generation) return;
        warn(`tunnel: failed to download cloudflared: ${(err as Error).message}`);
        this.emitState('error', null, 'download_failed');
        return;
      }
    }
    if (this.stopped || gen !== this.generation) return;
    this.spawnTunnel(exe, gen);
  }

  private downloadCloudflared(spec: CloudflaredDownloadSpec): Promise<string> {
    const binDir = path.join(userConfigDir(), 'bin');
    fs.mkdirSync(binDir, { recursive: true });
    const finalPath = path.join(binDir, spec.binName);
    const partPath = path.join(binDir, `${spec.binName}.part`);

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
            const sha256 = crypto.createHash('sha256');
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
              sha256.update(chunk);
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
                const digest = sha256.digest('hex');
                if (!spec.expectedSha256 || !verifyCloudflaredSha256(digest, spec.expectedSha256)) {
                  cleanupPart();
                  settled = true;
                  reject(new Error(`cloudflared SHA-256 verification failed (expected ${spec.expectedSha256 || 'missing'}, got ${digest})`));
                  return;
                }
                try {
                  if (fs.existsSync(finalPath)) fs.unlinkSync(finalPath);
                  fs.renameSync(partPath, finalPath);
                  if (process.platform !== 'win32') {
                    fs.chmodSync(finalPath, 0o755);
                  }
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

    return follow(spec.url, 0);
  }

  private spawnTunnel(exe: string, gen: number): void {
    if (this.stopped || gen !== this.generation) return;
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
        if (this.proc !== child || gen !== this.generation) return;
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
        if (this.proc !== child || gen !== this.generation) return;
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
        if (this.proc !== child || gen !== this.generation) return;
        this.proc = null;
        if (!this.stopped) {
          warn(`tunnel: cloudflared exited (code=${code ?? '?'}); restarting in 5s`);
          this.emitState('starting', null, null);
          this.restartTimer = setTimeout(() => {
            this.restartTimer = null;
            void this.ensureAndSpawn(gen);
          }, 5000);
          this.restartTimer.unref?.();
        }
      });
    } catch (err) {
      warn(`tunnel: failed to start cloudflared: ${(err as Error).message}`);
      this.emitState('error', null, 'process_error');
    }
  }
}
