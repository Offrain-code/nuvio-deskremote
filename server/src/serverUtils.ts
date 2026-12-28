import * as crypto from 'crypto';
import * as fs from 'fs';
import * as http from 'http';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import { spawn } from 'child_process';
import type { NuvioBridgeSnapshot } from './nuvioBridge';
import type { ServerMessage } from './protocol';

export const MAX_CLIPBOARD_BYTES = 128 * 1024; // 128 KiB

/** Builds the canonical `nuvio_bridge` payload including `liveTv` and `tonight`. */
export function buildBridgeStatusPayload(snap: NuvioBridgeSnapshot | null): ServerMessage {
  if (!snap) {
    return {
      type: 'nuvio_bridge',
      status: 'disconnected',
      pcName: null,
      nowPlaying: null,
      sources: null,
      wake: null,
      liveTv: null,
      tonight: null,
    };
  }
  return {
    type: 'nuvio_bridge',
    status: snap.status,
    pcName: snap.pcName,
    nowPlaying: snap.nowPlaying,
    sources: snap.sources,
    wake: snap.wake,
    liveTv: snap.liveTv,
    tonight: snap.tonight,
  };
}

/** Validates an http/https URL safe to open in the host default browser. */
export function validateHttpUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048 || /[\r\n\u0000]/.test(trimmed)) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

/** Sanitizes an uploaded filename to prevent path traversal and invalid Windows characters. */
export function sanitizeUploadFilename(rawHeader: string | undefined): string {
  let decoded = '';
  if (typeof rawHeader === 'string' && rawHeader.trim().length > 0) {
    try {
      decoded = decodeURIComponent(rawHeader.trim());
    } catch {
      decoded = rawHeader.trim();
    }
  }
  const base = path.basename(decoded.replace(/\\/g, '/'));
  const cleaned = base
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '_')
    .replace(/^\.+/, '')
    .trim()
    .slice(0, 140);
  if (!cleaned || cleaned === '.' || cleaned === '..') {
    return `nuvio-upload-${Date.now()}.bin`;
  }
  return cleaned;
}

export function resolveUniqueDownloadPath(downloadsDir: string, filename: string): { fullPath: string; finalName: string } {
  const ext = path.extname(filename);
  const stem = ext ? filename.slice(0, -ext.length) : filename;
  let candidate = filename;
  let fullPath = path.join(downloadsDir, candidate);
  let counter = 1;
  while (fs.existsSync(fullPath) && counter < 1000) {
    candidate = `${stem} (${counter})${ext}`;
    fullPath = path.join(downloadsDir, candidate);
    counter += 1;
  }
  return { fullPath, finalName: candidate };
}

export function getServerId(): string {
  return `srv-${os.hostname()}`;
}

