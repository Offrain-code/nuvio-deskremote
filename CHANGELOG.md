# Changelog

All notable changes to **Nuvio DeskRemote** (Android app + Windows/Linux Companion) are documented in this file.

## [1.4.0] - 2026-12-31

### Added
- **Liquid Glass Wave 2 & Living Now Playing Panel (`RemoteScreen.kt`, `RemoteNowPlayingPanel.kt`, `RemoteLivingPanelState.kt`, `NuvioColors.kt`, `NuvioGlassTheme.kt`):**
  - Added rich media metadata support (`backdropUrl`, `posterUrl`, `genre`, `rating`, `badge`, and `heroImageUrl`) in `NuvioNowPlaying` and `NuvioBridgeParser` to power the living Now Playing panel on the Remote tab.
  - Added memoized Liquid Glass gradient brushes (`rememberPillActiveBrush`, `rememberCtaBrush`, `rememberClearActiveBrush`) and updated Wave 2 corner radius tokens across `Remote`, `Apps`, `Trackpad`, `ScreenShare`, `TvCastSheet`, and `Settings`.
- **Companion Bridge `backdropUrl` & Explicit `ice_servers` Event (`server/src/nuvioBridge.ts`, `server/src/protocol.ts`, `server/src/wsServer.ts`):**
  - Added strict `http:`/`https:` URL sanitization (`sanitizeMediaUrl`) for `backdropUrl` in `parseStateLine` with fallback to `imageUrl`.
  - Emitted an explicit `ice_servers` WebSocket message alongside `welcome` so Android WebRTC sessions receive TURN/STUN configuration immediately on connect.

### Fixed
- **Cellular-Only Tunnel Reconnect, Custom LAN Port & WebRTC ICE Hardening (`NuvioConnection.kt`, `ScreenStreamController.kt`, `ShareToPcActivity.kt`, `ShareToPcClient.kt`, `Wave2HardeningTest.kt`):**
  - Detected cellular-only transport (`isCellularOnlyTransport`) to reconnect directly to the saved remote tunnel instead of cycling through unreachable LAN attempts.
  - Preserved custom saved LAN ports during LAN/tunnel fallback alternation and hardened `ShareToPc` and early `iceServers` WebRTC peer rebuilds.

## [1.3.2] - 2026-12-28

### Fixed
- **Remote Tunnel `/health` Probe Blocked by `LAN_ONLY` (`server/src/wsServer.ts`, `server/test/tunnel-resilience.test.js`):**
  - Allowed minimal `GET /health` responses (`{ "status": "ok", "server_id": "..." }` with `Cache-Control: no-store`) over the active tunnel when `tunnelEnabled` is true, preventing the Companion's own health probe from receiving `HTTP 403 LAN_ONLY` and restarting live Quick Tunnels every ~55 seconds.
  - Kept `/apk`, PIN pairing, `/api/v1/status`, and all other HTTP endpoints strictly `403 LAN_ONLY`, and kept `/health` via tunnel blocked with `403 LAN_ONLY` whenever Remote Access is disabled.
- **Auto-Sync Startup State, Confirmed-Only Publishing & Error Feedback (`server/src/autoSync.ts`, `server/src/tunnel.ts`, `server/src/wsServer.ts`, `desktop/ui/app.js`, `server/test/auto-sync.test.js`):**
  - Initialized `AutoSyncManager` as `disabled` instead of `synced` until a real publish succeeds.
  - Deferred Quick Tunnel URL publishing to the Cloudflare Worker until the first `/health` `200 OK` confirmation (`onHealthConfirmed`), avoiding publishing unverified or dead links while keeping 1-click Quick Tunnel immediate.
  - Parsed structured JSON error bodies from Tauri HTTP 409 responses in `desktop/ui/app.js` so clicking **Sync now** while the tunnel is offline or reconnecting displays *"Start the Quick Tunnel first to sync its URL."* instead of a generic Worker connection error.

## [1.3.1] - 2026-12-28

### Fixed
- **Quick Tunnel Restart Loop, Windows Negative DNS Cache & Cloudflare HTTP 429 Handling (`server/src/tunnel.ts`, `server/test/tunnel-resilience.test.js`):**
  - Updated `defaultTunnelHealthProbe()` to resolve newly provisioned tunnel hostnames via public DNS (`1.1.1.1` / `1.0.0.1`, preserving TLS SNI and `Host` header, with OS fallback only if UDP 53 fails), preventing premature probes from poisoning the Windows negative DNS cache (`ENOTFOUND`).
  - Increased initial Quick Tunnel health-check grace period from `10s` to `25s`, added DNS warm-up tolerance (`6` consecutive `dns_not_found` probes before initial `200 OK` confirmation, reverting to `3` consecutive failures `< 1 min` once verified), and logged explicit failure reasons in `server.log`.
  - Stopped resetting `backoffIndex` when the `trycloudflare.com` banner appears (now reset only after a verified `/health` `200 OK` + `server_id` match) and added dedicated long backoff (`60s -> 120s -> 300s`) with `status: "reconnecting"` (`error: "rate_limited"`) when `cloudflared` reports HTTP `429`.

## [1.3.0] - 2026-12-28

### Added
- **Optional E2E Encrypted Quick Tunnel Auto-Sync (`worker/`, `server/src/autoSync.ts`, `server/src/config.ts`, `server/src/wsServer.ts`, `server/src/protocol.ts`):**
  - Added a zero-dependency, self-hosted Cloudflare Worker + KV template (`worker/src/index.js`, `worker/wrangler.toml`, `worker/README.md`) exposing `GET/PUT/DELETE /v1/sync/:syncId` and `GET /health` with 7-day KV TTL, strict 4 KiB payload cap, `Cache-Control: no-store`, and constant-time Bearer `SYNC_WRITE_SECRET` authentication.
  - Added `AutoSyncManager` in the Companion server to generate random `syncId` (128-bit hex) and `syncKey` (256-bit Base64) credentials on first setup, encrypt Quick Tunnel URL updates client-side with `AES-256-GCM` and AAD `nuvio-autosync-v1:<syncId>`, publish automatically whenever a Quick Tunnel comes online or rotates, and send zero-config provisioning to paired phones via `welcome.autoSync` and live `auto_sync` WebSocket events.
  - Preserved 1-click Quick Tunnel as the default when Auto-Sync is not configured, with optional `NUVIO_AUTOSYNC_URL` / `NUVIO_AUTOSYNC_SECRET` environment overrides and write-only secret handling (never returned by `/api/v1/local/config` or logged).
- **Zero-Config Android Auto-Sync Recovery (`AutoSyncClient.kt`, `SavedPcProfile.kt`, `PairingManager.kt`, `NuvioConnection.kt`, `RemoteAccessSection.kt`, `SettingsScreen.kt`):**
  - Added HTTPS-only `AutoSyncClient` (redirects disabled, 8 KiB response cap, 8s timeout) to fetch and decrypt the latest Quick Tunnel URL with `AES-256-GCM`, validating AAD, public HTTPS target URL, and `serverId` match before persisting and reconnecting automatically after off-LAN drops (`15s` cooldown to avoid loops).
  - Persisted provisioned Auto-Sync credentials inside the encrypted `SavedPcProfile` store with full backward compatibility for existing paired profiles.
  - Added the `Auto-Sync active` chip, honest `Checking for new link…` / `Updating…` status with a `4dp` progress bar honoring `LocalReducedMotion`, and a manual `Check now` button alongside manual URL recovery in `Settings -> Advanced connection -> REMOTE ACCESS (TUNNEL)`.
- **Desktop Companion Auto-Sync Controls (`desktop/ui/index.html`, `desktop/ui/styles.css`, `desktop/ui/app.js`, `ui/DESIGN-SPEC.md`):**
  - Added a subtle `Auto-Sync` status chip in the main Remote Access card (hidden when disabled) and a collapsed **Auto-Sync (Encrypted)** configuration section in the **Advanced** drawer with Worker URL, write-only Write Secret, `Save`, `Sync now`, and `Clear` actions in EN and PT-BR (`DESIGN-SPEC.md §5.24`).

## [1.2.2] - 2026-12-28

### Added
- **Optional Fixed Remote Address via Cloudflare Named Tunnel (`server/src/tunnel.ts`, `server/src/config.ts`, `server/src/wsServer.ts`, `desktop/ui/`):**
  - Added support for Cloudflare Named Tunnels (`tunnel.mode = "named"`, `tunnel.hostname`, write-only `tunnel.token`, and `NUVIO_CF_TUNNEL_TOKEN` / `NUVIO_CF_TUNNEL_HOSTNAME` env overrides) while preserving 1-click Quick Tunnel as the default for users without a custom domain.
  - Passed `TUNNEL_TOKEN` exclusively via process environment (never in CLI arguments, logs, `/health`, or API responses; `/api/v1/local/config` exposes only `tunnel_has_token: boolean`).
  - Added a collapsed **Fixed address (Named Tunnel)** section inside the Companion **Advanced** drawer and a subtle reminder to enable **Start at login** when Remote Access is active.
- **Manual Remote URL Recovery on Android (`RemoteAccessSection.kt`, `EndpointUrlResolver.kt`, `NuvioConnection.kt`, `SettingsScreen.kt`):**
  - Added a dedicated opaque URL input with quick **Paste**, inline validation errors (EN/PT-BR), and **Save and connect** under `Settings -> Advanced connection -> REMOTE ACCESS (TUNNEL)`, persisted to `AppPrefs` and the active `SavedPcProfile`.
  - Updated `EndpointUrlResolver` to accept both Quick Tunnel hosts and custom public HTTPS/WSS FQDNs while rejecting cleartext HTTP/WS, private/LAN IPs, `.local`, ports, paths, and userinfo (`buildLanHttpUrl` remains strictly `LAN_ONLY`).

### Fixed
- **Active Tunnel Health Check & Auto-Recovery (`server/src/tunnel.ts`, `server/src/wsServer.ts`, `server/src/protocol.ts`):**
  - Added an active `/health` probe (`15s` interval, `8s` timeout, `3` consecutive failures `< 1 min`) verifying `server_id` match to detect zombie `cloudflared` processes after network drops, emit explicit `reconnecting` status to the Companion and Android app, and restart with progressive backoff (`2s -> 5s -> 10s -> 30s`).
  - Suppressed HTTP probe restarts whenever an active remote WebSocket client has responded within the last `20s` to prevent false-positive disconnects during normal use.
