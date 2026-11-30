import * as http from 'node:http';
import { isPrivateLanIpv4 } from './castDiscovery';
import type { CastDevice } from './types';

const AV_TRANSPORT_URN = 'urn:schemas-upnp-org:service:AVTransport:1';

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildDidlMetadata(streamUrl: string, title: string, resolution?: string): string {
  const protocolInfo =
    'http-get:*:video/mpeg:DLNA.ORG_OP=00;DLNA.ORG_CI=1;DLNA.ORG_FLAGS=01700000000000000000000000000000';
  const resAttr = resolution ? ` resolution="${escapeXml(resolution)}"` : '';
  return (
    '<DIDL-Lite xmlns="urn:schemas-upnp-org:metadata-1-0/DIDL-Lite/" ' +
    'xmlns:dc="http://purl.org/dc/elements/1.1/" ' +
    'xmlns:upnp="urn:schemas-upnp-org:metadata-1-0/upnp/">' +
    '<item id="0" parentID="-1" restricted="1">' +
    `<dc:title>${escapeXml(title)}</dc:title>` +
    '<upnp:class>object.item.videoItem.videoBroadcast</upnp:class>' +
    `<res protocolInfo="${protocolInfo}"${resAttr}>${escapeXml(streamUrl)}</res>` +
    '</item>' +
    '</DIDL-Lite>'
  );
}

function soapRequest(opts: {
  host: string;
  port: number;
  controlPath: string;
  action: string;
  innerXml: string;
  timeoutMs?: number;
}): Promise<{ ok: boolean; status: number; body: string }> {
  if (!isPrivateLanIpv4(opts.host)) {
    return Promise.resolve({ ok: false, status: 403, body: 'LAN_ONLY: non-private DLNA host blocked' });
  }
  const envelope =
    '<?xml version="1.0" encoding="utf-8"?>' +
    '<s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" ' +
    's:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/">' +
    '<s:Body>' +
    `<u:${opts.action} xmlns:u="${AV_TRANSPORT_URN}">` +
    opts.innerXml +
    `</u:${opts.action}>` +
    '</s:Body>' +
    '</s:Envelope>';

  const pathClean = opts.controlPath.startsWith('/') ? opts.controlPath : `/${opts.controlPath}`;
  return new Promise((resolve) => {
    const req = http.request(
      {
        host: opts.host,
        port: opts.port,
        path: pathClean,
        method: 'POST',
        timeout: opts.timeoutMs ?? 4500,
        headers: {
          'Content-Type': 'text/xml; charset="utf-8"',
          'SOAPACTION': `"${AV_TRANSPORT_URN}#${opts.action}"`,
          'Content-Length': String(Buffer.byteLength(envelope, 'utf8')),
        },
      },
      (res) => {
        let data = '';
        res.on('data', (c: Buffer) => {
          if (data.length < 32 * 1024) data += c.toString('utf8');
        });
        res.on('end', () => {
          const code = res.statusCode ?? 0;
          resolve({ ok: code >= 200 && code < 300, status: code, body: data });
        });
      },
    );
    req.on('error', (err) => resolve({ ok: false, status: 0, body: err.message }));
    req.on('timeout', () => {
      req.destroy();
      resolve({ ok: false, status: 0, body: 'DLNA SOAP request timeout' });
    });
    req.write(envelope, 'utf8');
    req.end();
  });
}

/** Sends a live MPEG-TS stream URL to a DLNA/UPnP MediaRenderer (SetAVTransportURI + Play). */
export async function startDlnaCast(
  device: CastDevice,
  mpegtsUrl: string,
  title = 'Nuvio DeskRemote',
  resolution?: string,
): Promise<{ ok: boolean; detail: string }> {
  if (!device.avTransportUrl) {
    return { ok: false, detail: `DLNA device "${device.name}" has no AVTransport control URL` };
  }

  // Stop any previous playback cleanly (ignore errors if already stopped)
  await soapRequest({
    host: device.host,
    port: device.port,
    controlPath: device.avTransportUrl,
    action: 'Stop',
    innerXml: '<InstanceID>0</InstanceID>',
    timeoutMs: 2000,
  });

  const metadata = buildDidlMetadata(mpegtsUrl, title, resolution);
  const setUri = await soapRequest({
    host: device.host,
    port: device.port,
    controlPath: device.avTransportUrl,
    action: 'SetAVTransportURI',
    innerXml:
      '<InstanceID>0</InstanceID>' +
      `<CurrentURI>${escapeXml(mpegtsUrl)}</CurrentURI>` +
      `<CurrentURIMetaData>${escapeXml(metadata)}</CurrentURIMetaData>`,
  });
  if (!setUri.ok) {
    return {
      ok: false,
      detail: `DLNA SetAVTransportURI failed (HTTP ${setUri.status}): ${setUri.body.slice(0, 200)}`,
    };
  }

  const play = await soapRequest({
    host: device.host,
    port: device.port,
    controlPath: device.avTransportUrl,
    action: 'Play',
    innerXml: '<InstanceID>0</InstanceID><Speed>1</Speed>',
  });
  if (!play.ok) {
    return {
      ok: false,
      detail: `DLNA Play failed (HTTP ${play.status}): ${play.body.slice(0, 200)}`,
    };
  }

  return { ok: true, detail: `DLNA playing on ${device.name}` };
}

/** Sends SOAP Stop to a DLNA MediaRenderer. */
export async function stopDlnaCast(device: CastDevice): Promise<void> {
  if (!device.avTransportUrl) return;
  await soapRequest({
    host: device.host,
    port: device.port,
    controlPath: device.avTransportUrl,
    action: 'Stop',
    innerXml: '<InstanceID>0</InstanceID>',
    timeoutMs: 2500,
  });
}