export function timingSafeTokenEqual(a: string, b: string): boolean {
  if (!a || !b) return false;
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isRequestFromTunnel(req: http.IncomingMessage, extraTunnelHostname?: string | null): boolean {
  const hostHeader = typeof req.headers.host === 'string' ? req.headers.host.toLowerCase() : '';
  const reqHost = extractHostWithoutPort(hostHeader);
  if (
    'cf-connecting-ip' in req.headers ||
    'cf-ray' in req.headers ||
    hostHeader.includes('.trycloudflare.com')
  ) {
    return true;
  }
  if (extraTunnelHostname && reqHost) {
    const cleaned = extraTunnelHostname.trim().toLowerCase().replace(/^https:\/\//, '').replace(/\/.*$/, '');
    const expectedHost = extractHostWithoutPort(cleaned);
    if (expectedHost && reqHost === expectedHost) {
      return true;
    }
  }
  return false;
}

export function resolveEffectiveRemote(req: http.IncomingMessage, tunnelEnabled: boolean): string {
  const socketAddrRaw = (req.socket.remoteAddress ?? '').trim();
  if (tunnelEnabled && isLoopbackAddress(socketAddrRaw)) {
    const cfHeader = req.headers['cf-connecting-ip'];
    const cfIp = Array.isArray(cfHeader) ? (cfHeader[0] ?? '').trim() : String(cfHeader ?? '').trim();
    if (cfIp.length > 0) {
      return cfIp;
    }
  }
  return socketAddrRaw;
}

function extractHostWithoutPort(hostHeader: string): string {
  const trimmed = hostHeader.trim().toLowerCase();
  if (trimmed.startsWith('[')) {
    const end = trimmed.indexOf(']');
    return end > 1 ? trimmed.slice(1, end) : '';
  }
  const colonIdx = trimmed.indexOf(':');
  return colonIdx >= 0 ? trimmed.slice(0, colonIdx) : trimmed;
}

export function isAllowedLocalHostHeader(hostHeader: string | undefined): boolean {
  if (!hostHeader) return false;
  const host = extractHostWithoutPort(hostHeader);
  return host === '127.0.0.1' || host === 'localhost' || host === '::1';
}

export function isAllowedLanHostHeader(hostHeader: string | undefined): boolean {
  if (!hostHeader) return true;
  const host = extractHostWithoutPort(hostHeader);
  if (!host) return false;
  if (host === 'localhost' || isPrivateOrLoopback(host)) return true;
  if (host.endsWith('.local') && /^[a-z0-9.-]+$/.test(host)) return true;
  if (host === os.hostname().toLowerCase()) return true;
  return false;
}

export function validateNuvioExePath(rawPath: string | null): { ok: boolean; normalized: string | null; error?: string } {
  if (rawPath === null || rawPath === undefined) return { ok: true, normalized: null };
  const clean = String(rawPath).trim();
  if (!clean) return { ok: true, normalized: null };
  if (/[\r\n\0]/.test(clean) || clean.length > 512) {
    return { ok: false, normalized: null, error: 'Invalid executable path format.' };
  }
  if (process.platform === 'win32') {
    if (/^(\\\\|\/\/)/.test(clean) || !/^[a-zA-Z]:[\\/]/.test(clean)) {
      return { ok: false, normalized: null, error: 'Path must be a local drive path to a Nuvio .exe executable.' };
    }
    const base = path.win32.basename(clean).toLowerCase();
    if (!base.endsWith('.exe') || !base.includes('nuvio')) {
      return { ok: false, normalized: null, error: 'Path must point to a Nuvio .exe executable.' };
    }
  } else {
    if (/^(\\\\|\/\/)/.test(clean) || !clean.startsWith('/')) {
      return { ok: false, normalized: null, error: 'Path must be an absolute path to a Nuvio executable.' };
    }
    const base = path.posix.basename(clean).toLowerCase();
    if (!base.includes('nuvio')) {
      return { ok: false, normalized: null, error: 'Path must point to a Nuvio executable.' };
    }
  }
  try {
    if (!fs.existsSync(clean) || !fs.statSync(clean).isFile()) {
      return { ok: false, normalized: null, error: 'Selected Nuvio executable was not found on disk.' };
    }
  } catch {
    return { ok: false, normalized: null, error: 'Could not verify selected Nuvio executable.' };
  }
  return { ok: true, normalized: clean };
}

export function readJsonBody(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  maxBytes: number,
  onParsed: (parsed: unknown) => void,
): void {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  let aborted = false;

  req.on('data', (chunk: Buffer) => {
    if (aborted) return;
    totalBytes += chunk.length;
    if (totalBytes > maxBytes) {
      aborted = true;
      res.writeHead(413, { 'Content-Type': 'application/json', Connection: 'close' });
      res.end(
        JSON.stringify({ error: 'PAYLOAD_TOO_LARGE', message: `Request body exceeds ${maxBytes} bytes.` }),
        () => {
          req.socket?.destroy();
        },
      );
      req.pause();
      return;
    }
    chunks.push(chunk);
  });

  req.on('end', () => {
    if (aborted) return;
    const raw = Buffer.concat(chunks).toString('utf8');
    try {
      const parsed = JSON.parse(raw || '{}');
      onParsed(parsed);
    } catch {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'BAD_JSON' }));
    }
  });
}

