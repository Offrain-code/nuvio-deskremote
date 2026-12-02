import * as tls from 'node:tls';
import { isPrivateLanIpv4 } from './castDiscovery';
import type { CastDevice } from './types';

/**
 * Native Node.js Chromecast CastV2 client (zero external npm dependencies).
 *
 * Implements the CastV2 TLS wire framing (uint32 BE length + protobuf `CastMessage`)
 * and controls the free Google Default Media Receiver (`CC1AD845`) to play local HLS streams.
 */

const DEFAULT_MEDIA_RECEIVER_APP_ID = 'CC1AD845';
const NS_CONNECTION = 'urn:x-cast:com.google.cast.tp.connection';
const NS_HEARTBEAT = 'urn:x-cast:com.google.cast.tp.heartbeat';
const NS_RECEIVER = 'urn:x-cast:com.google.cast.receiver';
const NS_MEDIA = 'urn:x-cast:com.google.cast.media';
const SENDER_ID = 'sender-0';
const RECEIVER_ID = 'receiver-0';

export interface CastMessageFrame {
  protocolVersion: number;
  sourceId: string;
  destinationId: string;
  namespace: string;
  payloadType: number; // 0 = STRING, 1 = BINARY
  payloadUtf8?: string;
}

function encodeVarint(value: number): Buffer {
  const bytes: number[] = [];
  let v = value >>> 0;
  while (v >= 0x80) {
    bytes.push((v & 0x7f) | 0x80);
    v >>>= 7;
  }
  bytes.push(v);
  return Buffer.from(bytes);
}

function decodeVarint(buf: Buffer, offset: number): { value: number; next: number } {
  let result = 0;
  let shift = 0;
  let pos = offset;
  while (pos < buf.length) {
    const b = buf[pos++];
    result |= (b & 0x7f) << shift;
    if ((b & 0x80) === 0) break;
    shift += 7;
    if (shift > 35) break;
  }
  return { value: result >>> 0, next: pos };
}

function encodeStringField(fieldNum: number, str: string): Buffer {
  const data = Buffer.from(str, 'utf8');
  const tag = (fieldNum << 3) | 2; // wire type 2 = length-delimited
  return Buffer.concat([encodeVarint(tag), encodeVarint(data.length), data]);
}

function encodeVarintField(fieldNum: number, value: number): Buffer {
  const tag = (fieldNum << 3) | 0; // wire type 0 = varint
  return Buffer.concat([encodeVarint(tag), encodeVarint(value)]);
}

/** Encodes a `CastMessage` protobuf payload (without the 4-byte CastV2 length prefix). */
export function encodeCastMessage(msg: CastMessageFrame): Buffer {
  const parts: Buffer[] = [
    encodeVarintField(1, msg.protocolVersion),
    encodeStringField(2, msg.sourceId),
    encodeStringField(3, msg.destinationId),
    encodeStringField(4, msg.namespace),
    encodeVarintField(5, msg.payloadType),
  ];
  if (msg.payloadUtf8 !== undefined) {
    parts.push(encodeStringField(6, msg.payloadUtf8));
  }
  return Buffer.concat(parts);
}

/** Decodes a `CastMessage` protobuf payload. */
export function decodeCastMessage(buf: Buffer): CastMessageFrame {
  const out: CastMessageFrame = {
    protocolVersion: 0,
    sourceId: '',
    destinationId: '',
    namespace: '',
    payloadType: 0,
  };
  let pos = 0;
  while (pos < buf.length) {
    const tagRes = decodeVarint(buf, pos);
    pos = tagRes.next;
    const fieldNum = tagRes.value >>> 3;
    const wireType = tagRes.value & 0x07;
    if (wireType === 0) {
      const val = decodeVarint(buf, pos);
      pos = val.next;
      if (fieldNum === 1) out.protocolVersion = val.value;
      else if (fieldNum === 5) out.payloadType = val.value;
    } else if (wireType === 2) {
      const len = decodeVarint(buf, pos);
      pos = len.next;
      const end = Math.min(buf.length, pos + len.value);
      const slice = buf.subarray(pos, end);
      pos = end;
      if (fieldNum === 2) out.sourceId = slice.toString('utf8');
      else if (fieldNum === 3) out.destinationId = slice.toString('utf8');
      else if (fieldNum === 4) out.namespace = slice.toString('utf8');
      else if (fieldNum === 6) out.payloadUtf8 = slice.toString('utf8');
    } else {
      break;
    }
  }
  return out;
}

