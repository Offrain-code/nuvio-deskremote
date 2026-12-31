import * as crypto from 'crypto';
import * as dgram from 'dgram';
import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import { spawn } from 'child_process';
import * as ws from 'ws';
import { Config, normalizePublicTunnelHostname, resolveIceServersAsync, saveUserConfig, type AutoSyncConfig, type TunnelMode } from './config';
import { AutoSyncManager, generateAutoSyncCredentials } from './autoSync';
import { error, info, warn } from './logger';
import { ClientMessage, ServerMessage, parseClientMessage, ScreenName } from './protocol';
import { ScreenStateMachine } from './state';
import { InputInjector } from './injection/input';
import { getClipboardTextNative, setClipboardTextNative } from './injection/win32';
import { getLinuxClipboard, setLinuxClipboard } from './injection/linuxInput';
import { PinManager, TokenStore } from './auth';
import {
  disposeWindowsAudioMixerWorker,
  getWindowsAudioMixerState,
  setWindowsAppVolume,
  setWindowsDefaultAudioOutput,
} from './audio/windowsAudioMixer';
import {
  getLinuxAudioMixerState,
  setLinuxAppVolume,
  setLinuxDefaultAudioOutput,
} from './audio/linuxAudioMixer';
import { AudioLoopbackStreamer } from './screen/audioLoopback';
import { ScreenServer } from './screen/screenServer';
import { GdiCapture } from './screen/capture';
import { TunnelManager } from './tunnel';
import { CastManager, CastStreamMuxer, handleCastStreamHttpRequest } from './cast';
import {
  buildAuthenticatedUdpAbsolutePacket,
  buildAuthenticatedUdpRelativePacket,
  deriveUdpMouseCredentials,
  verifyAuthenticatedUdpMousePacket,
  type AuthorizedUdpSession,
} from './udpAuth';
import type { NuvioLogTail } from './logtail';
import type { NuvioBridge, NuvioBridgeSnapshot, NuvioYouTubeFeedResult, NuvioYouTubeSearchResult } from './nuvioBridge';
import type {
  NuvioActionDone,
  NuvioAlbumTrack,
  NuvioContinueItem,
  NuvioEpisodeItem,
  NuvioLiveTvScreen,
  NuvioLyricsSheet,
  NuvioMenuSheet,
  NuvioMusicAlbum,
  NuvioMusicArtist,
  NuvioNowPlaying,
  NuvioPlaylistsSheet,
  NuvioQueueSnapshot,
  NuvioRecapSheet,
  NuvioSourceList,
  NuvioTonightScreen,
  NuvioTrackList,
  NuvioVideoTitle,
} from './protocol';
import { SERVER_VERSION } from './generated/version';
import {
  MAX_CLIPBOARD_BYTES,
  buildBridgeStatusPayload,
  clampDelta,
  getServerId,
  getWindowsClipboard,
  isAllowedLanHostHeader,
  isAllowedLocalHostHeader,
  isLoopbackAddress,
  isPrivateOrLoopback,
  isRequestFromTunnel,
  pickLanIp,
  readJsonBody,
  resolveEffectiveRemote,
  resolveUniqueDownloadPath,
  sanitizeUploadFilename,
  setWindowsClipboard,
  timingSafeTokenEqual,
  truncate,
  validateHttpUrl,
  validateNuvioExePath,
} from './serverUtils';

export {
  SERVER_VERSION,
  buildAuthenticatedUdpAbsolutePacket,
  buildAuthenticatedUdpRelativePacket,
  buildBridgeStatusPayload,
  deriveUdpMouseCredentials,
  getServerId,
  isAllowedLanHostHeader,
  isAllowedLocalHostHeader,
  isLoopbackAddress,
  isPrivateOrLoopback,
  isRequestFromTunnel,
  pickLanIp,
  resolveEffectiveRemote,
  sanitizeUploadFilename,
  timingSafeTokenEqual,
  validateHttpUrl,
  validateNuvioExePath,
  verifyAuthenticatedUdpMousePacket,
};

const SERVER_NAME = 'nuvio-deskremote-companion';
const DISCOVERY_UDP_PORT = 8766;
const PAIRING_HTTP_PORT = 8765;
const MOUSE_UDP_PORT = 8768;
const MAX_WS_PAYLOAD_BYTES = 1024 * 1024; // 1 MiB
const MAX_UNAUTHED_WS_CONNECTIONS = 16;
const MAX_TYPE_TEXT_CHARS = 8192;
const MAX_UPLOAD_BYTES = 50 * 1024 * 1024; // 50 MiB (LAN_ONLY)
const TUNNEL_CLIENT_ACTIVE_WINDOW_MS = 25_000;

interface SocketWithMeta extends ws.WebSocket {
  _id?: string;
  _deviceId?: string;
  _deviceName?: string;
  _isAlive?: boolean;
  _isTunnel?: boolean;
  _authed?: boolean;
  _lastActivityAt?: number;
  _wantsScreen?: boolean;
  _wantsPrivateAudio?: boolean;
  _mjpegInFlight?: boolean;
  _lastCursorPushMs?: number;
  _remoteAddr?: string;
  _authTimer?: NodeJS.Timeout;
  _iceFingerprint?: string;
}

/** WebSocket + UDP Discovery + HTTP Pairing server: LAN listener (+ optional loopback + Cloudflare Tunnel) and message routing. */
export class CompanionServer {
  private cfg: Config;
  private state: ScreenStateMachine;
  private injector: InputInjector;
  private pinManager: PinManager;
  private tokenStore: TokenStore;
  private localIpcToken: string;
  private authorizedClientIps: Set<string> = new Set();
  private authorizedUdpSessions: Map<number, AuthorizedUdpSession> = new Map();
  private screen: ScreenServer;
  private castManager: CastManager | null;
  private castMuxer: CastStreamMuxer | null;
  private privateAudio: AudioLoopbackStreamer | null = null;
  private privateAudioOwnerId: string | null = null;
  private logtail: NuvioLogTail | null;
  private bridge: NuvioBridge | null;
  private tunnel: TunnelManager | null = null;
  private tunnelEnabled = false;
  private autoSync: AutoSyncManager;
  private sockets: Set<SocketWithMeta> = new Set();
  private servers: ws.WebSocketServer[] = [];
  private httpServers: http.Server[] = [];
  private udpDiscovery: dgram.Socket | null = null;
  private udpMouse: dgram.Socket | null = null;
  private pingTimer: NodeJS.Timeout | null = null;
  private cursorWatchTimer: NodeJS.Timeout | null = null;
  private lastBroadcastCursor = { ix: -1, iy: -1, vis: -1 };
  private nextSocketId = 0;

  constructor(deps: {
    cfg: Config;
    state: ScreenStateMachine;
    injector: InputInjector;
    screen: ScreenServer;
    logtail: NuvioLogTail | null;
    bridge?: NuvioBridge | null;
    castManager?: CastManager | null;
    castMuxer?: CastStreamMuxer | null;
    tokenStore?: TokenStore;
    pinManager?: PinManager;
    localIpcToken?: string;
    autoSyncFetch?: typeof fetch;
  }) {
    this.cfg = deps.cfg;
    this.state = deps.state;
    this.injector = deps.injector;
    this.pinManager = deps.pinManager ?? new PinManager();
    this.tokenStore = deps.tokenStore ?? new TokenStore();
    this.localIpcToken = (deps.localIpcToken ?? process.env.NUVIO_LOCAL_IPC_TOKEN ?? '').trim();
    this.screen = deps.screen;
    this.castManager = deps.castManager ?? null;
    this.castMuxer = deps.castMuxer ?? deps.castManager?.muxer ?? null;
    this.logtail = deps.logtail;
    this.bridge = deps.bridge ?? null;
    this.autoSync = new AutoSyncManager(this.cfg.autoSync, {
      ...(deps.autoSyncFetch ? { fetchImpl: deps.autoSyncFetch } : {}),
    });
  }