- **Honest Remote Tunnel Status & `LAN_ONLY` Defense-in-Depth (`server/src/serverUtils.ts`, `SettingsScreen.kt`, `NuvioConnection.kt`):**
  - Extended `isRequestFromTunnel()` to recognize the configured Named Tunnel custom hostname alongside Cloudflare headers and `.trycloudflare.com`, keeping 6-digit PIN, `/pair`, and `/apk` strictly restricted to LAN.
  - Added honest `Reconnecting` badge/status handling on Android and Desktop and clearer remote failure messaging explaining when a temporary Quick Tunnel link may have rotated.

## [1.2.1] - 2026-12-23

### Security
- **Authenticated UDP Mouse Fast-Path (`server/src/udpAuth.ts`, `server/src/wsServer.ts`, `UdpMouseAuth.kt`, `NuvioConnection.kt`):**
  - Replaced IP-only trust on UDP port `8768` with per-packet HMAC-SHA256 authentication (`0x12` relative 17B / `0x13` absolute 18B) derived from each paired device's session token hash (`sessionId` + 8-byte truncated MAC verified with `crypto.timingSafeEqual`).
  - Rejected legacy unauthenticated `0x02`/`0x03` packets on UDP `8768` while preserving the authenticated WebSocket binary fallback (`0x02`/`0x03`) for tunnel and TCP sessions.
  - Synchronized active UDP sessions on device revocation, socket cleanup, and server shutdown.
- **Pinned `cloudflared` Checksums (`server/src/tunnel.ts`):**
  - Pinned `cloudflared` auto-provisioning to `2026.12.2` with official SHA-256 verification per platform (`win32-amd64`, `linux-amd64`, `linux-arm64`), optional `NUVIO_CLOUDFLARED_SHA256` override, fail-closed verification via `crypto.timingSafeEqual`, and `.part` cleanup on mismatch.
- **Explicit Deep Link Pairing Confirmation (`OnboardingSection.kt`, `NuvioRemoteRoot.kt`):**
  - Replaced silent auto-pairing on `nuviodesk://pair` deep links with a Liquid Glass confirmation dialog (`DeepLinkPairConfirmDialog`) showing the target PC name, LAN `IP:port`, and explicit `Pair PC` / `Cancel` actions across onboarding, main tabs, and Cinema Mode.
- **Network Security & Endpoint Hygiene (`network_security_config.xml`, `EndpointUrlResolver.kt`, `NuvioQuickTileService.kt`, `NuvioHomeWidgetProvider.kt`, `NowPlayingMediaService.kt`, `WatchAlongTriviaService.kt`):**
  - Added `EndpointUrlResolver.buildHealthUrl(...)` supporting custom saved profile ports and HTTPS-only remote tunnel probes in Quick Settings Tile and Home Screen Widgets.
  - Hardened `network_security_config.xml` to explicitly forbid cleartext HTTP for known tunnel and external API domains, restricted `NowPlayingMediaService` artwork HTTP to private LAN hosts, and enforced `https://` in `WatchAlongTriviaService`.
- **WebRTC Cast Body Cap & Privacy Audit Hardening (`castHttpHandler.ts`, `scripts/privacy-audit.ps1`, `.gitignore`):**
  - Immediately closed oversized `/api/v1/cast/webrtc/offer` requests (`> 64 KiB`) with `413` + `Connection: close` + `req.destroy()`.
  - Externalized local custom privacy blocklist rules to gitignored `.privacy-blocklist.local`, keeping `scripts/privacy-audit.ps1` 100% generic.

### Changed
- **Non-Blocking Pointer Loop & Stability (`NuvioConnection.kt`, `ScreenStreamController.kt`, `AppUpdateController.kt`, `NuvioGlassBlendGroup.kt`, `SettingsScreen.kt`, `PlayerNowPlayingDock.kt`, `RemoteNowPlayingPanel.kt`):**
  - Replaced the dedicated pointer `Thread` + `Semaphore` + `Thread.sleep(6L)` with a coroutine backed by `Channel.CONFLATED` and non-blocking `delay(6L)` in tunnel/TCP mode, removing `SpreadOperator` overhead from the hot path.
  - Eliminated all 11 force-unwraps (`!!`) from Android production sources (`android/app/src/main/java/`), added debug-only exception logging in `PcDiscovery.kt` and `Haptics.kt`, and removed dead UI helpers from `NuvioControls.kt` and `PrecisionSwipePad.kt`.
- **Localization & Copy Consistency (`tvWebReceiver.ts`, `TvCastBanner.kt`, `ScreenShareToolbar.kt`, `ThemePaletteSelector.kt`, `ScreenSharePortrait.kt`):**
  - Added full `en` / `pt-BR` support with proper Portuguese accents and dynamic `<html lang>` on the `/tv` web receiver.
  - Standardized Android labels across EN and PT-BR (`PC Monitor` / `Monitor PC`, `TV Cast`, `Champagne` / `Champanhe`, `OFFLINE` / `DESCONECTADO`).

## [1.2.0] - 2026-12-21

### Added
- **Liquid Glass Semantic Motion Tokens (`NuvioSemanticMotion.kt`, `NuvioColors.kt`, `SemanticMotionTokensTest.kt`):**
  - Centralized physical spring and transition tokens: `LiquidSpringDefault` (`dampingRatio = 0.78f`, `stiffness = 360f`), `LiquidSpringElastic` (`dampingRatio = 0.64f`, `stiffness = 260f`), and `SpatialCrossfade` (`220ms`, `8dp` shift, `0.985f` scale), with full `ANIMATOR_DURATION_SCALE` (`reducedMotion`) support and crisp content choreography (`0..30%` exit / `55..100%` enter outside shaders so text and icons are never distorted).
- **1:1 Hero Transition & Symmetric Swipe Gestures (`RemoteScreen.kt`, `RemoteNavigationPad.kt`, `RemoteNowPlayingPanel.kt`):**
  - Connected `RemoteMiniPlayerBar` and `RemoteNowPlayingPanel` with `SharedTransitionLayout` + `sharedBounds` (`ResizeMode.RemeasureToBounds`) and shared artwork bounds while the navigation pad recedes cleanly (`scale 0.94f` + fade) behind without merging into the player.
  - Added symmetric damped vertical drag gestures: swipe up on the Navigation Mini-Player (`36dp` threshold, `-18dp` hyperbolic lift, `48dp` expand arrow hitbox) to enter Now Playing cleanly with zero 1-frame snapback, and damped swipe down on Now Playing (`54dp` threshold, `36dp` travel, `1.00 -> 0.97` scale, haptic feedback) to minimize back to Navigation.
- **Isolated AGSL `smin` Lateral Pad Split (`LiquidSplitSdf.kt`, `NuvioLiquidShader.kt`, `RouteTransitionKind.kt`, `NuvioRemoteRoot.kt`, `TrackpadScreen.kt`, `LiquidSplitSdfTest.kt`):**
  - Added an isolated AGSL `RuntimeShader` (`SOURCE_SPLIT_SDF`) with polynomial `smin` (up to `38px` smoothing radius and continuous `sqrt(bell)` alpha envelope for zero edge pop) exclusively for `Remote (Navigation) ↔ Trackpad` on Android 13+, with clean `sharedBounds` fallback on Android 12 or lower, low-RAM devices, and `reducedMotion`.
  - Kept the bottom action row (`Back / Home ↔ Left / Middle / Right`) animated independently on `LiquidSpringDefault` and removed `NuvioGlassBlendGroup` from `TopBarContextSlot` to prevent unrelated glass melting.
- **Dynamic Island Status Pill, Organic Drawers & Elastic Dock (`RemoteScreen.kt`, `OfflineConnectionBanner.kt`, `TrackpadScreen.kt`, `SettingsScreen.kt`, `RemoteSearchOverlay.kt`, `LiquidDockLens.kt`):**
  - Upgraded the Remote top status pill to a Dynamic Island morphing surface (`animateContentSize`, smooth status-label crossfade, inline `Wake` / `Retry` chips with `48dp` hitboxes, collapsing top action icons when offline on `360dp` screens, and no duplicate offline banner on `Remote`).
  - Refined `TrackpadToolsDrawer` and `SettingsScreen` accordions to single-spring `AnimatedVisibility` expansion with continuous `0° ↔ 180°` rotating chevrons, unified `RemoteVolumeHud` onto `LiquidSpringDefault` + subtle `0.96f` scale, raised `RecentSearchChip` touch targets to `48dp`, and added continuous parallel stretch-and-settle (`stretchAnim`) to `DampedDockDragState` with `reducedMotion` passed through drag updates.
- **Strict 220ms Spatial Crossfade Route Policy (`RouteTransitionKind.kt`, `RouteTransitionPolicyTest.kt`):**
  - Enforced clean `220ms` `SpatialCrossfade` across unrelated route switches (`Trackpad ↔ Screen ↔ Settings ↔ Apps`), guaranteeing lateral split only fires on `Remote (Navigation) ↔ Trackpad` with immediate `snapTo` elsewhere.

## [1.1.0] - 2026-12-21

