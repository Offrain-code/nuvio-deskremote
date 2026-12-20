// Nuvio DeskRemote — Biblioteca SVG, Estado Reativo e Metadados de Cenários
// ==================== BIBLIOTECA DE ÍCONES SVG LIMPOS (SEM FONTES EXTERNAS) ====================
const ICONS = {
  remote: '<rect x="7" y="2" width="10" height="20" rx="5" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="12" cy="8" r="2.2" fill="currentColor"/><circle cx="12" cy="14" r="1" fill="currentColor"/><circle cx="12" cy="17" r="1" fill="currentColor"/>',
  trackpad: '<rect x="3" y="4" width="18" height="16" rx="3" stroke="currentColor" stroke-width="1.8" fill="none"/><line x1="3" y1="15" x2="21" y2="15" stroke="currentColor" stroke-width="1.5"/><line x1="12" y1="15" x2="12" y2="20" stroke="currentColor" stroke-width="1.5"/>',
  screen: '<rect x="2" y="4" width="20" height="13" rx="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M8 20h8M12 17v3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  apps: '<rect x="3" y="3" width="7.5" height="7.5" rx="2" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" stroke="currentColor" stroke-width="1.8" fill="none"/>',
  settings: '<circle cx="12" cy="12" r="3" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.4 1z" stroke="currentColor" stroke-width="1.6" fill="none"/>',
  back: '<path d="M9 14l-5-5 5-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/>',
  home: '<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="none"/>',
  info: '<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8" fill="none"/><line x1="12" y1="11" x2="12" y2="16" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="12" cy="8" r="1.1" fill="currentColor"/>',
  fullscreen: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  fullscreenExit: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  plus: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  minus: '<path d="M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  mute: '<path d="M11 5L6 9H2v6h4l5 4V5z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="none"/><path d="M22 9l-6 6M16 9l6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  chevUp: '<path d="M6 15l6-6 6 6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  chevDown: '<path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  chevLeft: '<path d="M15 6l-6 6 6 6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  chevRight: '<path d="M9 6l6 6-6 6" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  search: '<circle cx="11" cy="11" r="6.5" stroke="currentColor" stroke-width="1.9" fill="none"/><path d="M16 16l4.5 4.5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  library: '<rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M10 9.5l5 2.5-5 2.5v-5z" fill="currentColor"/>',
  compass: '<circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.8" fill="none"/><polygon points="15.5,8.5 13.5,13.5 8.5,15.5 10.5,10.5" fill="currentColor"/>',
  youtube: '<rect x="2.5" y="5.5" width="19" height="13" rx="3.5" stroke="currentColor" stroke-width="1.8" fill="none"/><polygon points="10,9 15.5,12 10,15" fill="currentColor"/>',
  music: '<path d="M9 18V5l10-2v13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="7" cy="18" r="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="17" cy="16" r="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/>',
  tv: '<rect x="3" y="6" width="18" height="13" rx="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M9 3l3 3 3-3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
  game: '<rect x="2.5" y="7" width="19" height="10" rx="4" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M8 10v4M6 12h4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><circle cx="16.5" cy="11" r="1" fill="currentColor"/><circle cx="18.2" cy="13" r="1" fill="currentColor"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M3 10h18M8 3v4M16 3v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  playPause: '<polygon points="6,6 13,12 6,18" fill="currentColor"/><rect x="15" y="6" width="2.4" height="12" rx="1" fill="currentColor"/><rect x="19" y="6" width="2.4" height="12" rx="1" fill="currentColor"/>',
  replay5: '<path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z" fill="currentColor"/>',
  forward5: '<path d="M12 5V2l5 4-5 4V7a5 5 0 1 0 5 5h2a7 7 0 1 1-7-7z" fill="currentColor"/>',
  skip: '<polygon points="5,6 14,12 5,18" fill="currentColor"/><rect x="16.5" y="6" width="2.5" height="12" rx="1" fill="currentColor"/>',
  audioTrack: '<path d="M6 10v4M10 6v12M14 4v16M18 8v8" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  subtitles: '<rect x="3" y="5" width="18" height="14" rx="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M7 13h4M13 13h4M7 16h7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  aspect: '<rect x="3" y="5" width="18" height="14" rx="2" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M7 9h3v3M17 15h-3v-3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/>',
  sources: '<rect x="4" y="4" width="16" height="6" rx="1.5" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="4" y="14" width="16" height="6" rx="1.5" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="8" cy="7" r="1" fill="currentColor"/><circle cx="8" cy="17" r="1" fill="currentColor"/>',
  episodes: '<path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  keyboard: '<rect x="2.5" y="6" width="19" height="12" rx="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M6 10h2M10 10h2M14 10h4M7 14h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  backspace: '<path d="M9 6h11a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 18H9l-6-6 6-6z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="none"/><path d="M12.5 9.5l5 5M17.5 9.5l-5 5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>',
  close: '<path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  focus: '<rect x="4" y="4" width="16" height="16" rx="3" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="12" cy="12" r="3" fill="currentColor"/>',
  restart: '<path d="M4 12a8 8 0 1 1 2.3 5.7M4 16v-4h4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  curtain: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  touch: '<path d="M9.5 11.2V6.2a1.4 1.4 0 0 1 2.8 0v4.3h1.3a1.4 1.4 0 0 1 1.4 1.3v.3l1.7.7a1.4 1.4 0 0 1 .9 1.5l-.5 3.6a2.3 2.3 0 0 1-2.3 2h-4.4a2.4 2.4 0 0 1-2.1-1.3l-2.1-3.8a1.3 1.3 0 0 1 1.9-1.7l1.4.8v-2.7z" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" fill="none"/><path d="M6.8 6.4a4.2 4.2 0 0 1 8.2 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none" opacity="0.72"/>',
  radialMenu: '<circle cx="12" cy="12" r="2.6" fill="currentColor"/><circle cx="12" cy="4.2" r="1.5" fill="currentColor"/><circle cx="19.8" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="19.8" r="1.5" fill="currentColor"/><circle cx="4.2" cy="12" r="1.5" fill="currentColor"/><circle cx="17.5" cy="6.5" r="1.35" fill="currentColor" opacity="0.72"/><circle cx="17.5" cy="17.5" r="1.35" fill="currentColor" opacity="0.72"/><circle cx="6.5" cy="17.5" r="1.35" fill="currentColor" opacity="0.72"/><circle cx="6.5" cy="6.5" r="1.35" fill="currentColor" opacity="0.72"/>',
  rotate: '<rect x="5" y="7" width="14" height="10" rx="2" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M18 4l3 3-3 3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
  more: '<circle cx="6" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="18" cy="12" r="1.7" fill="currentColor"/>',
  paste: '<rect x="7" y="5" width="12" height="15" rx="2" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M10 3h6v3h-6z" stroke="currentColor" stroke-width="1.6" fill="none"/>',
  copy: '<rect x="8" y="8" width="11" height="12" rx="2" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M5 15V5a2 2 0 0 1 2-2h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
  camera: '<rect x="3" y="6" width="18" height="13" rx="2.5" stroke="currentColor" stroke-width="1.8" fill="none"/><circle cx="12" cy="12.5" r="3" stroke="currentColor" stroke-width="1.8" fill="none"/>',
  volumeOn: '<path d="M11 5L6 9H2v6h4l5 4V5z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2 5.3M20 6v5h-5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  sliders: '<line x1="4" y1="7" x2="20" y2="7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="7" r="2.2" fill="currentColor"/><line x1="4" y1="17" x2="20" y2="17" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="15" cy="17" r="2.2" fill="currentColor"/>',
  altTab: '<rect x="3" y="6" width="11" height="9" rx="1.8" stroke="currentColor" stroke-width="1.7" fill="none"/><rect x="10" y="9" width="11" height="9" rx="1.8" stroke="currentColor" stroke-width="1.7" fill="var(--phone-canvas)"/>',
  drag: '<path d="M12 3v18M3 12h18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" fill="none"/>',
  monitorOff: '<rect x="3" y="5" width="18" height="12" rx="2" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M4 4l16 16" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  powerDisplay: '<circle cx="12" cy="12" r="7" stroke="currentColor" stroke-width="1.8" fill="none"/><line x1="12" y1="4" x2="12" y2="11" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3M9 21h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
  shuffle: '<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  repeat: '<path d="M17 2l4 4-4 4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M21 13v2a4 4 0 0 1-4 4H3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  heart: '<path d="M12 20.5s-7.5-4.6-9.3-9A5.2 5.2 0 0 1 12 6.3a5.2 5.2 0 0 1 9.3 5.2c-1.8 4.4-9.3 9-9.3 9z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="currentColor" fill-opacity="0.22"/>',
  radio: '<circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.5 5.5a9 9 0 0 0 0 13M18.5 5.5a9 9 0 0 1 0 13" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/>',
  queue: '<path d="M4 6h11M4 11h11M4 16h7" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><polygon points="16,12 21,15 16,18" fill="currentColor"/>',
  timer: '<circle cx="12" cy="13" r="8" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M12 9v4l2.5 1.5M9 2h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
  prevTrack: '<polygon points="19,6 10,12 19,18" fill="currentColor"/><rect x="5" y="6" width="2.4" height="12" rx="1" fill="currentColor"/>',
  nextTrack: '<polygon points="5,6 14,12 5,18" fill="currentColor"/><rect x="16.6" y="6" width="2.4" height="12" rx="1" fill="currentColor"/>',
  playNext: '<path d="M4 7h9M4 12h6M4 17h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><polygon points="14,11 20,14.5 14,18" fill="currentColor"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="none"/>',
  sparkle: '<path d="M12 3l2.1 5.4L19.5 10.5l-5.4 2.1L12 18l-2.1-5.4-5.4-2.1 5.4-2.1L12 3z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" fill="none"/>',
  playlist: '<path d="M4 6h11M4 11h11M4 16h7M17 14v6M14 17h6" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>',
  bolt: '<polygon points="13,2 4,14 11,14 10,22 20,10 13,10" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="none"/>',
  lyrics: '<path d="M4 7h11M4 12h8M4 17h10" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/><path d="M17 15V6l4-1v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/><circle cx="15.5" cy="15.5" r="2" stroke="currentColor" stroke-width="1.8" fill="none"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="14" y="3" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="3" y="14" width="7" height="7" rx="1.5" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="5.5" y="5.5" width="2" height="2" fill="currentColor"/><rect x="16.5" y="5.5" width="2" height="2" fill="currentColor"/><rect x="5.5" y="16.5" width="2" height="2" fill="currentColor"/><path d="M14 14h3v3h-3zM18 17h3v4h-3zM14 19h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  headphones: '<path d="M4 13v-1a8 8 0 0 1 16 0v1" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" fill="none"/><rect x="3" y="12.5" width="4" height="6.5" rx="1.8" stroke="currentColor" stroke-width="1.8" fill="none"/><rect x="17" y="12.5" width="4" height="6.5" rx="1.8" stroke="currentColor" stroke-width="1.8" fill="none"/>',
  share: '<path d="M4 13v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/><path d="M12 15V4M8 8l4-4 4 4" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  fileDoc: '<path d="M7 3h7l4 4v13a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 6 20V4.5A1.5 1.5 0 0 1 7.5 3z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" fill="none"/><path d="M14 3v4h4M9 12h6M9 15.5h4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" fill="none"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2.2" stroke="currentColor" stroke-width="1.8" fill="none"/><path d="M8 10V7a4 4 0 0 1 8 0v3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" fill="none"/>',
  cast: '<path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M2 12a9 9 0 0 1 8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M2 16a5 5 0 0 1 4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="2.5" cy="19.5" r="1.2" fill="currentColor"/>',
  castConnected: '<path d="M2 8V6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-6" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/><rect x="6" y="7" width="12" height="9" rx="1.6" fill="currentColor" fill-opacity="0.28"/><path d="M2 12a9 9 0 0 1 8 8" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><path d="M2 16a5 5 0 0 1 4 4" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/><circle cx="2.5" cy="19.5" r="1.2" fill="currentColor"/>'
};