/** Active Chromecast CastV2 session controller. */
export class ChromecastSession {
  private socket: tls.TLSSocket | null = null;
  private accum: Buffer = Buffer.alloc(0);
  private heartbeatTimer: NodeJS.Timeout | null = null;
  private reqId = 1;
  private transportId: string | null = null;
  private sessionId: string | null = null;
  private mediaSessionId: number | null = null;
  private pending = new Map<number, (payload: Record<string, unknown>) => void>();
  private closed = false;

  public async start(
    device: CastDevice,
    hlsUrl: string,
    title = 'Nuvio DeskRemote',
  ): Promise<{ ok: boolean; detail: string }> {
    if (!isPrivateLanIpv4(device.host)) {
      return { ok: false, detail: 'LAN_ONLY: non-private Chromecast host blocked' };
    }

    try {
      await this.connectTls(device.host, device.port || 8009);
      this.sendJson(RECEIVER_ID, NS_CONNECTION, { type: 'CONNECT' });
      this.startHeartbeat();

      // Launch Google Default Media Receiver (free, no registration required)
      const launchRes = await this.sendRequest(RECEIVER_ID, NS_RECEIVER, {
        type: 'LAUNCH',
        appId: DEFAULT_MEDIA_RECEIVER_APP_ID,
      });

      const statusObj = launchRes.status as { applications?: Array<{ appId?: string; transportId?: string; sessionId?: string }> } | undefined;
      const app = statusObj?.applications?.find((a) => a.appId === DEFAULT_MEDIA_RECEIVER_APP_ID) ?? statusObj?.applications?.[0];
      if (!app?.transportId || !app?.sessionId) {
        this.close();
        return { ok: false, detail: 'Chromecast did not return a Default Media Receiver transportId' };
      }

      this.transportId = app.transportId;
      this.sessionId = app.sessionId;
      this.sendJson(this.transportId, NS_CONNECTION, { type: 'CONNECT' });

      const loadRes = await this.sendRequest(this.transportId, NS_MEDIA, {
        type: 'LOAD',
        autoplay: true,
        currentTime: 0,
        media: {
          contentId: hlsUrl,
          contentType: 'application/x-mpegurl',
          streamType: 'LIVE',
          metadata: {
            metadataType: 0,
            title,
          },
        },
      });

      if (loadRes.type === 'LOAD_FAILED' || loadRes.type === 'INVALID_REQUEST') {
        this.close();
        return { ok: false, detail: `Chromecast media LOAD rejected: ${String(loadRes.type)}` };
      }

      const mediaList = loadRes.status as Array<{ mediaSessionId?: number }> | undefined;
      this.mediaSessionId = mediaList?.[0]?.mediaSessionId ?? null;
      return { ok: true, detail: `Chromecast playing on ${device.name}` };
    } catch (err) {
      this.close();
      return { ok: false, detail: `Chromecast error: ${(err as Error).message}` };
    }
  }

  public async stop(): Promise<void> {
    if (this.closed) return;
    try {
      if (this.transportId && this.mediaSessionId !== null) {
        this.sendJson(this.transportId, NS_MEDIA, {
          type: 'STOP',
          mediaSessionId: this.mediaSessionId,
          requestId: this.nextReqId(),
        });
      }
      if (this.sessionId) {
        this.sendJson(RECEIVER_ID, NS_RECEIVER, {
          type: 'STOP',
          sessionId: this.sessionId,
          requestId: this.nextReqId(),
        });
      }
    } catch {
      // ignore
    }
    this.close();
  }

