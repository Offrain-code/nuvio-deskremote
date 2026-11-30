export type CastProfile = '720p30' | '1080p30' | '1080p60';

export type CastFormat = 'hls' | 'mpegts' | 'both';

export type CastStreamStatus = 'idle' | 'starting' | 'running' | 'error';

export type CastDeviceProtocol = 'dlna' | 'chromecast' | 'web';

export interface CastDevice {
  id: string;
  name: string;
  protocol: CastDeviceProtocol;
  host: string;
  port: number;
  manufacturer?: string;
  model?: string;
  /** DLNA AVTransport SOAP control path (e.g. /dmr/control_2). */
  avTransportUrl?: string;
  /** DLNA RenderingControl SOAP control path (optional). */
  renderingControlUrl?: string;
}

export interface CastSessionState {
  status: CastStreamStatus;
  device: CastDevice | null;
  profile: CastProfile;
  monitor: number;
  audioEnabled: boolean;
  webReceiverUrl: string;
  hlsUrl: string | null;
  mpegtsUrl: string | null;
  detail: string | null;
}

export interface CastProfileSpec {
  profile: CastProfile;
  width: number;
  height: number;
  fps: number;
  videoBitrateKbps: number;
  maxRateKbps: number;
  bufSizeKbps: number;
  audioBitrateKbps: number;
  preset: 'ultrafast' | 'superfast' | 'veryfast';
}

export interface CastStartOptions {
  profile?: CastProfile;
  monitor?: number;
  audio?: boolean;
  format?: CastFormat;
  drawMouse?: boolean;
  /** Default: 'screen'. Use 'synthetic' for self-tests or diagnostics without desktop capture. */
  videoSource?: 'screen' | 'synthetic';
}

export interface CastStreamUrls {
  hls: string | null;
  mpegts: string | null;
}

export interface CastStreamSnapshot {
  status: CastStreamStatus;
  profile: CastProfile;
  monitor: number;
  audioEnabled: boolean;
  format: CastFormat;
  width: number;
  height: number;
  fps: number;
  startedAt: string | null;
  activeTsClients: number;
  hlsReady: boolean;
  urls: CastStreamUrls;
  detail: string | null;
}

const CAST_PROFILES: Record<CastProfile, CastProfileSpec> = {
  '720p30': {
    profile: '720p30',
    width: 1280,
    height: 720,
    fps: 30,
    videoBitrateKbps: 3000,
    maxRateKbps: 3800,
    bufSizeKbps: 4500,
    audioBitrateKbps: 128,
    preset: 'superfast',
  },
  '1080p30': {
    profile: '1080p30',
    width: 1920,
    height: 1080,
    fps: 30,
    videoBitrateKbps: 4800,
    maxRateKbps: 6000,
    bufSizeKbps: 7200,
    audioBitrateKbps: 128,
    preset: 'superfast',
  },
  '1080p60': {
    profile: '1080p60',
    width: 1920,
    height: 1080,
    fps: 60,
    videoBitrateKbps: 7000,
    maxRateKbps: 8800,
    bufSizeKbps: 10500,
    audioBitrateKbps: 160,
    preset: 'superfast',
  },
};

export function isValidCastProfile(value: unknown): value is CastProfile {
  return value === '720p30' || value === '1080p30' || value === '1080p60';
}

export function isValidCastFormat(value: unknown): value is CastFormat {
  return value === 'hls' || value === 'mpegts' || value === 'both';
}

export function resolveCastProfile(profile?: CastProfile): CastProfileSpec {
  if (profile && profile in CAST_PROFILES) {
    return CAST_PROFILES[profile];
  }
  return CAST_PROFILES['720p30'];
}