### Added
- **Living Media Companion `Remote` Redesign (`RemoteScreen.kt`, `RemoteNavigationPad.kt`, `RemoteNowPlayingPanel.kt`, `RemoteLivingPanelState.kt`, `RemoteLivingPanelStateTest.kt`):**
  - Replaced the legacy multi-rocker cockpit with a 2-state flow (**Navigation** and **Now Playing**) plus a **Keyboard & Voice Search** overlay, built on Liquid Glass v3.2.
  - **State 1 — Navigation:** Minimal top bar (`PC status` + `Keyboard` + unified `Fullscreen`), horizontal 8-module Nuvio HTPC chip strip (`Library`, `YouTube`, `Live TV`, `Search`, `Discover`, `Music`, `Games`, `Calendar`) with a `24dp` right-edge fade and direct navigation to matching `Apps` sub-tabs, expansive central Liquid Glass pad with a compact single-button `Gestures ↔ Arrows` toggle (`36dp` visual / `48dp` hitbox, touch-and-hold directional repeat, elevated `OK` center, long-press `Info (I)`), balanced `Back` / `Home` pills, and 1-line contextual Mini-Player / Live TV channel bar (`CH − | Guide | CH +`).
  - **State 2 — Living Now Playing:** Auto-opens on new playback and minimizes cleanly via `⌄` or swipe-down without re-opening for the same title; dynamic poster-sampled **Ambient Glow** with light-theme upper-third opacity cap and WCAG `>= 4.5:1` progress luminance clamping; tailored layouts for **Movies & Series** (`2:3` tappable poster, `1x • Timer`, clean `Replay10 / Play-Pause / Forward10`, `Cinema` / `Skip intro` / `Next ep.`, borderless `Subtitles / Audio / Sources / Trivia`), **Music** (`1:1` cover, `Previous / Play-Pause / Next`, `Lyrics / Like / Cinema`, `Shuffle / Repeat / Radio / Queue`), and **Live TV** (`LIVE` badge, `CH − / Play-Pause / CH +`, `Guide`).
  - **Keyboard & Voice Overlay (`RemoteSearchOverlay.kt`, `AppPrefs.kt`, `AndroidManifest.xml`):** Anchored flush above the Android keyboard via `adjustResize` + `WindowInsets.ime.union(WindowInsets.navigationBars)` over a `36%` scrim (hiding the bottom dock while open), with persisted recent search chips, quick clear, microphone voice button, and submit control.
  - **Hardware Volume & Draggable Floating HUD (`MainActivity.kt`, `NuvioRemoteRoot.kt`, `RemoteSearchOverlay.kt`):** Physical `Vol+`/`Vol-` buttons on the `Remote` tab route directly to `bridge.setVolume(...)` (falling back to Windows only when disconnected) and surface a `2.2s` Liquid Glass HUD with a touch/draggable `0–100%` slider and `48×48dp` `Mute` button.
- **Dynamic Watch-Along Trivia Mini-Cards (`PlayerTriviaSheet.kt`):**
  - Splits long Wikipedia trivia paragraphs by sentence into scannable mini-cards and displays a rotating window of at most `3` active cards at a time that refreshes as playback progresses, with dedicated `Spoiler-free` and `PT-BR`/`EN` badge row placement.
- **Screen Share Landscape Fullscreen & Orientation Toggle (`ScreenShareScreen.kt`, `ScreenShareToolbar.kt`, `ScreenSharePortrait.kt`):**
  - Opens fullscreen Screen Share directly in landscape (`SCREEN_ORIENTATION_SENSOR_LANDSCAPE`) with a dedicated **Portrait ↔ Landscape** rotation toggle beside `Exit`, restores orientation on exit, and removes the false highlighted active look from the portrait `Fullscreen` button at rest.

### Changed
- **Trackpad Scroll Strip (`TrackpadScreen.kt`):** Removed the redundant `SCROLL` / `ROLAR` text label from the right-edge scroll bar, keeping subtle directional chevrons.

### Fixed
- **Sheet & Overlay Inset Hygiene (`RemoteScreen.kt`, `PlayerSheets.kt`, `QrScannerDialog.kt`, `AppsScreen.kt`, `NuvioRemoteRoot.kt`):**
  - Hid the bottom navigation dock whenever player sheets (`Audio`, `Subtitles`, `Sources`, `Trivia`, `Timer`, `Queue`, `Lyrics`) are open and added `navigationBarsPadding()` so sheets and `QrScannerDialog` never clip behind Android's 3-button bar.
  - Anchored the `Apps` persistent mini-player directly above the bottom dock (`+6dp`) by removing duplicated navigation-bar inset height.
  - Stopped `Sources` from auto-opening on recomposition, tab switches, or exiting Cinema Mode; prevented `NAV_REFUSED` when opening the keyboard inside the Player; positioned error banners below the `Remote` top bar; and clipped module chip press feedback to its pill shape.
- **Desktop Companion Auto-Update Modal (`desktop/ui/app.js`):** Removed stale `updateModalKicker` reference that broke opening the auto-update modal.

## [1.0.2] - 2026-12-20

### Added
- **Watch-Along Trivia Overhaul (`WatchAlongTriviaService.kt`, `PlayerTriviaSheet.kt`, `PlayerSheets.kt`):**
  - Media-aware Wikipedia candidate ranking with strict disambiguation rejection and Wikidata `P31` media validation (`Film`, `TV series`, `Miniseries`, `Anime`).
  - Full multi-section extraction (`Production`, `Behind the Scenes`, `Cast`, `Soundtrack`, `Reception & Awards`, `Trivia`) excluding plot/spoiler sections, plus Wikidata `P161`/`P453`/`P18` cast & character portraits available from `00:00`.
  - Expanded Trivia sheet up to `88%` screen height with single-line `PT-BR`/`EN` badge, cast carousel, and category filter chips.
- **Hardware H.264 GPU Auto-Detection (`server/src/screen/encoder.ts`):**
  - Removed dead `H264Encoder` class and wired one-time GPU encoder probing (`h264_nvenc` -> `h264_amf` -> `h264_qsv` -> `libx264` ultrafast/zerolatency fallback).

### Changed
- **Trackpad, Watch Library & Collapsible Settings (`TrackpadScreen.kt`, `AppsWatchTab.kt`, `SettingsScreen.kt`, `ThemePaletteSelector.kt`):**
  - Combined Trackpad quick actions, sensitivity, and left-handed toggle into a single collapsible top `Tools` drawer (collapsed by default), maximizing touchpad height and anchoring mouse click buttons at the bottom.
  - Updated `Apps > Watch` grid to `2` larger poster columns on portrait phones (`< 600dp`) and `3` columns on tablets/wide screens.
  - Converted `Appearance & controls`, `Phone calls`, and `Apps sub-tabs` into collapsible accordion sections with concise header summaries, and refined `ThemePaletteSwatchCard` so all 6 theme names fit without ellipsis.

### Fixed
- **Screen Share Fluency (`ScreenShareScreen.kt`, `ScreenShareGestureClassifier.kt`, `ScreenShareZoomControls.kt`, `ScreenShareToolbar.kt`, `server/src/screen/screenServer.ts`):**
  - Switched relative drag on Screen Share to `sendMouseMove(dx, dy)` (eliminating 40Hz rubber-banding), removed blocking periodic `glReadPixels` backdrop sampling, restored `SCREEN_ORIENTATION_UNSPECIFIED` on fullscreen exit, unblocked two-finger vertical scroll while zoomed in, smoothed follow-zoom cursor pan interpolation, replaced hardcoded `"PC 1"`/`"TV 2"` labels with `"Monitor 1"`/`"Monitor 2"`, and added ABR cooldown/hysteresis to prevent destructive FFmpeg restarts on minor bitrate shifts.
- **Player Dock & Settings Hygiene (`PlayerNowPlayingDock.kt`, `DynamicContextDock.kt`, `RemoteScreen.kt`, `SettingsScreen.kt`):**
  - Fixed stuck-active `Trivia` button (now active only when the Trivia sheet is open) and single-line fit for `"Curiosidades"`.
  - Prevented remote URL connections from overwriting the LAN `hostInput` field.

## [1.0.1] - 2026-12-20

### Fixed
- **Opaque Themed Android Navigation Bar & Global `WindowInsets` (`MainActivity.kt`, `NuvioGlassTheme.kt`, `NuvioRemoteRoot.kt`, `QrScannerDialog.kt`):**
  - Replaced the transparent Android 3-button navigation bar with an opaque surface matching the active theme's base surface color (`canvasBackground`) in both light and dark modes across all 6 color themes, keeping system icon contrast accurate.
  - Applied `WindowInsets.statusBars` and `WindowInsets.navigationBars` safe padding across all routes (`Remote`, `Trackpad`, `Screen`, `Apps`, `Settings`) and full-screen overlays including `QrScannerDialog` so `Enter code` and `Cancel` never clip behind Android system buttons, while preserving fullscreen Screen Share immersive mode.
- **Remote Satellite Circles & Player Dock Chip Row (`NuvioControls.kt`, `DynamicContextDock.kt`):**
  - Locked `LiquidCircleButton` (`Info` and `Fullscreen`) to a strict `1:1` circle via `requiredSize` + `aspectRatio(1f)` so they never squash vertically when `PlayerNowPlayingDock` is open.
  - Fixed the expanded `PLAYER` dock header so the action chips (`Cinema`, `Skip intro`, `Next ep.` / `Lyrics`, `Timer`) scroll horizontally cleanly without crushing the title into a truncated `"..."` chip on the left.
- **Remote Volume Rocker Routed to Nuvio HTPC (`RemoteScreen.kt`):**
  - Wired `VolumeGlassRocker` (`+`, `Mute`, `−`) on the `Remote` tab to control the Nuvio HTPC player volume via `bridge.setVolume(...)` (step `5` within `0..volumeMax` and mute toggle restoring the last non-zero volume) when the Nuvio bridge is connected, falling back to `onKey` only when disconnected.
- **Portrait Fullscreen Exit Button Alignment (`ScreenShareScreen.kt`):**
  - Aligned `DiscreetExitFullscreenButton` (`><`) cleanly to the top-right corner in portrait (`12dp` end padding) while keeping the `40dp` right-edge scroll clearance in landscape.

## [1.0.0] - 2026-12-20

### Added
- **Pure OLED Cinema Mode (`CinemaDarkScreen.kt`, `NuvioRemoteRoot.kt`):**
  - Absolute `#000000` dark-room screen with zero glass and hidden bottom dock (`NuvioGlassDock`), minimal top actions (`Exit`, `Subtitles`, `Audio` with `>= 48dp` hitboxes), tabular media summary (`TabularMeta`), dotted central gesture pad (`NuvioRadius.xl`), tactile `−10s` / `Play-Pause` (`64dp`) / `+10s` controls, and a single slim bottom progress bar.
- **Spoiler-Free Watch-Along Trivia (`WatchAlongTriviaService.kt`, `PlayerTriviaSheet.kt`, `PlayerNowPlayingDock.kt`, `PlayerSheets.kt`):**
  - Moved the `1x • Timer` tabular chip to the `Now Playing` card header and updated the bottom action row to `Subtitles`, `Audio`, `Sources`, and `Trivia`.
  - Added `PlayerTriviaSheetBody` inside `PlayerOverlaySheetHost` (`GlassVariant.REGULAR`) with `Spoiler-free` and active-language badges (`PT-BR` / `EN`), `Cast on Screen` with real portraits from Wikidata/Wikimedia Commons (initials fallback), reverse-chronological `So Far` facts unlocked only up to the current playback minute, and all 4 required states.
