import { spawn, type ChildProcess, type SpawnOptions } from 'node:child_process';
import crypto from 'node:crypto';
import dns from 'node:dns';
import fs from 'node:fs';
import https from 'node:https';
import type { ClientRequest } from 'node:http';
import type { LookupFunction } from 'node:net';
import path from 'node:path';
import { normalizePublicTunnelHostname, userConfigDir, type TunnelMode } from './config';
import { info, warn } from './logger';

export type TunnelStatus = 'off' | 'downloading' | 'starting' | 'reconnecting' | 'active' | 'error';

export interface TunnelSnapshot {
  status: TunnelStatus;
  url: string | null;
  error: string | null;
  mode: TunnelMode;
}

export interface TunnelProbeResult {
  ok: boolean;
  serverId?: string | null;
  reason?: string;
}

export interface TunnelManagerOptions {
  mode?: TunnelMode;
  hostname?: string | null;
  token?: string | null;
  expectedServerId?: string | null;
  hasActiveTunnelClient?: () => boolean;
  onHealthConfirmed?: (url: string) => void;
  probeFn?: (url: string, timeoutMs: number) => Promise<TunnelProbeResult>;
  spawnFn?: (exe: string, args: string[], options: SpawnOptions) => ChildProcess;
  resolveExeFn?: () => string | null;
  healthGraceMs?: number;
  healthIntervalMs?: number;
  healthTimeoutMs?: number;
  healthMaxFailures?: number;
  dnsWarmupMaxFailures?: number;
  namedReadyFallbackMs?: number;
  backoffMs?: number[];
  rateLimitBackoffMs?: number[];
}

const DEFAULT_HEALTH_GRACE_MS = 25_000;
const DEFAULT_HEALTH_INTERVAL_MS = 15_000;
const DEFAULT_HEALTH_TIMEOUT_MS = 8_000;
const DEFAULT_HEALTH_MAX_FAILURES = 3;
const DEFAULT_DNS_WARMUP_MAX_FAILURES = 6;
const DEFAULT_NAMED_READY_FALLBACK_MS = 3_000;
const DEFAULT_BACKOFF_MS = [2_000, 5_000, 10_000, 30_000];
const DEFAULT_RATE_LIMIT_BACKOFF_MS = [60_000, 120_000, 300_000];
const MAX_PROBE_RESPONSE_BYTES = 64 * 1024;
const INVALID_TOKEN_PATTERN = /failed to parse token|provided tunnel token is not valid|invalid\s+tunnel\s+token|unauthorized|authentication failed|could not find.*token|token.*invalid/i;
const RATE_LIMIT_PATTERN = /status\s+429|too many requests|rate\s*limit/i;

const publicDnsResolver = new dns.Resolver({ timeout: 2_500, tries: 1 });
try {
  publicDnsResolver.setServers(['1.1.1.1', '1.0.0.1']);
} catch {
  // Fallback to OS resolver if setting custom DNS servers fails in a restricted runtime.
}

function isDnsNotFoundCode(code: string | undefined): boolean {
  return code === 'ENOTFOUND' || code === 'EAI_AGAIN' || code === 'ENODATA';
}

function resolveWithPublicDns(
  hostname: string,
  options: dns.LookupOptions,
  callback: (err: NodeJS.ErrnoException | null, address: string | dns.LookupAddress[], family?: number) => void,
): void {
  const finish = (addresses: string[], family: 4 | 6) => {
    if (options.all) {
      callback(
        null,
        addresses.map((address) => ({ address, family })),
      );
      return;
    }
    callback(null, addresses[0], family);
  };

  publicDnsResolver.resolve4(hostname, (err4, addrs4) => {
    if (!err4 && Array.isArray(addrs4) && addrs4.length > 0) {
      finish(addrs4, 4);
      return;
    }
    publicDnsResolver.resolve6(hostname, (err6, addrs6) => {
      if (!err6 && Array.isArray(addrs6) && addrs6.length > 0) {
        finish(addrs6, 6);
        return;
      }
      // If both public DNS queries returned authoritative not-found/no-data, avoid poisoning OS negative cache.
      if (isDnsNotFoundCode(err4?.code) && isDnsNotFoundCode(err6?.code)) {
        callback(err4 ?? err6 ?? Object.assign(new Error(`ENOTFOUND ${hostname}`), { code: 'ENOTFOUND' }), '');
        return;
      }
      // Fallback to OS resolver only when UDP 53 to public resolvers failed (e.g., firewall/timeout).
      dns.lookup(hostname, options, (osErr, address, family) => {
        callback(osErr, address, family);
      });
    });
  });
}