function ico(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] || ICONS.info}</svg>`;
}

// ==================== ESTADO DO PROTÓTIPO ====================
const PALETTE_THEMES = [
  { id: 'obsidian', pt: 'Obsidiana', en: 'Obsidian', sub: 'Padrão • Neutro', orbA: '#334155', orbB: '#6366f1' },
  { id: 'ultraviolet', pt: 'Ultravioleta', en: 'Ultraviolet', sub: 'Violeta & Safira', orbA: '#a78bfa', orbB: '#5364ef' },
  { id: 'sea-glass', pt: 'Verde Mar', en: 'Sea Glass', sub: 'Menta & Água', orbA: '#c6f7d7', orbB: '#58b9c4' },
  { id: 'glacier-sky', pt: 'Céu Glacial', en: 'Glacier Sky', sub: 'Gelo & Cobalto', orbA: '#8fe3ff', orbB: '#527bef' },
  { id: 'peach-sunset', pt: 'Pôr do Sol', en: 'Peach Sunset', sub: 'Coral & Poente', orbA: '#ff9f7a', orbB: '#f4588d' },
  { id: 'champagne-haze', pt: 'Champagne', en: 'Champagne Haze', sub: 'Marfim & Malva', orbA: '#f8e9d4', orbB: '#b5a4d8' }
];

const state = {
  viewMode: 'single',       // 'single' | 'overview' | 'overview-phase2'
  scenario: 'remote-home',  // 'remote-home' | 'remote-gaveta' | 'remote-player' | 'remote-player-musica' | 'remote-cinema' | 'remote-search' | 'apps' | 'trackpad' | 'tela-janela' | 'tela-paisagem' | 'ajustes'
  theme: 'dark',
  palette: 'obsidian',      // 'obsidian' | 'ultraviolet' | 'sea-glass' | 'glacier-sky' | 'peach-sunset' | 'champagne-haze'
  api: '33',
  reducedMotion: false,
  telaBg: 'light',          // 'light' | 'dark'
  fsCollapsed: false,
  morePcOpen: false,
  qualityStripOpen: false,
  radialOpen: false,
  pinModalOpen: false,
  trackpadKbOpen: false,
  hapticsOn: true,
  defaultProfile: '720p • 60',
  monitorIdx: 1,
  touchModeDirect: false,
  curtainOn: false,
  dragLocked: false,
  soundPcOn: true,
  playerSheet: '',          // '' | 'subtitles' | 'audio' | 'sources' | 'queue' | 'speed-timer'
  streamFilter: 'Todos',
  nuvioBridgePaired: false, // false mostra a entrada de código de 6 dígitos do Nuvio; true mostra sincronizado
  appsSub: 'assistir',      // 'assistir' | 'musica' | 'modulos'
  appsSheet: '',            // '' | 'episodes' | 'actions' | 'playlists-ia' | 'album-tracks'
  appsSearchActive: false,  // true mostra resultados de busca na biblioteca e addons
  appsFilter: 'Todos',
  cinemaDim: 'mid',         // 'low' | 'mid' | 'high'
  wolOffline: false,        // true simula PC desligado/em suspensão com destaque para Acordar PC
  dockLensPos: 2.52         // posição contínua (0..4) da lupa LiquidDockLens entre Tela (2) e Apps (3)
};

const SCENARIO_META = {
  'v32-settings-3layers': {
    title: 'Liquid Glass v3.2 (Fase 1) — Nova Aba Ajustes em 3 Camadas (Vista Principal Limpa)',
    sub: 'Camada 1 unificada (Meu Computador + Conexões), Camada 2 com 4 grupos preservando 100% das configs e Camada 3 (Conexão avançada) recolhida.',
    tab: 'ajustes', seg: -1
  },
  'v32-settings-advanced': {
    title: 'Liquid Glass v3.2 (Fase 1) — Aba Ajustes: Gaveta Conexão Avançada Expandida',
    sub: 'IP local 192.0.2.10, links de acesso fora de casa, código PIN manual, Computadores salvos e remoção segura de pareamento.',
    tab: 'ajustes', seg: -1
  },
  'v32-settings-themes': {
    title: 'Liquid Glass v3.2 (Fase 1) — Camada 2: Aparência & 6 Temas Orgânicos (Swatches 3D)',
    sub: 'Seletor [ Sistema | Escuro | Claro ], pastilhas chanfradas 3D (32×32dp, NuvioRadius.sm = 12dp) e switches de vibração e modo canhoto.',
    tab: 'ajustes', seg: -1
  },
  'v32-onboarding-2steps': {
    title: 'Liquid Glass v3.2 (Fase 1) — Primeiro Acesso Guiado em 2 Passos (Sem Dock Inferior)',
    sub: 'Passo 1 conecta ao Windows Companion (Wi-Fi 1 toque + Scanner Universal nuviodesk://pair); Passo 2 opcional vincula o Nuvio Player.',
    tab: 'ajustes', seg: -1
  },
  'v32-onboarding-step1': {
    title: 'Liquid Glass v3.2 (Fase 1) — Primeiro Acesso (Passo 1 de 2: Conexão com o PC)',
    sub: 'Tela dedicada sem dock inferior, descoberta automática Wi-Fi, CTA translúcido v3.2 Escanear QR do PC e fallback manual.',
    tab: 'ajustes', seg: -1
  },
  'v32-onboarding-step2': {
    title: 'Liquid Glass v3.2 (Fase 1) — Primeiro Acesso (Passo 2 de 2: Vincular Nuvio Player)',
    sub: 'Etapa opcional não-bloqueante com confirmação do PC conectado, instrução clara, Scanner Universal e opção Fazer depois.',
    tab: 'ajustes', seg: -1
  },
  'v32-companion-2col': {
    title: 'Liquid Glass v3.2 (Fase 1) — Desktop Companion Tauri v2 (2 Colunas + Gaveta Avançado)',
    sub: 'Layout horizontal em 2 colunas: QR + PIN tabular 120s à esquerda, Dispositivos Pareados (com Revogar) + switches à direita e Avançado recolhido.',
    tab: 'ajustes', seg: -1
  },
  'apps-livetv': {
    title: 'Aba Apps • Sub-aba Live TV (Populado — 5 sub-abas, Stages Sports & Cards AO VIVO)',
    sub: 'Barra de 5 sub-abas com scroll horizontal em 360dp, chips de estágios, cards 100% opacos com badge AO VIVO e progresso, e botões de ação.',
    tab: 'apps', seg: -1
  },
  'apps-livetv-empty': {
    title: 'Aba Apps • Sub-aba Live TV (Fechado na TV — CTA Abrir Live TV na TV)',
    sub: 'Estado vazio quando liveTv == null no Nuvio HTPC, com card 100% opaco e botão de ação imediata.',
    tab: 'apps', seg: -1
  },
  'remote-player-no-vol': {
    title: 'Aba Remote • PlayerNowPlayingDock Expandido sem Barra de Volume',
    sub: 'PlayerVolumeRow removida do dock expandido; volume permanece nos rockers do topo do Remote.',
    tab: 'remote', seg: 1
  },
  'apps-youtube': {
    title: 'Aba Apps • Sub-aba YouTube (4 sub-abas em 360dp, Busca YT_SEARCH & Cards 16:9 Opacos)',
    sub: 'Seletor superior [ Assistir | Música | YouTube | Módulos ] sem truncamento em 360dp, chips Início/Inscrições/Histórico e cards 16:9 100% opacos com duração e progresso.',
    tab: 'apps', seg: -1
  },
  'settings-apps-subtabs': {
    title: 'Aba Ajustes • Sub-abas Visíveis da Aba Apps (Trava Módulos Sempre Visível)',
    sub: 'Card 100% opaco com NuvioGlassSwitch para ocultar/mostrar Assistir, Música e YouTube, mantendo Módulos sempre ativo.',
    tab: 'ajustes', seg: -1
  },
  'glass-v31-player-swipe': {
    title: 'Liquid Glass v3.1 (Aba Remote • Player + Gestos) — Sem Círculo nos Blocos, Seleção 24% & Slider Lente 3D',
    sub: 'Correção exata da tela real: uCornerRadius extraído do Outline (zero círculo em Swipe Pad/Player), separador ativo translúcido (~24%, sem branco sólido) e seek com cápsula lente 3D.',
    tab: 'remote', seg: 1
  },
  'glass-v31-bounce-lens': {
    title: 'Liquid Glass v3.1 — Coreografia Bounce (damping 0.58), Separador 24% & Lentes 3D em Slider/Switch',
    sub: 'Análise dos 3 vídeos aplicada: deslize contínuo com stretch + overshoot bounce nas abas/opções, cápsula cristalina refrativa no NuvioGlassSlider e no NuvioGlassSwitch.',
    tab: 'remote', seg: 1
  },
  'glass-v3-apps-lens': {
    title: 'Liquid Glass v3 (Modo Nuvio • Aba Apps) — Refração Real de Pôsteres + Lupa LiquidDockLens',
    sub: 'Pôsteres e Mini-Player 100% opacos fluindo sob topo/dock em Box sobreposto + lupa cristalina (blur 0dp, dispersão R/G/B e ampliação 1.22x dos ícones).',
    tab: 'apps', seg: -1
  },
  'glass-v3-remote-press': {
    title: 'Liquid Glass v3 (Modo Nuvio • Aba Remote) — NuvioGlassPress (+17dp, FingerGlow, TouchRimGlint) & Fusão',
    sub: 'Inflação física em dp com conservação de volume, brilho aditivo sob o polegar, aro especular direcional e GlassBlendGroup fundindo o transporte.',
    tab: 'remote', seg: 1
  },
  'glass-v3-pc-blend': {
    title: 'Liquid Glass v3 (Modo PC • Trackpad & Tela) — GlassBlendGroup (Alt+Tab + Cortina) & CLEAR (+35% Scrim)',
    sub: 'Escopo estrito do Modo PC: fusão líquida entre Alt+Tab e Cortina no topo + lente GlassVariant.CLEAR sobre Desktop Windows claro sem capturar fundo opaco.',
    tab: 'trackpad', seg: -1
  },
  'glass-v3-anatomy-perf': {
    title: 'Liquid Glass v3 — Anatomia Óptica AGSL iOS 27, Orçamento 60–120fps & Fallbacks (API 33+ / 31 / <31)',
    sub: 'Camadas do shader 3D (NuvioLivePageBackdrop 0.4x, Frost cloud+ghost, Refração + Dispersão, Fresnel + TouchRimGlint), BackdropTransitionFreeze (330ms) e ?rm=1.',
    tab: 'ajustes', seg: -1
  },
  'themes-settings': {
    title: 'Configurações — Seletor de Temas de Cor Orgânicos (2×3) + Modo de Luz Independente',
    sub: 'Card opaco APARÊNCIA E TEMA DE COR: [ Sistema | Escuro | Claro ] elástico + 6 paletas (@heyyashd) com orbe duplo e transição themeCrossfade (~360ms).',
    tab: 'ajustes', seg: -1
  },
  'themes-remote': {
    title: 'Aba Remote — Cockpit Liquid Glass Neutro Refratando o Novo Palco Cromático',
    sub: 'Vidro 100% acromático puxando a luz de NuvioAmbientBackdropStage (blur + saturate + lente AGSL) + Micro-Tilt 3D e arco especular no D-Pad.',
    tab: 'remote', seg: 1
  },
  'themes-motion-v2': {
    title: 'Arquitetura NuvioMotion 2.0 (60–120fps GPU-Only) — Springs, Micro-Tilt, SharedBounds & Silk Drift',
    sub: 'Separação Springs Espaciais (0.78–0.85) vs Efeito (1.0), Micro-Tilt ±3.5° no D-Pad, SharedTransitionLayout Mini-Player ↔ Player e Silk Ambient Drift.',
    tab: 'remote', seg: 0
  },
  'tv-cast-active': {
    title: 'TV Cast na Aba Tela (Modo PC) — Botão Cast (Inativo / Ativo) & Banner de Transmissão Ativa',
    sub: 'Ponto de entrada ≥ 48dp no retrato e na barra GlassVariant.CLEAR de tela cheia + TvCastActiveBanner 100% opaco com qualidade (720p30/1080p30/1080p60), áudio e Parar.',
    tab: 'tela', seg: -1
  },
  'tv-cast-sheet': {
    title: 'TV Cast na Aba Tela (Modo PC) — Bottom Sheet "Transmitir para TV" (DLNA, Chromecast & /tv)',
    sub: 'Folha GlassVariant.REGULAR com alça 36×4dp, card opaco de Monitor/Qualidade/Áudio, TVs DLNA e Chromecast e alvo Navegador da TV com http://192.0.2.10:8787/tv copiável.',
    tab: 'tela', seg: -1
  },
  'tv-cast-states': {
    title: 'TV Cast na Aba Tela (Modo PC) — Estados Buscando (Loading), Vazio (Mantendo /tv) e Erro',
    sub: 'Estados reais de cast_discover e cast_status: varredura LAN estática em ?rm=1, lista vazia com Navegador da TV (/tv) sempre disponível e erro com detail legível.',
    tab: 'tela', seg: -1
  },
  'v070-audio-mixer': {
    title: 'v0.7.0 Fase 4A — Mixer de Áudio do Windows + Troca de Saída (Modo PC Exclusivo)',
    sub: 'Folha flutuante GlassVariant.REGULAR com alça de arraste 36×4dp, seletor opaco de saída (TV HDMI Ativo | Fone Bluetooth | Alto-falantes) e lista 100% opaca por app com mudo ≥ 48dp e slider suave.',
    tab: 'tela', seg: -1
  },
  'v070-call-sleep': {
    title: 'v0.7.0 Fase 4B — Pausa Automática em Ligação (Ajustes) + Sleep Timer com Fade-Out 60s (Player)',
    sub: 'Toggle desligado por padrão em Ajustes (permissão só se ativado) + Retomar ao encerrar chamada, e folha Velocidade & Timer com alça 36×4dp e toggle opaco Reduzir volume gradualmente (60s).',
    tab: 'remote', seg: 1
  },
  'v070-zoom-follow': {
    title: 'v0.7.0 Fase 4C & 4D — Zoom com Seguimento do Ponteiro (Aba Tela) & Polimento Liquid Glass 60fps',
    sub: 'Pílula Seguir cursor (GlassVariant.CLEAR, ≥ 48dp) ao lado de 1.8x • Resetar sobre o vídeo + estados animados da pílula superior (Buscando / Conectando / Conectado) e feedback especular do Swipe Pad.',
    tab: 'tela', seg: -1
  },
  'v060-private-listening': {
    title: 'Fase 3A — Escuta Privada (Áudio do PC no Celular sem Vídeo • Modo PC Exclusivo)',
    sub: 'Gatilho ≥ 48dp na aba Tela / Mais PC + Folha GlassVariant.REGULAR com status, card 100% opaco, aviso de tela apagada, Mudo/Volume, Encerrar e Notificação Persistente do Android.',
    tab: 'tela', seg: -1
  },
  'v060-share-pc': {
    title: 'Fase 3B — Share Sheet Expandido ("Enviar para o PC" • Links, Texto e Arquivos LAN_ONLY ≤ 50 MB)',
    sub: 'Folha flutuante GlassVariant.REGULAR com seletor PC Sala • Wi-Fi ▾, cards 100% opacos de preview (URL, Texto, Arquivo PDF/Foto com progresso) e bloqueio fora do Wi-Fi local (LAN_ONLY).',
    tab: 'tela', seg: -1
  },
  'v060-multi-pc': {
    title: 'Fase 3C — Multi-PC (Perfis de Computadores Pareados: Folha "Computadores" & Card em Ajustes)',
    sub: 'Toque na pílula superior abre a folha GlassVariant.REGULAR "Meus Computadores" com lista 100% opaca (Ativo, Disponível, Offline c/ WoL e + Adicionar PC) + gerenciamento completo em Ajustes.',
    tab: 'ajustes', seg: -1
  },
  'v054-power-shortcuts': {
    title: 'v0.5.4 Fase 1 — Folha Flutuante "Energia do PC" (Confirmação 2º Toque) & Expansão de Atalhos (Mais ▾)',
    sub: 'Modo PC exclusivo: container externo em GlassVariant.REGULAR, células opacas ContentCellSurface (Bloquear, Suspender, Reiniciar, Desligar com confirmação) + RemoteTextInputBar com 2 sub-linhas de atalhos ≥ 48dp.',
    tab: 'trackpad', seg: -1
  },
  'v054-canhoto-tema': {
    title: 'v0.5.4 Fase 1 — Trackpad em Modo Canhoto (Trilha à Esquerda) & Seletor de Tema (Sistema | Escuro | Claro)',
    sub: 'Trilha de rolagem 48dp posicionada à esquerda no Trackpad para ergonomia canhota + seletor concêntrico de 3 temas em Ajustes (≥ 48dp, zero vidro aninhado).',
    tab: 'trackpad', seg: -1
  },
  'v054-swipe-pad': {
    title: 'v0.5.4 Fase 2 — Aba Remote com Alternador [ D-Pad | Gestos ] (PrecisionSwipePad • Modo Nuvio)',
    sub: 'Superfície tátil gestual em GlassVariant.REGULAR (Deslizar = Setas, Toque = OK, Segurar = Voltar) mantendo rockers VOL/CH, satélites e DynamicContextDock intactos.',
    tab: 'remote', seg: 0
  },
  'v054-apps-miniplayer': {
    title: 'v0.5.4 Fase 2 — Aba Apps com Mini-Player Persistente 100% Opaco (Zero Vidro • Modo Nuvio)',
    sub: 'Barra compacta 100% opaca (ContentCardSurface) acima do dock inferior quando nowPlaying != null: miniatura, título, progresso 3dp, Play/Pause (≥ 48dp) e toque para abrir Remote › Player.',
    tab: 'apps', seg: -1
  },
  'v054-widgets': {
    title: 'v0.5.4 Fase 2 — Widgets da Tela Inicial do Android (4×1 Offline WoL, 4×1 Online e 4×2 Expandido)',
    sub: 'Controles rápidos na Home Screen do Android com superfícies opacas Nuvio de alto contraste e alvos ≥ 48dp: Acordar PC (WoL) quando offline; Play/Pause, Vol −/+, Mudo e Now Playing quando online.',
    tab: 'remote', seg: 0
  },
  'update-android': {
    title: 'Android — Popup de Atualização Automática (Liquid Glass REGULAR • GitHub Releases)',
    sub: 'Modal flutuante sobre scrim escuro translúcido (v0.4.3 → v0.5.0), bloco interno opaco de novidades (zero vidro sobre vidro) e botões Mais tarde / Atualizar agora (≥ 48dp).',
    tab: 'remote', seg: 0
  },
  'update-android-states': {
    title: 'Android — Estados do Popup de Atualização: Baixando APK / Pronto & Estado de Erro',
    sub: 'Progresso linear com percentual e MB tabulares (68% • 9,6 / 14,2 MB), estado Pronto para instalar e estado de erro com Tentar novamente / Fechar (≥ 48dp).',
    tab: 'remote', seg: 0
  },
  'update-desktop': {
    title: 'Windows Desktop Companion — Popup Modal de Atualização Automática (EN / PT-BR)',
    sub: 'Mesma linguagem Liquid Glass de desktop/ui/styles.css: modal flutuante sobre scrim, versão v0.4.3 → v0.5.0, notas opacas, Update now / Later e progresso do instalador .exe.',
    tab: 'ajustes', seg: -1
  },
  'desktop-companion': {
    title: 'Janela Desktop Windows — Nuvio DeskRemote Companion (Pareamento QR + PIN 120s)',
    sub: 'Janela nativa Tauri v2 / WebView2 em Liquid Glass: QR Code + PIN de 6 dígitos em destaque, status 8787/47321/IP, dispositivos pareados e Acesso Remoto desligado por padrão.',
    tab: 'ajustes', seg: -1
  },
  'desktop-companion-tray': {
    title: 'Janela Desktop Windows — Acesso Remoto Cloudflare (LAN_ONLY) & Bandeja do Sistema (Tray)',
    sub: 'Toggle Acesso Remoto ativo com URL do túnel Cloudflare e aviso LAN_ONLY, aviso amigável da ponte 47321 e Menu de Contexto da Bandeja Windows.',
    tab: 'ajustes', seg: -1
  },
  'onboarding': {
    title: 'Android — Fluxo de Primeiro Acesso (Onboarding sem IP fixo)',
    sub: 'Descoberta automática via UDP no Wi-Fi com conexão em 1 toque, botão em destaque Escanear QR Code do PC e opção discreta para digitar IP manualmente.',
    tab: 'ajustes', seg: -1
  },
  'responsivo': {
    title: 'Android — Especificação de Responsividade (320dp Estreito & Fonte Grande)',
    sub: 'RemoteScreen.kt escalonado por maxWidth + maxHeight (alvos ≥ 48dp sem espremer) e TrackpadScreen.kt com rótulos compactos ou grade 2×2 sem truncar.',
    tab: 'remote', seg: 0
  },
  'icones': {
    title: 'Identidade Visual — 3 Opções de Ícone para o Nuvio DeskRemote (Liquid Glass)',
    sub: 'Propostas tudo-em-1 (Controle HTPC + Desktop PC Remoto), distintas do Nuvio Remote oficial: Ícone Adaptativo Android, Monocromático, Windows .ico e Bandeja 16px.',
    tab: 'ajustes', seg: -1
  },
  'remote-home': {
    title: 'Aba Remote — Navegar (Modo Nuvio)',
    sub: 'Chave superior [Navegar | Player | Teclado] exclusiva do Modo Nuvio. Zero ações de PC na folha inferior.',
    tab: 'remote', seg: 0
  },
  'remote-gaveta': {
    title: 'Aba Remote — Gaveta de Módulos Expandida (Modo Nuvio)',
    sub: 'Grade 2×4 com os 8 módulos do Nuvio v1.16.1 + Sair + 4 Cores TV (alvos ≥ 48dp, células internas sem vidro duplicado).',
    tab: 'remote', seg: 0
  },
  'remote-player': {
    title: 'Aba Remote — Player Filme/Série (Fase 1 & 2 • Ponte Nativa Nuvio)',
    sub: 'Mini card Now Playing opaco, seek interativo, "Termina às 22:34", Pular intro, Próx. ep., botão Cinema e folhas flutuantes.',
    tab: 'remote', seg: 1
  },
  'remote-player-musica': {
    title: 'Aba Remote — Player no Estado de Música (kind == "music")',
    sub: 'Adaptação automática para música: capa 1:1, Anterior/Play/Próxima, volume fino e controles Aleatório, Repetir, Curtir, Rádio e Fila.',
    tab: 'remote', seg: 1
  },
  'remote-cinema': {
    title: 'Aba Remote — Modo Escuro de Cinema OLED (#000000 • Fase 2)',
    sub: 'Preto absoluto OLED sem vidro, controle de brilho do texto (Baixo | Médio | Alto), progresso ultra-discreto e guia de gestos.',
    tab: 'remote', seg: 1
  },
  'remote-search': {
    title: 'Aba Remote — Teclado e Busca por Voz do Nuvio (Fase 1)',
    sub: 'Campo estruturado sem vidro aninhado + botão de Microfone (Busca por Voz ≥ 48dp), Teclado, Limpar, Buscar e Fechar.',
    tab: 'remote', seg: 2
  },
  'apps': {
    title: 'Aba Apps — Assistir | Música | Módulos (Modo Nuvio • Fase 2)',
    sub: 'Switcher superior em pílula com 3 sub-abas; carrosséis, grades de pôsteres e álbuns 100% opacos; vidro apenas nas folhas flutuantes.',
    tab: 'apps', seg: -1
  },
  'trackpad': {
    title: 'Aba Trackpad — Controle do Computador (Modo PC)',
    sub: 'Topo com Alt+Tab e Cortina (sem duplicar abaixo), barra única de 4 ações simétricas e área tátil ampliada (>52% da tela).',
    tab: 'trackpad', seg: -1
  },
  'tela-janela': {
    title: 'Aba Tela — Modo Janela (Modo PC)',
    sub: 'Botões flutuantes translúcidos compactos (32dp visuais em hitbox 48dp). Painel abaixo sem vidro.',
    tab: 'tela', seg: -1
  },
  'tela-paisagem': {
    title: 'Aba Tela — Tela Cheia Paisagem (Baixa Opacidade & Simetria)',
    sub: 'Variante clear translúcida de baixa opacidade real sobre o vídeo, Sair/Orbe alinhados na coluna direita e barra slim de 40dp.',
    tab: 'tela', seg: -1
  },
  'ajustes': {
    title: 'Aba Ajustes — Pareamento, QR Code, Ponte Nuvio e Wake-on-LAN (Fases 2 & 3)',
    sub: 'Cards opacos SEM vidro e SEM jargão técnico, incluindo botão Escanear QR, Acordar PC (Wake-on-LAN) e estado offline.',
    tab: 'ajustes', seg: -1
  },
  'ajustes-qr-tile': {
    title: 'Fase 3 — Pareamento por QR Code (GlassVariant.CLEAR) & Quick Settings Tile',
    sub: 'Bloco Nuvio Remote na Central de Controle do Android (Conectado / Acordar PC) + câmera QR com moldura Liquid Glass CLEAR.',
    tab: 'ajustes', seg: -1
  }
};