  /** Starts WebSocket, UDP Discovery, optional Tunnel, and HTTP Pairing listeners; returns URLs for clients. */
  start(): { main: string; loopback: string | null } {
    try {
      const oldTokensFile = path.resolve(__dirname, '..', 'paired-tokens.json');
      if (fs.existsSync(oldTokensFile)) {
        fs.unlinkSync(oldTokensFile);
      }
    } catch {
      // ignore
    }
    this.screen.setStatusCb((status, profile, detail, monitor) => {
      if (status === 'starting' || status === 'running') {
        this.startCursorWatcher();
      } else {
        this.stopCursorWatcher();
      }
      const msg: ServerMessage = {
        type: 'screen_status',
        status: status === 'error' ? 'stopped' : status,
        profile,
        monitor,
        detail,
      };
      this.broadcastAuthed(msg);
    });
    this.castManager?.on('status', (st) => {
      this.broadcastAuthed({
        type: 'cast_status',
        status: st.status,
        device: st.device,
        profile: st.profile,
        monitor: st.monitor,
        audioEnabled: st.audioEnabled,
        webReceiverUrl: st.webReceiverUrl,
        detail: st.detail,
      });
    });
    this.screen.setFrameCb((ownerId, jpg, width, height, monitor, directCursorEmbedded) => {
      let target: SocketWithMeta | null = null;
      for (const s of this.sockets) {
        if (s.readyState === ws.WebSocket.OPEN && s._authed && s._wantsScreen && ownerId && socketId(s) === ownerId) {
          const maxBuffered = s._isTunnel ? 48 * 1024 : 64 * 1024;
          if (!s._mjpegInFlight && s.bufferedAmount < maxBuffered) {
            target = s;
          }
          break;
        }
      }
      if (!target) return;
      // Binary frame: [0]=0x01 [1]=monitor [2..3]=w [4..5]=h [6..7]=cx*65535 [8..9]=cy*65535 [10]=visible [11]=needFallbackCursor + JPEG
      const cur = this.screen.cursorNorm();
      const header = Buffer.allocUnsafe(12);
      header.writeUInt8(1, 0);
      header.writeUInt8(Math.max(0, Math.min(255, monitor)), 1);
      header.writeUInt16BE(width, 2);
      header.writeUInt16BE(height, 4);
      header.writeUInt16BE(Math.round(Math.max(0, Math.min(1, cur.nx)) * 65535), 6);
      header.writeUInt16BE(Math.round(Math.max(0, Math.min(1, cur.ny)) * 65535), 8);
      header.writeUInt8(cur.visible ? 1 : 0, 10);
      header.writeUInt8(directCursorEmbedded ? 0 : 1, 11);
      const packet = Buffer.concat([header, jpg]);
      target._mjpegInFlight = true;
      target.send(packet, { binary: true }, () => {
        target!._mjpegInFlight = false;
      });
    });
    this.screen.setAudioCb((ownerId, pcmPacket) => {
      for (const s of this.sockets) {
        if (s.readyState === ws.WebSocket.OPEN && s._authed && s._wantsScreen && ownerId && socketId(s) === ownerId) {
          // Keep higher send-buffer headroom on LAN, and tight headroom on tunnel to avoid mobile bufferbloat.
          const maxAudioBuffered = s._isTunnel ? 64 * 1024 : 1024 * 1024;
          if (s.bufferedAmount < maxAudioBuffered) {
            s.send(pcmPacket, { binary: true });
          }
        }
      }
    });
    this.screen.setIceCandidateCb?.((ownerId, candidate, mid) => {
      for (const s of this.sockets) {
        if (s.readyState === ws.WebSocket.OPEN && s._authed && s._wantsScreen && ownerId && socketId(s) === ownerId) {
          this.reply(s, { type: 'webrtc_candidate', candidate, mid });
          break;
        }
      }
    });

    const lanIp = pickLanIp();
    // Bind 0.0.0.0 so the server survives Windows adapter changes and multi-interface setups
    const srv = this.serve('0.0.0.0', this.cfg.port, 'lan');
    this.servers.push(srv);
    const mainUrl = `ws://${lanIp}:${this.cfg.port}`;

    let loopbackUrl: string | null = null;
    if (this.cfg.loopback) {
      const s2 = this.serve('127.0.0.1', this.cfg.port + 1, 'loopback');
      this.servers.push(s2);
      loopbackUrl = `ws://127.0.0.1:${this.cfg.port + 1}`;
    }

    // Start UDP Discovery (8766), Mouse UDP Fast-Path (8768), and secondary HTTP Pairing/WS (8765).
    // Cloudflare Quick Tunnel only starts when explicitly enabled (disabled by default).
    if (this.cfg.port === 8787) {
      this.startUdpDiscovery();
      this.startPairingAndCompatServer();
      this.startUdpMouse();
      if (this.cfg.tunnel?.enabled) {
        this.setTunnelEnabled(true);
      } else {
        info('tunnel: Remote Access (Cloudflare Quick Tunnel) is disabled by default (enable via config or Desktop Companion)');
      }
    }

    // Active server keepalive every 15s (prevents mobile NAT/Wi-Fi sleep disconnects)
    this.pingTimer = setInterval(() => {
      for (const s of this.sockets) {
        if (s.readyState !== ws.WebSocket.OPEN) {
          this.sockets.delete(s);
          continue;
        }
        if (s._isAlive === false) {
          warn(`ws: client missed ping (${s._id ?? '?'}); terminating stale socket`);
          try { s.terminate(); } catch { /* ignore */ }
          this.sockets.delete(s);
          this.rebuildAuthorizedClientIps();
          this.screen.stopIfOwner(socketId(s));
          this.stopPrivateAudio(socketId(s), 'client missed ping');
          continue;
        }
        s._isAlive = false;
        try { s.ping(); } catch { /* ignore */ }
      }
    }, 15000);
    this.pingTimer.unref?.();

    this.state.onChange((ev) => {
      const msg: ServerMessage = {
        type: 'state',
        screen: ev.snapshot.screen,
        playerActive: ev.snapshot.playerActive,
        confirmed: ev.snapshot.confirmed,
        source: ev.source,
        ts: new Date().toISOString(),
      };
      this.broadcastAuthed(msg);
    });
    this.logtail?.on('player_enter', (line: string) => this.state.applyLogEnter(truncate(line)));
    this.logtail?.on('player_exit', (line: string) => this.state.applyLogExit(truncate(line)));
    this.logtail?.on('screen_detected', (scr: ScreenName, line: string) => this.state.applyLogScreen(scr, truncate(line)));
    this.logtail?.on('nav_edge_dismissed', () => {
      info('ws: HomeHeroTrailer consumed the first Left arrow at edge; injecting extra Left to open sidebar');
      setTimeout(() => {
        void this.injector.injectKey('Left');
      }, 25);
    });
    if (this.bridge) {
      this.bridge.on('status', (snap: NuvioBridgeSnapshot) => {
        this.broadcastAuthed(buildBridgeStatusPayload(snap));
      });
      this.bridge.on('wake', () => {
        const snap = this.bridge?.snapshot();
        if (!snap) return;
        this.broadcastAuthed(buildBridgeStatusPayload(snap));
      });
      this.bridge.on('state', (nowPlaying: NuvioNowPlaying | null) => {
        this.broadcastAuthed({ type: 'nuvio_state', nowPlaying });
        if (nowPlaying) {
          this.state.applyLogEnter(`nuvio-bridge: ${nowPlaying.kind} ${nowPlaying.title}`);
        } else {
          this.state.applyLogExit('nuvio-bridge: IDLE');
        }
      });
      this.bridge.on('sources', (list: NuvioSourceList | null) => {
        this.broadcastAuthed({ type: 'nuvio_sources', list });
      });
      this.bridge.on('subtitles', (list: NuvioTrackList) => {
        this.broadcastAuthed({ type: 'nuvio_subtitles', loading: list.loading, choices: list.choices });
      });
      this.bridge.on('audio', (list: NuvioTrackList) => {
        this.broadcastAuthed({ type: 'nuvio_audio', choices: list.choices });
      });
      this.bridge.on('queue', (queue: NuvioQueueSnapshot) => {
        this.broadcastAuthed({ type: 'nuvio_queue', playing: queue.playing, tracks: queue.tracks });
      });
      this.bridge.on('library_video', (payload: { ready: boolean; items: NuvioVideoTitle[] }) => {
        this.broadcastAuthed({ type: 'nuvio_library_video', ready: payload.ready, items: payload.items });
      });
      this.bridge.on(
        'library_music',
        (payload: { ready: boolean; artists: NuvioMusicArtist[]; albums: NuvioMusicAlbum[] }) => {
          this.broadcastAuthed({
            type: 'nuvio_library_music',
            ready: payload.ready,
            artists: payload.artists,
            albums: payload.albums,
          });
        },
      );
      this.bridge.on('continue', (items: NuvioContinueItem[]) => {
        this.broadcastAuthed({ type: 'nuvio_continue', items });
      });
      this.bridge.on(
        'episodes',
        (payload: { contentType: string; id: string; found: boolean; episodes: NuvioEpisodeItem[] }) => {
          this.broadcastAuthed({
            type: 'nuvio_episodes',
            contentType: payload.contentType,
            id: payload.id,
            found: payload.found,
            episodes: payload.episodes,
          });
        },
      );
      this.bridge.on(
        'search_results',
        (payload: { loading: boolean; query: string; items: NuvioVideoTitle[] }) => {
          this.broadcastAuthed({
            type: 'nuvio_search_results',
            loading: payload.loading,
            query: payload.query,
            items: payload.items,
          });
        },
      );
      this.bridge.on('album_tracks', (payload: { browseId: string; tracks: NuvioAlbumTrack[] }) => {
        this.broadcastAuthed({ type: 'nuvio_album_tracks', browseId: payload.browseId, tracks: payload.tracks });
      });
      this.bridge.on('menu', (menu: NuvioMenuSheet) => {
        this.broadcastAuthed({ type: 'nuvio_menu', menu });
      });
      this.bridge.on('playlists', (playlists: NuvioPlaylistsSheet) => {
        this.broadcastAuthed({ type: 'nuvio_playlists', playlists });
      });
      this.bridge.on('recap', (recap: NuvioRecapSheet) => {
        this.broadcastAuthed({ type: 'nuvio_recap', recap });
      });
      this.bridge.on('action_done', (done: NuvioActionDone) => {
        this.broadcastAuthed({ type: 'nuvio_action_done', done });
      });
      this.bridge.on('lyrics', (lyrics: NuvioLyricsSheet) => {
        this.broadcastAuthed({ type: 'nuvio_lyrics', lyrics });
      });
      this.bridge.on('livetv', (screen: NuvioLiveTvScreen | null) => {
        this.broadcastAuthed({ type: 'nuvio_livetv', screen });
      });
      this.bridge.on('tonight', (screen: NuvioTonightScreen | null) => {
        this.broadcastAuthed({ type: 'nuvio_tonight', screen });
      });
      this.bridge.on('youtube_feed', (feed: NuvioYouTubeFeedResult) => {
        this.broadcastAuthed({ type: 'nuvio_youtube_feed', ...feed });
      });
      this.bridge.on('youtube_search', (res: NuvioYouTubeSearchResult) => {
        this.broadcastAuthed({ type: 'nuvio_yt_search_results', ...res });
      });
    }
    return { main: mainUrl, loopback: loopbackUrl };
  }

  private serve(host: string, port: number, tag: string): ws.WebSocketServer {
    const httpSrv = http.createServer((req, res) => this.handleHttpRequest(req, res));
    const wss = new ws.WebSocketServer({
      server: httpSrv,
      perMessageDeflate: false,
      maxPayload: MAX_WS_PAYLOAD_BYTES,
      verifyClient: (info, done) => this.verifyWsClient(info, done),
    });
    wss.on('connection', (socket, req) => this.onConnection(socket as SocketWithMeta, req));
    wss.on('error', (err) => error(`ws[${tag}]: ${(err as Error).message}`));
    httpSrv.on('error', (err) => {
      const e = err as NodeJS.ErrnoException;
      error(`http[${tag}]: ${e.message}`);
      if (tag === 'lan' && e.code === 'EADDRINUSE') {
        error(`primary port ${port} is already in use by another instance; terminating duplicate process.`);
        this.shutdownOnConflict();
      }
    });
    httpSrv.listen(port, host, () => {
      info(`ws[${tag}]: listening on ${host}:${port}`);
    });
    this.httpServers.push(httpSrv);
    return wss;
  }

  /** Starts secondary HTTP + WS listener on port 8765 for pairing compatibility (SECURITY.md §3.2). */
  private startPairingAndCompatServer(): void {
    try {
      const httpSrv = http.createServer((req, res) => this.handleHttpRequest(req, res));
      const wss = new ws.WebSocketServer({
        server: httpSrv,
        perMessageDeflate: false,
        maxPayload: MAX_WS_PAYLOAD_BYTES,
        verifyClient: (info, done) => this.verifyWsClient(info, done),
      });
      wss.on('connection', (socket, req) => this.onConnection(socket as SocketWithMeta, req));
      wss.on('error', (err) => warn(`ws[compat-8765]: ${(err as Error).message}`));
      httpSrv.on('error', (err) => warn(`http[compat-8765]: ${(err as Error).message}`));
      httpSrv.listen(PAIRING_HTTP_PORT, '0.0.0.0', () => {
        info(`http/ws[pair]: listening on 0.0.0.0:${PAIRING_HTTP_PORT} (/api/v1/pair + WS)`);
      });
      this.servers.push(wss);
      this.httpServers.push(httpSrv);
    } catch (err) {
      warn(`http[pair]: could not open port ${PAIRING_HTTP_PORT}: ${(err as Error).message}`);
    }
  }

