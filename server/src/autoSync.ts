import * as crypto from 'crypto';
import { normalizePublicTunnelHostname, type AutoSyncConfig } from './config';
import { info, warn } from './logger';
import type { AutoSyncWelcomePayload } from './protocol';

export type AutoSyncStatus = 'disabled' | 'syncing' | 'synced' | 'error';
export type AutoSyncErrorCode = 'invalid_url' | 'unauthorized' | 'network_error' | 'http_error';

export interface AutoSyncPlainPayload {
  v: 1;
  tunnelUrl: string;
  serverId: string;
  updatedAt: number;
}

export interface AutoSyncEncryptedEnvelope {
  v: 1;
  iv: string;
  ciphertext: string;
  updatedAt: number;
}

export interface AutoSyncStateSnapshot {
  enabled: boolean;
  status: AutoSyncStatus;
  lastSyncedAt: number | null;
  error: AutoSyncErrorCode | null;
}

const REQUEST_TIMEOUT_MS = 8_000;
const AUTH_TAG_BYTES = 16;
const IV_BYTES = 12;
const KEY_BYTES = 32;
const SYNC_ID_BYTES = 16;

export function buildAutoSyncAad(syncId: string): Buffer {
  return Buffer.from(`nuvio-autosync-v1:${syncId}`, 'utf8');
}

export function generateAutoSyncCredentials(): { syncId: string; syncKey: string } {
  return {
    syncId: crypto.randomBytes(SYNC_ID_BYTES).toString('hex'),
    syncKey: crypto.randomBytes(KEY_BYTES).toString('base64'),
  };
}

export function encryptAutoSyncPayload(
  payload: AutoSyncPlainPayload,
  syncId: string,
  syncKeyBase64: string,
): AutoSyncEncryptedEnvelope {
  const key = Buffer.from(syncKeyBase64, 'base64');
  if (key.length !== KEY_BYTES) {
    throw new Error('Auto-Sync key must be 32 bytes (Base64 encoded).');
  }
  const iv = crypto.randomBytes(IV_BYTES);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(buildAutoSyncAad(syncId));
  const plaintext = Buffer.from(JSON.stringify(payload), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    v: 1,
    iv: iv.toString('base64'),
    ciphertext: Buffer.concat([encrypted, authTag]).toString('base64'),
    updatedAt: payload.updatedAt,
  };
}

export function decryptAutoSyncPayload(
  envelope: AutoSyncEncryptedEnvelope,
  syncId: string,
  syncKeyBase64: string,
): AutoSyncPlainPayload {
  if (!envelope || envelope.v !== 1) {
    throw new Error('Unsupported Auto-Sync envelope version.');
  }
  const key = Buffer.from(syncKeyBase64, 'base64');
  if (key.length !== KEY_BYTES) {
    throw new Error('Auto-Sync key must be 32 bytes (Base64 encoded).');
  }
  const iv = Buffer.from(envelope.iv, 'base64');
  if (iv.length !== IV_BYTES) {
    throw new Error('Invalid Auto-Sync IV length.');
  }
  const rawCiphertext = Buffer.from(envelope.ciphertext, 'base64');
  if (rawCiphertext.length <= AUTH_TAG_BYTES) {
    throw new Error('Invalid Auto-Sync ciphertext length.');
  }
  const encrypted = rawCiphertext.subarray(0, rawCiphertext.length - AUTH_TAG_BYTES);
  const authTag = rawCiphertext.subarray(rawCiphertext.length - AUTH_TAG_BYTES);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(buildAutoSyncAad(syncId));
  decipher.setAuthTag(authTag);
  const plainBuf = Buffer.concat([decipher.update(encrypted), decipher.final()]);
  return JSON.parse(plainBuf.toString('utf8')) as AutoSyncPlainPayload;
}

export interface AutoSyncManagerOptions {
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  now?: () => number;
}

export class AutoSyncManager {
  private config: AutoSyncConfig;
  private status: AutoSyncStatus;
  private lastSyncedAt: number | null = null;
  private lastSyncedUrl: string | null = null;
  private errorCode: AutoSyncErrorCode | null = null;
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;
  private readonly now: () => number;

  constructor(config: AutoSyncConfig | undefined, options: AutoSyncManagerOptions = {}) {
    this.config = this.cloneNormalized(config);
    this.status = this.isConfigured() ? 'synced' : 'disabled';
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.timeoutMs = Math.max(100, options.timeoutMs ?? REQUEST_TIMEOUT_MS);
    this.now = options.now ?? Date.now;
  }

  private cloneNormalized(config: AutoSyncConfig | undefined): AutoSyncConfig {
    const workerUrl = config?.workerUrl ? normalizePublicTunnelHostname(config.workerUrl) : null;
    const writeSecret = typeof config?.writeSecret === 'string' && config.writeSecret.trim()
      ? config.writeSecret.trim()
      : null;
    const syncId = typeof config?.syncId === 'string' && /^[a-f0-9]{32,64}$/.test(config.syncId.trim())
      ? config.syncId.trim()
      : null;
    const syncKey = typeof config?.syncKey === 'string' && config.syncKey.trim()
      ? config.syncKey.trim()
      : null;
    return {
      enabled: Boolean(config?.enabled && workerUrl && syncId && syncKey),
      workerUrl,
      writeSecret,
      syncId,
      syncKey,
    };
  }

