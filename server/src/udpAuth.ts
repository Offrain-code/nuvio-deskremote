import crypto from 'node:crypto';

export const UDP_MOUSE_REL_OPCODE = 0x12;
export const UDP_MOUSE_ABS_OPCODE = 0x13;
export const UDP_MOUSE_REL_LENGTH = 17;
export const UDP_MOUSE_ABS_LENGTH = 18;
export const UDP_HMAC_TAG_LENGTH = 8;

export interface UdpMouseCredentials {
  sessionId: number;
  key: Buffer;
}

export interface AuthorizedUdpSession {
  deviceId: string;
  ip: string;
  key: Buffer;
}

export type VerifiedUdpMousePacket =
  | { kind: 'rel'; dx: number; dy: number; deviceId: string }
  | { kind: 'abs'; monitor: number; nx: number; ny: number; deviceId: string };

/**
 * Derives deterministic UDP mouse fast-path credentials from a paired device's SHA-256 tokenHash.
 * Mirrors the Android client contract:
 * - sessionId (uint32 BE) = SHA-256("nuvio-udp-sid-v1:" + tokenHash)[0..4]
 * - udpKey (32 bytes)     = SHA-256("nuvio-udp-key-v1:" + tokenHash)
 */
export function deriveUdpMouseCredentials(tokenHash: string): UdpMouseCredentials {
  const normalized = tokenHash.trim().toLowerCase();
  const sessionId = crypto
    .createHash('sha256')
    .update(`nuvio-udp-sid-v1:${normalized}`)
    .digest()
    .readUInt32BE(0);
  const key = crypto
    .createHash('sha256')
    .update(`nuvio-udp-key-v1:${normalized}`)
    .digest();
  return { sessionId, key };
}

/**
 * Builds an authenticated relative UDP mouse packet (0x12, 17 bytes exact):
 * [0]=0x12, [1..2]=dx (int16 BE), [3..4]=dy (int16 BE), [5..8]=sessionId (uint32 BE),
 * [9..16]=HMAC-SHA256(key, msg[0..9])[0..8]
 */
export function buildAuthenticatedUdpRelativePacket(
  dx: number,
  dy: number,
  sessionId: number,
  key: Buffer,
): Buffer {
  const buf = Buffer.alloc(UDP_MOUSE_REL_LENGTH);
  buf[0] = UDP_MOUSE_REL_OPCODE;
  buf.writeInt16BE(Math.max(-32768, Math.min(32767, Math.trunc(dx))), 1);
  buf.writeInt16BE(Math.max(-32768, Math.min(32767, Math.trunc(dy))), 3);
  buf.writeUInt32BE(sessionId >>> 0, 5);
  const tag = crypto.createHmac('sha256', key).update(buf.subarray(0, 9)).digest().subarray(0, UDP_HMAC_TAG_LENGTH);
  tag.copy(buf, 9);
  return buf;
}

/**
 * Builds an authenticated absolute UDP mouse packet (0x13, 18 bytes exact):
 * [0]=0x13, [1]=monitor (uint8), [2..3]=nx*65535 (uint16 BE), [4..5]=ny*65535 (uint16 BE),
 * [6..9]=sessionId (uint32 BE), [10..17]=HMAC-SHA256(key, msg[0..10])[0..8]
 */
export function buildAuthenticatedUdpAbsolutePacket(
  monitor: number,
  nx: number,
  ny: number,
  sessionId: number,
  key: Buffer,
): Buffer {
  const buf = Buffer.alloc(UDP_MOUSE_ABS_LENGTH);
  buf[0] = UDP_MOUSE_ABS_OPCODE;
  buf[1] = Math.max(0, Math.min(255, Math.trunc(monitor)));
  const qx = Math.round(Math.max(0, Math.min(1, nx)) * 65535);
  const qy = Math.round(Math.max(0, Math.min(1, ny)) * 65535);
  buf.writeUInt16BE(qx, 2);
  buf.writeUInt16BE(qy, 4);
  buf.writeUInt32BE(sessionId >>> 0, 6);
  const tag = crypto.createHmac('sha256', key).update(buf.subarray(0, 10)).digest().subarray(0, UDP_HMAC_TAG_LENGTH);
  tag.copy(buf, 10);
  return buf;
}

/**
 * Verifies an authenticated UDP mouse packet (0x12 or 0x13) against active LAN sessions.
 * Legacy unauthenticated 0x02/0x03 packets are rejected.
 */
export function verifyAuthenticatedUdpMousePacket(
  msg: Buffer,
  sessionsBySid: ReadonlyMap<number, AuthorizedUdpSession>,
  senderIp: string,
): VerifiedUdpMousePacket | null {
  const cleanIp = senderIp.replace(/^::ffff:/, '').trim();
  if (!cleanIp) return null;

  if (msg.length === UDP_MOUSE_REL_LENGTH && msg[0] === UDP_MOUSE_REL_OPCODE) {
    const sessionId = msg.readUInt32BE(5);
    const entry = sessionsBySid.get(sessionId);
    if (!entry || entry.ip !== cleanIp) return null;
    const expectedTag = crypto
      .createHmac('sha256', entry.key)
      .update(msg.subarray(0, 9))
      .digest()
      .subarray(0, UDP_HMAC_TAG_LENGTH);
    if (!crypto.timingSafeEqual(expectedTag, msg.subarray(9, UDP_MOUSE_REL_LENGTH))) {
      return null;
    }
    return {
      kind: 'rel',
      dx: msg.readInt16BE(1),
      dy: msg.readInt16BE(3),
      deviceId: entry.deviceId,
    };
  }

  if (msg.length === UDP_MOUSE_ABS_LENGTH && msg[0] === UDP_MOUSE_ABS_OPCODE) {
    const sessionId = msg.readUInt32BE(6);
    const entry = sessionsBySid.get(sessionId);
    if (!entry || entry.ip !== cleanIp) return null;
    const expectedTag = crypto
      .createHmac('sha256', entry.key)
      .update(msg.subarray(0, 10))
      .digest()
      .subarray(0, UDP_HMAC_TAG_LENGTH);
    if (!crypto.timingSafeEqual(expectedTag, msg.subarray(10, UDP_MOUSE_ABS_LENGTH))) {
      return null;
    }
    return {
      kind: 'abs',
      monitor: msg[1],
      nx: msg.readUInt16BE(2) / 65535,
      ny: msg.readUInt16BE(4) / 65535,
      deviceId: entry.deviceId,
    };
  }

  return null;
}
