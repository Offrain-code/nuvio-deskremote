import * as dgram from 'node:dgram';
import * as http from 'node:http';
import type { CastDevice } from './types';

const SSDP_ADDR = '239.255.255.250';
const SSDP_PORT = 1900;
const MDNS_ADDR = '224.0.0.251';
const MDNS_PORT = 5353;

/** Strict IPv4 RFC1918 / loopback check to prevent SSRF via untrusted SSDP LOCATION headers. */
export function isPrivateLanIpv4(ip: string): boolean {
  const clean = ip.trim().replace(/^::ffff:/i, '');
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(clean);
  if (!m) return false;
  const a = Number(m[1]);
  const b = Number(m[2]);
  const c = Number(m[3]);
  const d = Number(m[4]);
  if (a > 255 || b > 255 || c > 255 || d > 255) return false;
  if (a === 10) return true;
  if (a === 127) return true;
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 169 && b === 254) return true;
  return false;
}

function encodeDnsName(name: string): Buffer {
  const parts = name.split('.');
  const bufs = parts.map((p) => Buffer.concat([Buffer.from([p.length]), Buffer.from(p, 'utf8')]));
  bufs.push(Buffer.from([0]));
  return Buffer.concat(bufs);
}

function buildMdnsPtrQuery(service: string): Buffer {
  const header = Buffer.from([0x00, 0x00, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00]);
  const qname = encodeDnsName(service);
  const qtype = Buffer.from([0x00, 0x0c, 0x00, 0x01]); // PTR, IN
  return Buffer.concat([header, qname, qtype]);
}

function readDnsName(buf: Buffer, offset: number): { name: string; nextOffset: number } {
  const labels: string[] = [];
  let jumped = false;
  let origOffset = offset;
  let safety = 0;
  while (offset < buf.length && safety++ < 64) {
    const len = buf[offset];
    if (len === 0) {
      offset += 1;
      break;
    }
    if ((len & 0xc0) === 0xc0) {
      if (offset + 1 >= buf.length) break;
      if (!jumped) origOffset = offset + 2;
      offset = ((len & 0x3f) << 8) | buf[offset + 1];
      jumped = true;
    } else {
      offset += 1;
      if (offset + len > buf.length) break;
      labels.push(buf.subarray(offset, offset + len).toString('utf8'));
      offset += len;
    }
  }
  return { name: labels.join('.'), nextOffset: jumped ? origOffset : offset };
}

function fetchLanXml(urlStr: string, timeoutMs = 2000): Promise<string | null> {
  return new Promise((resolve) => {
    let parsed: URL;
    try {
      parsed = new URL(urlStr);
    } catch {
      return resolve(null);
    }
    if (parsed.protocol !== 'http:' || !isPrivateLanIpv4(parsed.hostname)) {
      return resolve(null);
    }
    const req = http.get(
      {
        hostname: parsed.hostname,
        port: parsed.port ? Number(parsed.port) : 80,
        path: parsed.pathname + parsed.search,
        timeout: timeoutMs,
      },
      (res) => {
        if ((res.statusCode ?? 0) >= 400) {
          res.resume();
          return resolve(null);
        }
        let data = '';
        res.on('data', (chunk: Buffer) => {
          if (data.length < 64 * 1024) data += chunk.toString('utf8');
        });
        res.on('end', () => resolve(data));
      },
    );
    req.on('error', () => resolve(null));
    req.on('timeout', () => {
      req.destroy();
      resolve(null);
    });
  });
}

function extractXmlTag(xml: string, tag: string): string | undefined {
  const m = new RegExp(`<${tag}[^>]*>([^<]+)</${tag}>`, 'i').exec(xml);
  return m ? m[1].trim() : undefined;
}

function extractServiceControlUrl(xml: string, serviceFragment: string): string | undefined {
  const blocks = xml.split(/<service>/i).slice(1);
  for (const block of blocks) {
    if (block.toLowerCase().includes(serviceFragment.toLowerCase())) {
      const m = /<controlURL>([^<]+)<\/controlURL>/i.exec(block);
      if (m) {
        const raw = m[1].trim();
        return raw.startsWith('/') ? raw : `/${raw}`;
      }
    }
  }
  return undefined;
}

