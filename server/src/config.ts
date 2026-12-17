import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';

export type ScreenProfile = '720p30' | '720p60' | '1080p30' | '1080p60';

export interface IceServerConfig {
  urls: string[];
  username?: string;
  credential?: string;
}

export const DEFAULT_ICE_SERVERS: IceServerConfig[] = [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] },
];

/** Resolves configured ICE servers (STUN defaults + optional TURN via config.json or NUVIO_TURN_* env vars). */
export function resolveIceServers(cfg: Config): IceServerConfig[] {
  const list: IceServerConfig[] = [];
  const configured = cfg.screen.iceServers && cfg.screen.iceServers.length > 0
    ? cfg.screen.iceServers
    : DEFAULT_ICE_SERVERS;
  for (const entry of configured) {
    const urls = (Array.isArray(entry.urls) ? entry.urls : []).map((u) => u.trim()).filter(Boolean);
    if (urls.length > 0) {
      list.push({
        urls,
        ...(entry.username ? { username: entry.username } : {}),
        ...(entry.credential ? { credential: entry.credential } : {}),
      });
    }
  }
  const envTurnUrls = (process.env.NUVIO_TURN_URLS ?? '')
    .split(',')
    .map((u) => u.trim())
    .filter(Boolean);
  if (envTurnUrls.length > 0) {
    const username = process.env.NUVIO_TURN_USERNAME?.trim() || undefined;
    const credential = process.env.NUVIO_TURN_CREDENTIAL?.trim() || undefined;
    list.push({
      urls: envTurnUrls,
      ...(username ? { username } : {}),
      ...(credential ? { credential } : {}),
    });
  }
  return list;
}

/** Converts IceServerConfig entries into libdatachannel URL strings (embedding TURN user:pass@ when present). */
export function formatNodeDataChannelIceUrls(servers: IceServerConfig[]): string[] {
  const out: string[] = [];
  for (const srv of servers) {
    for (const raw of srv.urls) {
      const url = raw.trim();
      if (!url) continue;
      if (srv.username && srv.credential && /^turns?:/i.test(url) && !url.includes('@')) {
        const schemeIdx = url.indexOf(':');
        const scheme = url.slice(0, schemeIdx + 1);
        const rest = url.slice(schemeIdx + 1).replace(/^\/\//, '');
        out.push(`${scheme}${encodeURIComponent(srv.username)}:${encodeURIComponent(srv.credential)}@${rest}`);
      } else {
        out.push(url);
      }
    }
  }
  return out;
}

export interface Config {
  /** Primary WebSocket / HTTP TCP port. */
  port: number;
  /** Secondary loopback listener for local testing. */
  loopback: boolean;
  /** Path to the Nuvio log file. Null = %LOCALAPPDATA%\NuvioHTPC\logs\nuvio.log */
  nuvioLogPath: string | null;
  /** Optional path to Nuvio.exe (null = automatic detection). */
  nuvioExePath: string | null;
  /** Optional path to the APK served at /apk on LAN (null = relative lookup). */
  apkPath: string | null;
  /** Target window title for input injection. */
  nuvioWindowTitle: string;
  /** Regex patterns (strings) detecting player ENTER in the log. */
  playerEnterMarkers: string[];
  /** Regex patterns (strings) detecting player EXIT in the log. */
  playerExitMarkers: string[];
  /** Pairing PIN + session token authentication mode. */
  auth: { mode: 'open' };
  /** Cloudflare Quick Tunnel for off-LAN access (disabled by default). */
  tunnel: {
    enabled: boolean;
  };
  screen: {
    encoder: 'auto' | 'h264_mf' | 'libx264';
    bitrateKbps: number;
    gopSeconds: number;
    portRangeBegin: number;
    portRangeEnd: number;
    iceServers?: IceServerConfig[];
  };
}

const DEFAULT_PORT = 8787;

export function defaultLogPath(): string {
  if (process.platform === 'win32') {
    const base = process.env.LOCALAPPDATA ?? '';
    return path.join(base, 'NuvioHTPC', 'logs', 'nuvio.log');
  }
  const xdgData = process.env.XDG_DATA_HOME?.trim();
  const base = xdgData || path.join(os.homedir(), '.local', 'share');
  return path.join(base, 'NuvioHTPC', 'logs', 'nuvio.log');
}

export function userConfigDir(): string {
  if (process.platform === 'win32') {
    const appData = process.env.APPDATA;
    return appData ? path.join(appData, 'NuvioDeskRemote') : path.resolve(__dirname, '..');
  }
  const xdgConfig = process.env.XDG_CONFIG_HOME?.trim();
  const base = xdgConfig || path.join(os.homedir(), '.config');
  return path.join(base, 'nuvio-deskremote');
}

const defaults: Config = {
  port: DEFAULT_PORT,
  loopback: true,
  nuvioLogPath: null,
  nuvioExePath: null,
  apkPath: null,
  nuvioWindowTitle: 'Nuvio HTPC',
  playerEnterMarkers: [
    '\\(PlaybackStartTrace\\)\\s+id=\\d+\\s+(?:begin:\\s+)?playerAttach',
    '\\(PlaybackStartTrace\\)\\s+id=\\d+\\s+summary:\\s+playerAttach',
    '\\(PlaybackStartTrace\\)\\s+id=\\d+\\s+launchShield:hidden',
    '\\[nuvio-discord\\].*type=Playback\\s+playing=true',
    '\\(IptvPlayback\\)\\s+live\\s+buffer\\s+ahead=',
    '\\(IptvPlayback\\)\\s+channel\\s+change\\s+to',
  ],
  playerExitMarkers: [
    '\\(PlaybackStopTrace\\)',
    'playerDetach',
    '\\(PlaybackEnd\\)',
    'player closed from:',
    'player route left',
  ],
  auth: { mode: 'open' },
  tunnel: {
    enabled: false,
  },
  screen: {
    encoder: 'auto',
    bitrateKbps: 4000,
    gopSeconds: 2,
    portRangeBegin: 60000,
    portRangeEnd: 60100,
    iceServers: DEFAULT_ICE_SERVERS,
  },
};

function readJsonOverrides(file: string): Partial<Config> {
  if (!fs.existsSync(file)) return {};
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<Config>;
  } catch (err) {
    throw new Error(`Invalid config.json at ${file}: ${(err as Error).message}`);
  }
}