export function clampDelta(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(-2000, Math.min(2000, Math.round(v)));
}

export function truncate(line: string): string {
  return line.length > 200 ? line.slice(0, 200) + '…' : line;
}

export function pickLanIp(): string {
  const ifaces = os.networkInterfaces();
  let fallback = '127.0.0.1';
  for (const name of Object.keys(ifaces)) {
    for (const addr of ifaces[name] ?? []) {
      if (addr.family === 'IPv4' && !addr.internal && !addr.address.startsWith('169.254.')) {
        if (addr.address.startsWith('192.168.') || addr.address.startsWith('10.')) {
          return addr.address;
        }
        fallback = addr.address;
      }
    }
  }
  return fallback;
}

export function isLoopbackAddress(addr: string): boolean {
  const clean = addr.replace(/^::ffff:/, '').trim();
  return clean === '127.0.0.1' || clean === '::1';
}

export function isPrivateOrLoopback(addr: string): boolean {
  if (!addr) return false;
  const trimmed = addr.trim();
  if (!trimmed || trimmed === '?') return false;
  if (trimmed === '127.0.0.1' || trimmed === '::1' || trimmed === '::ffff:127.0.0.1') return true;
  const clean = trimmed.replace(/^::ffff:/, '');
  if (clean === '127.0.0.1') return true;
  if (/^192\.168\.(\d{1,3})\.(\d{1,3})$/.test(clean) || /^10\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(clean) || /^169\.254\.(\d{1,3})\.(\d{1,3})$/.test(clean)) {
    return clean.split('.').every((oct) => Number(oct) >= 0 && Number(oct) <= 255);
  }
  if (/^172\.(1[6-9]|2\d|3[0-1])\.(\d{1,3})\.(\d{1,3})$/.test(clean)) {
    return clean.split('.').every((oct) => Number(oct) >= 0 && Number(oct) <= 255);
  }
  const lower = clean.toLowerCase();
  if (net.isIP(lower) === 6 && /^(fe[89ab][0-9a-f]|f[cd][0-9a-f]{2}):/.test(lower)) return true;
  return false;
}

export function setWindowsClipboard(text: string): Promise<void> {
  return new Promise((resolve) => {
    try {
      const ps = spawn('powershell.exe', [
        '-NoProfile', '-NonInteractive', '-Command',
        '[Console]::InputEncoding = [System.Text.Encoding]::UTF8; $v = [Console]::In.ReadToEnd(); Set-Clipboard -Value $v',
      ], { windowsHide: true });
      const timer = setTimeout(() => {
        try { ps.kill(); } catch { /* ignore */ }
        resolve();
      }, 2500);
      ps.on('close', () => {
        clearTimeout(timer);
        resolve();
      });
      ps.on('error', () => {
        clearTimeout(timer);
        resolve();
      });
      ps.stdin?.write(text, 'utf8');
      ps.stdin?.end();
    } catch {
      resolve();
    }
  });
}

export function getWindowsClipboard(): Promise<string> {
  return new Promise((resolve) => {
    try {
      const ps = spawn('powershell.exe', [
        '-NoProfile', '-NonInteractive', '-Command',
        '[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; Get-Clipboard -Raw',
      ], { windowsHide: true });
      let out = '';
      const timer = setTimeout(() => {
        try { ps.kill(); } catch { /* ignore */ }
        resolve(out);
      }, 2500);
      ps.stdout?.on('data', (chunk: Buffer) => {
        if (Buffer.byteLength(out, 'utf8') < MAX_CLIPBOARD_BYTES) {
          out += chunk.toString('utf8');
        }
      });
      ps.on('close', () => {
        clearTimeout(timer);
        resolve(out.replace(/\r?\n$/, ''));
      });
      ps.on('error', () => {
        clearTimeout(timer);
        resolve('');
      });
    } catch {
      resolve('');
    }
  });
}