/** Discovers DLNA MediaRenderers (AVTransport) on the local network via SSDP M-SEARCH. */
export async function discoverDlnaDevices(timeoutMs = 2500): Promise<CastDevice[]> {
  const locations = new Map<string, string>(); // location -> ip

  await new Promise<void>((resolve) => {
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      try {
        socket.close();
      } catch {
        // ignore
      }
      resolve();
    };

    socket.on('error', () => finish());
    socket.on('message', (msg, rinfo) => {
      if (!isPrivateLanIpv4(rinfo.address)) return;
      const text = msg.toString('utf8');
      const locMatch = /^LOCATION:\s*(.+)$/im.exec(text);
      if (locMatch) {
        const loc = locMatch[1].trim();
        if (!locations.has(loc)) {
          locations.set(loc, rinfo.address);
        }
      }
    });

    socket.bind(0, () => {
      const searchTargets = [
        'urn:schemas-upnp-org:device:MediaRenderer:1',
        'urn:schemas-upnp-org:service:AVTransport:1',
      ];
      for (const st of searchTargets) {
        const packet = Buffer.from(
          'M-SEARCH * HTTP/1.1\r\n' +
            `HOST: ${SSDP_ADDR}:${SSDP_PORT}\r\n` +
            'MAN: "ssdp:discover"\r\n' +
            'MX: 2\r\n' +
            `ST: ${st}\r\n\r\n`,
          'utf8',
        );
        try {
          socket.send(packet, 0, packet.length, SSDP_PORT, SSDP_ADDR);
        } catch {
          // ignore send errors on offline interfaces
        }
      }
    });

    const timer = setTimeout(finish, timeoutMs);
    timer.unref?.();
  });

  const devices: CastDevice[] = [];
  const seenIds = new Set<string>();

  await Promise.all(
    Array.from(locations.entries()).map(async ([location]) => {
      const xml = await fetchLanXml(location, 1800);
      if (!xml) return;
      const avTransportUrl = extractServiceControlUrl(xml, 'AVTransport');
      if (!avTransportUrl) return;

      let parsed: URL;
      try {
        parsed = new URL(location);
      } catch {
        return;
      }
      const host = parsed.hostname;
      const port = parsed.port ? Number(parsed.port) : 80;
      const id = `dlna:${host}:${port}`;
      if (seenIds.has(id)) return;
      seenIds.add(id);

      const friendlyName = extractXmlTag(xml, 'friendlyName') ?? `DLNA TV (${host})`;
      const manufacturer = extractXmlTag(xml, 'manufacturer');
      const model = extractXmlTag(xml, 'modelName');
      const renderingControlUrl = extractServiceControlUrl(xml, 'RenderingControl');

      devices.push({
        id,
        name: friendlyName,
        protocol: 'dlna',
        host,
        port,
        manufacturer,
        model,
        avTransportUrl,
        renderingControlUrl,
      });
    }),
  );

  return devices.sort((a, b) => a.name.localeCompare(b.name));
}

interface RawCastMdns {
  ip: string;
  port: number;
  friendlyName?: string;
  model?: string;
  instanceName?: string;
}