export function defaultTunnelHealthProbe(baseUrl: string, timeoutMs: number): Promise<TunnelProbeResult> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (res: TunnelProbeResult) => {
      if (settled) return;
      settled = true;
      resolve(res);
    };

    let target: URL;
    try {
      target = new URL('/health', baseUrl);
      if (target.protocol !== 'https:') {
        finish({ ok: false, reason: 'invalid_url' });
        return;
      }
    } catch {
      finish({ ok: false, reason: 'invalid_url' });
      return;
    }

    const req = https.get(
      {
        protocol: target.protocol,
        hostname: target.hostname,
        port: target.port || 443,
        path: `${target.pathname}${target.search}`,
        servername: target.hostname,
        headers: {
          Host: target.hostname,
          'User-Agent': 'NuvioDeskRemote-HealthProbe',
          Accept: 'application/json',
        },
        lookup: resolveWithPublicDns as unknown as LookupFunction,
        timeout: timeoutMs,
      },
      (res) => {
        const statusCode = res.statusCode ?? 0;
        if (statusCode !== 200) {
          res.resume();
          finish({ ok: false, reason: `http_${statusCode}` });
          return;
        }
        const chunks: Buffer[] = [];
        let total = 0;
        res.on('data', (chunk: Buffer) => {
          total += chunk.length;
          if (total > MAX_PROBE_RESPONSE_BYTES) {
            res.destroy();
            finish({ ok: false, reason: 'invalid_payload' });
            return;
          }
          chunks.push(chunk);
        });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
              status?: unknown;
              server_id?: unknown;
            };
            const serverId = typeof parsed.server_id === 'string' ? parsed.server_id : null;
            finish(
              parsed.status === 'ok'
                ? { ok: true, serverId }
                : { ok: false, serverId, reason: 'invalid_payload' },
            );
          } catch {
            finish({ ok: false, reason: 'invalid_payload' });
          }
        });
        res.on('error', () => finish({ ok: false, reason: 'network_error' }));
      },
    );

    req.on('timeout', () => {
      req.destroy();
      finish({ ok: false, reason: 'timeout' });
    });
    req.on('error', (err: NodeJS.ErrnoException) => {
      if (isDnsNotFoundCode(err?.code)) {
        finish({ ok: false, reason: 'dns_not_found' });
        return;
      }
      if (err?.code === 'ETIMEDOUT' || err?.code === 'ESOCKETTIMEDOUT') {
        finish({ ok: false, reason: 'timeout' });
        return;
      }
      finish({ ok: false, reason: 'network_error' });
    });
  });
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
  private hasBeenActive = false;
  private invalidTokenDetected = false;
  private probeConfirmedForProc = false;
  private rateLimitedForProc = false;
  private generation = 0;
  private restartTimer: NodeJS.Timeout | null = null;
  private healthTimer: NodeJS.Timeout | null = null;
  private namedReadyTimer: NodeJS.Timeout | null = null;
  private probeInFlight = false;
  private healthFailures = 0;
  private backoffIndex = 0;
  private rateLimitBackoffIndex = 0;
  private readonly port: number;
  private readonly onUpdateCallback: (snapshot: TunnelSnapshot) => void;
  private readonly mode: TunnelMode;
  private readonly fixedUrl: string | null;
  private readonly token: string | null;
  private readonly expectedServerId: string | null;
  private readonly hasActiveTunnelClient?: () => boolean;
  private readonly onHealthConfirmed?: (url: string) => void;
  private readonly probeFn: (url: string, timeoutMs: number) => Promise<TunnelProbeResult>;
  private readonly spawnFn: (exe: string, args: string[], options: SpawnOptions) => ChildProcess;
  private readonly resolveExeFn?: () => string | null;
  private readonly healthGraceMs: number;
  private readonly healthIntervalMs: number;
  private readonly healthTimeoutMs: number;
  private readonly healthMaxFailures: number;
  private readonly dnsWarmupMaxFailures: number;
  private readonly namedReadyFallbackMs: number;
  private readonly backoffMs: number[];
  private readonly rateLimitBackoffMs: number[];

  constructor(
    port: number,
    onUpdate: (snapshot: TunnelSnapshot) => void,
    options: TunnelManagerOptions = {},
  ) {
    this.port = port;
    this.onUpdateCallback = onUpdate;
    this.mode = options.mode === 'named' ? 'named' : 'quick';
    this.fixedUrl = options.hostname ? normalizePublicTunnelHostname(options.hostname) : null;
    this.token = typeof options.token === 'string' && options.token.trim().length > 0
      ? options.token.trim()
      : null;
    this.expectedServerId = typeof options.expectedServerId === 'string' && options.expectedServerId.trim().length > 0
      ? options.expectedServerId.trim()
      : null;
    this.hasActiveTunnelClient = options.hasActiveTunnelClient;
    this.onHealthConfirmed = options.onHealthConfirmed;
    this.probeFn = options.probeFn ?? defaultTunnelHealthProbe;
    this.spawnFn = options.spawnFn ?? spawn;
    this.resolveExeFn = options.resolveExeFn;
    this.healthGraceMs = Math.max(0, options.healthGraceMs ?? DEFAULT_HEALTH_GRACE_MS);
    this.healthIntervalMs = Math.max(20, options.healthIntervalMs ?? DEFAULT_HEALTH_INTERVAL_MS);
    this.healthTimeoutMs = Math.max(50, options.healthTimeoutMs ?? DEFAULT_HEALTH_TIMEOUT_MS);
    this.healthMaxFailures = Math.max(1, options.healthMaxFailures ?? DEFAULT_HEALTH_MAX_FAILURES);
    this.dnsWarmupMaxFailures = Math.max(1, options.dnsWarmupMaxFailures ?? DEFAULT_DNS_WARMUP_MAX_FAILURES);
    this.namedReadyFallbackMs = Math.max(10, options.namedReadyFallbackMs ?? DEFAULT_NAMED_READY_FALLBACK_MS);
    this.backoffMs = options.backoffMs && options.backoffMs.length > 0 ? [...options.backoffMs] : [...DEFAULT_BACKOFF_MS];
    this.rateLimitBackoffMs = options.rateLimitBackoffMs && options.rateLimitBackoffMs.length > 0
      ? [...options.rateLimitBackoffMs]
      : [...DEFAULT_RATE_LIMIT_BACKOFF_MS];
  }

  public getMode(): TunnelMode {
    return this.mode;
  }

  public getFixedUrl(): string | null {
    return this.fixedUrl;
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

  public isHealthConfirmed(): boolean {
    return this.probeConfirmedForProc;
  }

  public getSnapshot(): TunnelSnapshot {
    return {
      status: this.status,
      url: this.url,
      error: this.errorCode,
      mode: this.mode,
    };
  }

  public start(): void {
    this.clearTimers();
    if (this.proc) {
      const old = this.proc;
      this.proc = null;
      try { old.kill(); } catch { /* ignore */ }
    }
    this.generation += 1;
    const gen = this.generation;
    this.stopped = false;
    this.invalidTokenDetected = false;
    this.healthFailures = 0;
    this.probeInFlight = false;
    this.errorCode = null;

    if (this.mode === 'named' && (!this.fixedUrl || !this.token)) {
      warn('tunnel: named tunnel configuration incomplete (missing valid hostname or token)');
      this.emitState('error', null, 'named_config_incomplete');
      return;
    }

    void this.ensureAndSpawn(gen);
  }

  public retryNow(): void {
    this.backoffIndex = 0;
    this.rateLimitBackoffIndex = 0;
    this.healthFailures = 0;
    this.invalidTokenDetected = false;
    this.start();
  }

  public stop(): void {
    this.generation += 1;
    this.stopped = true;
    this.hasBeenActive = false;
    this.invalidTokenDetected = false;
    this.probeConfirmedForProc = false;
    this.rateLimitedForProc = false;
    this.healthFailures = 0;
    this.backoffIndex = 0;
    this.rateLimitBackoffIndex = 0;
    this.probeInFlight = false;
    this.url = null;
    this.status = 'off';
    this.errorCode = null;
    this.clearTimers();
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

  private clearTimers(): void {
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    if (this.healthTimer) {
      clearTimeout(this.healthTimer);
      this.healthTimer = null;
    }
    if (this.namedReadyTimer) {
      clearTimeout(this.namedReadyTimer);
      this.namedReadyTimer = null;
    }
  }

  private nextBackoffDelay(): number {
    const idx = Math.min(this.backoffIndex, this.backoffMs.length - 1);
    const delay = this.backoffMs[idx];
    this.backoffIndex = Math.min(this.backoffIndex + 1, this.backoffMs.length - 1);
    return delay;
  }

  private nextRateLimitBackoffDelay(): number {
    const idx = Math.min(this.rateLimitBackoffIndex, this.rateLimitBackoffMs.length - 1);
    const delay = this.rateLimitBackoffMs[idx];
    this.rateLimitBackoffIndex = Math.min(this.rateLimitBackoffIndex + 1, this.rateLimitBackoffMs.length - 1);
    return delay;
  }

  private scheduleRestart(
    gen: number,
    reason: string,
    emitReconnecting: boolean,
    opts?: { delayMs?: number; errorCode?: string | null },
  ): void {
    if (this.stopped || gen !== this.generation || this.invalidTokenDetected) return;
    if (this.healthTimer) {
      clearTimeout(this.healthTimer);
      this.healthTimer = null;
    }
    if (this.namedReadyTimer) {
      clearTimeout(this.namedReadyTimer);
      this.namedReadyTimer = null;
    }
    if (this.restartTimer) {
      clearTimeout(this.restartTimer);
      this.restartTimer = null;
    }
    const delay = opts?.delayMs ?? this.nextBackoffDelay();
    const errorCode = opts?.errorCode ?? null;
    if (emitReconnecting) {
      this.emitState('reconnecting', this.mode === 'named' ? this.fixedUrl : null, errorCode);
    } else {
      this.emitState('starting', null, errorCode);
    }
    warn(`tunnel: ${reason}; restarting in ${delay}ms`);
    this.restartTimer = setTimeout(() => {
      this.restartTimer = null;
      void this.ensureAndSpawn(gen);
    }, delay);
    this.restartTimer.unref?.();
  }

  private scheduleHealthCheck(gen: number, delayMs: number): void {
    if (this.stopped || gen !== this.generation) return;
    if (this.healthTimer) {
      clearTimeout(this.healthTimer);
      this.healthTimer = null;
    }
    this.healthTimer = setTimeout(() => {
      this.healthTimer = null;
      void this.runHealthCheck(gen);
    }, delayMs);
    this.healthTimer.unref?.();
  }

  private async runHealthCheck(gen: number): Promise<void> {
    if (this.stopped || gen !== this.generation || !this.proc || this.probeInFlight) return;
    const probeUrl = this.mode === 'named' ? this.fixedUrl : this.url;
    if (!probeUrl) return;

    // Anti-false-positive guard: never tear down an already-active tunnel that has active, healthy WS traffic.
    if (this.status === 'active' && this.hasActiveTunnelClient?.()) {
      this.healthFailures = 0;
      this.scheduleHealthCheck(gen, this.healthIntervalMs);
      return;
    }

    this.probeInFlight = true;
    let healthy = false;
    let reason = 'probe_failed';
    try {
      const res = await this.probeFn(probeUrl, this.healthTimeoutMs);
      if (!res?.ok) {
        healthy = false;
        reason = res?.reason || 'probe_failed';
      } else if (this.expectedServerId && res?.serverId !== this.expectedServerId) {
        healthy = false;
        reason = 'server_id_mismatch';
      } else {
        healthy = true;
      }
    } catch {
      healthy = false;
      reason = 'probe_error';
    } finally {
      this.probeInFlight = false;
    }

    if (this.stopped || gen !== this.generation || !this.proc) return;

    if (healthy) {
      const firstConfirmationForProc = !this.probeConfirmedForProc;
      this.healthFailures = 0;
      this.probeConfirmedForProc = true;
      this.backoffIndex = 0;
      this.rateLimitBackoffIndex = 0;
      if (this.status !== 'active' || this.url !== probeUrl) {
        this.hasBeenActive = true;
        info(`tunnel: Remote Tunnel active: ${probeUrl}`);
        this.emitState('active', probeUrl, null);
      }
      if (firstConfirmationForProc) {
        this.onHealthConfirmed?.(probeUrl);
      }
      this.scheduleHealthCheck(gen, this.healthIntervalMs);
      return;
    }

    const maxFailures = !this.probeConfirmedForProc && reason === 'dns_not_found'
      ? this.dnsWarmupMaxFailures
      : this.healthMaxFailures;
    this.healthFailures += 1;
    warn(`tunnel: health probe failed (${this.healthFailures}/${maxFailures}) for ${probeUrl} (${reason})`);
    if (this.healthFailures >= maxFailures) {
      this.healthFailures = 0;
      const zombie = this.proc;
      this.proc = null;
      try { zombie.kill(); } catch { /* ignore */ }
      this.scheduleRestart(gen, 'health check failed', true);
      return;
    }
    this.scheduleHealthCheck(gen, this.healthIntervalMs);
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
    if (this.resolveExeFn) {
      return this.resolveExeFn();
    }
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
    if (this.namedReadyTimer) {
      clearTimeout(this.namedReadyTimer);
      this.namedReadyTimer = null;
    }
    if (this.healthTimer) {
      clearTimeout(this.healthTimer);
      this.healthTimer = null;
    }
    this.healthFailures = 0;
    this.probeConfirmedForProc = false;
    this.rateLimitedForProc = false;

    if (this.hasBeenActive) {
      this.emitState('reconnecting', this.mode === 'named' ? this.fixedUrl : null, null);
    } else {
      this.emitState('starting', null, null);
    }

    const isNamed = this.mode === 'named';
    if (isNamed && (!this.fixedUrl || !this.token)) {
      this.emitState('error', null, 'named_config_incomplete');
      return;
    }

    const args = isNamed
      ? ['tunnel', '--no-autoupdate', 'run']
      : ['tunnel', '--url', `http://127.0.0.1:${this.port}`, '--no-autoupdate'];

    const spawnOpts: SpawnOptions = {
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
      ...(isNamed && this.token ? { env: { ...process.env, TUNNEL_TOKEN: this.token } } : {}),
    };

    try {
      const child = this.spawnFn(exe, args, spawnOpts);
      this.proc = child;

      let namedVerificationStarted = false;
      const triggerNamedVerify = () => {
        if (namedVerificationStarted || this.proc !== child || gen !== this.generation || this.stopped) return;
        namedVerificationStarted = true;
        if (this.namedReadyTimer) {
          clearTimeout(this.namedReadyTimer);
          this.namedReadyTimer = null;
        }
        void this.runHealthCheck(gen);
      };

      if (isNamed) {
        this.namedReadyTimer = setTimeout(() => {
          this.namedReadyTimer = null;
          triggerNamedVerify();
        }, this.namedReadyFallbackMs);
        this.namedReadyTimer.unref?.();
      }

      const handleInvalidToken = () => {
        if (this.invalidTokenDetected || this.proc !== child || gen !== this.generation) return;
        this.invalidTokenDetected = true;
        this.clearTimers();
        this.proc = null;
        warn('tunnel: named tunnel token rejected by cloudflared');
        this.emitState('error', null, 'invalid_tunnel_token');
        try { child.kill(); } catch { /* ignore */ }
      };

      const parseChunk = (chunk: Buffer) => {
        if (this.proc !== child || gen !== this.generation) return;
        const text = chunk.toString('utf8');
        if (isNamed) {
          if (INVALID_TOKEN_PATTERN.test(text)) {
            handleInvalidToken();
            return;
          }
          if (/Registered tunnel connection/i.test(text)) {
            triggerNamedVerify();
          }
          return;
        }

        if (!isNamed && RATE_LIMIT_PATTERN.test(text) && !this.rateLimitedForProc) {
          this.rateLimitedForProc = true;
          warn('tunnel: Cloudflare rate limit (429) detected; backing off');
        }

        const match = text.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/i);
        if (match && match[0]) {
          const foundUrl = match[0].toLowerCase();
          if (this.url !== foundUrl || this.status !== 'active') {
            this.hasBeenActive = true;
            this.healthFailures = 0;
            info(`tunnel: Remote Tunnel active: ${foundUrl}`);
            this.emitState('active', foundUrl, null);
            this.scheduleHealthCheck(gen, this.healthGraceMs);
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
          this.clearTimers();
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
        if (this.namedReadyTimer) {
          clearTimeout(this.namedReadyTimer);
          this.namedReadyTimer = null;
        }
        if (this.healthTimer) {
          clearTimeout(this.healthTimer);
          this.healthTimer = null;
        }
        if (!this.stopped && !this.invalidTokenDetected) {
          if (this.rateLimitedForProc) {
            this.scheduleRestart(
              gen,
              `cloudflared exited after rate limit 429 (code=${code ?? '?'})`,
              true,
              { delayMs: this.nextRateLimitBackoffDelay(), errorCode: 'rate_limited' },
            );
          } else {
            this.scheduleRestart(gen, `cloudflared exited (code=${code ?? '?'})`, this.hasBeenActive);
          }
        }
      });
    } catch (err) {
      warn(`tunnel: failed to start cloudflared: ${(err as Error).message}`);
      this.emitState('error', null, 'process_error');
    }
  }
}