  /** Gracefully stops listeners, active WebSockets, timers, tunnel, and UDP sockets. */
  stop(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.cursorWatchTimer) {
      clearInterval(this.cursorWatchTimer);
      this.cursorWatchTimer = null;
    }
    this.stopPrivateAudio(undefined, 'server shutdown');
    disposeWindowsAudioMixerWorker();
    void this.castManager?.stop('server shutdown');
    this.castMuxer?.stop('server shutdown');
    for (const s of this.sockets) {
      if (s._authTimer) {
        clearTimeout(s._authTimer);
        s._authTimer = undefined;
      }
      try { s.close(1001, 'Server shutting down'); } catch { /* ignore */ }
    }
    this.sockets.clear();
    this.authorizedClientIps.clear();
    this.authorizedUdpSessions.clear();
    this.tunnel?.stop();
    this.tunnel = null;
    this.tunnelEnabled = false;
    try { this.udpDiscovery?.close(); } catch { /* ignore */ }
    this.udpDiscovery = null;
    try { this.udpMouse?.close(); } catch { /* ignore */ }
    this.udpMouse = null;
    for (const wss of this.servers) {
      try { wss.close(); } catch { /* ignore */ }
    }
    this.servers = [];
    for (const srv of this.httpServers) {
      try { srv.close(); } catch { /* ignore */ }
    }
    this.httpServers = [];
  }

  private verifyWsClient(
    info: { origin: string; req: http.IncomingMessage; secure: boolean },
    done: (res: boolean, code?: number, message?: string) => void,
  ): void {
    const req = info.req;
    const fromTunnel = isRequestFromTunnel(req, this.configuredTunnelHostname());
    if (fromTunnel) {
      if (!this.tunnelEnabled) {
        done(false, 403, 'Tunnel disabled');
        return;
      }
    } else if (!isAllowedLanHostHeader(req.headers.host)) {
      done(false, 403, 'Untrusted Host header');
      return;
    }

    const originHeader = (req.headers['origin'] ?? '').toString().trim();
    if (originHeader && !/^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(originHeader)) {
      done(false, 403, 'Cross-origin WebSocket rejected');
      return;
    }

    let unauthedCount = 0;
    for (const s of this.sockets) {
      if (!s._authed && s.readyState !== ws.WebSocket.CLOSED) {
        unauthedCount += 1;
      }
    }
    if (unauthedCount >= MAX_UNAUTHED_WS_CONNECTIONS) {
      done(false, 429, 'Too many unauthenticated connections');
      return;
    }

    done(true);
  }

  private hasValidLocalIpcAccess(req: http.IncomingMessage, rawSocketAddr: string): boolean {
    if (!isLoopbackAddress(rawSocketAddr)) return false;
    if (!isAllowedLocalHostHeader(req.headers.host)) return false;
    if (!this.localIpcToken) return false;
    const provided = String(req.headers['x-nuvio-local-token'] ?? '').trim();
    return timingSafeTokenEqual(provided, this.localIpcToken);
  }

  private getBearerDevice(req: http.IncomingMessage, remote: string) {
    const auth = (req.headers['authorization'] ?? '').toString().replace(/^Bearer\s+/i, '').trim();
    if (!auth) return null;
    return this.tokenStore.validateToken(auth, remote);
  }

  private rebuildAuthorizedClientIps(): void {
    this.authorizedClientIps.clear();
    this.authorizedUdpSessions.clear();
    for (const s of this.sockets) {
      if (s.readyState === ws.WebSocket.OPEN && s._authed && !s._isTunnel && s._remoteAddr) {
        const cleanIp = s._remoteAddr.replace(/^::ffff:/, '').trim();
        if (cleanIp && isPrivateOrLoopback(cleanIp)) {
          this.authorizedClientIps.add(cleanIp);
          if (s._deviceId) {
            const dev = this.tokenStore.getDevice(s._deviceId);
            if (dev?.tokenHash) {
              const { sessionId, key } = deriveUdpMouseCredentials(dev.tokenHash);
              this.authorizedUdpSessions.set(sessionId, {
                deviceId: dev.deviceId,
                ip: cleanIp,
                key,
              });
            }
          }
        }
      }
    }
  }

  private disconnectDeviceSockets(deviceId: string): number {
    let closed = 0;
    for (const s of Array.from(this.sockets)) {
      if (s._deviceId === deviceId) {
        const sid = socketId(s);
        if (s._authed) {
          this.injector.releaseHeldMouseButtons?.();
        }
        s._authed = false;
        s._wantsScreen = false;
        s._wantsPrivateAudio = false;
        if (s._authTimer) {
          clearTimeout(s._authTimer);
          s._authTimer = undefined;
        }
        this.screen.stopIfOwner(sid);
        this.stopPrivateAudio(sid, 'device revoked');
        this.reply(s, {
          type: 'error',
          code: 'DEVICE_REVOKED',
          message: 'This device was revoked. Pair again using a 6-digit PIN.',
        });
        try { s.close(1008, 'Device revoked'); } catch { /* ignore */ }
        this.sockets.delete(s);
        closed += 1;
      }
    }
    this.rebuildAuthorizedClientIps();
    return closed;
  }

  private handleHttpRequest(req: http.IncomingMessage, res: http.ServerResponse): void {
    const rawSocketAddr = (req.socket.remoteAddress ?? '').trim();
    const fromTunnel = isRequestFromTunnel(req, this.configuredTunnelHostname());
    const remote = resolveEffectiveRemote(req, this.tunnelEnabled);
    const isLan = !fromTunnel && isPrivateOrLoopback(remote) && isPrivateOrLoopback(rawSocketAddr);

    // SECURITY: Over the tunnel, expose ONLY the minimal /health readiness check while tunnel is enabled.
    // All other HTTP endpoints (APK download, PIN pairing, /api/v1/*, /api/v1/status) remain strictly LAN_ONLY.
    if (!isLan) {
      if (fromTunnel && this.tunnelEnabled && req.method === 'GET' && req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify({ status: 'ok', server_id: getServerId() }));
        return;
      }
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'LAN_ONLY', message: 'APK download and PIN pairing are allowed on the local network (LAN) only.' }));
      return;
    }

    // SECURITY: Block DNS rebinding via arbitrary external Host headers.
    if (!isAllowedLanHostHeader(req.headers.host)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'FORBIDDEN_HOST', message: 'Untrusted Host header is not allowed.' }));
      return;
    }

    // TV Cast media streams (HLS for Chromecast + MPEG-TS for DLNA):
    // Strictly LAN_ONLY + Host-validated above, gated by ephemeral 48-hex session token,
    // and handled before the cross-origin block so Chromecast Default Media Receiver (Origin: gstatic.com) can fetch playlists/segments.
    if (this.castMuxer && handleCastStreamHttpRequest(req, res, this.castMuxer, this.castManager)) {
      return;
    }

    // SECURITY: Block cross-origin browser requests (CSRF / DNS rebinding) to local HTTP APIs.
    const originHeader = (req.headers['origin'] ?? '').toString().trim();
    if (originHeader && !/^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(?::\d+)?$/i.test(originHeader)) {
      res.writeHead(403, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'FORBIDDEN_ORIGIN', message: 'Cross-origin browser requests are not allowed.' }));
      return;
    }

    if ((req.method === 'GET' || req.method === 'HEAD') && (req.url === '/apk' || req.url === '/nuvio-remote-debug.apk' || req.url === '/nuvio-deskremote.apk')) {
      const apkCandidates = [
        this.cfg.apkPath ?? '',
        path.resolve(__dirname, '..', '..', 'android', 'nuvio-deskremote-release.apk'),
        path.resolve(__dirname, '..', '..', 'android', 'nuvio-remote-release.apk'),
        path.resolve(__dirname, '..', '..', 'android', 'nuvio-remote-debug.apk'),
        path.resolve(__dirname, '..', 'bin', 'nuvio-deskremote.apk'),
      ].filter((p) => p.length > 0);
      const apkPath = apkCandidates.find((p) => {
        try {
          return fs.existsSync(p) && fs.statSync(p).isFile();
        } catch {
          return false;
        }
      });
      if (apkPath) {
        try {
          const stat = fs.statSync(apkPath);
          res.writeHead(200, {
            'Content-Type': 'application/vnd.android.package-archive',
            'Content-Disposition': 'attachment; filename="nuvio-deskremote.apk"',
            'Content-Length': stat.size,
          });
          if (req.method === 'HEAD') {
            res.end();
            return;
          }
          const stream = fs.createReadStream(apkPath);
          stream.on('error', (err) => {
            warn(`http[/apk]: read error: ${err.message}`);
            if (!res.headersSent) {
              res.writeHead(500, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'APK_READ_ERROR' }));
            } else {
              res.destroy();
            }
          });
          res.on('close', () => {
            if (!stream.destroyed) stream.destroy();
          });
          stream.pipe(res);
          return;
        } catch (err) {
          warn(`http[/apk]: stat error: ${(err as Error).message}`);
        }
      }
    }

    if (req.method === 'GET' && (req.url === '/health' || req.url === '/api/v1/status')) {
      const bridgeSnap = this.bridge?.snapshot() ?? null;
      const isLocalTrusted = this.hasValidLocalIpcAccess(req, rawSocketAddr);
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'ok',
        server: SERVER_NAME,
        version: SERVER_VERSION,
        hostname: os.hostname(),
        server_id: getServerId(),
        ip: pickLanIp(),
        ws_port: this.cfg.port,
        tunnel_enabled: this.tunnelEnabled,
        tunnel_status: this.tunnel ? this.tunnel.getStatus() : 'off',
        tunnel_error: isLocalTrusted ? (this.tunnel?.getError() ?? null) : null,
        tunnel_url: isLocalTrusted ? (this.tunnel?.getUrl() ?? null) : null,
        state: this.state.snapshot(),
        nuvio_bridge: bridgeSnap
          ? {
            status: bridgeSnap.status,
            pc_name: bridgeSnap.pcName,
            playing: isLocalTrusted && bridgeSnap.nowPlaying ? bridgeSnap.nowPlaying.title : null,
          }
          : null,
      }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/v1/tunnel') {
      if (!this.hasValidLocalIpcAccess(req, rawSocketAddr)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'LOOPBACK_ONLY', message: 'Tunnel toggle is restricted to the local Desktop Companion.' }));
        return;
      }
      readJsonBody(req, res, 4096, (parsedRaw) => {
        const parsed = parsedRaw as { enabled?: boolean; retry?: boolean };
        const enabled = Boolean(parsed.enabled);
        const retry = Boolean(parsed.retry);
        if (enabled && retry && this.tunnel) {
          this.tunnelEnabled = true;
          this.tunnel.retryNow();
        } else {
          this.setTunnelEnabled(enabled);
        }
        try {
          saveUserConfig({ tunnel: { enabled } });
        } catch (err) {
          warn(`config: failed to save tunnel.enabled: ${(err as Error).message}`);
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(this.buildTunnelStatusResponse()));
      });
      return;
    }

    if (req.method === 'POST' && (req.url === '/api/v1/auto-sync/sync' || req.url === '/api/v1/local/auto-sync/sync')) {
      if (!this.hasValidLocalIpcAccess(req, rawSocketAddr)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'LOOPBACK_ONLY', message: 'Auto-Sync trigger is restricted to the local Desktop Companion.' }));
        return;
      }
      void (async () => {
        if (!this.autoSync.isConfigured()) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            ok: false,
            error: 'invalid_url',
            ...this.buildAutoSyncStatusResponse(),
          }));
          return;
        }
        const tunnelUrl = this.tunnel?.getMode() === 'quick' && this.tunnel?.getStatus() === 'active'
          ? this.tunnel.getUrl()
          : null;
        if (!tunnelUrl) {
          res.writeHead(409, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            ok: false,
            error: 'tunnel_not_active',
            ...this.buildAutoSyncStatusResponse(),
          }));
          return;
        }
        const result = await this.autoSync.publish(tunnelUrl, getServerId(), { force: true });
        res.writeHead(result.ok ? 200 : 502, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          ok: result.ok,
          error: result.error,
          ...this.buildAutoSyncStatusResponse(),
        }));
      })();
      return;
    }

    // Local endpoints exclusively for the native desktop UI (STRICTLY loopback + local Host + IPC token)
    if (req.url?.startsWith('/api/v1/local/')) {
      if (!this.hasValidLocalIpcAccess(req, rawSocketAddr)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'LOOPBACK_ONLY', message: 'Access restricted to the local Desktop Companion.' }));
        return;
      }
      if (req.method === 'GET' && req.url.startsWith('/api/v1/local/pair-info')) {
        const forceRefresh = req.url.includes('refresh=1');
        const active = !forceRefresh ? this.pinManager.getActivePin() : null;
        const pinInfo = active ?? this.pinManager.generatePin(true);
        const lanIp = pickLanIp();
        const hostname = os.hostname();
        const qrPayload =
          `nuviodesk://pair?host=${encodeURIComponent(lanIp)}&port=${this.cfg.port}` +
          `&pin=${pinInfo.pin}&name=${encodeURIComponent(hostname)}`;
        let connectedClients = 0;
        for (const s of this.sockets) {
          if (s.readyState === ws.WebSocket.OPEN && s._authed) connectedClients += 1;
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          pin: pinInfo.pin,
          expires_in_seconds: pinInfo.expiresInSeconds,
          lan_ip: lanIp,
          hostname,
          ws_port: this.cfg.port,
          qr_payload: qrPayload,
          connected_clients: connectedClients,
          paired_devices: this.tokenStore.getPublicDevices(),
        }));
        return;
      }
      if (req.method === 'GET' && req.url === '/api/v1/local/config') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          nuvio_exe_path: this.cfg.nuvioExePath,
          detected_nuvio_exe_path: this.injector.resolveNuvioExePath(),
          ...this.buildTunnelStatusResponse(),
        }));
        return;
      }
      if (req.method === 'POST' && req.url === '/api/v1/local/config') {
        readJsonBody(req, res, 8192, (parsedRaw) => {
          const parsed = parsedRaw as {
            nuvio_exe_path?: string | null;
            tunnel_enabled?: boolean;
            tunnel_mode?: TunnelMode;
            tunnel_hostname?: string | null;
            tunnel_token?: string | null;
            tunnel_retry?: boolean;
            auto_sync_worker_url?: string | null;
            auto_sync_write_secret?: string | null;
            auto_sync_clear?: boolean;
          };
          const patch: {
            nuvioExePath?: string | null;
            tunnel?: { enabled?: boolean; mode?: TunnelMode; hostname?: string | null; token?: string | null };
            autoSync?: {
              enabled?: boolean;
              workerUrl?: string | null;
              writeSecret?: string | null;
              syncId?: string | null;
              syncKey?: string | null;
            };
          } = {};
          if (parsed.nuvio_exe_path !== undefined) {
            const check = validateNuvioExePath(parsed.nuvio_exe_path);
            if (!check.ok) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({ error: 'INVALID_NUVIO_PATH', message: check.error }));
              return;
            }
            patch.nuvioExePath = check.normalized;
          }

          const hasTunnelField =
            typeof parsed.tunnel_enabled === 'boolean' ||
            parsed.tunnel_mode !== undefined ||
            parsed.tunnel_hostname !== undefined ||
            parsed.tunnel_token !== undefined ||
            parsed.tunnel_retry === true;

          let tunnelConfigChanged = false;
          if (hasTunnelField) {
            const currentMode: TunnelMode = this.cfg.tunnel?.mode === 'named' ? 'named' : 'quick';
            let nextMode: TunnelMode = currentMode;
            if (parsed.tunnel_mode !== undefined) {
              if (parsed.tunnel_mode !== 'quick' && parsed.tunnel_mode !== 'named') {
                res.writeHead(400, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: 'INVALID_NAMED_TUNNEL_CONFIG', message: 'tunnel_mode must be "quick" or "named".' }));
                return;
              }
              nextMode = parsed.tunnel_mode;
            }

            let nextHostname: string | null = this.cfg.tunnel?.hostname ?? null;
            if (parsed.tunnel_hostname !== undefined) {
              if (parsed.tunnel_hostname === null || parsed.tunnel_hostname.trim() === '') {
                nextHostname = null;
              } else {
                const normalized = normalizePublicTunnelHostname(parsed.tunnel_hostname);
                if (!normalized) {
                  res.writeHead(400, { 'Content-Type': 'application/json' });
                  res.end(JSON.stringify({
                    error: 'INVALID_NAMED_TUNNEL_CONFIG',
                    message: 'Invalid tunnel hostname. Use a public https:// FQDN (no IP, localhost, .local, port, or path).',
                  }));
                  return;
                }
                nextHostname = normalized;
              }
            }

            let nextToken: string | null = this.cfg.tunnel?.token ?? null;
            if (parsed.tunnel_token !== undefined) {
              if (parsed.tunnel_token === null || String(parsed.tunnel_token).trim() === '') {
                nextToken = null;
              } else {
                nextToken = String(parsed.tunnel_token).trim();
              }
            }

            if (nextMode === 'named' && (!nextHostname || !nextToken)) {
              res.writeHead(400, { 'Content-Type': 'application/json' });
              res.end(JSON.stringify({
                error: 'INVALID_NAMED_TUNNEL_CONFIG',
                message: 'Named tunnel requires both a valid public https:// hostname and a Cloudflare tunnel token.',
              }));
              return;
            }

            tunnelConfigChanged =
              nextMode !== currentMode ||
              nextHostname !== (this.cfg.tunnel?.hostname ?? null) ||
              nextToken !== (this.cfg.tunnel?.token ?? null);

            const nextEnabled = typeof parsed.tunnel_enabled === 'boolean'
              ? parsed.tunnel_enabled
              : this.tunnelEnabled;

            patch.tunnel = {
              enabled: nextEnabled,
              ...(parsed.tunnel_mode !== undefined ? { mode: nextMode } : {}),
              ...(parsed.tunnel_hostname !== undefined ? { hostname: nextHostname } : {}),
              ...(parsed.tunnel_token !== undefined ? { token: nextToken } : {}),
            };

            if (!this.cfg.tunnel) {
              this.cfg.tunnel = { enabled: nextEnabled, mode: nextMode, hostname: nextHostname, token: nextToken };
            } else {
              this.cfg.tunnel.enabled = nextEnabled;
              this.cfg.tunnel.mode = nextMode;
              this.cfg.tunnel.hostname = nextHostname;
              this.cfg.tunnel.token = nextToken;
            }
          }

          if (patch.nuvioExePath !== undefined) {
            this.cfg.nuvioExePath = patch.nuvioExePath;
            this.injector.setNuvioExePath(this.cfg.nuvioExePath);
          }

          let autoSyncChanged = false;
          let autoSyncShouldDeleteRemote = false;
          const hasAutoSyncField =
            parsed.auto_sync_clear === true ||
            parsed.auto_sync_worker_url !== undefined ||
            parsed.auto_sync_write_secret !== undefined;

          if (hasAutoSyncField) {
            if (parsed.auto_sync_clear === true) {
              autoSyncShouldDeleteRemote = this.autoSync.isConfigured();
              const clearedCfg: AutoSyncConfig = {
                enabled: false,
                workerUrl: null,
                writeSecret: null,
                syncId: null,
                syncKey: null,
              };
              patch.autoSync = clearedCfg;
              this.cfg.autoSync = clearedCfg;
              autoSyncChanged = true;
            } else {
              const currentAuto: AutoSyncConfig = this.cfg.autoSync ?? {
                enabled: false,
                workerUrl: null,
                writeSecret: null,
                syncId: null,
                syncKey: null,
              };
              let nextWorkerUrl: string | null = currentAuto.workerUrl;
              if (parsed.auto_sync_worker_url !== undefined) {
                if (parsed.auto_sync_worker_url === null || String(parsed.auto_sync_worker_url).trim() === '') {
                  nextWorkerUrl = null;
                } else {
                  const normalizedUrl = normalizePublicTunnelHostname(String(parsed.auto_sync_worker_url));
                  if (!normalizedUrl) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({
                      error: 'INVALID_AUTOSYNC_URL',
                      message: 'Invalid Worker URL. Use a valid public https:// address.',
                    }));
                    return;
                  }
                  nextWorkerUrl = normalizedUrl;
                }
              }

              let nextWriteSecret: string | null = currentAuto.writeSecret;
              if (parsed.auto_sync_write_secret !== undefined) {
                if (parsed.auto_sync_write_secret === null || String(parsed.auto_sync_write_secret).trim() === '') {
                  nextWriteSecret = null;
                } else {
                  nextWriteSecret = String(parsed.auto_sync_write_secret).trim();
                }
              }

              let nextSyncId = currentAuto.syncId;
              let nextSyncKey = currentAuto.syncKey;
              if (nextWorkerUrl && (!nextSyncId || !nextSyncKey)) {
                const creds = generateAutoSyncCredentials();
                nextSyncId = creds.syncId;
                nextSyncKey = creds.syncKey;
              }

              const nextEnabled = Boolean(nextWorkerUrl && nextSyncId && nextSyncKey);
              const nextAutoCfg: AutoSyncConfig = {
                enabled: nextEnabled,
                workerUrl: nextWorkerUrl,
                writeSecret: nextWriteSecret,
                syncId: nextSyncId,
                syncKey: nextSyncKey,
              };
              patch.autoSync = nextAutoCfg;
              this.cfg.autoSync = nextAutoCfg;
              autoSyncChanged = true;
            }
          }

          if (patch.tunnel) {
            const wantEnabled = patch.tunnel.enabled ?? this.tunnelEnabled;
            if (!wantEnabled) {
              this.setTunnelEnabled(false);
            } else if (parsed.tunnel_retry === true || tunnelConfigChanged) {
              this.restartTunnelManager();
            } else {
              this.setTunnelEnabled(true);
            }
          }

          saveUserConfig(patch);

          if (autoSyncChanged) {
            if (autoSyncShouldDeleteRemote) {
              void this.autoSync.clearRemote();
            }
            this.autoSync.updateConfig(this.cfg.autoSync);
            this.broadcastAuthed({
              type: 'auto_sync',
              autoSync: this.autoSync.getWelcomePayload(),
            });
            const activeQuickUrl = this.tunnel?.getMode() === 'quick'
              && this.tunnel?.getStatus() === 'active'
              && this.tunnel?.isHealthConfirmed()
              ? this.tunnel.getUrl()
              : null;
            if (this.autoSync.isConfigured() && activeQuickUrl) {
              void this.autoSync.publish(activeQuickUrl, getServerId());
            }
          }

          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({
            nuvio_exe_path: this.cfg.nuvioExePath,
            detected_nuvio_exe_path: this.injector.resolveNuvioExePath(),
            ...this.buildTunnelStatusResponse(),
          }));
        });
        return;
      }
      if (req.method === 'POST' && req.url === '/api/v1/local/open-nuvio') {
        void this.injector.handleWindowAction('nuvio').then((outcome) => {
          res.writeHead(outcome.ok ? 200 : 404, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(outcome));
        });
        return;
      }
      if (req.method === 'POST' && req.url === '/api/v1/local/shutdown') {
        res.writeHead(200, { 'Content-Type': 'application/json', Connection: 'close' });
        res.end(JSON.stringify({ ok: true }), () => {
          this.injector.releaseHeldMouseButtons();
          this.stop();
          this.bridge?.stop();
          this.logtail?.stop();
          setTimeout(() => process.exit(0), 60).unref();
        });
        return;
      }
    }

    if (req.method === 'GET' && req.url === '/api/v1/pair/status') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        has_active_pin: this.pinManager.getActivePin() !== null,
        has_paired_devices: this.tokenStore.hasPairedDevices(),
      }));
      return;
    }

    if (req.method === 'GET' && req.url === '/api/v1/devices') {
      const isLocalAdmin = this.hasValidLocalIpcAccess(req, rawSocketAddr);
      const bearerDev = !isLocalAdmin ? this.getBearerDevice(req, remote) : null;
      if (!isLocalAdmin && !bearerDev) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'AUTH_REQUIRED', message: 'Bearer token or local Desktop access required.' }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        devices: this.tokenStore.getPublicDevices(),
      }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/v1/pair/request') {
      const pinReq = this.pinManager.requestPin(remote, false);
      if (!pinReq.ok) {
        res.writeHead(429, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          error: 'RATE_LIMIT_EXCEEDED',
          message: pinReq.message,
          retry_after_seconds: pinReq.retryAfterSeconds ?? 60,
        }));
        return;
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        status: 'pin_displayed',
        expires_in_seconds: pinReq.expiresInSeconds ?? 120,
      }));
      return;
    }

    if (req.method === 'POST' && req.url === '/api/v1/pair') {
      readJsonBody(req, res, 8192, (parsedRaw) => {
        const parsed = parsedRaw as { device_id?: string; device_name?: string; pin?: string };
        const pin = String(parsed.pin ?? '').trim();
        if (!/^\d{6}$/.test(pin)) {
          res.writeHead(401, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'INVALID_PIN', message: 'PIN must contain exactly 6 numeric digits.' }));
          return;
        }
        const v = this.pinManager.verifyPin(remote, pin);
        if (!v.ok) {
          if (v.error === 'RATE_LIMIT_EXCEEDED') {
            res.writeHead(429, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              error: 'RATE_LIMIT_EXCEEDED',
              message: v.message,
              retry_after_seconds: v.retryAfterSeconds ?? 300,
            }));
            return;
          }
          if (v.error === 'INVALID_PIN') {
            res.writeHead(401, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({
              error: 'INVALID_PIN',
              message: v.message,
              attempts_remaining: v.attemptsRemaining ?? 0,
            }));
            return;
          }
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: v.error ?? 'PAIR_FAILED', message: v.message }));
          return;
        }

        const devId = (typeof parsed.device_id === 'string' && parsed.device_id.trim()
          ? parsed.device_id.trim()
          : crypto.randomUUID()
        ).slice(0, 64);
        const devName = (typeof parsed.device_name === 'string' && parsed.device_name.trim()
          ? parsed.device_name.trim()
          : 'Android Device'
        ).slice(0, 40);
        const token = this.tokenStore.createDeviceToken(devId, devName, remote);
        info(`[AUTH] Device paired successfully: "${devName}" (${devId}) from ${remote}`);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'paired',
          server_id: getServerId(),
          hostname: os.hostname(),
          device_id: devId,
          token,
          expires_at: null,
        }));
      });
      return;
    }

    if (req.method === 'POST' && req.url === '/api/v1/devices/revoke') {
      const isLocalAdmin = this.hasValidLocalIpcAccess(req, rawSocketAddr);
      const bearerDev = !isLocalAdmin ? this.getBearerDevice(req, remote) : null;
      if (!isLocalAdmin && !bearerDev) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'AUTH_REQUIRED', message: 'Bearer token or local Desktop access required.' }));
        return;
      }
      readJsonBody(req, res, 8192, (parsedRaw) => {
        const parsed = parsedRaw as { device_id?: string };
        const targetDeviceId = typeof parsed.device_id === 'string' ? parsed.device_id.trim() : '';
        if (!targetDeviceId) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'MISSING_DEVICE_ID' }));
          return;
        }
        if (!isLocalAdmin && bearerDev && bearerDev.deviceId !== targetDeviceId) {
          res.writeHead(403, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'FORBIDDEN', message: 'Paired devices can only revoke their own session.' }));
          return;
        }
        this.tokenStore.revokeDevice(targetDeviceId);
        const disconnected = this.disconnectDeviceSockets(targetDeviceId);
        info(`[AUTH] Revoked device ${targetDeviceId} (closed ${disconnected} active WebSocket session(s))`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'revoked', device_id: targetDeviceId, disconnected_sessions: disconnected }));
      });
      return;
    }

    if (req.method === 'POST' && req.url === '/api/v1/nuvio-bridge/pair') {
      const isLocalAdmin = this.hasValidLocalIpcAccess(req, rawSocketAddr);
      const bearerDev = !isLocalAdmin ? this.getBearerDevice(req, remote) : null;
      if (!isLocalAdmin && !bearerDev) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'AUTH_REQUIRED', message: 'Bearer token or local Desktop access required.' }));
        return;
      }
      if (!this.bridge) {
        res.writeHead(503, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'BRIDGE_DISABLED', message: 'Native Nuvio bridge is unavailable.' }));
        return;
      }
      readJsonBody(req, res, 4096, (parsedRaw) => {
        void (async () => {
          const parsed = parsedRaw as { pin?: string };
          const result = await this.bridge!.pair(String(parsed.pin ?? ''));
          if (result.ok) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ status: 'paired', pc_name: result.pcName }));
            return;
          }
          const statusCode = result.error === 'LOCKED' ? 429 : result.error === 'UNAVAILABLE' ? 503 : 400;
          res.writeHead(statusCode, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: result.error }));
        })();
      });
      return;
    }

    if (req.method === 'POST' && req.url === '/api/v1/pc/upload') {
      if (isRequestFromTunnel(req, this.configuredTunnelHostname()) || !isPrivateOrLoopback(remote)) {
        res.writeHead(403, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'LAN_ONLY', message: 'File upload is restricted to local Wi-Fi (LAN_ONLY).' }));
        return;
      }
      const bearerDev = this.getBearerDevice(req, remote);
      if (!bearerDev) {
        res.writeHead(401, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'AUTH_REQUIRED', message: 'Valid paired Bearer token required.' }));
        return;
      }
      const contentLen = Number(req.headers['content-length'] ?? 0);
      if (Number.isFinite(contentLen) && contentLen > MAX_UPLOAD_BYTES) {
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'PAYLOAD_TOO_LARGE', max_bytes: MAX_UPLOAD_BYTES }));
        return;
      }
      const rawName = Array.isArray(req.headers['x-file-name'])
        ? req.headers['x-file-name'][0]
        : req.headers['x-file-name'];
      const safeName = sanitizeUploadFilename(rawName);
      const downloadsDir = path.join(os.homedir(), 'Downloads');
      try {
        fs.mkdirSync(downloadsDir, { recursive: true });
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'IO_ERROR', message: (err as Error).message }));
        return;
      }
      const { fullPath, finalName } = resolveUniqueDownloadPath(downloadsDir, safeName);
      const writeStream = fs.createWriteStream(fullPath);
      let received = 0;
      let aborted = false;

      const failUpload = (status: number, payload: Record<string, unknown>) => {
        if (aborted) return;
        aborted = true;
        writeStream.destroy();
        try { fs.unlinkSync(fullPath); } catch { /* ignore */ }
        if (!res.headersSent) {
          res.writeHead(status, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(payload));
        }
      };

      req.on('data', (chunk: Buffer) => {
        if (aborted) return;
        received += chunk.length;
        if (received > MAX_UPLOAD_BYTES) {
          failUpload(413, { error: 'PAYLOAD_TOO_LARGE', max_bytes: MAX_UPLOAD_BYTES });
          req.destroy();
          return;
        }
        if (!writeStream.write(chunk)) {
          req.pause();
          writeStream.once('drain', () => {
            if (!aborted) req.resume();
          });
        }
      });

      req.on('error', () => failUpload(400, { error: 'UPLOAD_ABORTED' }));
      req.on('aborted', () => failUpload(499, { error: 'UPLOAD_ABORTED' }));
      writeStream.on('error', (err) => failUpload(500, { error: 'IO_ERROR', message: err.message }));

      req.on('end', () => {
        if (aborted) return;
        writeStream.end(() => {
          if (aborted || res.headersSent) return;
          info(`share: saved ${finalName} (${received} bytes) to Downloads from "${bearerDev.deviceName}"`);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, filename: finalName, bytes: received, saved_dir: 'Downloads' }));
        });
      });
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'NOT_FOUND' }));
  }

  /** Responds to Android UDP broadcast discovery probes on port 8766 (SECURITY.md §2.2). */
  private startUdpDiscovery(): void {
    try {
      const sock = dgram.createSocket({ type: 'udp4', reuseAddr: true });
      sock.on('error', (err) => warn(`udp[discovery]: ${err.message}`));
      sock.on('message', (msg, rinfo) => {
        if (!isPrivateOrLoopback(rinfo.address)) return;
        const text = msg.toString('utf8');
        if (!text.includes('DISCOVER')) return;
        const payload = JSON.stringify({
          status: 'FOUND',
          server_id: getServerId(),
          server_name: os.hostname() || 'Nuvio-PC',
          ip: pickLanIp(),
          port: this.cfg.port,
          protocol: 'ws',
        });
        sock.send(Buffer.from(payload, 'utf8'), rinfo.port, rinfo.address);
      });
      sock.bind(DISCOVERY_UDP_PORT, '0.0.0.0', () => {
        info(`udp[discovery]: listening for broadcasts on 0.0.0.0:${DISCOVERY_UDP_PORT} (advertising WS port ${this.cfg.port})`);
      });
      this.udpDiscovery = sock;
      this.udpDiscovery.unref();
    } catch (err) {
      warn(`udp[discovery]: failed to start: ${(err as Error).message}`);
    }
  }

  private configuredTunnelHostname(): string | null {
    return this.cfg.tunnel?.hostname ?? null;
  }

  private hasActiveTunnelClient(): boolean {
    const now = Date.now();
    for (const s of this.sockets) {
      if (
        s.readyState === ws.WebSocket.OPEN &&
        s._authed &&
        s._isTunnel &&
        typeof s._lastActivityAt === 'number' &&
        now - s._lastActivityAt <= TUNNEL_CLIENT_ACTIVE_WINDOW_MS
      ) {
        return true;
      }
    }
    return false;
  }

  private buildAutoSyncStatusResponse() {
    const snap = this.autoSync.getSnapshot();
    const cfg = this.autoSync.getConfig();
    return {
      auto_sync_enabled: snap.enabled,
      auto_sync_worker_url: cfg.workerUrl,
      auto_sync_has_secret: Boolean(cfg.writeSecret),
      auto_sync_status: snap.status,
      auto_sync_last_synced_at: snap.lastSyncedAt,
      auto_sync_error: snap.error,
    };
  }

  private buildTunnelStatusResponse() {
    const mode: TunnelMode = this.cfg.tunnel?.mode === 'named' ? 'named' : 'quick';
    return {
      tunnel_enabled: this.tunnelEnabled,
      tunnel_status: this.tunnel ? this.tunnel.getStatus() : 'off',
      tunnel_error: this.tunnel?.getError() ?? null,
      tunnel_url: this.tunnel?.getUrl() ?? null,
      tunnel_mode: mode,
      tunnel_hostname: this.cfg.tunnel?.hostname ?? null,
      tunnel_has_token: Boolean(this.cfg.tunnel?.token && this.cfg.tunnel.token.trim().length > 0),
      ...this.buildAutoSyncStatusResponse(),
    };
  }

  private createTunnelManager(): TunnelManager {
    const mode: TunnelMode = this.cfg.tunnel?.mode === 'named' ? 'named' : 'quick';
    return new TunnelManager(
      this.cfg.port,
      (snap) => {
        if (snap.url) {
          info(`tunnel: active remote URL = ${snap.url}`);
        }
        this.broadcastAuthed({
          type: 'tunnel',
          url: snap.url ?? '',
          status: snap.status,
          error: snap.error,
          mode: snap.mode,
        });
        if (
          snap.status === 'active' &&
          snap.mode === 'quick' &&
          snap.url &&
          this.autoSync.isConfigured() &&
          this.tunnel?.isHealthConfirmed()
        ) {
          void this.autoSync.publish(snap.url, getServerId());
        }
      },
      {
        mode,
        hostname: this.cfg.tunnel?.hostname ?? null,
        token: this.cfg.tunnel?.token ?? null,
        expectedServerId: getServerId(),
        hasActiveTunnelClient: () => this.hasActiveTunnelClient(),
        onHealthConfirmed: (confirmedUrl) => {
          if (mode === 'quick' && this.autoSync.isConfigured()) {
            void this.autoSync.publish(confirmedUrl, getServerId());
          }
        },
      },
    );
  }

  private restartTunnelManager(): void {
    this.tunnelEnabled = true;
    if (this.tunnel) {
      this.tunnel.stop();
      this.tunnel = null;
    }
    this.tunnel = this.createTunnelManager();
    this.tunnel.start();
  }

  /** Enables or disables Cloudflare Tunnel on demand (disabled by default). */
  setTunnelEnabled(enabled: boolean): void {
    this.tunnelEnabled = enabled;
    if (enabled) {
      if (!this.tunnel) {
        this.tunnel = this.createTunnelManager();
        this.tunnel.start();
      } else if (this.tunnel.getStatus() === 'error') {
        this.tunnel.retryNow();
      }
    } else if (this.tunnel) {
      this.tunnel.stop();
      this.tunnel = null;
      info('tunnel: Remote Access disabled');
      const mode: TunnelMode = this.cfg.tunnel?.mode === 'named' ? 'named' : 'quick';
      this.broadcastAuthed({ type: 'tunnel', url: '', status: 'off', error: null, mode });
    }
  }

  /** Starts audio-only WASAPI loopback streaming (no video capture) for Private Listening. */
  private startPrivateAudio(socket: SocketWithMeta): void {
    const ownerId = socketId(socket);
    if (!ownerId) return;
    if (this.screen.isRunning()) {
      this.screen.stop('switched to Private Listening');
      for (const s of this.sockets) s._wantsScreen = false;
    }
    for (const s of this.sockets) s._wantsPrivateAudio = false;
    socket._wantsPrivateAudio = true;

    if (this.privateAudio && this.privateAudioOwnerId === ownerId && this.privateAudio.isRunning()) {
      this.reply(socket, { type: 'private_audio_status', active: true, detail: 'wasapi-loopback' });
      return;
    }
    this.privateAudio?.stop();
    this.privateAudioOwnerId = ownerId;
    this.privateAudio = new AudioLoopbackStreamer((pcmPacket) => {
      if (this.privateAudioOwnerId !== ownerId) return;
      for (const s of this.sockets) {
        if (s.readyState === ws.WebSocket.OPEN && s._authed && s._wantsPrivateAudio && socketId(s) === ownerId) {
          const maxAudioBuffered = s._isTunnel ? 64 * 1024 : 1024 * 1024;
          if (s.bufferedAmount < maxAudioBuffered) {
            s.send(pcmPacket, { binary: true });
          }
        }
      }
    });
    this.privateAudio.start();
    info(`audio: Private Listening started for ${socket._deviceName ?? ownerId} (video off)`);
    this.reply(socket, { type: 'private_audio_status', active: true, detail: 'wasapi-loopback' });
  }

  /** Stops Private Listening loopback capture if active (optionally scoped to ownerId). */
  private stopPrivateAudio(ownerId?: string, reason = 'stopped', restorePcSpeakers = true): void {
    if (ownerId && this.privateAudioOwnerId !== ownerId) return;
    const wasActive = this.privateAudio !== null || this.privateAudioOwnerId !== null;
    this.privateAudio?.stop(restorePcSpeakers);
    this.privateAudio = null;
    this.privateAudioOwnerId = null;
    for (const s of this.sockets) {
      if (!ownerId || socketId(s) === ownerId) {
        s._wantsPrivateAudio = false;
      }
    }
    if (wasActive) {
      info(`audio: Private Listening stopped (${reason})`);
      this.broadcastAuthed({ type: 'private_audio_status', active: false, detail: reason });
    }
  }

  /** Starts the 40Hz cursor sync loop only while Screen Share is active (zero idle wakeups). */
  private startCursorWatcher(): void {
    if (this.cursorWatchTimer) return;
    this.cursorWatchTimer = setInterval(() => {
      if (!this.screen.isRunning()) {
        this.stopCursorWatcher();
        return;
      }
      const cur = this.screen.cursorNorm();
      const ix = Math.round(Math.max(0, Math.min(1, cur.nx)) * 65535);
      const iy = Math.round(Math.max(0, Math.min(1, cur.ny)) * 65535);
      const vis = cur.visible ? 1 : 0;
      if (
        ix === this.lastBroadcastCursor.ix &&
        iy === this.lastBroadcastCursor.iy &&
        vis === this.lastBroadcastCursor.vis
      ) {
        return;
      }
      this.lastBroadcastCursor = { ix, iy, vis };
      for (const s of this.sockets) {
        if (s.readyState === ws.WebSocket.OPEN && s._authed && s._wantsScreen) {
          this.sendCursorPacket(s);
        }
      }
    }, 25);
    this.cursorWatchTimer.unref?.();
  }

  private stopCursorWatcher(): void {
    if (this.cursorWatchTimer) {
      clearInterval(this.cursorWatchTimer);
      this.cursorWatchTimer = null;
    }
  }

  /** Releases resources and exits when the primary port is already owned by another instance. */
  private shutdownOnConflict(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.cursorWatchTimer) {
      clearInterval(this.cursorWatchTimer);
      this.cursorWatchTimer = null;
    }
    this.tunnel?.stop();
    this.bridge?.stop();
    this.logtail?.stop();
    this.screen.stop('EADDRINUSE on primary port');
    try { this.udpDiscovery?.close(); } catch { /* ignore */ }
    try { this.udpMouse?.close(); } catch { /* ignore */ }
    for (const srv of this.httpServers) {
      try { srv.close(); } catch { /* ignore */ }
    }
    process.exit(1);
  }

  /** Handles authenticated ultra-low-latency relative (0x12) and absolute (0x13) UDP mouse packets on port 8768. */
  private startUdpMouse(): void {
    try {
      const sock = dgram.createSocket('udp4');
      sock.on('error', (err) => warn(`udp[mouse]: ${err.message}`));
      sock.on('message', (msg, rinfo) => {
        if (!isPrivateOrLoopback(rinfo.address)) return;
        const senderIp = rinfo.address.replace(/^::ffff:/, '');
        const parsed = verifyAuthenticatedUdpMousePacket(msg, this.authorizedUdpSessions, senderIp);
        if (!parsed) {
          return; // SECURITY: Drop unauthenticated, tampered, legacy (0x02/0x03), or IP-mismatched UDP packets
        }
        if (parsed.kind === 'rel') {
          void this.injector.mouseMove(parsed.dx, parsed.dy);
          for (const s of this.sockets) {
            if (s.readyState === ws.WebSocket.OPEN && s._authed && s._wantsScreen && s.bufferedAmount < 32 * 1024) {
              this.sendCursorPacket(s);
            }
          }
          return;
        }
        const monIdx = parsed.monitor || this.screen.activeMonitor();
        const rect = this.getMonitorRect(monIdx);
        void this.injector.mouseMoveAbs(parsed.nx, parsed.ny, rect);
        for (const s of this.sockets) {
          if (s.readyState === ws.WebSocket.OPEN && s._authed && s._wantsScreen && s.bufferedAmount < 32 * 1024) {
            this.sendCursorPacket(s);
          }
        }
      });
      sock.bind(MOUSE_UDP_PORT, '0.0.0.0', () => {
        info(`udp[mouse]: fast-path listening on 0.0.0.0:${MOUSE_UDP_PORT}`);
      });
      this.udpMouse = sock;
      this.udpMouse.unref();
    } catch (err) {
      warn(`udp[mouse]: failed to start: ${(err as Error).message}`);
    }
  }

  private cachedMonitors: Array<{ index: number; x: number; y: number; width: number; height: number }> = [];
  private cachedMonitorsAt = 0;

  private getMonitorRect(monIdx: number): { x: number; y: number; width: number; height: number } {
    const now = Date.now();
    if (this.cachedMonitors.length === 0 || now - this.cachedMonitorsAt > 5000) {
      this.cachedMonitors = GdiCapture.listMonitors(this.injector.getBind());
      this.cachedMonitorsAt = now;
    }
    return (
      this.cachedMonitors.find((x) => x.index === monIdx) ??
      this.cachedMonitors[0] ?? { x: 0, y: 0, width: 1280, height: 1024 }
    );
  }

  private sendCursorPacket(socket: SocketWithMeta, force = false): void {
    if (!this.screen.isRunning() || socket.readyState !== ws.WebSocket.OPEN) return;
    if (!force) {
      const now = Date.now();
      const minInterval = socket._isTunnel ? 35 : 16;
      if (socket._lastCursorPushMs && now - socket._lastCursorPushMs < minInterval) return;
      if (socket.bufferedAmount >= (socket._isTunnel ? 64 * 1024 : 32 * 1024)) return;
      socket._lastCursorPushMs = now;
    }
    const cur = this.screen.cursorNorm();
    const pkt = Buffer.allocUnsafe(6);
    pkt[0] = 4;
    pkt.writeUInt16BE(Math.round(Math.max(0, Math.min(1, cur.nx)) * 65535), 1);
    pkt.writeUInt16BE(Math.round(Math.max(0, Math.min(1, cur.ny)) * 65535), 3);
    pkt[5] = cur.visible ? 1 : 0;
    socket.send(pkt, { binary: true });
  }

  private checkTextFocusAfterClick(socket: ws.WebSocket): void {
    if (socket.readyState !== ws.WebSocket.OPEN) return;
    // Check immediately and 45ms after a click whether the Windows cursor switched to I-Beam (text input)
    const sendIfIBeam = () => {
      if (socket.readyState === ws.WebSocket.OPEN && this.injector.isTextCursorActive()) {
        // Binary packet 0x05: [0x05, 0x01, 0, 0, 0, 0] -> request auto-opening the mobile keyboard
        const pkt = Buffer.from([5, 1, 0, 0, 0, 0]);
        socket.send(pkt, { binary: true });
        return true;
      }
      return false;
    };
    if (!sendIfIBeam()) {
      setTimeout(() => {
        sendIfIBeam();
      }, 45);
    }
  }

  private onConnection(socket: SocketWithMeta, req: http.IncomingMessage): void {
    const rawSocketAddr = (req.socket.remoteAddress ?? '').trim();
    const fromTunnel = isRequestFromTunnel(req, this.configuredTunnelHostname());
    const remoteAddr = resolveEffectiveRemote(req, this.tunnelEnabled);
    const isLan = !fromTunnel && isPrivateOrLoopback(remoteAddr) && isPrivateOrLoopback(rawSocketAddr);

    const bearerHeader = (req.headers['authorization'] ?? '').toString().replace(/^Bearer\s+/i, '').trim();
    const pairedDev = bearerHeader ? this.tokenStore.validateToken(bearerHeader, remoteAddr) : null;
    const isAuthed = pairedDev !== null;

    this.nextSocketId += 1;
    const id = `ws-${Date.now()}-${this.nextSocketId}`;
    socket._id = id;
    socket._deviceId = pairedDev?.deviceId;
    socket._deviceName = pairedDev?.deviceName;
    socket._isAlive = true;
    socket._isTunnel = !isLan;
    socket._authed = isAuthed;
    socket._lastActivityAt = Date.now();
    socket._remoteAddr = remoteAddr || '?';

    if (!isAuthed) {
      // SECURITY §4.3: Unauthenticated sockets have 3 seconds to authenticate via hello or AUTH
      socket._authTimer = setTimeout(() => {
        if (!socket._authed && socket.readyState === ws.WebSocket.OPEN) {
          warn(`ws: client ${socket._remoteAddr} (${id}) disconnected for not authenticating within 3s`);
          this.reply(socket, { type: 'error', code: 'AUTH_TIMEOUT', message: 'Authentication deadline expired (SECURITY.md §4.3).' });
          try { socket.close(1008, 'Auth timeout'); } catch { /* ignore */ }
        }
      }, 3000);
      socket._authTimer.unref?.();
    }

    // Enable TCP keep-alive and TCP_NODELAY on the underlying socket for minimal latency
    const rawSock = (socket as unknown as { _socket?: { setKeepAlive?: (enable: boolean, delay: number) => void; setNoDelay?: (noDelay: boolean) => void } })._socket;
    rawSock?.setKeepAlive?.(true, 10000);
    rawSock?.setNoDelay?.(true);

    info(`ws: connection from ${socket._remoteAddr} (${id}) tunnel=${!isLan} preAuthed=${isAuthed}`);
    this.sockets.add(socket);
    if (isAuthed) {
      this.rebuildAuthorizedClientIps();
    }

    socket.on('pong', () => {
      socket._isAlive = true;
      socket._lastActivityAt = Date.now();
    });

    const cleanupSocket = () => {
      if (socket._authTimer) {
        clearTimeout(socket._authTimer);
        socket._authTimer = undefined;
      }
      const wasAuthed = Boolean(socket._authed);
      socket._wantsScreen = false;
      socket._wantsPrivateAudio = false;
      this.sockets.delete(socket);
      let hasOtherAuthed = false;
      for (const s of this.sockets) {
        if (s.readyState === ws.WebSocket.OPEN && s._authed) {
          hasOtherAuthed = true;
          break;
        }
      }
      if (wasAuthed && !hasOtherAuthed) {
        this.injector.releaseHeldMouseButtons();
      }
      this.rebuildAuthorizedClientIps();
      this.screen.stopIfOwner(id);
      this.stopPrivateAudio(id, 'client disconnected');
    };

    socket.on('close', (code, reason) => {
      info(`ws: disconnected ${socket._remoteAddr} (${id}) code=${code} reason=${reason?.toString() || '-'}`);
      cleanupSocket();
    });

    socket.on('error', (err) => {
      warn(`ws: error on ${socket._remoteAddr} (${id}): ${(err as Error).message}`);
      cleanupSocket();
    });

    socket.on('message', (raw: ws.RawData, isBinary: boolean) => {
      socket._isAlive = true;
      socket._lastActivityAt = Date.now();
      if (isBinary && Buffer.isBuffer(raw)) {
        if (!socket._authed) return;
        // Binary fast-path 0x02: [0x02, dx_hi, dx_lo, dy_hi, dy_lo] (relative mouse move without JSON.parse)
        if (raw.length >= 5 && raw[0] === 0x02) {
          const dx = raw.readInt16BE(1);
          const dy = raw.readInt16BE(3);
          void this.injector.mouseMove(dx, dy);
          this.sendCursorPacket(socket);
          return;
        }
        // Binary fast-path 0x03: [0x03, monitor, nx_hi, nx_lo, ny_hi, ny_lo] (absolute mouse move without JSON.parse)
        if (raw.length >= 6 && raw[0] === 0x03) {
          const monIdx = raw[1] || this.screen.activeMonitor();
          const nx = raw.readUInt16BE(2) / 65535;
          const ny = raw.readUInt16BE(4) / 65535;
          const rect = this.getMonitorRect(monIdx);
          void this.injector.mouseMoveAbs(nx, ny, rect);
          this.sendCursorPacket(socket);
          return;
        }
      }
      const text = raw.toString();
      if (!text) return;
      const msg = parseClientMessage(text);
      if (!msg) {
        this.reply(socket, { type: 'error', code: 'BAD_JSON', message: 'message is not valid JSON with a type field' });
        return;
      }
      void this.handle(socket, msg).catch((err) => {
        warn(`ws: handler failed (${msg.type}): ${(err as Error).stack ?? err}`);
        this.reply(socket, { type: 'error', code: 'HANDLER_ERROR', message: (err as Error).message });
      });
    });
  }

  private async handle(socket: SocketWithMeta, msg: ClientMessage): Promise<void> {
    if (msg.type !== 'hello' && msg.type !== 'AUTH' && msg.type !== 'ping' && !socket._authed) {
      this.reply(socket, { type: 'error', code: 'AUTH_REQUIRED', message: 'Access requires a previously paired device with a valid token.' });
      socket.close(1008, 'Auth required');
      return;
    }
    switch (msg.type) {
      case 'AUTH':
      case 'hello': {
        const clientToken = (msg.type === 'AUTH' ? msg.token : msg.auth ?? '').trim();
        const remote = socket._remoteAddr ?? socketAddr(socket);

        let dev = socket._authed && socket._deviceId ? this.tokenStore.getDevice(socket._deviceId) : null;
        if (!dev && clientToken) {
          dev = this.tokenStore.validateToken(clientToken, remote);
        }

        if (!dev) {
          warn(`ws: authentication rejected for ${remote} (${socket._id}) - invalid or missing token`);
          socket._authed = false;
          socket._deviceId = undefined;
          socket._deviceName = undefined;
          this.rebuildAuthorizedClientIps();
          this.reply(socket, { type: 'error', code: 'AUTH_FAILED', message: 'Access denied: unpaired device or invalid token. Pair using a 6-digit PIN first.' });
          socket.close(1008, 'Unauthorized');
          return;
        }

        socket._authed = true;
        socket._deviceId = dev.deviceId;
        socket._deviceName = dev.deviceName;
        if (socket._authTimer) {
          clearTimeout(socket._authTimer);
          socket._authTimer = undefined;
        }
        this.rebuildAuthorizedClientIps();
        info(`ws: client authenticated successfully: "${dev.deviceName}" (${dev.deviceId}) from ${remote}`);

        const caps = ['nav', 'key', 'type', 'mouse', 'mouse_abs', 'state', 'screen_stream', 'screen_audio', 'multi_monitor', 'log_tail', 'window', 'webrtc_candidate', 'remote_tunnel', 'clipboard', 'nuvio_bridge', 'tv_cast'];
        const monitors = GdiCapture.listMonitors(this.injector.getBind());
        this.cachedMonitors = monitors;
        this.cachedMonitorsAt = Date.now();
        const iceServers = await resolveIceServersAsync(this.cfg);
        socket._iceFingerprint = JSON.stringify(iceServers);
        const msgOut: ServerMessage = {
          type: 'welcome',
          server: SERVER_NAME,
          version: SERVER_VERSION,
          hostname: os.hostname(),
          state: this.state.snapshot(),
          capabilities: caps,
          monitors,
          tunnelUrl: this.tunnel?.getUrl() ?? null,
          tunnelStatus: this.tunnel ? this.tunnel.getStatus() : 'off',
          tunnelError: this.tunnel?.getError() ?? null,
          tunnelMode: this.tunnel?.getMode() ?? (this.cfg.tunnel?.mode === 'named' ? 'named' : 'quick'),
          autoSync: this.autoSync.getWelcomePayload(),
          iceServers,
        };
        this.reply(socket, msgOut);
        this.reply(socket, { type: 'ice_servers', iceServers });
        if (this.bridge) {
          this.reply(socket, buildBridgeStatusPayload(this.bridge.snapshot()));
        }
        return;
      }
      case 'ping':
        this.reply(socket, { type: 'pong', clientTs: msg.clientTs });
        return;
      case 'get_state':
        this.reply(socket, stateMsg(this.state));
        return;
      case 'nav': {
        const plan = this.injector.planNav(msg.action, this.state.snapshot().screen);
        if (!plan.key) {
          this.reply(socket, { type: 'error', code: 'NAV_REFUSED', message: plan.refused ?? 'navigation action refused' });
          return;
        }
        const outcome = await this.injector.injectKey(plan.key as never);
        if (!outcome.ok) {
          this.reply(socket, { type: 'error', code: outcome.code, message: outcome.message });
          return;
        }
        this.state.applyNav(msg.action);
        return;
      }
      case 'key': {
        const isRemoteTypingKey = msg.name === 'Backspace' || msg.name === 'Enter';
        const repeat = typeof msg.repeat === 'number' ? msg.repeat : 1;
        const outcome = await this.injector.injectKey(msg.name, this.screen.isRunning() || isRemoteTypingKey, repeat);
        if (!outcome.ok) {
          this.reply(socket, { type: 'error', code: outcome.code, message: outcome.message });
          return;
        }
        if (!this.screen.isRunning()) {
          this.state.applyRawKey(msg.name);
        }
        return;
      }
      case 'type': {
        if (typeof msg.text !== 'string') {
          this.reply(socket, { type: 'error', code: 'BAD_PAYLOAD', message: 'type text must be a string' });
          return;
        }
        if (msg.text.length > MAX_TYPE_TEXT_CHARS) {
          this.reply(socket, { type: 'error', code: 'PAYLOAD_TOO_LARGE', message: `type text exceeds ${MAX_TYPE_TEXT_CHARS} characters` });
          return;
        }
        const outcome = await this.injector.typeText(msg.text, true);
        if (!outcome.ok) this.reply(socket, { type: 'error', code: outcome.code, message: outcome.message });
        return;
      }
      case 'mouse': {
        const m = msg;
        if (m.abs) {
          if (!Number.isFinite(m.abs.nx) || !Number.isFinite(m.abs.ny)) {
            this.reply(socket, { type: 'error', code: 'BAD_MOUSE_ABS', message: 'abs.nx and abs.ny must be finite numbers' });
            return;
          }
          const monIdx = typeof m.abs.monitor === 'number' && Number.isFinite(m.abs.monitor) ? m.abs.monitor : this.screen.activeMonitor();
          const rect = this.getMonitorRect(monIdx);
          await this.injector.mouseMoveAbs(m.abs.nx, m.abs.ny, rect);
          if (m.click || m.doubleClick || m.down || m.up) {
            await new Promise<void>((r) => setTimeout(r, 10));
          }
          if (m.click) {
            await this.injector.click(m.click, false);
            this.checkTextFocusAfterClick(socket);
            this.sendCursorPacket(socket, true);
          } else if (m.doubleClick) {
            await this.injector.click(m.doubleClick, true);
            this.checkTextFocusAfterClick(socket);
            this.sendCursorPacket(socket, true);
          } else if (m.down) {
            await this.injector.mouseHold(m.down, true);
          } else if (m.up) {
            await this.injector.mouseHold(m.up, false);
          } else {
            this.sendCursorPacket(socket);
          }
          return;
        }
        if (m.move) {
          const dx = clampDelta(m.move.dx);
          const dy = clampDelta(m.move.dy);
          if (dx !== 0 || dy !== 0) {
            const o = await this.injector.mouseMove(dx, dy);
            if (!o.ok) {
              this.reply(socket, { type: 'error', code: o.code, message: o.message });
              return;
            }
          }
          const hasFollowUpAction =
            Boolean(m.click || m.doubleClick || m.down || m.up) ||
            typeof m.scroll === 'number' ||
            typeof m.zoom === 'number';
          if (!hasFollowUpAction) {
            this.sendCursorPacket(socket);
            return;
          }
        }
        if (m.doubleClick) {
          const o = await this.injector.click(m.doubleClick, true);
          if (!o.ok) this.reply(socket, { type: 'error', code: o.code, message: o.message });
          this.checkTextFocusAfterClick(socket);
          return;
        }
        if (m.click) {
          const o = await this.injector.click(m.click, false);
          if (!o.ok) this.reply(socket, { type: 'error', code: o.code, message: o.message });
          this.checkTextFocusAfterClick(socket);
          return;
        }
        if (m.down) {
          const o = await this.injector.mouseHold(m.down, true);
          if (!o.ok) this.reply(socket, { type: 'error', code: o.code, message: o.message });
          return;
        }
        if (m.up) {
          const o = await this.injector.mouseHold(m.up, false);
          if (!o.ok) this.reply(socket, { type: 'error', code: o.code, message: o.message });
          return;
        }
        if (typeof m.scroll === 'number') {
          if (!Number.isFinite(m.scroll)) {
            this.reply(socket, { type: 'error', code: 'BAD_MOUSE_SCROLL', message: 'scroll must be a finite number' });
            return;
          }
          const o = await this.injector.scroll(Math.max(-10, Math.min(10, m.scroll)));
          if (!o.ok) this.reply(socket, { type: 'error', code: o.code, message: o.message });
          return;
        }
        if (typeof m.zoom === 'number') {
          if (!Number.isFinite(m.zoom)) {
            this.reply(socket, { type: 'error', code: 'BAD_MOUSE_ZOOM', message: 'zoom must be a finite number' });
            return;
          }
          const o = await this.injector.zoom(Math.max(-10, Math.min(10, m.zoom)));
          if (!o.ok) this.reply(socket, { type: 'error', code: o.code, message: o.message });
          return;
        }
        this.reply(socket, { type: 'error', code: 'MOUSE_EMPTY', message: 'mouse payload missing move/abs/click/down/up/scroll/zoom' });
        return;
      }
      case 'state': {
        const allowed: ScreenName[] = ['home', 'detail', 'player', 'search', 'unknown'];
        if (!allowed.includes(msg.screen)) {
          this.reply(socket, { type: 'error', code: 'BAD_SCREEN', message: `screen must be ${allowed.join('|')}` });
          return;
        }
        this.state.forceState(msg.screen);
        return;
      }
      case 'screen_start': {
        const keepAudio = typeof msg.audio === 'boolean' ? msg.audio : true;
        this.stopPrivateAudio(undefined, 'switched to Screen Share', !keepAudio);
        for (const s of this.sockets) s._wantsScreen = false;
        socket._wantsScreen = true;
        if (socket._isTunnel) {
          const freshIce = await resolveIceServersAsync(this.cfg);
          const fp = JSON.stringify(freshIce);
          if (fp !== socket._iceFingerprint) {
            socket._iceFingerprint = fp;
            this.reply(socket, { type: 'ice_servers', iceServers: freshIce });
          }
        }
        const result = await this.screen.start(
          msg.profile,
          msg.offer ?? '',
          socketId(socket),
          msg.monitor,
          socket._isTunnel,
          msg.audio,
        );
        if (!result.ok) {
          if (result.detail === 'superseded by newer screen_start or stop') {
            return;
          }
          socket._wantsScreen = false;
          this.reply(socket, { type: 'error', code: 'SCREEN_START_FAILED', message: result.detail });
          return;
        }
        this.sendCursorPacket(socket, true);
        if (result.answerSdp) {
          const reqId = typeof msg.reqId === 'number' && Number.isFinite(msg.reqId) ? msg.reqId : undefined;
          this.reply(socket, { type: 'webrtc_answer', sdp: result.answerSdp, ...(reqId !== undefined ? { reqId } : {}) });
        }
        return;
      }
      case 'screen_stop':
        socket._wantsScreen = false;
        this.screen.stopIfOwner(socketId(socket), 'client screen_stop');
        return;
      case 'screen_audio':
        this.screen.setAudioEnabled(Boolean(msg.enabled));
        return;
      case 'cast_discover': {
        if (!this.castManager) {
          this.reply(socket, { type: 'error', code: 'CAST_UNAVAILABLE', message: 'TV Cast module is not active on this server.' });
          return;
        }
        const found = await this.castManager.discover();
        this.reply(socket, {
          type: 'cast_devices',
          devices: found.devices,
          webReceiverUrl: found.webReceiverUrl,
        });
        return;
      }
      case 'cast_start': {
        if (!this.castManager) {
          this.reply(socket, { type: 'error', code: 'CAST_UNAVAILABLE', message: 'TV Cast module is not active on this server.' });
          return;
        }
        const deviceId = typeof msg.deviceId === 'string' ? msg.deviceId.trim() : '';
        if (!deviceId) {
          this.reply(socket, { type: 'error', code: 'INVALID_CAST_DEVICE', message: 'deviceId is required.' });
          return;
        }
        const res = await this.castManager.start({
          deviceId,
          profile: msg.profile,
          monitor: msg.monitor,
          audio: msg.audio,
        });
        if (!res.ok) {
          this.reply(socket, { type: 'error', code: 'CAST_START_FAILED', message: res.error ?? 'Failed to start TV cast.' });
        }
        return;
      }
      case 'cast_stop': {
        if (this.castManager) {
          await this.castManager.stop('client cast_stop');
        }
        return;
      }
      case 'cast_status': {
        if (!this.castManager) {
          this.reply(socket, { type: 'error', code: 'CAST_UNAVAILABLE', message: 'TV Cast module is not active on this server.' });
          return;
        }
        const st = this.castManager.getState();
        this.reply(socket, {
          type: 'cast_status',
          status: st.status,
          device: st.device,
          profile: st.profile,
          monitor: st.monitor,
          audioEnabled: st.audioEnabled,
          webReceiverUrl: st.webReceiverUrl,
          detail: st.detail,
        });
        return;
      }
      case 'private_audio_start':
        this.startPrivateAudio(socket);
        return;
      case 'private_audio_stop':
        this.stopPrivateAudio(socketId(socket), 'client private_audio_stop');
        return;
      case 'pc_open_url': {
        const safeUrl = validateHttpUrl(msg.url);
        if (!safeUrl) {
          this.reply(socket, { type: 'pc_open_url_result', ok: false, error: 'INVALID_URL' });
          return;
        }
        try {
          const openCmd =
            process.platform === 'win32'
              ? { bin: 'rundll32.exe', args: ['url.dll,FileProtocolHandler', safeUrl] }
              : process.platform === 'darwin'
                ? { bin: 'open', args: [safeUrl] }
                : { bin: 'xdg-open', args: [safeUrl] };
          const child = spawn(openCmd.bin, openCmd.args, {
            detached: true,
            stdio: 'ignore',
            windowsHide: true,
          });
          child.on('error', (err) => {
            warn(`share: failed to spawn ${openCmd.bin}: ${err.message}`);
          });
          child.unref();
          info(`share: opened URL in default browser (${safeUrl.slice(0, 80)})`);
          this.reply(socket, { type: 'pc_open_url_result', ok: true });
        } catch (err) {
          warn(`share: failed to open URL: ${(err as Error).message}`);
          this.reply(socket, { type: 'pc_open_url_result', ok: false, error: 'OPEN_FAILED' });
        }
        return;
      }
      case 'audio_mixer_get': {
        const mixer = process.platform === 'linux' ? await getLinuxAudioMixerState() : await getWindowsAudioMixerState();
        this.reply(socket, { type: 'audio_mixer_state', outputs: mixer.outputs, sessions: mixer.sessions });
        return;
      }
      case 'audio_mixer_set_app': {
        if (process.platform === 'linux') {
          await setLinuxAppVolume(Number(msg.pid), msg.volume, msg.muted);
        } else {
          await setWindowsAppVolume(Number(msg.pid), msg.volume, msg.muted);
        }
        const mixer = process.platform === 'linux' ? await getLinuxAudioMixerState() : await getWindowsAudioMixerState();
        this.reply(socket, { type: 'audio_mixer_state', outputs: mixer.outputs, sessions: mixer.sessions });
        return;
      }
      case 'audio_mixer_set_output': {
        if (process.platform === 'linux') {
          await setLinuxDefaultAudioOutput(String(msg.deviceId ?? ''));
        } else {
          await setWindowsDefaultAudioOutput(String(msg.deviceId ?? ''));
        }
        const mixer = process.platform === 'linux' ? await getLinuxAudioMixerState() : await getWindowsAudioMixerState();
        this.reply(socket, { type: 'audio_mixer_state', outputs: mixer.outputs, sessions: mixer.sessions });
        return;
      }
      case 'screen_webrtc_state':
        this.screen.setWebRtcLive(socketId(socket), Boolean(msg.live));
        return;
      case 'webrtc_candidate':
        this.screen.addRemoteCandidate(msg.candidate, msg.mid ?? '0', socketId(socket));
        return;
      case 'webrtc_stats':
        this.screen.reportWebRtcStats?.(socketId(socket), {
          lossPct: Number(msg.lossPct) || 0,
          rttMs: Number(msg.rttMs) || 0,
          jitterMs: Number(msg.jitterMs) || 0,
          ...(typeof msg.fps === 'number' && Number.isFinite(msg.fps) ? { fps: msg.fps } : {}),
        });
        return;
      case 'window': {
        const outcome = await this.injector.handleWindowAction(msg.action);
        if (!outcome.ok) {
          this.reply(socket, { type: 'error', code: outcome.code, message: outcome.message });
        }
        return;
      }
      case 'clipboard_set': {
        const text = typeof msg.text === 'string' ? msg.text : '';
        if (Buffer.byteLength(text, 'utf8') > MAX_CLIPBOARD_BYTES) {
          this.reply(socket, { type: 'error', code: 'PAYLOAD_TOO_LARGE', message: 'Clipboard payload exceeds 128 KiB limit.' });
          return;
        }
        if (process.platform === 'linux') {
          await setLinuxClipboard(text);
        } else if (!setClipboardTextNative(this.injector.getBind(), text)) {
          await setWindowsClipboard(text);
        }
        return;
      }
      case 'clipboard_get': {
        let text: string;
        if (process.platform === 'linux') {
          text = await getLinuxClipboard(MAX_CLIPBOARD_BYTES);
        } else {
          const nativeText = getClipboardTextNative(this.injector.getBind(), MAX_CLIPBOARD_BYTES);
          text = nativeText !== null ? nativeText : await getWindowsClipboard();
        }
        this.reply(socket, { type: 'clipboard_data', text });
        return;
      }
      case 'nuvio_bridge_status': {
        this.reply(socket, buildBridgeStatusPayload(this.bridge ? this.bridge.snapshot() : null));
        return;
      }
      case 'nuvio_bridge_pair': {
        if (socket._isTunnel) {
          this.reply(socket, { type: 'nuvio_bridge_pair_result', ok: false, error: 'LAN_ONLY' });
          return;
        }
        if (!this.bridge) {
          this.reply(socket, { type: 'nuvio_bridge_pair_result', ok: false, error: 'UNAVAILABLE' });
          return;
        }
        const res = await this.bridge.pair(String(msg.pin ?? ''));
        this.reply(socket, {
          type: 'nuvio_bridge_pair_result',
          ok: res.ok,
          error: res.ok ? undefined : res.error,
          pcName: res.ok ? res.pcName : undefined,
        });
        return;
      }
      case 'nuvio_seek':
        this.bridge?.seek(msg.positionMs);
        return;
      case 'nuvio_volume':
        this.bridge?.setVolume(msg.volume);
        return;
      case 'nuvio_control':
        this.bridge?.control(msg.action, msg.value);
        return;
      case 'nuvio_subtitles':
        this.bridge?.requestSubtitles();
        return;
      case 'nuvio_pick_subtitle':
        this.bridge?.pickSubtitle(msg.number);
        return;
      case 'nuvio_audio':
        this.bridge?.requestAudio();
        return;
      case 'nuvio_pick_audio':
        this.bridge?.pickAudio(msg.number);
        return;
      case 'nuvio_sources_open': {
        if (!this.bridge) return;
        const snap = this.bridge.snapshot();
        if (!msg.force && snap.sources !== null) {
          this.reply(socket, { type: 'nuvio_sources', list: snap.sources });
          return;
        }
        this.bridge.requestSources(Boolean(msg.force));
        return;
      }
      case 'nuvio_pick_source': {
        const res = this.bridge ? await this.bridge.pickSource(msg.number) : { ok: false };
        this.reply(socket, { type: 'nuvio_open_result', ok: res.ok, what: res.what });
        return;
      }
      case 'nuvio_queue':
        this.bridge?.requestQueue();
        return;
      case 'nuvio_queue_action': {
        if (msg.action !== 'play' && msg.action !== 'next' && msg.action !== 'remove') {
          this.reply(socket, { type: 'error', code: 'BAD_PAYLOAD', message: 'Invalid queue action' });
          return;
        }
        this.bridge?.queueAction(msg.action, String(msg.videoId ?? ''));
        return;
      }
      case 'nuvio_open': {
        const res = this.bridge ? await this.bridge.openLink(String(msg.url ?? '')) : { ok: false };
        this.reply(socket, { type: 'nuvio_open_result', ok: res.ok, what: res.what });
        return;
      }
      case 'nuvio_library':
        this.bridge?.requestLibrary(msg.kind === 'music' ? 'music' : 'video');
        return;
      case 'nuvio_continue':
        this.bridge?.requestContinue();
        return;
      case 'nuvio_resume': {
        const res = this.bridge ? await this.bridge.resume(String(msg.parentId ?? ''), String(msg.videoId ?? '')) : { ok: false };
        this.reply(socket, { type: 'nuvio_open_result', ok: res.ok, what: res.what });
        return;
      }
      case 'nuvio_open_title': {
        const res = this.bridge ? await this.bridge.openTitle(String(msg.contentType ?? ''), String(msg.id ?? '')) : { ok: false };
        this.reply(socket, { type: 'nuvio_open_result', ok: res.ok, what: res.what });
        return;
      }
      case 'nuvio_episodes':
        this.bridge?.requestEpisodes(String(msg.contentType ?? ''), String(msg.id ?? ''));
        return;
      case 'nuvio_play_episode': {
        const res = this.bridge
          ? await this.bridge.playEpisode(String(msg.contentType ?? ''), String(msg.id ?? ''), String(msg.videoId ?? ''))
          : { ok: false };
        this.reply(socket, { type: 'nuvio_open_result', ok: res.ok, what: res.what });
        return;
      }
      case 'nuvio_search':
        this.bridge?.search(String(msg.query ?? ''));
        return;
      case 'nuvio_album_tracks':
        this.bridge?.requestAlbumTracks(String(msg.browseId ?? ''));
        return;
      case 'nuvio_play_track': {
        const res = this.bridge ? await this.bridge.playTrack(String(msg.browseId ?? ''), Number(msg.index)) : { ok: false };
        this.reply(socket, { type: 'nuvio_open_result', ok: res.ok, what: res.what });
        return;
      }
      case 'nuvio_play_album': {
        const action = msg.action === 'shuffle' || msg.action === 'queue' ? msg.action : 'play';
        const res = this.bridge ? await this.bridge.playAlbum(String(msg.browseId ?? ''), action) : { ok: false };
        this.reply(socket, { type: 'nuvio_open_result', ok: res.ok, what: res.what });
        return;
      }
      case 'nuvio_artist_action': {
        const action = msg.action === 'radio' ? 'radio' : 'mix';
        const res = this.bridge ? await this.bridge.artistAction(String(msg.artistId ?? ''), action) : { ok: false };
        this.reply(socket, { type: 'nuvio_open_result', ok: res.ok, what: res.what });
        return;
      }
      case 'nuvio_menu': {
        const ref = typeof msg.ref === 'string' ? msg.ref : undefined;
        this.bridge?.requestMenu(String(msg.kind ?? ''), String(msg.contentType ?? ''), String(msg.id ?? ''), ref);
        return;
      }
      case 'nuvio_do': {
        const ref = typeof msg.ref === 'string' ? msg.ref : undefined;
        this.bridge?.doMenuAction(
          String(msg.kind ?? ''),
          String(msg.contentType ?? ''),
          String(msg.id ?? ''),
          String(msg.code ?? ''),
          ref,
          Array.isArray(msg.args) ? msg.args.map(String) : [],
        );
        return;
      }
      case 'nuvio_lyrics':
        this.bridge?.requestLyrics();
        return;
      case 'nuvio_livetv_do':
        this.bridge?.liveTvDo(Array.isArray(msg.args) ? msg.args.map(String) : []);
        return;
      case 'nuvio_tonight_do':
        this.bridge?.tonightDo(String(msg.action ?? ''), typeof msg.number === 'number' ? msg.number : undefined);
        return;
      case 'nuvio_youtube':
        this.bridge?.requestYouTube(String(msg.feed ?? ''));
        return;
      case 'nuvio_yt_search':
        this.bridge?.searchYouTube(String(msg.query ?? ''));
        return;
      default:
        this.reply(socket, { type: 'error', code: 'UNKNOWN_TYPE', message: `unsupported message type: ${(msg as { type: string }).type}` });
    }
  }

  private reply(socket: ws.WebSocket, msg: ServerMessage): void {
    if (socket.readyState === ws.WebSocket.OPEN) socket.send(JSON.stringify(msg));
  }

  private broadcastAuthed(msg: ServerMessage): void {
    const data = JSON.stringify(msg);
    for (const s of this.sockets) {
      if (s.readyState === ws.WebSocket.OPEN && s._authed) s.send(data);
    }
  }
}

function socketId(socket: SocketWithMeta): string {
  return socket._id ?? '';
}

function stateMsg(state: ScreenStateMachine): ServerMessage {
  const s = state.snapshot();
  return { type: 'state', screen: s.screen, playerActive: s.playerActive, confirmed: s.confirmed, source: 'command', ts: new Date().toISOString() };
}

function socketAddr(socket: ws.WebSocket): string {
  return (socket as unknown as { _socket?: { remoteAddress?: string } })._socket?.remoteAddress ?? '?';
}