  public close(): void {
    if (this.closed) return;
    this.closed = true;
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const [, resolve] of this.pending) {
      resolve({ type: 'CLOSED' });
    }
    this.pending.clear();
    if (this.socket) {
      try {
        this.socket.destroy();
      } catch {
        // ignore
      }
      this.socket = null;
    }
  }

  private nextReqId(): number {
    this.reqId += 1;
    return this.reqId;
  }

  private connectTls(host: string, port: number): Promise<void> {
    if (!isPrivateLanIpv4(host)) {
      return Promise.reject(new Error('Chromecast TLS connection refused: non-LAN host'));
    }
    return new Promise((resolve, reject) => {
      const sock = tls.connect(
        {
          host,
          port,
          // Chromecast devices use self-signed device certificates on LAN port 8009 (LAN-only verified above).
          rejectUnauthorized: false,
        },
        () => {
          this.socket = sock;
          resolve();
        },
      );
      sock.setTimeout(6000);
      sock.on('timeout', () => {
        sock.destroy();
        reject(new Error('Chromecast TLS connection timeout'));
      });
      sock.on('error', (err) => {
        reject(err);
      });
      sock.on('data', (chunk: Buffer) => this.onData(chunk));
      sock.on('close', () => this.close());
    });
  }

  private startHeartbeat(): void {
    this.heartbeatTimer = setInterval(() => {
      if (this.closed) return;
      try {
        this.sendJson(RECEIVER_ID, NS_HEARTBEAT, { type: 'PING' });
      } catch {
        this.close();
      }
    }, 5000);
    this.heartbeatTimer.unref?.();
  }

  private sendJson(destinationId: string, namespace: string, payload: Record<string, unknown>): void {
    if (!this.socket || this.socket.destroyed) return;
    const encoded = encodeCastMessage({
      protocolVersion: 0, // CASTV2_1_0
      sourceId: SENDER_ID,
      destinationId,
      namespace,
      payloadType: 0, // STRING
      payloadUtf8: JSON.stringify(payload),
    });
    const header = Buffer.allocUnsafe(4);
    header.writeUInt32BE(encoded.length, 0);
    this.socket.write(Buffer.concat([header, encoded]));
  }

  private sendRequest(
    destinationId: string,
    namespace: string,
    payload: Record<string, unknown>,
    timeoutMs = 8000,
  ): Promise<Record<string, unknown>> {
    const requestId = this.nextReqId();
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(requestId);
        reject(new Error(`Chromecast request timeout (${String(payload.type)})`));
      }, timeoutMs);
      timer.unref?.();

      this.pending.set(requestId, (resp) => {
        clearTimeout(timer);
        resolve(resp);
      });
      this.sendJson(destinationId, namespace, { ...payload, requestId });
    });
  }

  private onData(chunk: Buffer): void {
    this.accum = this.accum.length > 0 ? Buffer.concat([this.accum, chunk]) : chunk;
    while (this.accum.length >= 4) {
      const msgLen = this.accum.readUInt32BE(0);
      if (msgLen > 1024 * 1024) {
        this.close();
        return;
      }
      if (this.accum.length < 4 + msgLen) return;
      const body = this.accum.subarray(4, 4 + msgLen);
      this.accum = Buffer.from(this.accum.subarray(4 + msgLen));
      try {
        const frame = decodeCastMessage(body);
        if (frame.payloadType === 0 && frame.payloadUtf8) {
          const parsed = JSON.parse(frame.payloadUtf8) as Record<string, unknown>;
          if (frame.namespace === NS_HEARTBEAT && parsed.type === 'PING') {
            this.sendJson(frame.sourceId || RECEIVER_ID, NS_HEARTBEAT, { type: 'PONG' });
            continue;
          }
          const reqId = typeof parsed.requestId === 'number' ? parsed.requestId : null;
          if (reqId !== null && this.pending.has(reqId)) {
            const cb = this.pending.get(reqId);
            this.pending.delete(reqId);
            cb?.(parsed);
          }
        }
      } catch {
        // ignore malformed JSON/protobuf frames
      }
    }
  }
}
