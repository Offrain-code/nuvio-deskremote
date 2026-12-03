# Nuvio DeskRemote

**All-in-one Android remote control & Windows/Linux Desktop Companion for [Nuvio-HTPC](https://github.com/UmbraProjects/Nuvio-HTPC) + full PC control.**

Nuvio DeskRemote is an independent, GPL-3.0 open-source companion built for users who want more than just an HTPC remote: control **Nuvio HTPC** natively (D-pad, library, music, lyrics, Live TV, Tonight, sources, subtitles, Wake-on-LAN) **and** control your entire **Windows or Linux PC from the couch** (low-latency trackpad, remote keyboard, bidirectional clipboard, `Alt+Tab`, monitor curtain, per-app volume mixer, TV cast, and live H.264 WebRTC screen share with system audio).

---

## Key Features

### Nuvio Mode (`Remote` & `Apps` tabs)
- **Native Nuvio HTPC Bridge (`127.0.0.1:47321`) + Win32 Fallback:** real-time *Now Playing* (film & music), seek, volume, subtitles, audio tracks, sources, music queue, synchronized word-by-word lyrics, Live TV mirror, Tonight mirror, AI recap, playlists, and library/music browsing.
- **Cinema OLED Mode (`#000000`):** pitch-black gesture screen for dark rooms.
- **Android System Integrations:** lock-screen media controls (`MediaSession`), Quick Settings Tile (status + Wake-on-LAN), Share-to-PC (`content://` URIs & links), and voice search.

### PC Mode (`Trackpad` & `Screen` tabs)
- **Precision Trackpad:** relative cursor over UDP fast-path, scroll rail, drag lock, two-finger right-click, adjustable sensitivity, remote keyboard, mute PC, per-app audio mixer, and display sleep.
- **Live Screen Share (`Screen`):** WebRTC H.264 ultra-low-latency streaming (`ddagrab` / GDI on Windows; `xrandr` + FFmpeg `x11grab` on Linux), 40 Hz local cursor overlay, system audio loopback (WASAPI on Windows; PipeWire/PulseAudio `parec`/`pactl` on Linux), multi-monitor switching, zoom/pan, clipboard sync, `Alt+Tab`, and privacy curtain.
- **Cast to TV (`/tv` Web Receiver + Chromecast / DLNA):** direct LAN WebRTC H.264 + Opus streaming to modern TV browsers with automatic HLS fallback.

### Liquid Glass v3.1 UI, Security & Bilingual Setup
- **Liquid Glass v3.1 & 6 Organic Themes:** refractive floating chrome with bounce lenses and sliding segmented indicators, 6 palettes (*Obsidian*, *Ultraviolet*, *Sea Glass*, *Glacier Sky*, *Peach Sunset*, *Champagne*) across Light/Dark modes, and full Reduced Motion support.
- **Bilingual UI (English Default + Português BR):** live in-app language switchers built into both **Android Settings** (`System` / `English` / `Português`) and the **Desktop Companion** header (`EN` / `PT-BR`).
- **Native Desktop Companion Window (Tauri v2 + System Tray):** displays a live **QR Code + 6-digit PIN** (120s TTL), service status, paired devices list with 1-click revoke, automatic Nuvio detection, OS startup toggle, and built-in GitHub Releases auto-updater with `SHA-256` verification.
- **LAN-First Security:** 6-digit CSPRNG PIN with rate limiting, SHA-256 hashed session tokens, `LAN_ONLY` enforcement on `/api/v1/pair` and `/apk`, and LAN-restricted cast CORS / Chromecast TLS checks.
- **Optional Remote Access:** anonymous Cloudflare Quick Tunnel is **disabled by default** and can be toggled on demand from the Desktop Companion window (PIN pairing always remains `LAN_ONLY`).

---

## Quick Start (End Users)

1. **Windows PC:** Download and run the **Nuvio DeskRemote Companion** installer (`.exe`) from [Releases](../../releases). Firewall rules for LAN ports (`8787`, `8765`, `8766`, `8768`) are added automatically.
2. **Linux PC:** Download and install the `.deb` package from [Releases](../../releases).
   - **Linux prerequisites for PC Mode:**
     - **X11:** install `xdotool` (required for trackpad/keyboard input) and `xclip` or `xsel` (clipboard). Example on Ubuntu/Debian: `sudo apt install xdotool xclip`
     - **Wayland:** install `ydotool` (input) and `wl-clipboard` (clipboard).
     - **Screen share & audio:** `ffmpeg`, `xrandr`, and PipeWire/PulseAudio (`parec`, `pactl`).
3. **Android Phone:** Install the **Nuvio DeskRemote** APK from [Releases](../../releases) (Android 8.0+ / API 26+).
4. **Connect:** Open the app on the same Wi-Fi — tap the discovered PC or scan the **QR Code** displayed in the Desktop Companion window.

---

## Project Structure

- `android/` — Native Android app (Kotlin 2.0.20, Jetpack Compose, Liquid Glass v3.1 theme, CameraX + ZXing QR scanner, WebRTC).
- `server/` — Windows/Linux Companion server (Node.js + TypeScript, `koffi` Win32 bindings, `LinuxInputInjector`, `node-datachannel` WebRTC, `ffmpeg`, WASAPI/PulseAudio loopback, TV cast, Nuvio `PhoneRemote` TCP bridge).
- `desktop/` — Native desktop wrapper & installers for Windows (NSIS) and Linux (`.deb` / AppImage) using Rust + Tauri v2 + System Tray + offline QR SVG generator.
- `ui/` — Liquid Glass design specification (`DESIGN-SPEC.md`), interactive prototype (`mockup-interactive.html`), and reference screenshots (`mockups/`).
- `tests/` — Diagnostic & validation scripts (Win32 focus/input latency, H.264 encoder benchmark, Nuvio log state machine).
- `scripts/` — Automated privacy & security hygiene audit (`scripts/privacy-audit.ps1`).
- `.github/workflows/` — CI quality gates (`ci.yml`) and release pipeline (`release.yml`).

---

## Building from Source

See [CONTRIBUTING.md](CONTRIBUTING.md) for full build instructions, code quality gates, and contribution guidelines.

### Quick verification commands
```bash
# Server
cd server && npm ci && npm run build && node --test test/nuvio-bridge.test.js test/webrtc-h264.test.js test/security.test.js test/win32-and-screen.test.js test/cast-muxer.test.js

# Android quality gate
cd android && ./gradlew ktlintCheck detekt lintDebug testDebugUnitTest

# Windows Desktop installer (Tauri v2)
powershell -ExecutionPolicy Bypass -File desktop/scripts/prepare-bundle.ps1
cd desktop/src-tauri && cargo tauri build

# Linux Desktop package (Tauri v2)
bash desktop/scripts/prepare-bundle.sh
cd desktop/src-tauri && cargo tauri build --bundles deb
```

---

## License & Credits

Licensed under the **GNU General Public License v3.0** ([LICENSE](LICENSE)).

Compatible with the `PhoneRemote` protocol of [UmbraProjects/Nuvio-HTPC](https://github.com/UmbraProjects/Nuvio-HTPC) (GPL-3.0). Thanks to the Nuvio-HTPC & Spyder maintainers for their HTPC protocol work.