- **Responsive Library Catalog (`AppsWatchTab.kt`):**
  - Updated `Apps > Watch` library grid to adapt automatically to **3 columns** on compact phones (`<= 390dp`) and **4 columns** on wider screens (`>= 420dp`) with 100% opaque poster cards (`NuvioRadius.lg` / `NuvioRadius.sm`) and a `48dp` hitbox on the poster action button.

### Changed
- **Screen Share Landscape Redesign (`ScreenShareScreen.kt`, `ScreenShareToolbar.kt`):**
  - Removed the legacy floating radial dock (`ScreenShareRadialDock.kt`) and shifted the exit-fullscreen control away from the right edge so the vertical right-edge scroll strip is 100% unobstructed from top to bottom.
  - Replaced the fullscreen bottom bar with a minimal 6-control `GlassVariant.CLEAR` capsule (`NuvioRadius.xl`, +35% light-backdrop scrim, `>= 48dp` hitboxes) without duplicates: collapse (`▾`), tabular quality/monitor badge (`TabularMeta`), `Touch / Cursor`, `Audio`, `Keyboard`, and `More`.
  - Compacted the `More` menu into a focused `4x2` `GlassVariant.CLEAR` popover (`Right Click`, `Drag`, `Paste`, `Copy` / `Alt+Tab`, `F11`, `Mute PC`, `Cast TV`).
- **Clean Portrait Screen Share (`ScreenSharePortrait.kt`):**
  - Grouped the live `16:9` preview into a single opaque card (`NuvioRadius.lg`) with monitor name, tabular `LIVE` badge, quick `Reconnect` action, and `Landscape` overlay pill, preserving `TvCastActiveBanner` when active.
  - Replaced the crowded portrait button grid with 4 direct actions (`Fullscreen` with translucent Liquid Glass v3.2 CTA, `Phone Audio`, `TV Cast`, and `More` opening a `GlassVariant.REGULAR` dialog for `Audio Mixer`, `Private Listening`, `Privacy Curtain`, and `PC Power`).
- **Trackpad Tier Gold Quick Bar (`TrackpadScreen.kt`):**
  - Positioned `Cursor Speed` above the touch surface and moved the responsive PC quick bar (`>= 48dp`) below the mouse buttons with `Keyboard`, `Audio Out` (direct `AudioMixerSheetDialog`), `Win+P`, and `Windows` (`Win+Tab`) using Liquid Glass v3.2 translucent active states and `NuvioRadius.md`.
- **UI/UX Copy & Surface Polish (`desktop/ui/`, `SettingsScreen.kt`, `OnboardingSection.kt`, `AutoUpdateDialog.kt`, `PlayerSheets.kt`):**
  - Removed internal jargon and decorative chips (`Native Desktop`, `Tauri v2`, `GITHUB RELEASE` kickers, redundant helper lines) and replaced multi-hue brand gradients in the Desktop Companion with neutral Liquid Glass v3.2 translucent surfaces.

## [0.17.0] - 2026-12-20

### Added
- **Liquid Glass v3.2 Design Foundation (`NuvioGlassTheme.kt`, `NuvioTypography.kt`, `NuvioColors.kt`, `AppColorTheme.kt`, `ThemePaletteSelector.kt`, `RemoteScreen.kt`):**
  - Introduced the locked 6-tier `NuvioRadius` scale (`8/12/14/18/24/999dp`), semantic typography (`DisplayHero`, `CardTitle`, `TabularMeta` with tabular numerals `tnum`), translucent chromatic CTA film tokens (`ctaBgTop`, `ctaBgBottom`, `ctaBorder`, `ctaFg`, zero flat solid fills), and WCAG AA `statusOnlineOnCell`.
  - Upgraded theme palette swatches to `32x32dp` 3D frosted orbs and refined the Light Mode D-Pad with a frosted ring, diffuse ambient shadow, and elevated `OK` center control.
- **Universal QR Pairing & `nuviodesk://pair` Deep Link (`wsServer.ts`, `protocol.ts`, `NuvioPhase3Models.kt`, `QrPairParserTest.kt`, `AndroidManifest.xml`, `MainActivity.kt`, `NuvioRemoteRoot.kt`):**
  - Companion `/api/v1/local/pair-info` now emits `nuviodesk://pair?host=...&port=8787&pin=...&name=...` URIs.
  - Added universal QR payload parsing distinguishing `COMPANION_PC` vs `NUVIO_BRIDGE` with strict `LAN_ONLY` target validation (`isSafeLanPairTarget`) and direct Android deep-link intent handling.
- **2-Step Guided Onboarding & 3-Layer Settings (`OnboardingSection.kt`, `SettingsScreen.kt`, `SettingsComponents.kt`, `CallSettingsCard.kt`, `SavedPcsSettingsCard.kt`, `NuvioRemoteRoot.kt`):**
  - Added full-screen 2-step onboarding without bottom dock interference (Step 1: PC pairing via LAN discovery, translucent QR CTA, or manual entry; Step 2: optional Nuvio Player sync with auto-skip and `Do it later`).
  - Reorganized Settings into 3 scannable layers: Layer 1 (`MY COMPUTER` + `CONNECTIONS`), Layer 2 (4 preference groups preserving all controls including left-handed trackpad mode), and Layer 3 (collapsed `Advanced connection` drawer with IP/tunnel/QR-PIN/saved PCs and 2-tap unpair confirmation).
- **2-Column Desktop Companion Tauri v2 (`desktop/ui/index.html`, `desktop/ui/styles.css`, `desktop/ui/app.js`):**
  - Redesigned the Companion window into a compact 2-column layout (`Quick Pairing` and `Devices & Controls` preserving per-device `Revoke`) with live header health badges (`Server Active` + `Nuvio Bridge OK`), translucent v3.2 CTAs, and a collapsed `Advanced` drawer in the footer.

### Fixed
- **Light/Dark Startup Flash & System Bar Contrast (`MainActivity.kt`, `NuvioGlassTheme.kt`):** Resolved the initial `AppThemeMode` before `enableEdgeToEdge` / `setContent`, set the matching window backdrop color (`#090A0D` / `#EEF2F7`), and synced status/navigation bar icon appearance live via `WindowInsetsControllerCompat` when toggling Light/Dark mode.
- **Settings Accessibility & Small-Screen Layout (`CallSettingsCard.kt`, `SavedPcsSettingsCard.kt`, `SettingsScreen.kt`):** Aligned legacy radii and section micro-titles to `NuvioRadius` / `textMuted`, made call auto-pause rows full-row clickable (`>= 52dp`), and compacted the 4-column `ScreenProfile` selector with `11sp` tabular numerals and ellipsis to prevent clipping on `360dp` displays.

## [0.16.3] - 2026-12-17

### Changed
- **Local Phone Media Volume When Listening on Phone (`MainActivity.kt`, `NuvioRemoteRoot.kt`, `PrivateListeningSheet.kt`, `MainActivityVolumeRoutingTest.kt`):** Hardware volume buttons and Private Listening `Vol −` / `Vol +` controls now adjust the phone's local media volume (`STREAM_MUSIC`) whenever PC audio is playing on the phone (Screen Share with `PC Sound` enabled or Private Listening active), avoiding unintended Windows speaker unmute while keeping PC volume control active when phone audio is off.

### Fixed
- **WebRTC Audio Media Stream & Live Toggle (`ScreenStreamController.kt`, `ScreenShareScreen.kt`):** Configured `JavaAudioDeviceModule` with `USAGE_MEDIA`, `CONTENT_TYPE_MOVIE`, stereo output, and low latency (instead of voice-call mode) so WebRTC Opus audio follows the phone's media volume, and applied `setAudioEnabled()` live to active remote audio tracks.
- **Continuous Audio Across Monitor Switches (`audioLoopback.ts`, `screenServer.ts`, `wsServer.ts`):** Suppressed the `--unmute` race during seamless monitor switches or transitions from Private Listening to Screen Share so PC speakers do not briefly unmute, and passed the requested `audio` state directly on `screen_start`.
- **WebRTC / Cloudflare TURN Stability & Monitor Switching (`screenServer.ts`, `ScreenStreamController.kt`, `ScreenShareScreen.kt`, `protocol.ts`, `wsServer.ts`, `NuvioConnection.kt`, `webrtc.ts`):**
  - Tracked `webrtcEverLive` with a `1200 ms` disconnect grace period so intentional disconnects during monitor switches never ban TURN and lock the session into MJPEG fallback.
  - Fixed ICE Restart on Android to recreate a clean `PeerConnection` instead of applying a new server `ANSWER` to a stale session, and only transitioned to `"live"` after `setRemoteDescription` succeeds.
  - Closed stale WebRTC sessions cleanly on Wi-Fi ↔ 4G network transitions (`stop(releaseRenderer = false)` and `activeIsTunnel` checks) to eliminate permanent black screens.
  - Added optional backwards-compatible `reqId` correlation on `screen_start` / `webrtc_answer` to drop stale answers from rapid monitor switches, and pushed refreshed `ice_servers` events when Cloudflare TURN credentials rotate during long (>12h) sessions.
  - Prevented intermediate `stopped` flicker on monitor switches, stopped spawning idle Opus FFmpeg transcoders during MJPEG fallback, and preserved `onGatheringStateChange` callbacks in `waitForGatheringFast`.
- **Private Listening Notification & Connection Concurrency (`PrivateListeningService.kt`, `MainActivity.kt`, `tunnel.ts`, `wsServer.ts`):** Fixed the Private Listening notification tap extra (`initial_tab`) to open the Screen tab directly, added generation guards for rapid tunnel toggles, and prevented stale LAN socket closures from releasing held mouse buttons when another authenticated 4G socket is active.

## [0.16.2] - 2026-12-17

### Fixed
- **WebRTC TURN Trickle ICE Race Conditions (`webrtc.ts`, `screenServer.ts`, `wsServer.ts`, `ScreenStreamController.kt`):**
  - Buffered early Android ICE candidates received while `ScreenServer.start()` is awaiting `WebRtcScreenSession.create()` instead of dropping them while `this.session` is `null`.
  - Extended off-LAN gathering to wait for `typ relay` candidates (up to `2500 ms`) whenever TURN servers are configured so `answer.sdp` directly includes TURN relay candidates, and logged gathered candidate counts (`relay`, `srflx`, `host`).
  - Queued incoming server ICE candidates on Android until `setRemoteDescription(ANSWER)` succeeds and stripped any leading `"a="` prefix before calling `addIceCandidate()`.