/** Discovers Chromecast / Google Cast receivers on the LAN via mDNS (`_googlecast._tcp.local`). */
export async function discoverChromecastDevices(timeoutMs = 2500): Promise<CastDevice[]> {
  const byIp = new Map<string, RawCastMdns>();

  await new Promise<void>((resolve) => {
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    let closed = false;
    const finish = () => {
      if (closed) return;
      closed = true;
      try {
        socket.close();
      } catch {
        // ignore
      }
      resolve();
    };

    socket.on('error', () => finish());
    socket.on('message', (msg, rinfo) => {
      if (!isPrivateLanIpv4(rinfo.address) || msg.length < 12) return;
      try {
        const qdCount = msg.readUInt16BE(4);
        const anCount = msg.readUInt16BE(6);
        const nsCount = msg.readUInt16BE(8);
        const arCount = msg.readUInt16BE(10);
        let offset = 12;
        for (let i = 0; i < qdCount; i += 1) {
          const q = readDnsName(msg, offset);
          offset = q.nextOffset + 4;
        }
        const total = anCount + nsCount + arCount;
        let sawGoogleCast = false;
        const entry: RawCastMdns = byIp.get(rinfo.address) ?? { ip: rinfo.address, port: 8009 };

        for (let i = 0; i < total && offset < msg.length; i += 1) {
          const rr = readDnsName(msg, offset);
          offset = rr.nextOffset;
          if (offset + 10 > msg.length) break;
          const type = msg.readUInt16BE(offset);
          const rdlen = msg.readUInt16BE(offset + 8);
          offset += 10;
          const rdataStart = offset;
          const rdataEnd = offset + rdlen;
          if (rdataEnd > msg.length) break;

          const lowerName = rr.name.toLowerCase();
          if (type === 12 && lowerName.includes('_googlecast._tcp')) {
            const target = readDnsName(msg, rdataStart).name;
            sawGoogleCast = true;
            entry.instanceName = target.split('._googlecast._tcp')[0];
          } else if (type === 33 && lowerName.includes('_googlecast._tcp')) {
            sawGoogleCast = true;
            const port = msg.readUInt16BE(rdataStart + 4);
            if (port > 0) entry.port = port;
          } else if (type === 16 && lowerName.includes('_googlecast._tcp')) {
            sawGoogleCast = true;
            let p = rdataStart;
            while (p < rdataEnd) {
              const len = msg[p++];
              if (p + len <= rdataEnd) {
                const kv = msg.subarray(p, p + len).toString('utf8');
                const eq = kv.indexOf('=');
                if (eq > 0) {
                  const k = kv.slice(0, eq);
                  const v = kv.slice(eq + 1);
                  if (k === 'fn' && v) entry.friendlyName = v;
                  if (k === 'md' && v) entry.model = v;
                }
              }
              p += len;
            }
          }
          offset = rdataEnd;
        }

        if (sawGoogleCast) {
          byIp.set(rinfo.address, entry);
        }
      } catch {
        // ignore malformed mDNS packets
      }
    });

    const sendQuery = () => {
      const pkt = buildMdnsPtrQuery('_googlecast._tcp.local');
      try {
        socket.send(pkt, 0, pkt.length, MDNS_PORT, MDNS_ADDR);
      } catch {
        // ignore
      }
    };

    socket.bind(0, () => {
      sendQuery();
      const retry = setTimeout(() => {
        if (!closed) sendQuery();
      }, 800);
      retry.unref?.();
    });

    const timer = setTimeout(finish, timeoutMs);
    timer.unref?.();
  });

  const devices: CastDevice[] = [];
  for (const item of byIp.values()) {
    devices.push({
      id: `chromecast:${item.ip}:${item.port}`,
      name: item.friendlyName || item.instanceName || `Chromecast (${item.ip})`,
      protocol: 'chromecast',
      host: item.ip,
      port: item.port,
      manufacturer: 'Google',
      model: item.model ?? 'Chromecast',
    });
  }
  return devices.sort((a, b) => a.name.localeCompare(b.name));
}

/** Runs DLNA + Chromecast LAN discovery in parallel and appends the built-in LAN Web Receiver target. */
export async function discoverAllCastDevices(opts: {
  lanIp: string;
  port: number;
  timeoutMs?: number;
}): Promise<CastDevice[]> {
  const timeoutMs = opts.timeoutMs ?? 2500;
  const [dlna, chromecast] = await Promise.all([
    discoverDlnaDevices(timeoutMs),
    discoverChromecastDevices(timeoutMs),
  ]);

  const webTarget: CastDevice = {
    id: 'web:lan',
    name: `Navegador da TV (${opts.lanIp}:${opts.port}/tv)`,
    protocol: 'web',
    host: opts.lanIp,
    port: opts.port,
    manufacturer: 'Nuvio DeskRemote',
    model: 'Web Receiver LAN',
  };

  return [...chromecast, ...dlna, webTarget];
}