/** Loads defaults + local config.json + user config.json in %APPDATA%\NuvioDeskRemote. */
export function loadConfig(dir: string): Config {
  const localOverrides = readJsonOverrides(path.join(dir, 'config.json'));
  const appDataFile = path.join(userConfigDir(), 'config.json');
  const userOverrides = appDataFile !== path.join(dir, 'config.json') ? readJsonOverrides(appDataFile) : {};

  const cfg: Config = {
    ...defaults,
    ...localOverrides,
    ...userOverrides,
    auth: { ...defaults.auth, ...(localOverrides.auth ?? {}), ...(userOverrides.auth ?? {}) },
    tunnel: { ...defaults.tunnel, ...(localOverrides.tunnel ?? {}), ...(userOverrides.tunnel ?? {}) },
    screen: { ...defaults.screen, ...(localOverrides.screen ?? {}), ...(userOverrides.screen ?? {}) },
  };

  if (cfg.nuvioLogPath === null) cfg.nuvioLogPath = defaultLogPath();
  return cfg;
}

/** Persists user preferences under %APPDATA%\NuvioDeskRemote\config.json (safe when installed under Program Files). */
export function saveUserConfig(patch: { nuvioExePath?: string | null; tunnel?: { enabled?: boolean } }): void {
  const dir = userConfigDir();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const file = path.join(dir, 'config.json');
  const current = readJsonOverrides(file);
  const next: Partial<Config> = {
    ...current,
    ...(patch.nuvioExePath !== undefined ? { nuvioExePath: patch.nuvioExePath } : {}),
    ...(patch.tunnel !== undefined
      ? { tunnel: { enabled: Boolean(patch.tunnel.enabled ?? current.tunnel?.enabled ?? false) } }
      : {}),
  };
  fs.writeFileSync(file, JSON.stringify(next, null, 2), 'utf8');
}