- **UTF-8 BOM Tolerance in `config.json` (`config.ts`, `adaptive-bitrate.test.js`):** Stripped leading UTF-8 BOM (`\uFEFF`) when loading `config.json` so files edited with Windows tools never crash server startup.

## [0.16.1] - 2026-12-17

### Added
- **Automatic Cloudflare Realtime TURN Credential Refresh (`config.ts`, `wsServer.ts`, `screenServer.ts`, `adaptive-bitrate.test.js`):** Added native support for local `cloudflareTurnKeyId` and `cloudflareTurnApiToken` (via `config.json` or `NUVIO_CF_TURN_KEY_ID` / `NUVIO_CF_TURN_API_TOKEN`) to automatically generate and cache short-lived 24h TURN credentials on the PC (refreshed every 12h) so WebRTC H.264 + Opus reliably traverses mobile carrier CGNAT without ever exposing the permanent TURN key to clients.

### Fixed
- **Remote Tunnel Fallback Black Screen & Ping Spikes (`screenServer.ts`, `encoder.ts`, `wsServer.ts`):**
  - Remembered WebRTC tunnel failure per client session (`tunnelWebRtcFailedOwners`) so monitor switches no longer repeat the 4.5s WebRTC timeout black screen when TURN is not configured, while stopping idle H.264 and Opus encoders on fallback.
  - Capped tunnel MJPEG fallback to `1280x720 @ 20 fps (q=10)` (~80% less bandwidth than `1080p @ 45 fps`) and lowered Private Listening audio buffer cap on tunnel from `448 KB` to `64 KB` to prevent TCP bufferbloat and 1000 ms ping spikes.
  - Added `scale=out_range=full` and `-strict -1` to `MjpegEncoder` `ddagrab` arguments to prevent FFmpeg `-22 Invalid argument` failures on `yuvj420p` and unnecessary fallback restarts to `gdigrab`.
- **Bundled FFmpeg Opus Transcoding (`opusTranscoder.ts`):** Added `-fflags nobuffer -probesize 32 -analyzeduration 0` so older bundled FFmpeg binaries emit Opus packets immediately without buffering the live PCM stream.

## [0.16.0] - 2026-12-17

### Added
- **WebRTC H.264 Over Mobile Data / Tunnel (`config.ts`, `protocol.ts`, `webrtc.ts`, `screenServer.ts`, `wsServer.ts`, `NuvioConnection.kt`, `ScreenStreamController.kt`):** Enabled WebRTC H.264 Screen Share outside LAN with configurable STUN/TURN `iceServers` (defaulting to Cloudflare/Google STUN plus optional `config.json` or `NUVIO_TURN_*` TURN), bidirectional trickle ICE (`webrtc_candidate`), automatic ICE Restart on cellular handovers, and a 100–250 ms adaptive jitter buffer for smoother mobile video playback.
- **Adaptive H.264 Bitrate Control (ABR) (`adaptiveBitrate.ts`, `screenServer.ts`, `ScreenStreamController.kt`, `adaptive-bitrate.test.js`):** Added an asymmetric AIMD bitrate controller (`600`–`3800 kbps`) driven by 2-second Android WebRTC `getStats()` reports (packet loss, RTT, and jitter) so remote video steps down smoothly on weak cellular signal and recovers automatically when signal stabilizes.
- **Opus Audio Over WebRTC UDP (`opusTranscoder.ts`, `webrtc.ts`, `screenServer.ts`, `ScreenStreamController.kt`):** Added real-time 80 kbps Opus audio transcoding over the WebRTC session when streaming outside LAN (~90% less audio bandwidth than raw PCM over WebSocket TCP), keeping the WebSocket free for control/ping while preserving automatic WebSocket audio fallback on MJPEG.

### Changed
- **Tunnel Audio Buffer Cap (`wsServer.ts`):** Lowered the WebSocket audio backpressure cap from `448 KB` to `64 KB` on tunnel sessions to prevent multi-second latency buildup on congested mobile networks.

## [0.15.1] - 2026-12-09

### Fixed
- **Trackpad Touch Surface & Sensitivity Panel (`TrackpadScreen.kt`, `TrackpadAndThemeTest.kt`):** Collapsed the Cursor Speed / Sensitivity card by default (`DEFAULT_SENSITIVITY_EXPANDED = false`) so the PC touch surface keeps maximum vertical space for mouse control, while keeping the header toggleable in 1 tap.

## [0.15.0] - 2026-12-09

### Added
- **Offline Connection Banner & Haptic Suppression (`OfflineConnectionBanner.kt`, `NuvioRemoteRoot.kt`, `TrackpadScreen.kt`):** Added a Liquid Glass top banner when disconnected or reconnecting (outside Settings) with 1-tap `Reconnect` and `Wake PC` actions, and suppressed positive haptic feedback when command sends fail offline.
- **On-Demand Persistent Windows Audio Mixer Worker (`windowsAudioMixer.ts`, `audio-mixer.test.js`):** Replaced per-call PowerShell C# compilation with an on-demand persistent worker process (serialized JSON-line queue, 90s idle shutdown, automatic crash recovery, and clean shutdown disposal), reducing subsequent mixer calls from ~1.7s to ~65ms.
- **Single-Source Server Version (`generate-version.js`, `wsServer.ts`):** Derived `SERVER_VERSION` automatically from `server/package.json` during `prebuild` instead of a hardcoded constant.

### Changed
- **Trackpad & Mouse Precision (`TrackpadScreen.kt`, `ScreenShareGestureClassifier.kt`, `NuvioConnection.kt`, `wsServer.ts`):** Embedded pending relative mouse deltas into WS click/hold/scroll/zoom commands for strict ordering, added a `dp/s` acceleration curve (`0.62x` slow aim to `2.2x` fast flick), kept the cursor speed card expanded by default, normalized gesture thresholds in `dp`, and raised `holdEngageMs` to `280ms` to reduce accidental drags.
- **Cross-Platform Desktop UI & Design Tokens (`desktop/ui/index.html`, `desktop/ui/app.js`, `NuvioColors.kt`, `AppsLiveTvTab.kt`, `AppsYouTubeTab.kt`, `NuvioPrimitives.kt`):** Adapted Desktop Companion labels, autostart copy, and update modal badges dynamically for Windows and Linux, migrated remaining hardcoded Android UI colors into `NuvioColorScheme`, and extracted `serverUtils.ts` from `wsServer.ts`.

### Fixed
- **Linux Companion Parity (`linuxInput.ts`, `updater.rs`, `auth.ts`, `wsServer.ts`, `tunnel.ts`):** Scoped `restart_nuvio` via `pgrep` so it never terminates the Companion Server or Tauri app, fixed Linux `.AppImage`/`.deb` asset selection and filename sanitization in `updater.rs`, added platform guards + `xdg-open` + pinned Linux `cloudflared` binary support, moved `TokenStore` to `XDG_CONFIG_HOME/nuvio-deskremote` (with transparent Windows migration from `%APPDATA%\NuvioRemote`), and switched Linux scroll to direct notches.
- **Remote Volume Rocker & Bridge Status (`RemoteScreen.kt`, `wsServer.ts`):** Aligned `VolumeGlassRocker` to `VolumeUp`/`VolumeDown`/`VolumeMute`, included `liveTv` and `tonight` in all `nuvio_bridge` status broadcasts, validated `Number.isFinite()` on mouse coordinates/scroll/zoom, gated UDP cursor broadcasts on `_wantsScreen`, and released held mouse buttons + stopped private audio before clearing `_authed` on device revocation.

### Security
- **TV Cast `/tv` Hardening & HLS Fallback (`castHttpHandler.ts`, `castManager.ts`, `tvWebReceiver.ts`):** Enforced `FORBIDDEN_ORIGIN` on cast routes, removed `sessionToken`/`hlsUrl` exposure from unauthenticated `/api/v1/cast/tv-state` responses (passing ephemeral token via `/tv?t=<token>`), and automatically restored the HLS muxer if `TvWebRtcCastSession.create()` fails.

## [0.14.0] - 2026-12-09

### Added
- **Live TV Sub-Tab in `Apps` (`AppsLiveTvTab.kt`, `AppsScreen.kt`, `NuvioCatalogModels.kt`, `AppsSubTabsSettingsCard.kt`):** Promoted Live TV to a dedicated 5th sub-tab inside `Apps` (alongside `Watch`, `Music`, `YouTube`, and `Modules`), wired to Nuvio HTPC's native `LIVETV` / `LIVETV_DO` bridge protocol with horizontal stage chips (e.g., Sports, Channels, Favorites), 100% opaque channel/event cards with `16:9` thumbnails or slot badges, `LIVE` badges, 3dp progress bars, action buttons, and 4 real states (active, closed on TV with a 1-tap `V` launcher CTA, empty stage, and offline bridge), plus a visibility toggle in Settings.
- **Scrollable 5-Tab `Apps` Segmented Control (`NuvioRemoteRoot.kt`):** Enabled smooth horizontal scrolling with `12dp` item padding in `AppsSubTabSegmentedControl` when 5 sub-tabs are visible so labels never truncate on `360dp` screens.

### Changed
- **Cleaner Expanded Player Dock (`PlayerNowPlayingDock.kt`, `DynamicContextDock.kt`, `RemoteScreen.kt`):** Removed the duplicate `PlayerVolumeRow` slider below the seek and transport controls in the expanded `PlayerNowPlayingDock`, keeping volume controls exclusively in the top Remote volume buttons.

## [0.13.0] - 2026-12-04