  public isConfigured(): boolean {
    return Boolean(this.config.enabled && this.config.workerUrl && this.config.syncId && this.config.syncKey);
  }

  public getConfig(): AutoSyncConfig {
    return { ...this.config };
  }

  public updateConfig(config: AutoSyncConfig | undefined): void {
    const prevUrl = this.config.workerUrl;
    const prevSyncId = this.config.syncId;
    this.config = this.cloneNormalized(config);
    if (!this.isConfigured()) {
      this.status = 'disabled';
      this.lastSyncedAt = null;
      this.lastSyncedUrl = null;
      this.errorCode = null;
      return;
    }
    if (prevUrl !== this.config.workerUrl || prevSyncId !== this.config.syncId) {
      this.lastSyncedUrl = null;
      this.lastSyncedAt = null;
      this.errorCode = null;
      this.status = 'disabled';
    }
  }

  public getSnapshot(): AutoSyncStateSnapshot {
    if (!this.isConfigured()) {
      return {
        enabled: false,
        status: 'disabled',
        lastSyncedAt: null,
        error: null,
      };
    }
    return {
      enabled: true,
      status: this.status,
      lastSyncedAt: this.lastSyncedAt,
      error: this.errorCode,
    };
  }

  public getWelcomePayload(): AutoSyncWelcomePayload {
    if (!this.isConfigured() || !this.config.workerUrl || !this.config.syncId || !this.config.syncKey) {
      return { enabled: false };
    }
    return {
      enabled: true,
      endpoint: this.config.workerUrl,
      syncId: this.config.syncId,
      syncKey: this.config.syncKey,
    };
  }

  public async publish(
    tunnelUrl: string,
    serverId: string,
    options?: { force?: boolean },
  ): Promise<{ ok: boolean; error: AutoSyncErrorCode | null; updatedAt?: number; skipped?: boolean }> {
    if (!this.isConfigured() || !this.config.workerUrl || !this.config.syncId || !this.config.syncKey) {
      this.status = 'disabled';
      this.errorCode = null;
      return { ok: false, error: 'invalid_url' };
    }

    const normalizedWorker = normalizePublicTunnelHostname(this.config.workerUrl);
    if (!normalizedWorker) {
      this.status = 'error';
      this.errorCode = 'invalid_url';
      return { ok: false, error: 'invalid_url' };
    }

    const cleanTunnelUrl = normalizePublicTunnelHostname(tunnelUrl);
    if (!cleanTunnelUrl) {
      this.status = 'error';
      this.errorCode = 'invalid_url';
      return { ok: false, error: 'invalid_url' };
    }

    if (!options?.force && this.status === 'synced' && this.lastSyncedUrl === cleanTunnelUrl) {
      return { ok: true, error: null, updatedAt: this.lastSyncedAt ?? undefined, skipped: true };
    }

    const updatedAt = this.now();
    const envelope = encryptAutoSyncPayload(
      {
        v: 1,
        tunnelUrl: cleanTunnelUrl,
        serverId,
        updatedAt,
      },
      this.config.syncId,
      this.config.syncKey,
    );

    const targetUrl = `${normalizedWorker}/v1/sync/${this.config.syncId}`;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (this.config.writeSecret) {
      headers.Authorization = `Bearer ${this.config.writeSecret}`;
    }

    this.status = 'syncing';
    this.errorCode = null;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    timer.unref?.();

    try {
      const resp = await this.fetchImpl(targetUrl, {
        method: 'PUT',
        headers,
        body: JSON.stringify(envelope),
        signal: controller.signal,
      });
      if (resp.status === 401 || resp.status === 403) {
        this.status = 'error';
        this.errorCode = 'unauthorized';
        warn(`auto-sync: worker rejected write credentials (HTTP ${resp.status})`);
        return { ok: false, error: 'unauthorized' };
      }
      if (!resp.ok) {
        this.status = 'error';
        this.errorCode = 'http_error';
        warn(`auto-sync: worker returned HTTP ${resp.status}`);
        return { ok: false, error: 'http_error' };
      }

      this.status = 'synced';
      this.lastSyncedAt = updatedAt;
      this.lastSyncedUrl = cleanTunnelUrl;
      this.errorCode = null;
      info('auto-sync: encrypted tunnel URL published to worker');
      return { ok: true, error: null, updatedAt };
    } catch (err) {
      this.status = 'error';
      this.errorCode = 'network_error';
      warn(`auto-sync: publish failed (${(err as Error).message})`);
      return { ok: false, error: 'network_error' };
    } finally {
      clearTimeout(timer);
    }
  }

  public async clearRemote(): Promise<boolean> {
    if (!this.config.workerUrl || !this.config.syncId) {
      return false;
    }
    const normalizedWorker = normalizePublicTunnelHostname(this.config.workerUrl);
    if (!normalizedWorker) {
      return false;
    }
    const targetUrl = `${normalizedWorker}/v1/sync/${this.config.syncId}`;
    const headers: Record<string, string> = {};
    if (this.config.writeSecret) {
      headers.Authorization = `Bearer ${this.config.writeSecret}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    timer.unref?.();

    try {
      const resp = await this.fetchImpl(targetUrl, {
        method: 'DELETE',
        headers,
        signal: controller.signal,
      });
      return resp.ok;
    } catch (err) {
      warn(`auto-sync: best-effort DELETE failed (${(err as Error).message})`);
      return false;
    } finally {
      clearTimeout(timer);
    }
  }
}