### Added
- **YouTube Sub-Tab in `Apps` (`AppsYouTubeTab.kt`, `nuvioBridge.ts`, `wsServer.ts`, `protocol.ts`):** Integrated Nuvio HTPC's native `YOUTUBE` (`home`, `subscriptions`, `history`) and `YT_SEARCH` TCP protocol commands end-to-end across the Companion server and Android app, with 100% opaque 16:9 video cards, duration badges, watched progress bars, 6 UI states (including an 8s fallback timeout for older Nuvio HTPC builds), and 1-tap playback that automatically switches to the `Remote` tab for playback controls.
- **Automatic Remote-to-YouTube Navigation (`NuvioRemoteRoot.kt`):** Pressing the YouTube shortcut (`Y`) on the `Remote` tab now sends `Y` to Nuvio HTPC and automatically switches the Android app to `Apps -> YouTube`.
- **Apps Sub-Tab Visibility Controls (`AppsSubTabsSettingsCard.kt`, `SettingsScreen.kt`, `AppPrefs.kt`):** Added an opaque `APPS TAB SECTIONS` card in Settings with `NuvioGlassSwitch` toggles to hide/show `Watch`, `Music`, and `YouTube` while keeping `Modules` always visible, with automatic active-tab fallback and compact 4-tab layout support.

## [0.12.1] - 2026-12-03

### Fixed
- **Nuvio HTPC QR Code Pairing (`NuvioPhase3Models.kt`):** Added support for Nuvio HTPC's official `nuvioremote://pair?n=...&p=<port>&c=<pin>&a=<addresses>` QR payload parameters (`c`, `p`, `a`) in `QrPairParser.parseUri`, fixing QR scanning for direct Nuvio HTPC control.
- **Spurious `SCREEN_START_FAILED` Banner on Fast Tab Switching (`wsServer.ts`, `NuvioConnection.kt`):** Suppressed the benign `superseded by newer screen_start or stop` cancellation both on the Companion server and in the Android client so switching quickly across the Screen tab no longer shows a red error banner.

### Documentation
- **Updated `README.md`:** Documented Linux Desktop Companion support (`.deb` package and X11/Wayland prerequisites including `xdotool`/`ydotool`), updated links to `UmbraProjects/Nuvio-HTPC`, and added v0.12.0 features and full server test commands.

## [0.12.0] - 2026-12-03

### Added
- **Liquid Glass v3.1 Optics & Tactile Controls (`NuvioGlassTheme.kt`, `NuvioGlassOptics.kt`, `NuvioLiquidShader.kt`, `NuvioPrimitives.kt`, `NuvioRemoteRoot.kt`, `PrecisionSwipePad.kt`, `LiquidDockLens.kt`):** Refined the Liquid Glass v3 surface geometry with an outer contour without inner circle artifacts, translucent `24%` active selection fills, bounce magnifying lenses on sliders and switches, and a sliding bounce/jelly indicator across segmented controls.

### Security
- **Cast CORS, LAN-Only Chromecast TLS & Android Share URI Hardening (`castHttpHandler.ts`, `chromecastProvider.ts`, `ShareToPcActivity.kt`):** Restricted `/tv` cast HTTP CORS origins to local/LAN origins, enforced LAN-only Chromecast TLS checks, and required `content://` URIs in `ShareToPcActivity`.

## [0.11.0] - 2026-12-02

### Added
- **Linux Desktop Companion Support (AppImage & DEB):** Added full Linux platform support across the Companion server and Tauri v2 desktop app, including XDG config/log paths (`~/.config/nuvio-deskremote`), `~/.config/autostart/nuvio-deskremote.desktop` autostart management, `prepare-bundle.sh`, and automated Linux CI/Release builds (`ubuntu-latest`) publishing `.AppImage` and `.deb` packages with `SHA256SUMS.txt`.
- **Linux PC Control (`server/src/injection/linuxInput.ts`):** Added `LinuxInputInjector` supporting X11 (`xdotool`) and Wayland (`ydotool`) for mouse movement, clicks, drag-and-drop hold/release, scrolling, zoom, keyboard shortcuts, text typing, window/power actions, and clipboard sync (`wl-clipboard` on Wayland, `xclip`/`xsel` on X11).
- **Linux Multi-Monitor Screen Share & Audio (`capture.ts`, `encoder.ts`, `audioLoopback.ts`, `linuxAudioMixer.ts`):** Added `xrandr` monitor enumeration, FFmpeg `x11grab` H.264 capture, PipeWire/PulseAudio system audio loopback (`parec` / `ffmpeg -f pulse` in 24kHz stereo PCM), and per-app/output audio mixer control via `pactl`.
- **Linux Auto-Updater (`desktop/src-tauri/src/updater.rs`):** Extended GitHub Releases auto-update to select `.AppImage` / `.deb` assets on Linux with `SHA-256` verification before launch.

## [0.10.1] - 2026-12-02

### Added
- **Persistent Windows Companion Profile (`desktop/src-tauri/src/lib.rs`, `nsis/hooks.nsh`):** Saved Windows Companion preferences (`autostart`) in `%APPDATA%\NuvioDeskRemote\companion-profile.json` and added `sync_autostart_from_profile()` on startup alongside an `$UpdateMode != 1` guard in `NSIS_HOOK_POSTUNINSTALL`, preserving "Start with Windows" automatically across in-place Companion updates.

### Fixed
- **Bottom Dock Tab Bounce on Direct Tap (`LiquidDockLens.kt`, `NuvioRemoteRoot.kt`):** Tracked `lastDragFraction` synchronously in `DampedDockDragState` and removed the duplicate `clickable` modifier from `DockTabButton` (preserving TalkBack `Role.Tab` semantics), fixing the bug where tapping directly on Settings or distant tabs bounced back to the previous tab.
- **Off-LAN Remote Tunnel Connection Reliability (`NuvioConnection.kt`, `SettingsScreen.kt`):** Added a dedicated `10s` `tunnelClient` connect timeout for Cloudflare Quick Tunnel `wss://` routes over 4G/5G (keeping `3s` for LAN), preserved the active tunnel target when returning to foreground, and added live connecting/connected/error feedback inside the Remote Access card.

## [0.10.0] - 2026-12-02

### Added
- **Liquid Glass v3 Live Page Backdrop & Floating Chrome (`NuvioGlassTheme.kt`, `NuvioGlassOptics.kt`, `NuvioRemoteRoot.kt`):** Migrated the root shell from a rigid `Column` to an overlaid `Box` with separated `stageBackdropState` (for internal route controls, preventing HWUI `RenderNode` cycles) and `pageBackdropState` (`recordNuvioBackdrop` for floating top chrome, bottom dock, and dialogs). Scrollable tabs (`AppsScreen`, `AppsWatchTab`, `AppsMusicTab`, `SettingsScreen`) now glide posters, album art, and cards physically underneath the floating glass bars, with the opaque `AppsPersistentMiniPlayer` overlaid above the dock.
- **3D AGSL Optical Engine & Dual-Layer Frost (`NuvioLiquidShader.kt`):** Added dual-layer `cloud` + `ghost` (`0.30x` via `BlendMode.PLUS`) frost with `1.50x` saturation on API 31+, and 3D AGSL shaders (`SOURCE_SINGLE_ONE` and `SOURCE_BLEND_GROUP`) on API 33+ featuring exact rounded-box/capsule SDFs, curved bevel normals, refraction, peripheral chromatic dispersion, Fresnel rims, luminance-adaptive hairlines, and directional `TouchRimGlint`.
- **Interactive `LiquidDockLens` & Segmented Drag (`LiquidDockLens.kt`):** Added a crystalline magnifying droplet (`1.34x` layout/GPU expansion, `8dp -> 0dp` blur clearing, `1.18x` icon magnification, velocity stretch) when pressing or dragging across the 5 bottom dock tabs, plus continuous horizontal drag selection on top-bar segmented switches.
- **Tactile Press Physics, Smooth-Union Fusion & Gooey Transitions (`NuvioGlassInteraction.kt`, `NuvioGlassBlendGroup.kt`):** Added raw-stream `NuvioGlassPressState` (`+14..17dp` proportional inflation, volume-conserving drag tilt, `+12%` `AmbientLift`, additive `FingerGlow`, and `TouchRimGlint`), reactive `NuvioGlassBlendGroup` (`smin` smooth union across adjacent controls in PC Mode top pairs and Nuvio Player transport pills), and quantized `Modifier.nuvioGooey` (`>= 1px`) on `RemoteTextInputBar` (`More`) and `ScreenShareRadialDock`.
- **60–120fps Performance Budget & Safe Fallbacks (`NuvioBackdropFreeze.kt`, `LiquidGlassV3Test.kt`):** Added lock-free `BackdropTransitionFreeze` (`330ms` route transition / `280ms` scroll hold), `glassResolutionScale` (`0.40x` buttons, `1.0x -> 0.32x` bars/sheets, `1.0x` pressed lens), `GlassShaderWarmUp` (`1×1px`), `GlassPerformanceGuard` (`isLowRamDevice` + session shader disarm on GPU driver exceptions), API 31–32 / API < 31 fallbacks, full `LocalReducedMotion` compliance, and unit tests (`LiquidGlassV3Test.kt`).

## [0.9.0] - 2026-11-30

### Added
- **6 Organic Color Themes (`AppColorTheme`):** Added **Obsidian** (default), **Ultraviolet**, **Sea Glass**, **Glacier Sky**, **Peach Sunset**, and **Champagne** palettes across both Dark and Light modes (`AppColorTheme.kt`, `AppPrefs.kt`, `ShareToPcActivity.kt`), with a 2×3 swatch selector in Settings (`ThemePaletteSelector.kt`, `SettingsScreen.kt`) independent of System/Dark/Light mode. The Liquid Glass layer remains 100% achromatic and refracts the selected backdrop stage smoothly via `themeCrossfade` (~360ms).
- **`NuvioMotion 2.0` (60–120fps GPU-Only):** Separated interruptible Spatial springs (`spatialStandard`, `spatialPress`) from critically damped Effect springs (`effectFast`, `themeCrossfade`), added 3D Micro-Tilt (`±3.5°`) and radial pressed-edge specular arc to `PrecisionDPadRing` (`RemoteScreen.kt`), and introduced subtle 18s `Silk Ambient Drift` in `NuvioAmbientBackdropStage` (automatically paused on Reduced Motion, background `ON_PAUSE`, Cinema OLED, and active ScreenShare).

### Improved
- **Theme Token Consistency & WCAG AA Contrast:** Updated Light-mode `statusOnline` to `#047857`, migrated all 9 remaining hardcoded `Color(0x...)` calls outside `ui/theme/` (`AutoUpdateDialog.kt`, `TvCastSheet.kt`, `TvCastBanner.kt`, `ScreenSharePortrait.kt`) to semantic tokens in `NuvioColorScheme`, and added unit tests (`AppColorThemeAndMotionTest.kt`) verifying WCAG contrast and reduced-motion compliance across all 12 schemes.

## [0.8.3] - 2026-11-30

### Added
- **Ultra-Low-Latency WebRTC Video + Audio on `/tv` Web Receiver (`server/src/cast/`):** Upgraded the built-in LAN Web Receiver (`GET /tv`) with direct WebRTC streaming (`POST /api/v1/cast/webrtc/offer`, LAN-only, ephemeral session token) delivering hardware-accelerated H.264 (`playout-delay 0..0`) and 20ms Opus WASAPI loopback audio to any modern TV Box or Smart TV browser, with automatic fallback to HLS on older browsers.

### Improved
- **Automatic GPU Hardware Encoding for TV Cast (`castMuxer.ts`, `tvWebRtcCast.ts`):** Added runtime probe (`detectCastVideoEncoder`) that automatically selects available GPU H.264 encoders (`h264_amf` on AMD, `h264_nvenc` on NVIDIA, `h264_qsv` on Intel) with periodic forced IDR keyframes and falls back safely to `libx264` CPU encoding when no compatible GPU is present.
- **Smooth DLNA Audio & Live-Edge Startup (`castMuxer.ts`):** Added `-af aresample=async=1000:min_hard_comp=0.100:first_pts=0` to eliminate WASAPI clock-drift audio stutters during DLNA streaming, and anchored the MPEG-TS prebuffer to `PAT + PMT + latest IDR` so DLNA TVs lock directly at the live edge without inheriting stale prebuffer delay.

## [0.8.2] - 2026-11-30

### Fixed
- **Infinite Loading on DLNA Smart TVs & TV Boxes (`server/src/cast/`):** Removed `-fflags +nobuffer+genpts -flags +low_delay` from FFmpeg inputs (which broke MPEG-TS PTS/PCR synchronization on DLNA hardware decoders), switched cast encoding from `ultrafast` (which downgraded H.264 to Constrained Baseline) to `superfast` so streams emit true `H.264 Main@4.0`, restored the `512 KiB` MPEG-TS prebuffer and `512`/`1024` thread queues for instant IDR lock, tuned live MPEG-TS GOP to `1s`, and kept clean `videoBroadcast` DIDL-Lite metadata alongside `setsar=1:1` and `TCP_NODELAY`.

## [0.8.1] - 2026-11-30

### Improved
- **Low-Latency DLNA TV Cast & Aspect Ratio (`server/src/cast/`):** Reduced MPEG-TS GOP to 0.5s, lowered prebuffer (`128 KiB`) and capture queue sizes, switched cast encoding to `-preset ultrafast` with tighter VBV `bufsize` and `-fflags +nobuffer+genpts -flags +low_delay`, added `setsar=1:1` and DLNA DIDL-Lite `resolution` metadata for TV Boxes, and enabled `TCP_NODELAY` on live MPEG-TS responses.
- **Fast Background-to-Foreground Reconnection (`NuvioConnection.kt`):** Added an immediate foreground WebSocket ping probe (`1.5s` timeout) to detect and replace zombie sockets right after minimizing the app, lowered connect timeout to `3s`, prioritized LAN before Cloudflare tunnel fallback, and tightened LAN reconnect backoff (`300ms` to `5s`).
- **In-Player Sources Fallback Guidance (`PlayerSheets.kt`):** Added a 2.5s timeout on the Sources sheet loading state so opening Sources while already inside the Nuvio player displays clear guidance to navigate with the D-pad on TV instead of spinning indefinitely.

### Fixed
- **Hardware Volume Buttons Outside the App (`NowPlayingMediaService.kt`):** Removed remote `VolumeProvider` from the background `MediaSession` so phone volume buttons only control PC volume while inside Nuvio DeskRemote, leaving phone media volume unaffected in other apps.

## [0.8.0] - 2026-11-30

### Added
- **LAN TV Cast Engine on Windows Companion (`server/src/cast/`):** Added an on-demand synchronized screen + WASAPI loopback audio muxer (`H.264 Main@4.0` + `AAC-LC 48kHz`) producing both **HLS** (`/api/v1/cast/hls/<token>/index.m3u8`) and **MPEG-TS** (`/api/v1/cast/ts/<token>/stream.ts`) on port `8787` (`LAN_ONLY`, ephemeral 48-hex session token, Chromecast CORS, and DLNA headers).
- **DLNA/UPnP, Native Chromecast CastV2, and Built-in Web Receiver (`/tv`):** Added parallel LAN discovery (SSDP `AVTransport` + mDNS `_googlecast._tcp.local` with anti-SSRF private-IP filtering), DLNA `SetAVTransportURI`/`Play`/`Stop`, zero-dependency native CastV2 TLS/protobuf playback via Google Default Media Receiver (`CC1AD845`), a built-in LAN Web Receiver page (`GET /tv`), and WebSocket commands (`cast_discover`, `cast_start`, `cast_stop`, `cast_status`).
- **TV Cast UI in Android Screen Tab (PC Mode Only — Liquid Glass):** Added `TvCastSheetDialog` (`GlassVariant.REGULAR` shell with 100% opaque monitor/quality/audio controls, DLNA/Chromecast list, and copyable `/tv` Web Receiver card), `TvCastActiveBanner` (quick `720p • 30` / `1080p • 30` / `1080p • 60` switching, audio toggle, and stop), `FullscreenTvCastPill` (`GlassVariant.CLEAR`), and Cast entry buttons in portrait and fullscreen toolbars.

## [0.7.1] - 2026-11-28

### Added
- **On-Demand `cloudflared` Provisioning & Live Tunnel Status:** When Remote Access is enabled on Windows and `cloudflared.exe` is not installed locally, `TunnelManager` now downloads the official Windows binary on demand into `%APPDATA%\NuvioDeskRemote\bin\cloudflared.exe` (restricted to official HTTPS GitHub hosts with atomic `.part` replacement) and exposes real-time `tunnel_status` (`off` | `downloading` | `starting` | `active` | `error`) and `tunnel_error` across HTTP, WebSocket, the Windows Companion UI (with a `Retry` button on failure), and the Android `Remote Access` card.
- **Automatic Update Popup on Windows Companion:** Added periodic background update checks (every 30 minutes) and `show_window_for_update` so the Companion restores from the system tray and displays the update modal whenever a newer GitHub release is available.
- **Windows Autostart Enabled by Default:** Added `ensure_default_autostart()` to enable `Start with Windows` automatically on first run of installed builds while preserving manual user opt-out via a marker file cleaned up on uninstall.

### Fixed
- **Remote Access Stuck on "Waiting for PC Remote Address":** Eliminated the silent `ENOENT` failure when `cloudflared.exe` was missing from installed Companion bundles and removed the false-positive "Cloudflare tunnel active" label on the Windows Companion.

## [0.7.0] - 2026-11-27

### Added
- **Windows Per-App Audio Mixer & Output Switcher (PC Mode Only):** Added CoreAudio COM Interop support on the Windows Companion (`audio_mixer_get`, `audio_mixer_set_app`, `audio_mixer_set_output`) and a floating `AudioMixerSheetDialog` (`GlassVariant.REGULAR` shell with 100% opaque output chips and per-app mute + slider rows) triggered from `Screen` (`Audio Mixer`).
- **Screen Share Zoom Auto-Follow Cursor (PC Mode Only):** Added automatic viewport panning (`CursorFollowZoomEffect` + `computeCursorFollowPan`) when zoomed (`> 1.01x`) to keep the remote cursor inside a 56% center deadzone, accompanied by floating `GlassVariant.CLEAR` overlay pills (`Reset` + `Follow cursor` toggle).
- **Auto-Pause on Phone Calls & Sleep Timer Fade-Out (60s):** Added an opt-in `CallAutoPauseSettingsCard` in `Settings` (`READ_PHONE_STATE` requested only when enabled) with `CallPauseObserver` to pause Nuvio on incoming/active calls and optionally resume afterward, plus a `Gradual volume fade-out (60s)` toggle in the Speed & Sleep Timer sheet (`PlayerSpeedTimerSheetBody`).
- **1:1 Swipe-to-Dismiss Floating Sheets:** Added a reusable `SwipeToDismissSheetContainer` (`36x4dp` drag handle, GPU `translationY`, reduced-motion aware) applied to `AudioMixerSheetDialog`, `MultiPcSheetDialog`, and `PrivateListeningSheetDialog`.

### Fixed
- **Nuvio `Sources` (`Fontes`) Button:** Opening `Sources` in Nuvio Mode now opens `PlayerSheetType.SOURCES` immediately with a loading state (`requestSources(force = true)`) and refreshes as soon as the source list arrives.

## [0.6.0] - 2026-11-27

### Added
- **Private Listening (Audio-Only WASAPI Loopback — PC Mode Only):** Added audio-only PC loopback streaming (`private_audio_start` / `private_audio_stop`) without video capture, backed by `PrivateListeningService` (`ForegroundService` with `PARTIAL_WAKE_LOCK`, `WifiLatencyLock`, and persistent `Mute`/`Stop` notification for screen-off playback), `PrivateListeningSheetDialog`, `PrivateListeningBanner` (PC Mode only), and a `Private Listening` trigger in `Screen`.
- **Expanded Android Share Sheet ("Send to PC" — PC Mode):** Added `ShareToPcActivity` (`Send to PC`) supporting URLs (`Open in PC browser` via `pc_open_url` with strict `http/https` validation or copy to clipboard), plain text (`clipboard_set`), and file/image/PDF transfers (`POST /api/v1/pc/upload` saving to Windows `Downloads` with sanitized filenames, progress bar, 50 MB limit, and strict `LAN_ONLY` enforcement).
- **Multi-PC Profiles (System):** Added encrypted multi-PC profile storage in `PairingManager` (`SavedPcProfile` with automatic migration from legacy single-PC pairing), 1-tap switching from the top connection pill via `MultiPcSheetDialog` (including `Wake (WoL)` for offline PCs), and profile management (`Connect`, `Rename`, 2-tap `Remove`) in `Settings`.

### Fixed
- **Nuvio Window Focus Detection on Windows (`win32.ts`):** Excluded `deskremote` and `companion-siw` titles in `findNuvioWindow()` so launching the Companion before Nuvio HTPC never caches the Companion's own single-instance helper window (`com.nuvio.deskremote.companion-siw`), restoring reliable D-Pad and shortcut key injection into Nuvio HTPC.

## [0.5.5] - 2026-11-26

### Added
- **Remote Swipe Pad (`[ D-Pad | Swipe ]` — Nuvio Mode):** Added a persistent mode switcher centered above the Remote cockpit to toggle between the classic D-Pad ring and a Liquid Glass gesture squircle (`PrecisionSwipePad`: swipe for arrows, single tap for `OK`, long press for `Back`).
- **Persistent Opaque Mini-Player on `Apps` (Nuvio Mode):** Added `AppsPersistentMiniPlayer` (100% opaque `ContentCardSurface`, zero glass) docked above the bottom bar whenever media is playing, with thumbnail, progress bar, `Play/Pause`, and tap-to-open Player.
- **Android Home Screen Widgets (`4x1` & `4x2`) and App Shortcuts:** Added `NuvioCompactWidgetProvider` (`4x1`: Wake-on-LAN when offline; `Play/Pause`, `Vol -/+`, `Mute` when online) and `NuvioExpandedWidgetProvider` (`4x2`: Now Playing progress + transport/volume/WoL), plus launcher App Shortcuts to jump directly to `Trackpad`, `Screen`, or `Apps`.
- **PC Power Control Sheet (PC Mode Only):** Added `PcPowerDialog` (Liquid Glass `REGULAR` shell with 2x2 opaque grid) accessible from `Trackpad` and `Screen > More PC`, supporting instant `Lock Windows` (`rundll32.exe`) and `Turn off monitor`, plus mandatory 2nd-tap confirmation for `Sleep`, `Restart`, and `Shut down`.
- **Trackpad Multitouch Gestures & Left-Handed Mode (PC Mode):** Added 2-finger pinch-to-zoom (`Ctrl + Scroll` via `mouse.zoom`), 3-finger window gestures (up = `Win+Tab`, down = `Win+D`, left/right = `Alt+Tab`), and a `Left-handed scroll rail` toggle inside the cursor speed card.
- **Expanded PC Keyboard Shortcuts & Theme Override:** Added a `More` / `Less` toggle in `RemoteTextInputBar` exposing two fixed rows of PC shortcuts (`Win+D`, `Win+Tab`, `Ctrl+Z`, `Ctrl+W`, `F5`, `Ctrl+Shift+Esc`, `Alt+F4`) and an explicit `Appearance: System | Dark | Light` selector in `Settings`.

## [0.5.4] - 2026-11-24

### Security
- **DNS Rebinding & WebSocket Upgrade Hardening:** Required valid IPv6 syntax (`net.isIP === 6`) in `isPrivateOrLoopback()` to block domains starting with `fc`/`fd` from bypassing `Host` checks; enforced `Host` validation, browser cross-origin rejection, and a 16-connection cap for unauthenticated sockets during WebSocket `upgrade`.
- **Fail-Closed Local IPC & Path Validation:** Made `/api/v1/local/*` fail closed when `NUVIO_LOCAL_IPC_TOKEN` is unset, rejected UNC (`\\server\...`) and non-absolute paths in `validateNuvioExePath()`, and removed legacy `?auth=` query-string token authentication on WebSocket connections.
- **Scoped Windows Firewall Rules (NSIS):** Restricted Companion inbound firewall rules to `profile=private` and `program=node.exe` on explicit ports (`8787`, `8765`, `8766`, `8768`, and WebRTC UDP `60000-60100`), removing broad public-profile and all-ports rules.
- **Windows Auto-Updater & Android Cleanup:** Moved downloaded Windows installer staging from `%TEMP%` to `%LOCALAPPDATA%\NuvioDeskRemote\updates` (retaining pre-UAC SHA-256 re-verification) and removed dead legacy `pairedToken` acceptance in Android `welcome` messages.

## [0.5.3] - 2026-11-24

### Performance
- **Android Liquid Glass & Rendering:** Converted blur radii to density-independent `dp`, cached ambient backdrop gradients in `drawWithCache`, allocated `rememberGraphicsLayer()` only when live blur is active, and moved `NuvioGlassSwitch`, `NuvioGlassDock`, and `NuvioModeSegmentedControl` animations to GPU-only `graphicsLayer` / `Canvas` drawing (zero relayout).
- **Android Memory & Battery:** Unified poster/artwork loading into a single bounded 8 MiB `LruCache` (`RGB_565`, `inSampleSize` downsampling, 2 MiB download cap), added `@Immutable` annotations and binary search to lyrics/phase-3 models, and restricted `WifiLatencyLock` to PC Mode tabs (`Trackpad` and `Screen`).
- **Windows Companion Server & Desktop:** Made the 40Hz cursor polling timer demand-driven (active only during Screen Share), skipped frame buffer concatenation when no client is ready, added native Win32 clipboard read/write with PowerShell fallback, reused pre-allocated cursor buffers, tuned FFmpeg H.264 (`-threads 2`, `sliced-threads=1`) and MJPEG (`fast_bilinear`), and eliminated Desktop Companion startup window flash when launched `--minimized`.

### Accessibility & Visual Polish
- **Android Touch Targets (`>= 48dp`):** Expanded `AppsSubTabSegmentedControl` and `SpecialKeyPill` touch targets to `>= 48dp` (with horizontal scroll fallback below `352dp`), and refined `PrecisionDPadRing` inner padding and `centerOkSize` across all breakpoints to eliminate D-Pad touch overlap.
- **Android Light Theme & Contrast (`WCAG AA >= 4.5:1`):** Enforced high-contrast primary pills and `+35%` adaptive scrim with `ClearContentShadow` in `QrScannerDialog`, forwarded `isBackdropLight` to portrait `VideoStreamViewport` (`ZoomResetPill`), and separated `values/themes.xml` and `values-night/themes.xml` (`DayNight`) to eliminate the black startup flash in Light Theme.
- **Desktop Companion Contrast:** Updated `--text-muted`, `--status-online`, `--status-warn`, and `--status-danger` tokens in `desktop/ui/styles.css` for `>= 4.5:1` WCAG AA contrast in both Dark and Light themes.

## [0.5.2] - 2026-11-23

### Security
- **LAN_ONLY & Auth Hardening:** Closed empty `cf-connecting-ip` header bypasses, enforced strict `Host` and per-session `X-Nuvio-Local-Token` IPC authentication on local/tunnel routes, rate-limited PIN requests, redacted `tokenHash` from device listings, stopped unauthenticated WebSocket broadcasts, and bounded HTTP/WS/TCP payload sizes.
- **Immediate Revocation:** Revoking a paired phone now immediately terminates its active WebSocket session (`1008`), stops screen streaming if owned by that device, and rebuilds the UDP mouse whitelist (`8768`); unpairing from Android also sends best-effort self-revocation.
- **Android Storage & Discovery:** Removed `?auth=` tokens from WebSocket URLs, blocked cloud/device backup via `dataExtractionRules`, replaced plaintext Keystore fallback with recovery + ephemeral in-memory storage, and validated UDP discovery source IP and `server_id` before auto-connecting.
- **Auto-Updater Hardening (Android & Desktop):** Restricted downloads and HTTP redirects to the official GitHub repository and release CDNs, added `SHA256SUMS.txt` fallback with mandatory SHA-256 verification (plus pre-install re-verification on Windows), and fixed SemVer pre-release ordering.

### Fixed
- **Screen Share & WASAPI Audio (Windows):** Guarded `ScreenServer.start()` with generation IDs to prevent orphaned `ffmpeg.exe`/audio processes, added FFmpeg 4.1.0 (`-vsync 0`) compatibility, fixed `ddagrab` mapping for dual identical-resolution monitors, fixed PPS-after-SPS H.264 ordering, preserved prior PC mute state in `WasapiLoopback.cs`, handled audio device invalidation, and added 24-bit PCM support.
- **Win32 Input & Lifecycle:** Fixed inverted Alt key press in `ensureForeground()`, closed leaked `HDESK` handles, changed `mouse_event` deltas to signed `int32`, added UTF-16 surrogate pair support for emojis in `typeText()`, released held mouse buttons on disconnect, switched Curtain broadcast to non-blocking `PostMessageW`, and added graceful Companion shutdown across restart/quit/exit/update.
- **Desktop Companion & NSIS:** Made `companion_request` async with a shared HTTP client, paused background polling while minimized to tray, compiled `WasapiLoopback.cs` during bundle staging, cleaned child helpers and autostart entries in NSIS hooks, and scoped firewall rules to `localsubnet`.
- **Android WebRTC, Media Service & Gestures:** Fixed native `PeerConnection.dispose()` and EGL surface leaks, eliminated duplicate `screen_start` on monitor switch, resumed Screen Share after background/reconnect, fixed `NowPlayingMediaService` FGS crash and Android 13+ `POST_NOTIFICATIONS` request, fixed `NuvioGlassSlider` Light Theme contrast and scrubbing, fixed drag cancellation in `CinemaDarkScreen`, fixed post-drag tap suppression in `ScreenShareScreen`, fixed 2-finger tap in `TrackpadScreen`, synced Curtain state across PC tabs, and normalized Live TV permille progress (`0..1000` -> `0..100`).
- **CI/CD:** Enforced `lintDebug` and release keystore verification on tagged builds, automated `SHA256SUMS.txt` and `release-notes.json` publishing, and enabled all server security/Win32 tests and Rust `cargo test --lib` in CI.

## [0.5.1] - 2026-11-23
- Fixed Windows NSIS upgrades/uninstalls by stopping the bundled Companion `node.exe` cleanly before replacing files.

## [0.5.0] - 2026-11-23
- Added double-tap-and-hold drag on Trackpad and Screen Share.
- Added in-app GitHub Releases auto-updater for Android and Windows Companion.

## [0.4.3] - 2026-11-22
- Enabled `perMachine` NSIS installation for automatic Windows Firewall rules.

## [0.4.2] - 2026-11-22
- Enforced single-instance window focus for the Windows Desktop Companion.

## [0.4.1] - 2026-11-22
- Stripped Windows `\\?\` verbatim path prefix before spawning the bundled Node.js Companion server.
