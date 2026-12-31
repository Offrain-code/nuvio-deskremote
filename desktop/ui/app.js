const invoke = window.__TAURI__?.core?.invoke;
const listen = window.__TAURI__?.event?.listen;

const LANG_STORAGE_KEY = 'nuvio_companion_lang';
const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

function detectHostPlatform() {
  const ua = `${navigator.userAgentData?.platform || ''} ${navigator.platform || ''} ${navigator.userAgent || ''}`.toLowerCase();
  if (ua.includes('win')) return 'windows';
  if (ua.includes('mac') || ua.includes('darwin')) return 'macos';
  if (ua.includes('linux')) return 'linux';
  return 'desktop';
}

const HOST_PLATFORM = detectHostPlatform();
const IS_LINUX = HOST_PLATFORM === 'linux';
const IS_WINDOWS = HOST_PLATFORM === 'windows';

function formatUpdatePackageBadge(assetName) {
  const lower = String(assetName || '').toLowerCase();
  if (lower.endsWith('.appimage')) return 'Linux .AppImage';
  if (lower.endsWith('.deb')) return 'Linux .deb';
  if (lower.endsWith('.exe')) return 'Windows .exe';
  if (IS_LINUX) return 'Linux';
  if (IS_WINDOWS) return 'Windows .exe';
  return 'Desktop';
}

function formatUpdateExtKicker(assetName) {
  const lower = String(assetName || '').toLowerCase();
  if (lower.endsWith('.appimage')) return '.APPIMAGE';
  if (lower.endsWith('.deb')) return '.DEB';
  if (lower.endsWith('.exe')) return '.EXE';
  return IS_LINUX ? 'LINUX' : IS_WINDOWS ? '.EXE' : 'PACKAGE';
}

const I18N = {
  en: {
    checkUpdateTitle: 'Check for updates',
    upToDateToast: (v) => `v${v} • Up to date`,
    checkingUpdates: 'Checking…',
    updateKickerAvailable: 'GITHUB RELEASE • AUTO-UPDATE',
    updateKickerProgress: (ext) => `INSTALLER DOWNLOAD (${ext})`,
    updateKickerError: 'UPDATE ERROR',
    updateTitleAvailable: 'Update available',
    updateTitleDownloading: IS_LINUX ? 'Downloading Linux package…' : 'Downloading Windows installer…',
    updateTitleReady: 'Ready to install',
    updateTitleError: 'Update download failed',
    updateSubtitleAvailable: IS_LINUX
      ? 'A new official Linux Companion release is ready to install.'
      : IS_WINDOWS
        ? 'A new official Windows Companion release is ready to install.'
        : 'A new official Desktop Companion release is ready to install.',
    updateNotesHeading: (v) => `WHAT'S NEW IN v${v}`,
    updatePreserveHint: 'Paired phones, LAN_ONLY PIN policy, and Nuvio HTPC path are preserved automatically.',
    updateFallbackNote: 'Stability improvements and refinements for Nuvio DeskRemote Companion.',
    updateLaterBtn: 'Later',
    updateNowBtn: 'Update now',
    updateCancelBtn: 'Cancel',
    updateInstallBtn: 'Install & Restart',
    updateCloseBtn: 'Close',
    updateRetryBtn: 'Retry',
    updateDownloadingSub: (pkg) => `Downloading ${pkg}…`,
    updateReadySub: 'Ready to install • The Companion will launch the installer and restart.',
    updateErrorNetwork:
      'Could not download the package from GitHub Releases. Check your internet connection and try again.',
    updateErrorIntegrity:
      'SHA-256 verification failed and the downloaded file was discarded. Please try again.',
    nativeDesktop: IS_LINUX ? 'Native Linux' : IS_WINDOWS ? 'Native Windows' : 'Native Desktop',
    brandSub: 'HTPC Remote + Trackpad + Screen Share over LAN',
    restartServerTitle: 'Restart server',
    hideTrayTitle: 'Minimize to system tray',
    pairingHeading: 'QUICK PAIRING (QR + PIN)',
    generatingQr: 'Generating QR…',
    pinLabel: '6-DIGIT PIN (LAN)',
    pairingHint: 'Scan the QR Code in the Android app or enter this PIN on the same Wi-Fi.',
    refreshPinBtn: '↻ Generate new code (120s)',
    servicesHeading: 'SERVICE & NETWORK STATUS',
    companionServer: 'Companion Server',
    nuvioBridge: 'Nuvio HTPC Bridge',
    openNuvioBtn: 'Open Nuvio',
    localNetwork: 'Local Network',
    devicesHeading: 'PAIRED DEVICES',
    devicesAndControlsHeading: 'DEVICES & CONTROLS',
    advancedTitle: 'Advanced',
    advancedSub: 'Local IP, ports 8787/47321, Nuvio HTPC path, and diagnostics',
    headerBridgeOk: 'Nuvio Bridge OK',
    headerBridgeWarn: 'Nuvio closed',
    emptyDevices: 'No phones paired yet. Scan the QR Code on the left to get started.',
    pcControlsHeading: 'COMPUTER CONTROLS',
    nuvioExeLabel: 'NUVIO HTPC PATH',
    browseBtn: 'Browse…',
    autostartTitle: IS_WINDOWS ? 'Start with Windows' : 'Start at login',
    autostartSub: IS_WINDOWS
      ? 'Starts minimized in the system tray when signing in to Windows'
      : 'Starts minimized in the system tray when signing in',
    tunnelTitle: 'Remote Access (away from home)',
    copyUrlBtn: 'Copy URL',
    copiedBtn: 'Copied',
    lanOnlyNote:
      'Security: 6-digit PIN and new device pairing remain restricted to LAN (LAN_ONLY). ' +
      'Only phones already paired on local Wi-Fi can connect over the tunnel.',
    bridgeWarningHtml:
      'Nuvio HTPC is not open or waiting to link under <strong>Settings &gt; Mobile Remote</strong>.',
    headerOnline: 'Server Active',
    headerStarting: 'Starting server…',
    headerRestarting: 'Restarting…',
    companionActive: (port) => `Active • Port ${port}`,
    companionWaiting: 'Waiting for port 8787',
    bridgeConnected: 'Connected • Port 47321',
    bridgePinRequired: 'Waiting for PIN',
    bridgeUnlinked: 'Not linked',
    lanIp: (ip) => `Wi-Fi IP: ${ip || 'not detected'}`,
    expiresIn: (mmss) => `Expires in ${mmss} (120s)`,
    deviceCount: (n) => `${n} ${n === 1 ? 'phone' : 'phones'}`,
    androidDevice: 'Android Device',
    recently: 'recently',
    lastSeen: (ts) => `Last seen: ${ts}`,
    revoke: 'Revoke',
    qrReady: 'QR ready',
    exeConfigured: 'Configured',
    exeAutodetected: 'Auto-detected',
    exeNotFound: 'Not found',
    exeBrowseHint: IS_WINDOWS
      ? 'Click Browse… to locate Nuvio.exe'
      : 'Click Browse… to locate the Nuvio HTPC executable',
    tunnelOnSub: 'On • Cloudflare tunnel active (PIN stays LAN_ONLY)',
    tunnelDownloadingSub: 'On • Downloading Cloudflare tunnel module…',
    tunnelStartingSub: 'On • Connecting Cloudflare tunnel…',
    tunnelReconnectingSub: 'Reconnecting • Restoring Cloudflare tunnel…',
    tunnelErrorSub: 'Error • Could not start Cloudflare tunnel',
    tunnelOffSub: 'Off by default • Restricted to local Wi-Fi network',
    tunnelDownloading: IS_WINDOWS
      ? 'Downloading cloudflared.exe (first use)…'
      : 'Downloading cloudflared (first use)…',
    tunnelGenerating: 'Generating Cloudflare tunnel URL…',
    tunnelReconnectingBox: 'Connection lost. Reconnecting automatically…',
    tunnelReconnectingChip: 'Reconnecting',
    tunnelRetryNowBtn: 'Retry now',
    tunnelFixedChip: 'Fixed',
    tunnelErrorDownload: 'Failed to download cloudflared. Check internet and retry.',
    tunnelErrorNamedIncomplete: 'Fixed address configuration is incomplete. Check hostname and token in Advanced.',
    tunnelErrorInvalidToken: 'Cloudflare rejected the tunnel token. Update it in Advanced.',
    tunnelErrorProcess: 'Failed to start cloudflared tunnel. Click Retry.',
    tunnelRetryBtn: 'Retry',
    autostartReminderText: IS_WINDOWS
      ? 'Tip: enable "Start with Windows" so remote access recovers automatically after a restart.'
      : 'Tip: enable "Start at login" so remote access recovers automatically after a restart.',
    enableNowBtn: 'Enable now',
    namedTunnelHeading: 'FIXED ADDRESS (NAMED TUNNEL)',
    tunnelModeGroupLabel: 'Tunnel mode',
    modeQuickBtn: 'Quick (1-click)',
    modeNamedBtn: 'Fixed address',
    fixedHostnameLabel: 'Fixed URL (Hostname)',
    fixedTokenLabel: 'Cloudflare Tunnel Token',
    fixedTokenPlaceholder: 'Paste Cloudflare tunnel token',
    fixedTokenSavedPlaceholder: 'Token saved — leave blank to keep it',
    namedTokenSavedChip: 'Token saved',
    showBtn: 'Show',
    hideBtn: 'Hide',
    fixedTokenPrivacyNote: 'Stored locally on this PC and excluded from logs.',
    saveFixedBtn: 'Save fixed address',
    clearBtn: 'Clear',
    namedSavedOk: 'Fixed address saved.',
    namedSwitchedQuickOk: 'Switched back to Quick (1-click) tunnel.',
    namedClearedOk: 'Fixed address cleared.',
    namedInvalidInput: 'Enter a valid public https:// hostname and token.',
    namedSaveError: 'Could not save fixed address configuration.',
    autoSyncChip: 'Auto-Sync',
    autoSyncHeading: 'REMOTE TUNNEL & E2E AUTO-SYNC',
    autoSyncHelperCopy:
      'Optional: publish the temporary link with end-to-end encryption (AES-256-GCM) to your Cloudflare Worker.',
    autoSyncStatusOff: 'Disabled',
    autoSyncStatusSyncing: 'Syncing…',
    autoSyncStatusSynced: (hhmm) => `Synced at ${hhmm}`,
    autoSyncStatusError: 'Sync error',
    autoSyncUrlLabel: 'Worker URL',
    autoSyncUrlPlaceholder: 'https://nuvio-sync.example.workers.dev',
    autoSyncSecretLabel: 'Write secret (optional)',
    autoSyncSecretPlaceholder: 'Optional Bearer write secret',
    autoSyncSecretSavedPlaceholder: 'Secret saved — leave blank to keep it',
    autoSyncSecretPrivacyNote: 'Stored locally on this PC; never shown in logs.',
    saveBtn: 'Save',
    syncNowBtn: 'Sync now',
    autoSyncSavedOk: 'Auto-Sync settings saved.',
    autoSyncClearedOk: 'Auto-Sync cleared.',
    autoSyncErrInvalidUrl: 'Invalid Worker URL. Use a valid https:// address.',
    autoSyncErrUnauthorized: 'Write secret rejected (401). Check the secret configured in your Worker.',
    autoSyncErrOffline: 'Could not reach the Worker. Check your internet connection and try again.',
    autoSyncErrHttp: 'Worker returned an error while syncing. Check your deployment and try again.',
    autoSyncErrNoTunnel: 'Start the Quick Tunnel first to sync its URL.',
    locale: 'en-US',
  },
  'pt-BR': {
    checkUpdateTitle: 'Verificar atualizações',
    upToDateToast: (v) => `v${v} • Atualizado`,
    checkingUpdates: 'Verificando…',
    updateKickerAvailable: 'GITHUB RELEASE • ATUALIZAÇÃO',
    updateKickerProgress: (ext) => `DOWNLOAD DO PACOTE (${ext})`,
    updateKickerError: 'ERRO DE ATUALIZAÇÃO',
    updateTitleAvailable: 'Atualização disponível',
    updateTitleDownloading: IS_LINUX ? 'Baixando pacote Linux…' : 'Baixando instalador do Windows…',
    updateTitleReady: 'Pronto para instalar',
    updateTitleError: 'Falha ao baixar atualização',
    updateSubtitleAvailable: IS_LINUX
      ? 'Uma nova versão oficial do Companion para Linux está pronta para instalar.'
      : IS_WINDOWS
        ? 'Uma nova versão oficial do Companion para Windows está pronta para instalar.'
        : 'Uma nova versão oficial do Desktop Companion está pronta para instalar.',
    updateNotesHeading: (v) => `NOVIDADES DA VERSÃO v${v}`,
    updatePreserveHint: 'Celulares pareados, política LAN_ONLY do PIN e caminho do Nuvio HTPC são mantidos.',
    updateFallbackNote: 'Melhorias de estabilidade e ajustes gerais para o Nuvio DeskRemote Companion.',
    updateLaterBtn: 'Mais tarde',
    updateNowBtn: 'Atualizar agora',
    updateCancelBtn: 'Cancelar',
    updateInstallBtn: 'Instalar e reiniciar',
    updateCloseBtn: 'Fechar',
    updateRetryBtn: 'Tentar novamente',
    updateDownloadingSub: (pkg) => `Baixando ${pkg}…`,
    updateReadySub: 'Pronto para instalar • O Companion executará o instalador e reiniciará.',
    updateErrorNetwork:
      'Não foi possível baixar o pacote do GitHub Releases. Verifique sua conexão e tente novamente.',
    updateErrorIntegrity:
      'A verificação SHA-256 falhou e o arquivo foi descartado. Tente novamente.',
    nativeDesktop: IS_LINUX ? 'Linux Nativo' : IS_WINDOWS ? 'Windows Nativo' : 'Desktop Nativo',
    brandSub: 'Controle HTPC + Trackpad + Tela na rede local',
    restartServerTitle: 'Reiniciar servidor',
    hideTrayTitle: 'Minimizar para a bandeja',
    pairingHeading: 'PAREAMENTO RÁPIDO (QR + PIN)',
    generatingQr: 'Gerando QR…',
    pinLabel: 'PIN DE 6 DÍGITOS (LAN)',
    pairingHint: 'Escaneie o QR Code no app Android ou digite este PIN no mesmo Wi-Fi.',
    refreshPinBtn: '↻ Gerar novo código (120s)',
    servicesHeading: 'STATUS DOS SERVIÇOS E REDE',
    companionServer: 'Servidor Companion',
    nuvioBridge: 'Ponte Nuvio HTPC',
    openNuvioBtn: 'Abrir Nuvio',
    localNetwork: 'Rede Local',
    devicesHeading: 'DISPOSITIVOS PAREADOS',
    devicesAndControlsHeading: 'DISPOSITIVOS & CONTROLES',
    advancedTitle: 'Avançado',
    advancedSub: 'IP local, portas 8787/47321, caminho do Nuvio HTPC e diagnóstico',
    headerBridgeOk: 'Ponte Nuvio OK',
    headerBridgeWarn: 'Atenção: Nuvio fechado',
    emptyDevices: 'Nenhum celular pareado ainda. Escaneie o QR Code ao lado para começar.',
    pcControlsHeading: 'CONTROLES DO COMPUTADOR',
    nuvioExeLabel: 'CAMINHO DO NUVIO HTPC',
    browseBtn: 'Procurar…',
    autostartTitle: IS_WINDOWS ? 'Iniciar com o Windows' : 'Iniciar com o sistema',
    autostartSub: IS_WINDOWS
      ? 'Executa silenciosamente na bandeja ao entrar no Windows'
      : 'Executa silenciosamente na bandeja ao iniciar a sessão',
    tunnelTitle: 'Acesso Remoto (fora de casa)',
    copyUrlBtn: 'Copiar URL',
    copiedBtn: 'Copiado',
    lanOnlyNote:
      'Segurança: PIN de 6 dígitos e novo pareamento continuam restritos à rede local (LAN_ONLY). ' +
      'Apenas dispositivos já pareados no Wi-Fi podem conectar via túnel.',
    bridgeWarningHtml:
      'Nuvio HTPC não está aberto ou aguarda vínculo em <strong>Ajustes &gt; Controle pelo celular</strong>.',
    headerOnline: 'Servidor Ativo',
    headerStarting: 'Iniciando servidor…',
    headerRestarting: 'Reiniciando…',
    companionActive: (port) => `Ativo • Porta ${port}`,
    companionWaiting: 'Aguardando porta 8787',
    bridgeConnected: 'Conectada • Porta 47321',
    bridgePinRequired: 'Aguardando PIN',
    bridgeUnlinked: 'Sem vínculo',
    lanIp: (ip) => `IP Wi-Fi: ${ip || 'não detectado'}`,
    expiresIn: (mmss) => `Expira em ${mmss} (120s)`,
    deviceCount: (n) => `${n} ${n === 1 ? 'celular' : 'celulares'}`,
    androidDevice: 'Dispositivo Android',
    recently: 'recentemente',
    lastSeen: (ts) => `Último acesso: ${ts}`,
    revoke: 'Revogar',
    qrReady: 'QR pronto',
    exeConfigured: 'Configurado',
    exeAutodetected: 'Autodetectado',
    exeNotFound: 'Não encontrado',
    exeBrowseHint: IS_WINDOWS
      ? 'Clique em Procurar… para apontar o Nuvio.exe'
      : 'Clique em Procurar… para apontar o executável do Nuvio HTPC',
    tunnelOnSub: 'Ligado • Túnel Cloudflare ativo (PIN continua LAN_ONLY)',
    tunnelDownloadingSub: 'Ligado • Baixando módulo do túnel Cloudflare…',
    tunnelStartingSub: 'Ligado • Conectando túnel Cloudflare…',
    tunnelReconnectingSub: 'Reconectando • Restabelecendo túnel Cloudflare…',
    tunnelErrorSub: 'Erro • Não foi possível iniciar o túnel Cloudflare',
    tunnelOffSub: 'Desligado por padrão • Conexão restrita à rede Wi-Fi local',
    tunnelDownloading: IS_WINDOWS
      ? 'Baixando cloudflared.exe (primeiro uso)…'
      : 'Baixando cloudflared (primeiro uso)…',
    tunnelGenerating: 'Gerando URL do túnel Cloudflare…',
    tunnelReconnectingBox: 'Conexão perdida. Reconectando automaticamente…',
    tunnelReconnectingChip: 'Reconectando',
    tunnelRetryNowBtn: 'Tentar agora',
    tunnelFixedChip: 'Fixo',
    tunnelErrorDownload: 'Falha ao baixar o cloudflared. Verifique a internet e tente novamente.',
    tunnelErrorNamedIncomplete: 'Configuração de endereço fixo incompleta. Revise hostname e token em Avançado.',
    tunnelErrorInvalidToken: 'O Cloudflare recusou o token do túnel. Atualize em Avançado.',
    tunnelErrorProcess: 'Falha ao iniciar o túnel cloudflared. Clique em Tentar novamente.',
    tunnelRetryBtn: 'Tentar novamente',
    autostartReminderText: IS_WINDOWS
      ? 'Dica: ative "Iniciar com o Windows" para o acesso remoto voltar automaticamente após reiniciar.'
      : 'Dica: ative "Iniciar com o sistema" para o acesso remoto voltar automaticamente após reiniciar.',
    enableNowBtn: 'Ativar agora',
    namedTunnelHeading: 'ENDEREÇO FIXO (TÚNEL NOMEADO)',
    tunnelModeGroupLabel: 'Modo do túnel',
    modeQuickBtn: 'Quick (1 clique)',
    modeNamedBtn: 'Endereço fixo',
    fixedHostnameLabel: 'Endereço fixo (Hostname)',
    fixedTokenLabel: 'Token do Túnel Cloudflare',
    fixedTokenPlaceholder: 'Cole o token do túnel Cloudflare',
    fixedTokenSavedPlaceholder: 'Token salvo — deixe em branco para manter',
    namedTokenSavedChip: 'Token salvo',
    showBtn: 'Mostrar',
    hideBtn: 'Ocultar',
    fixedTokenPrivacyNote: 'Armazenado localmente neste PC e omitido dos logs.',
    saveFixedBtn: 'Salvar endereço fixo',
    clearBtn: 'Limpar',
    namedSavedOk: 'Endereço fixo salvo.',
    namedSwitchedQuickOk: 'Modo alterado para Quick (1 clique).',
    namedClearedOk: 'Configuração de endereço fixo removida.',
    namedInvalidInput: 'Informe um hostname https:// público válido e um token.',
    namedSaveError: 'Não foi possível salvar a configuração de endereço fixo.',
    autoSyncChip: 'Auto-Sync',
    autoSyncHeading: 'TÚNEL REMOTO & AUTO-SYNC E2E',
    autoSyncHelperCopy:
      'Opcional: publique o link temporário cifrado ponta a ponta (AES-256-GCM) no seu Cloudflare Worker.',
    autoSyncStatusOff: 'Desativado',
    autoSyncStatusSyncing: 'Sincronizando…',
    autoSyncStatusSynced: (hhmm) => `Sincronizado às ${hhmm}`,
    autoSyncStatusError: 'Erro na sincronização',
    autoSyncUrlLabel: 'URL do Worker',
    autoSyncUrlPlaceholder: 'https://nuvio-sync.exemplo.workers.dev',
    autoSyncSecretLabel: 'Segredo de escrita (opcional)',
    autoSyncSecretPlaceholder: 'Segredo Bearer opcional',
    autoSyncSecretSavedPlaceholder: 'Segredo salvo — deixe em branco para manter',
    autoSyncSecretPrivacyNote: 'Armazenado localmente no PC; nunca exibido nos logs.',
    saveBtn: 'Salvar',
    syncNowBtn: 'Sincronizar agora',
    autoSyncSavedOk: 'Configuração de Auto-Sync salva.',
    autoSyncClearedOk: 'Auto-Sync limpo.',
    autoSyncErrInvalidUrl: 'URL do Worker inválida. Use um endereço https:// válido.',
    autoSyncErrUnauthorized: 'Segredo de escrita recusado (401). Confira o segredo configurado no Worker.',
    autoSyncErrOffline: 'Não foi possível acessar o Worker. Verifique sua conexão com a internet e tente novamente.',
    autoSyncErrHttp: 'O Worker retornou erro ao sincronizar. Verifique seu deploy e tente novamente.',
    autoSyncErrNoTunnel: 'Inicie o Quick Tunnel primeiro para sincronizar a URL.',
    locale: 'pt-BR',
  },
};

function detectInitialLang() {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'pt-BR') return saved;
  } catch {
    // ignore storage errors
  }
  const nav = (navigator.language || 'en').toLowerCase();
  return nav.startsWith('pt') ? 'pt-BR' : 'en';
}

let currentLang = detectInitialLang();
let lastStatus = null;
let lastConfig = null;
let lastDevices = [];
let lastLanIp = '';

function t() {
  return I18N[currentLang] || I18N.en;
}

const els = {
  btnLangEn: document.getElementById('btnLangEn'),
  btnLangPt: document.getElementById('btnLangPt'),
  headerStatusBadge: document.getElementById('headerStatusBadge'),
  headerStatusLabel: document.getElementById('headerStatusLabel'),
  headerBridgeBadge: document.getElementById('headerBridgeBadge'),
  headerBridgeLed: document.getElementById('headerBridgeLed'),
  headerBridgeLabel: document.getElementById('headerBridgeLabel'),
  pinCountdownBadge: document.getElementById('pinCountdownBadge'),
  qrBox: document.getElementById('qrBox'),
  pinCodeValue: document.getElementById('pinCodeValue'),
  pinProgressBar: document.getElementById('pinProgressBar'),
  btnRefreshPin: document.getElementById('btnRefreshPin'),
  companionLed: document.getElementById('companionLed'),
  companionBadge: document.getElementById('companionBadge'),
  bridgeLed: document.getElementById('bridgeLed'),
  bridgeBadge: document.getElementById('bridgeBadge'),
  bridgeWarningBox: document.getElementById('bridgeWarningBox'),
  bridgeWarningText: document.getElementById('bridgeWarningText'),
  btnOpenNuvio: document.getElementById('btnOpenNuvio'),
  lanIpLabel: document.getElementById('lanIpLabel'),
  devicesCountBadge: document.getElementById('devicesCountBadge'),
  devicesList: document.getElementById('devicesList'),
  nuvioExeStatusBadge: document.getElementById('nuvioExeStatusBadge'),
  nuvioExePathText: document.getElementById('nuvioExePathText'),
  btnBrowseNuvio: document.getElementById('btnBrowseNuvio'),
  toggleAutostart: document.getElementById('toggleAutostart'),
  toggleTunnel: document.getElementById('toggleTunnel'),
  tunnelSubtitle: document.getElementById('tunnelSubtitle'),
  tunnelActiveBox: document.getElementById('tunnelActiveBox'),
  tunnelStateChip: document.getElementById('tunnelStateChip'),
  tunnelAutoSyncChip: document.getElementById('tunnelAutoSyncChip'),
  tunnelUrlText: document.getElementById('tunnelUrlText'),
  btnCopyTunnel: document.getElementById('btnCopyTunnel'),
  autostartReminder: document.getElementById('autostartReminder'),
  btnEnableAutostartNow: document.getElementById('btnEnableAutostartNow'),
  tunnelPanelHeading: document.getElementById('tunnelPanelHeading'),
  autoSyncStatusBadge: document.getElementById('autoSyncStatusBadge'),
  autoSyncFields: document.getElementById('autoSyncFields'),
  inputAutoSyncUrl: document.getElementById('inputAutoSyncUrl'),
  inputAutoSyncSecret: document.getElementById('inputAutoSyncSecret'),
  btnToggleAutoSyncSecretVis: document.getElementById('btnToggleAutoSyncSecretVis'),
  autoSyncFeedback: document.getElementById('autoSyncFeedback'),
  btnSaveAutoSync: document.getElementById('btnSaveAutoSync'),
  btnSyncNowAutoSync: document.getElementById('btnSyncNowAutoSync'),
  btnClearAutoSync: document.getElementById('btnClearAutoSync'),
  btnTunnelModeQuick: document.getElementById('btnTunnelModeQuick'),
  btnTunnelModeNamed: document.getElementById('btnTunnelModeNamed'),
  namedTunnelFields: document.getElementById('namedTunnelFields'),
  namedTunnelSavedBadge: document.getElementById('namedTunnelSavedBadge'),
  inputTunnelHostname: document.getElementById('inputTunnelHostname'),
  inputTunnelToken: document.getElementById('inputTunnelToken'),
  btnToggleTokenVis: document.getElementById('btnToggleTokenVis'),
  namedTunnelFeedback: document.getElementById('namedTunnelFeedback'),
  btnSaveNamedTunnel: document.getElementById('btnSaveNamedTunnel'),
  btnClearNamedTunnel: document.getElementById('btnClearNamedTunnel'),
  btnRestartHeader: document.getElementById('btnRestartHeader'),
  btnHideTray: document.getElementById('btnHideTray'),
  pairingCard: document.getElementById('pairingCard'),
  btnCheckUpdate: document.getElementById('btnCheckUpdate'),
  updateDot: document.getElementById('updateDot'),
  headerVersionLabel: document.getElementById('headerVersionLabel'),
  updateModalBackdrop: document.getElementById('updateModalBackdrop'),
  updateModalTitle: document.getElementById('updateModalTitle'),
  updateVersionBadge: document.getElementById('updateVersionBadge'),
  updateViewAvailable: document.getElementById('updateViewAvailable'),
  updateAvailableSubtitle: document.getElementById('updateAvailableSubtitle'),
  updateNotesHeading: document.getElementById('updateNotesHeading'),
  updatePkgBadge: document.getElementById('updatePkgBadge'),
  updateNotesList: document.getElementById('updateNotesList'),
  updatePreserveHint: document.getElementById('updatePreserveHint'),
  btnUpdateLater: document.getElementById('btnUpdateLater'),
  btnUpdateNow: document.getElementById('btnUpdateNow'),
  updateViewProgress: document.getElementById('updateViewProgress'),
  updateAssetFileLabel: document.getElementById('updateAssetFileLabel'),
  updateProgressLabel: document.getElementById('updateProgressLabel'),
  updateProgressBar: document.getElementById('updateProgressBar'),
  updateProgressStatus: document.getElementById('updateProgressStatus'),
  updateShaBadge: document.getElementById('updateShaBadge'),
  btnUpdateCancel: document.getElementById('btnUpdateCancel'),
  btnUpdateInstall: document.getElementById('btnUpdateInstall'),
  updateViewError: document.getElementById('updateViewError'),
  updateErrorText: document.getElementById('updateErrorText'),
  btnUpdateCloseErr: document.getElementById('btnUpdateCloseErr'),
  btnUpdateRetry: document.getElementById('btnUpdateRetry'),
};

let installedVersion = '1.4.0';
let updateState = 'hidden'; // 'hidden' | 'available' | 'downloading' | 'ready' | 'error'
let updateInfo = null;
let dismissedVersionThisSession = null;
let updateProgress = { downloaded: 0, total: 0, percent: 0 };
let updateShaVerified = false;
let updateErrorKind = 'network';

let lastQrPayload = '';
let pinSecondsLeft = 0;
let selectedTunnelMode = 'quick';
let hasSavedTunnelToken = false;
let hasSavedAutoSyncSecret = false;
let autoSyncEnabled = false;
let autoSyncStatus = 'disabled'; // 'disabled' | 'syncing' | 'synced' | 'error'
let autoSyncLastSyncedAt = null;
let autoSyncError = null;
let autoSyncBusy = false;
let autoSyncFeedbackState = null; // { kind: 'ok' | 'error', key: string } | null
let autostartEnabled = false;
let namedTunnelFeedbackState = null; // { kind: 'ok' | 'error', key: string } | null

function applyStaticTranslations() {
  const dict = t();
  document.documentElement.lang = currentLang;
  els.btnLangEn.classList.toggle('active', currentLang === 'en');
  els.btnLangPt.classList.toggle('active', currentLang === 'pt-BR');

  document.querySelectorAll('[data-i18n]').forEach((node) => {
    const key = node.getAttribute('data-i18n');
    if (key && typeof dict[key] === 'string') {
      node.textContent = dict[key];
    }
  });
  document.querySelectorAll('[data-i18n-title]').forEach((node) => {
    const key = node.getAttribute('data-i18n-title');
    if (key && typeof dict[key] === 'string') {
      node.setAttribute('title', dict[key]);
      node.setAttribute('aria-label', dict[key]);
    }
  });
  if (els.bridgeWarningText) {
    els.bridgeWarningText.innerHTML = dict.bridgeWarningHtml;
  }
  updateCountdownUi();
  renderDevices(lastDevices);
  if (lastStatus && lastConfig) {
    renderStatusAndConfig(lastStatus, lastConfig);
  } else {
    els.lanIpLabel.textContent = dict.lanIp(lastLanIp);
  }
  syncNamedTunnelFormUi();
  renderUpdateModal();
}

function setLanguage(lang) {
  if (lang !== 'en' && lang !== 'pt-BR') return;
  currentLang = lang;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // ignore storage errors
  }
  applyStaticTranslations();
}

async function companionApi(method, path, body = null) {
  if (!invoke) {
    const res = await fetch(`http://127.0.0.1:8787${path}`, {
      method,
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    return res.json();
  }
  const raw = await invoke('companion_request', {
    method,
    path,
    body: body ? JSON.stringify(body) : null,
  });
  return JSON.parse(raw);
}

function formatPin(pin) {
  if (!pin || pin.length !== 6) return '--- ---';
  return `${pin.slice(0, 3)} ${pin.slice(3)}`;
}

function formatSeconds(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function renderDevices(devices) {
  const dict = t();
  const list = Array.isArray(devices) ? devices : [];
  lastDevices = list;
  els.devicesCountBadge.textContent = dict.deviceCount(list.length);
  els.devicesList.innerHTML = '';

  if (list.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'opaque-cell empty-cell';
    empty.textContent = dict.emptyDevices;
    els.devicesList.appendChild(empty);
    return;
  }

  for (const dev of list) {
    const row = document.createElement('div');
    row.className = 'opaque-cell device-row';

    const meta = document.createElement('div');
    meta.className = 'device-meta';

    const name = document.createElement('span');
    name.className = 'row-title';
    name.textContent = dev.deviceName || dict.androidDevice;

    const sub = document.createElement('span');
    sub.className = 'helper-text';
    const seen = dev.lastSeenAt ? new Date(dev.lastSeenAt).toLocaleString(dict.locale) : dict.recently;
    sub.textContent = dict.lastSeen(seen);

    meta.appendChild(name);
    meta.appendChild(sub);

    const revokeBtn = document.createElement('button');
    revokeBtn.className = 'btn-danger btn-sm';
    revokeBtn.textContent = dict.revoke;
    revokeBtn.addEventListener('click', async () => {
      revokeBtn.disabled = true;
      try {
        await companionApi('POST', '/api/v1/devices/revoke', { device_id: dev.deviceId });
        await refreshPairInfo(false);
      } finally {
        revokeBtn.disabled = false;
      }
    });

    row.appendChild(meta);
    row.appendChild(revokeBtn);
    els.devicesList.appendChild(row);
  }
}

async function renderQr(payload) {
  if (!payload || payload === lastQrPayload) return;
  lastQrPayload = payload;
  if (invoke) {
    try {
      const svg = await invoke('render_qr_svg', { payload });
      els.qrBox.innerHTML = svg;
      return;
    } catch (err) {
      console.error('QR render failed:', err);
    }
  }
  els.qrBox.textContent = t().qrReady;
}

async function refreshPairInfo(forceRefresh = false) {
  try {
    const data = await companionApi('GET', `/api/v1/local/pair-info${forceRefresh ? '?refresh=1' : ''}`);
    els.pinCodeValue.textContent = formatPin(data.pin);
    pinSecondsLeft = Number(data.expires_in_seconds ?? 120);
    updateCountdownUi();
    await renderQr(data.qr_payload);
    lastLanIp = data.lan_ip || '';
    els.lanIpLabel.textContent = t().lanIp(lastLanIp);
    renderDevices(data.paired_devices);
  } catch {
    els.pinCodeValue.textContent = '--- ---';
  }
}

function updateCountdownUi() {
  const clamped = Math.max(0, Math.min(120, pinSecondsLeft));
  els.pinCountdownBadge.textContent = t().expiresIn(formatSeconds(clamped));
  els.pinProgressBar.style.width = `${Math.round((clamped / 120) * 100)}%`;
}

function syncAutostartReminder() {
  if (!els.autostartReminder) return;
  const tunnelOn = Boolean(lastConfig?.tunnel_enabled);
  const showReminder = tunnelOn && !autostartEnabled;
  els.autostartReminder.classList.toggle('hidden', !showReminder);
}

function formatSyncTime(epochMs) {
  if (!epochMs || !Number.isFinite(Number(epochMs))) return '';
  const dt = new Date(Number(epochMs));
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function autoSyncErrorKey(code) {
  if (code === 'invalid_url' || code === 'INVALID_AUTOSYNC_URL') return 'autoSyncErrInvalidUrl';
  if (code === 'unauthorized') return 'autoSyncErrUnauthorized';
  if (code === 'network_error') return 'autoSyncErrOffline';
  if (code === 'tunnel_not_active') return 'autoSyncErrNoTunnel';
  return 'autoSyncErrHttp';
}

function parseCompanionApiError(err) {
  const msg = String(err?.message || err || '');
  const match = msg.match(/Companion returned HTTP \d+:\s*(\{[\s\S]*\})/);
  if (!match) return null;
  try {
    return JSON.parse(match[1]);
  } catch {
    return null;
  }
}

function syncAutoSyncFormUi() {
  const dict = t();
  const isNamed = selectedTunnelMode === 'named';
  if (els.tunnelPanelHeading) {
    els.tunnelPanelHeading.textContent = isNamed ? dict.namedTunnelHeading : dict.autoSyncHeading;
  }
  els.autoSyncFields?.classList.toggle('hidden', isNamed);
  if (els.autoSyncStatusBadge) {
    els.autoSyncStatusBadge.classList.toggle('hidden', isNamed);
    if (!isNamed) {
      if (autoSyncBusy || autoSyncStatus === 'syncing') {
        els.autoSyncStatusBadge.className = 'chip chip-warn tabular-meta';
        els.autoSyncStatusBadge.textContent = dict.autoSyncStatusSyncing;
      } else if (!autoSyncEnabled) {
        els.autoSyncStatusBadge.className = 'chip chip-neutral tabular-meta';
        els.autoSyncStatusBadge.textContent = dict.autoSyncStatusOff;
      } else if (autoSyncStatus === 'error') {
        els.autoSyncStatusBadge.className = 'chip chip-danger tabular-meta';
        els.autoSyncStatusBadge.textContent = dict.autoSyncStatusError;
      } else if (autoSyncLastSyncedAt) {
        els.autoSyncStatusBadge.className = 'chip chip-online tabular-meta';
        els.autoSyncStatusBadge.textContent = `● ${dict.autoSyncStatusSynced(formatSyncTime(autoSyncLastSyncedAt))}`;
      } else {
        els.autoSyncStatusBadge.className = 'chip chip-accent tabular-meta';
        els.autoSyncStatusBadge.textContent = dict.autoSyncChip;
      }
    }
  }
  if (els.inputAutoSyncUrl) {
    els.inputAutoSyncUrl.placeholder = dict.autoSyncUrlPlaceholder;
  }
  if (els.inputAutoSyncSecret) {
    els.inputAutoSyncSecret.placeholder = hasSavedAutoSyncSecret
      ? dict.autoSyncSecretSavedPlaceholder
      : dict.autoSyncSecretPlaceholder;
    const hasTyped = els.inputAutoSyncSecret.value.trim().length > 0;
    if (els.btnToggleAutoSyncSecretVis) {
      els.btnToggleAutoSyncSecretVis.disabled = !hasTyped;
      if (!hasTyped) {
        els.inputAutoSyncSecret.type = 'password';
      }
      els.btnToggleAutoSyncSecretVis.textContent =
        els.inputAutoSyncSecret.type === 'text' ? dict.hideBtn : dict.showBtn;
    }
  }
  if (els.btnSaveAutoSync) els.btnSaveAutoSync.disabled = autoSyncBusy;
  if (els.btnSyncNowAutoSync) {
    els.btnSyncNowAutoSync.disabled = autoSyncBusy || !autoSyncEnabled;
  }
  if (els.btnClearAutoSync) {
    els.btnClearAutoSync.disabled = autoSyncBusy;
  }
  if (els.autoSyncFeedback) {
    const activeErrKey = !autoSyncFeedbackState && autoSyncError ? autoSyncErrorKey(autoSyncError) : null;
    if (!autoSyncFeedbackState && !activeErrKey) {
      els.autoSyncFeedback.classList.add('hidden');
      els.autoSyncFeedback.textContent = '';
    } else if (autoSyncFeedbackState) {
      els.autoSyncFeedback.className = `named-tunnel-feedback ${
        autoSyncFeedbackState.kind === 'ok' ? 'is-ok' : 'is-error'
      }`;
      els.autoSyncFeedback.textContent = dict[autoSyncFeedbackState.key] || '';
    } else {
      els.autoSyncFeedback.className = 'named-tunnel-feedback is-error';
      els.autoSyncFeedback.textContent = dict[activeErrKey] || '';
    }
  }
}

function syncNamedTunnelFormUi() {
  const dict = t();
  const isNamed = selectedTunnelMode === 'named';
  els.btnTunnelModeQuick?.classList.toggle('active', !isNamed);
  els.btnTunnelModeNamed?.classList.toggle('active', isNamed);
  els.namedTunnelFields?.classList.toggle('hidden', !isNamed);
  els.namedTunnelSavedBadge?.classList.toggle('hidden', !isNamed || !hasSavedTunnelToken);
  if (els.inputTunnelToken) {
    els.inputTunnelToken.placeholder = hasSavedTunnelToken
      ? dict.fixedTokenSavedPlaceholder
      : dict.fixedTokenPlaceholder;
    const hasTyped = els.inputTunnelToken.value.trim().length > 0;
    if (els.btnToggleTokenVis) {
      els.btnToggleTokenVis.disabled = !hasTyped;
      if (!hasTyped) {
        els.inputTunnelToken.type = 'password';
      }
      els.btnToggleTokenVis.textContent =
        els.inputTunnelToken.type === 'text' ? dict.hideBtn : dict.showBtn;
    }
  }
  if (els.namedTunnelFeedback) {
    if (!namedTunnelFeedbackState) {
      els.namedTunnelFeedback.classList.add('hidden');
      els.namedTunnelFeedback.textContent = '';
    } else {
      els.namedTunnelFeedback.className = `named-tunnel-feedback ${
        namedTunnelFeedbackState.kind === 'ok' ? 'is-ok' : 'is-error'
      }`;
      els.namedTunnelFeedback.textContent = dict[namedTunnelFeedbackState.key] || '';
    }
  }
  syncAutoSyncFormUi();
}

function renderStatusAndConfig(status, cfg) {
  const dict = t();
  els.headerStatusBadge.className = 'chip chip-online';
  els.headerStatusLabel.textContent = dict.headerOnline;
  els.companionLed.className = 'led led-online';
  els.companionBadge.className = 'chip chip-online';
  els.companionBadge.textContent = dict.companionActive(status.ws_port || 8787);
  if (status.ip) {
    lastLanIp = status.ip;
    els.lanIpLabel.textContent = dict.lanIp(status.ip);
  }

  const bridgeStatus = status.nuvio_bridge?.status || 'disconnected';
  if (bridgeStatus === 'connected') {
    els.bridgeLed.className = 'led led-online';
    els.bridgeBadge.className = 'chip chip-online';
    els.bridgeBadge.textContent = dict.bridgeConnected;
    els.bridgeWarningBox.classList.add('hidden');
    if (els.headerBridgeBadge) els.headerBridgeBadge.className = 'chip chip-online';
    if (els.headerBridgeLed) els.headerBridgeLed.className = 'led led-online';
    if (els.headerBridgeLabel) els.headerBridgeLabel.textContent = dict.headerBridgeOk;
  } else {
    els.bridgeLed.className = 'led led-warn';
    els.bridgeBadge.className = 'chip chip-warn';
    els.bridgeBadge.textContent =
      bridgeStatus === 'pin_required' ? dict.bridgePinRequired : dict.bridgeUnlinked;
    els.bridgeWarningBox.classList.remove('hidden');
    if (els.headerBridgeBadge) els.headerBridgeBadge.className = 'chip chip-warn';
    if (els.headerBridgeLed) els.headerBridgeLed.className = 'led led-warn';
    if (els.headerBridgeLabel) els.headerBridgeLabel.textContent = dict.headerBridgeWarn;
  }

  const resolvedExe = cfg.nuvio_exe_path || cfg.detected_nuvio_exe_path;
  if (resolvedExe) {
    els.nuvioExeStatusBadge.className = 'chip chip-online';
    els.nuvioExeStatusBadge.textContent = cfg.nuvio_exe_path ? dict.exeConfigured : dict.exeAutodetected;
    els.nuvioExePathText.textContent = resolvedExe;
  } else {
    els.nuvioExeStatusBadge.className = 'chip chip-warn';
    els.nuvioExeStatusBadge.textContent = dict.exeNotFound;
    els.nuvioExePathText.textContent = dict.exeBrowseHint;
  }

  const tunnelOn = Boolean(cfg.tunnel_enabled);
  const tunnelStatus = cfg.tunnel_status || (cfg.tunnel_url ? 'active' : tunnelOn ? 'starting' : 'off');
  const tunnelError = cfg.tunnel_error || null;
  const tunnelMode = cfg.tunnel_mode === 'named' ? 'named' : 'quick';
  hasSavedTunnelToken = Boolean(cfg.tunnel_has_token);
  autoSyncEnabled = Boolean(cfg.auto_sync_enabled);
  hasSavedAutoSyncSecret = Boolean(cfg.auto_sync_has_secret);
  autoSyncStatus = cfg.auto_sync_status || 'disabled';
  autoSyncLastSyncedAt = cfg.auto_sync_last_synced_at || null;
  autoSyncError = cfg.auto_sync_error || null;
  if (
    els.inputAutoSyncUrl &&
    document.activeElement !== els.inputAutoSyncUrl &&
    els.inputAutoSyncUrl.value !== (cfg.auto_sync_worker_url || '') &&
    !els.inputAutoSyncUrl.dataset.dirty
  ) {
    els.inputAutoSyncUrl.value = cfg.auto_sync_worker_url || '';
  }
  if (document.activeElement !== els.inputTunnelHostname && !selectedTunnelModeDirty()) {
    selectedTunnelMode = tunnelMode;
  }
  if (
    els.inputTunnelHostname &&
    document.activeElement !== els.inputTunnelHostname &&
    els.inputTunnelHostname.value !== (cfg.tunnel_hostname || '') &&
    !els.inputTunnelHostname.dataset.dirty
  ) {
    els.inputTunnelHostname.value = cfg.tunnel_hostname || '';
  }

  els.toggleTunnel.checked = tunnelOn;
  els.tunnelActiveBox.classList.remove('is-reconnecting', 'is-error');
  if (els.tunnelStateChip) {
    els.tunnelStateChip.className = 'chip hidden';
    els.tunnelStateChip.textContent = '';
  }
  els.tunnelAutoSyncChip?.classList.add('hidden');

  if (tunnelOn) {
    els.tunnelActiveBox.classList.remove('hidden');
    if (tunnelStatus === 'active' && cfg.tunnel_url) {
      els.tunnelSubtitle.textContent = dict.tunnelOnSub;
      els.tunnelUrlText.textContent = cfg.tunnel_url;
      if (tunnelMode === 'named' && els.tunnelStateChip) {
        els.tunnelStateChip.className = 'chip chip-accent';
        els.tunnelStateChip.textContent = dict.tunnelFixedChip;
      } else if (tunnelMode === 'quick' && autoSyncEnabled && els.tunnelAutoSyncChip) {
        els.tunnelAutoSyncChip.classList.remove('hidden');
      }
      els.btnCopyTunnel.classList.remove('hidden');
      els.btnCopyTunnel.textContent = dict.copyUrlBtn;
      els.btnCopyTunnel.dataset.mode = 'copy';
      els.btnCopyTunnel.disabled = false;
    } else if (tunnelStatus === 'reconnecting') {
      els.tunnelActiveBox.classList.add('is-reconnecting');
      els.tunnelSubtitle.textContent = dict.tunnelReconnectingSub;
      els.tunnelUrlText.textContent = dict.tunnelReconnectingBox;
      if (els.tunnelStateChip) {
        els.tunnelStateChip.className = 'chip chip-warn';
        els.tunnelStateChip.textContent = `● ${dict.tunnelReconnectingChip}`;
      }
      els.btnCopyTunnel.classList.remove('hidden');
      els.btnCopyTunnel.textContent = dict.tunnelRetryNowBtn;
      els.btnCopyTunnel.dataset.mode = 'retry';
      els.btnCopyTunnel.disabled = false;
    } else if (tunnelStatus === 'downloading') {
      els.tunnelSubtitle.textContent = dict.tunnelDownloadingSub;
      els.tunnelUrlText.textContent = dict.tunnelDownloading;
      els.btnCopyTunnel.classList.remove('hidden');
      els.btnCopyTunnel.textContent = dict.copyUrlBtn;
      els.btnCopyTunnel.dataset.mode = 'copy';
      els.btnCopyTunnel.disabled = true;
    } else if (tunnelStatus === 'error') {
      els.tunnelActiveBox.classList.add('is-error');
      els.tunnelSubtitle.textContent = dict.tunnelErrorSub;
      if (tunnelError === 'download_failed') {
        els.tunnelUrlText.textContent = dict.tunnelErrorDownload;
      } else if (tunnelError === 'named_config_incomplete') {
        els.tunnelUrlText.textContent = dict.tunnelErrorNamedIncomplete;
      } else if (tunnelError === 'invalid_tunnel_token') {
        els.tunnelUrlText.textContent = dict.tunnelErrorInvalidToken;
      } else {
        els.tunnelUrlText.textContent = dict.tunnelErrorProcess;
      }
      els.btnCopyTunnel.classList.remove('hidden');
      els.btnCopyTunnel.textContent = dict.tunnelRetryBtn;
      els.btnCopyTunnel.dataset.mode = 'retry';
      els.btnCopyTunnel.disabled = false;
    } else {
      els.tunnelSubtitle.textContent = dict.tunnelStartingSub;
      els.tunnelUrlText.textContent = dict.tunnelGenerating;
      els.btnCopyTunnel.classList.remove('hidden');
      els.btnCopyTunnel.textContent = dict.copyUrlBtn;
      els.btnCopyTunnel.dataset.mode = 'copy';
      els.btnCopyTunnel.disabled = true;
    }
  } else {
    els.tunnelSubtitle.textContent = dict.tunnelOffSub;
    els.tunnelActiveBox.classList.add('hidden');
  }
  syncAutostartReminder();
  syncNamedTunnelFormUi();
}

function selectedTunnelModeDirty() {
  return Boolean(
    els.btnTunnelModeNamed?.dataset.dirty === '1' ||
    els.inputTunnelHostname?.dataset.dirty === '1' ||
    (els.inputTunnelToken && els.inputTunnelToken.value.trim().length > 0),
  );
}

async function refreshStatusAndConfig() {
  try {
    const [status, cfg] = await Promise.all([
      companionApi('GET', '/api/v1/status'),
      companionApi('GET', '/api/v1/local/config'),
    ]);
    lastStatus = status;
    lastConfig = cfg;
    if (status && typeof status.version === 'string' && status.version.trim()) {
      installedVersion = status.version.trim();
      if (els.headerVersionLabel && !updateInfo) {
        els.headerVersionLabel.textContent = `v${installedVersion}`;
      }
    }
    renderStatusAndConfig(status, cfg);
  } catch {
    const dict = t();
    els.headerStatusBadge.className = 'chip chip-warn';
    els.headerStatusLabel.textContent = dict.headerStarting;
    els.companionLed.className = 'led led-warn';
    els.companionBadge.className = 'chip chip-warn';
    els.companionBadge.textContent = dict.companionWaiting;
  }
}

async function initAutostartToggle() {
  if (!invoke) {
    autostartEnabled = false;
    syncAutostartReminder();
    return;
  }
  try {
    autostartEnabled = Boolean(await invoke('get_autostart'));
    els.toggleAutostart.checked = autostartEnabled;
  } catch {
    autostartEnabled = false;
    els.toggleAutostart.checked = false;
  }
  syncAutostartReminder();
}

els.btnLangEn.addEventListener('click', () => setLanguage('en'));
els.btnLangPt.addEventListener('click', () => setLanguage('pt-BR'));
els.btnRefreshPin.addEventListener('click', () => refreshPairInfo(true));

els.btnOpenNuvio.addEventListener('click', async () => {
  try {
    await companionApi('POST', '/api/v1/local/open-nuvio', {});
  } catch {
    // ignore
  }
});

els.btnBrowseNuvio.addEventListener('click', async () => {
  if (!invoke) return;
  const picked = await invoke('pick_nuvio_exe');
  if (picked) {
    await companionApi('POST', '/api/v1/local/config', { nuvio_exe_path: picked });
    await refreshStatusAndConfig();
  }
});

els.toggleAutostart.addEventListener('change', async () => {
  if (!invoke) return;
  const next = els.toggleAutostart.checked;
  try {
    await invoke('set_autostart', { enabled: next });
    autostartEnabled = next;
  } catch {
    els.toggleAutostart.checked = !next;
  }
  syncAutostartReminder();
});

els.btnEnableAutostartNow?.addEventListener('click', async () => {
  if (!invoke) return;
  els.btnEnableAutostartNow.disabled = true;
  try {
    await invoke('set_autostart', { enabled: true });
    autostartEnabled = true;
    els.toggleAutostart.checked = true;
  } finally {
    els.btnEnableAutostartNow.disabled = false;
    syncAutostartReminder();
  }
});

els.toggleTunnel.addEventListener('change', async () => {
  const enabled = els.toggleTunnel.checked;
  els.toggleTunnel.disabled = true;
  try {
    await companionApi('POST', '/api/v1/local/config', { tunnel_enabled: enabled });
    await refreshStatusAndConfig();
  } finally {
    els.toggleTunnel.disabled = false;
  }
});

els.btnCopyTunnel.addEventListener('click', async () => {
  if (els.btnCopyTunnel.dataset.mode === 'retry') {
    els.btnCopyTunnel.disabled = true;
    try {
      await companionApi('POST', '/api/v1/tunnel', { enabled: true, retry: true });
      await refreshStatusAndConfig();
    } finally {
      els.btnCopyTunnel.disabled = false;
    }
    return;
  }
  const url = els.tunnelUrlText.textContent?.trim();
  if (!url || !url.startsWith('http')) return;
  try {
    await navigator.clipboard.writeText(url);
    els.btnCopyTunnel.textContent = t().copiedBtn;
    setTimeout(() => {
      if (els.btnCopyTunnel.dataset.mode === 'copy') {
        els.btnCopyTunnel.textContent = t().copyUrlBtn;
      }
    }, 1800);
  } catch {
    // ignore
  }
});

els.btnTunnelModeQuick?.addEventListener('click', async () => {
  selectedTunnelMode = 'quick';
  if (els.btnTunnelModeNamed) els.btnTunnelModeNamed.dataset.dirty = '';
  namedTunnelFeedbackState = null;
  syncNamedTunnelFormUi();
  if (lastConfig?.tunnel_mode === 'named') {
    try {
      const res = await companionApi('POST', '/api/v1/local/config', { tunnel_mode: 'quick' });
      if (res?.error) {
        namedTunnelFeedbackState = { kind: 'error', key: 'namedSaveError' };
      } else {
        namedTunnelFeedbackState = { kind: 'ok', key: 'namedSwitchedQuickOk' };
        await refreshStatusAndConfig();
      }
    } catch {
      namedTunnelFeedbackState = { kind: 'error', key: 'namedSaveError' };
    }
    syncNamedTunnelFormUi();
  }
});

els.btnTunnelModeNamed?.addEventListener('click', () => {
  selectedTunnelMode = 'named';
  els.btnTunnelModeNamed.dataset.dirty = '1';
  namedTunnelFeedbackState = null;
  syncNamedTunnelFormUi();
});

els.inputTunnelHostname?.addEventListener('input', () => {
  els.inputTunnelHostname.dataset.dirty = '1';
  namedTunnelFeedbackState = null;
  syncNamedTunnelFormUi();
});

els.inputTunnelToken?.addEventListener('input', () => {
  namedTunnelFeedbackState = null;
  syncNamedTunnelFormUi();
});

els.btnToggleTokenVis?.addEventListener('click', () => {
  if (!els.inputTunnelToken || !els.inputTunnelToken.value.trim()) return;
  els.inputTunnelToken.type = els.inputTunnelToken.type === 'password' ? 'text' : 'password';
  syncNamedTunnelFormUi();
});

els.btnSaveNamedTunnel?.addEventListener('click', async () => {
  const hostname = els.inputTunnelHostname?.value.trim() || '';
  const token = els.inputTunnelToken?.value.trim() || '';
  if (!hostname || (!token && !hasSavedTunnelToken)) {
    namedTunnelFeedbackState = { kind: 'error', key: 'namedInvalidInput' };
    syncNamedTunnelFormUi();
    return;
  }
  els.btnSaveNamedTunnel.disabled = true;
  try {
    const payload = {
      tunnel_mode: 'named',
      tunnel_hostname: hostname,
      ...(token ? { tunnel_token: token } : {}),
    };
    const res = await companionApi('POST', '/api/v1/local/config', payload);
    if (res?.error) {
      namedTunnelFeedbackState = { kind: 'error', key: 'namedInvalidInput' };
    } else {
      if (els.inputTunnelToken) {
        els.inputTunnelToken.value = '';
        els.inputTunnelToken.type = 'password';
      }
      if (els.inputTunnelHostname) els.inputTunnelHostname.dataset.dirty = '';
      if (els.btnTunnelModeNamed) els.btnTunnelModeNamed.dataset.dirty = '';
      namedTunnelFeedbackState = { kind: 'ok', key: 'namedSavedOk' };
      await refreshStatusAndConfig();
    }
  } catch {
    namedTunnelFeedbackState = { kind: 'error', key: 'namedSaveError' };
  } finally {
    els.btnSaveNamedTunnel.disabled = false;
    syncNamedTunnelFormUi();
  }
});

els.btnClearNamedTunnel?.addEventListener('click', async () => {
  els.btnClearNamedTunnel.disabled = true;
  try {
    const res = await companionApi('POST', '/api/v1/local/config', {
      tunnel_mode: 'quick',
      tunnel_hostname: null,
      tunnel_token: null,
    });
    if (res?.error) {
      namedTunnelFeedbackState = { kind: 'error', key: 'namedSaveError' };
    } else {
      selectedTunnelMode = 'quick';
      if (els.inputTunnelHostname) {
        els.inputTunnelHostname.value = '';
        els.inputTunnelHostname.dataset.dirty = '';
      }
      if (els.inputTunnelToken) {
        els.inputTunnelToken.value = '';
        els.inputTunnelToken.type = 'password';
      }
      if (els.btnTunnelModeNamed) els.btnTunnelModeNamed.dataset.dirty = '';
      namedTunnelFeedbackState = { kind: 'ok', key: 'namedClearedOk' };
      await refreshStatusAndConfig();
    }
  } catch {
    namedTunnelFeedbackState = { kind: 'error', key: 'namedSaveError' };
  } finally {
    els.btnClearNamedTunnel.disabled = false;
    syncNamedTunnelFormUi();
  }
});

els.inputAutoSyncUrl?.addEventListener('input', () => {
  els.inputAutoSyncUrl.dataset.dirty = '1';
  autoSyncFeedbackState = null;
  syncAutoSyncFormUi();
});

els.inputAutoSyncSecret?.addEventListener('input', () => {
  autoSyncFeedbackState = null;
  syncAutoSyncFormUi();
});

els.btnToggleAutoSyncSecretVis?.addEventListener('click', () => {
  if (!els.inputAutoSyncSecret || !els.inputAutoSyncSecret.value.trim()) return;
  els.inputAutoSyncSecret.type = els.inputAutoSyncSecret.type === 'password' ? 'text' : 'password';
  syncAutoSyncFormUi();
});

els.btnSaveAutoSync?.addEventListener('click', async () => {
  const workerUrl = els.inputAutoSyncUrl?.value.trim() || '';
  const writeSecret = els.inputAutoSyncSecret?.value.trim() || '';
  if (!workerUrl) {
    autoSyncFeedbackState = { kind: 'error', key: 'autoSyncErrInvalidUrl' };
    syncAutoSyncFormUi();
    return;
  }
  autoSyncBusy = true;
  autoSyncFeedbackState = null;
  syncAutoSyncFormUi();
  try {
    const payload = {
      auto_sync_worker_url: workerUrl,
      ...(writeSecret ? { auto_sync_write_secret: writeSecret } : {}),
    };
    const res = await companionApi('POST', '/api/v1/local/config', payload);
    if (res?.error) {
      autoSyncFeedbackState = { kind: 'error', key: autoSyncErrorKey(res.error) };
    } else {
      if (els.inputAutoSyncSecret) {
        els.inputAutoSyncSecret.value = '';
        els.inputAutoSyncSecret.type = 'password';
      }
      if (els.inputAutoSyncUrl) els.inputAutoSyncUrl.dataset.dirty = '';
      autoSyncFeedbackState = { kind: 'ok', key: 'autoSyncSavedOk' };
      await refreshStatusAndConfig();
    }
  } catch (err) {
    const parsed = parseCompanionApiError(err);
    autoSyncFeedbackState = {
      kind: 'error',
      key: parsed?.error ? autoSyncErrorKey(parsed.error) : 'autoSyncErrOffline',
    };
  } finally {
    autoSyncBusy = false;
    syncAutoSyncFormUi();
  }
});

els.btnSyncNowAutoSync?.addEventListener('click', async () => {
  autoSyncBusy = true;
  autoSyncFeedbackState = null;
  syncAutoSyncFormUi();
  try {
    const res = await companionApi('POST', '/api/v1/auto-sync/sync', {});
    if (!res?.ok) {
      autoSyncFeedbackState = { kind: 'error', key: autoSyncErrorKey(res?.error) };
    }
    await refreshStatusAndConfig();
  } catch (err) {
    const parsed = parseCompanionApiError(err);
    autoSyncFeedbackState = {
      kind: 'error',
      key: parsed?.error ? autoSyncErrorKey(parsed.error) : 'autoSyncErrOffline',
    };
  } finally {
    autoSyncBusy = false;
    syncAutoSyncFormUi();
  }
});

els.btnClearAutoSync?.addEventListener('click', async () => {
  autoSyncBusy = true;
  autoSyncFeedbackState = null;
  syncAutoSyncFormUi();
  try {
    const res = await companionApi('POST', '/api/v1/local/config', {
      auto_sync_clear: true,
    });
    if (res?.error) {
      autoSyncFeedbackState = { kind: 'error', key: 'autoSyncErrHttp' };
    } else {
      if (els.inputAutoSyncUrl) {
        els.inputAutoSyncUrl.value = '';
        els.inputAutoSyncUrl.dataset.dirty = '';
      }
      if (els.inputAutoSyncSecret) {
        els.inputAutoSyncSecret.value = '';
        els.inputAutoSyncSecret.type = 'password';
      }
      autoSyncFeedbackState = { kind: 'ok', key: 'autoSyncClearedOk' };
      await refreshStatusAndConfig();
    }
  } catch {
    autoSyncFeedbackState = { kind: 'error', key: 'autoSyncErrOffline' };
  } finally {
    autoSyncBusy = false;
    syncAutoSyncFormUi();
  }
});

els.btnRestartHeader.addEventListener('click', async () => {
  if (!invoke) return;
  els.headerStatusLabel.textContent = t().headerRestarting;
  await invoke('restart_companion');
  setTimeout(() => {
    void refreshStatusAndConfig();
    void refreshPairInfo(false);
  }, 1500);
});

els.btnHideTray.addEventListener('click', async () => {
  if (invoke) await invoke('hide_to_tray');
});

function formatBytesLocalized(bytes) {
  const safe = Math.max(0, Number(bytes) || 0);
  const locale = t().locale;
  if (safe >= 1024 * 1024) {
    return `${(safe / (1024 * 1024)).toLocaleString(locale, {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    })} MB`;
  }
  return `${Math.round(safe / 1024).toLocaleString(locale)} KB`;
}

function shouldShowAutoUpdatePrompt(version) {
  return dismissedVersionThisSession !== version;
}

function saveDismissedUpdate(version) {
  dismissedVersionThisSession = version;
}

function getLocalizedReleaseNotes(info) {
  if (!info) return [];
  const en = Array.isArray(info.notes_en) ? info.notes_en : [];
  const pt = Array.isArray(info.notes_pt_br) ? info.notes_pt_br : [];
  if (currentLang === 'pt-BR') {
    return pt.length > 0 ? pt : en;
  }
  return en.length > 0 ? en : pt;
}

function renderUpdateModal() {
  if (!els.updateModalBackdrop) return;
  const dict = t();
  if (updateState === 'hidden' || !updateInfo) {
    els.updateModalBackdrop.classList.add('hidden');
    return;
  }

  els.updateModalBackdrop.classList.remove('hidden');
  els.updateViewAvailable.classList.toggle('hidden', updateState !== 'available');
  els.updateViewProgress.classList.toggle(
    'hidden',
    updateState !== 'downloading' && updateState !== 'ready',
  );
  els.updateViewError.classList.toggle('hidden', updateState !== 'error');

  if (updateState === 'available') {
    els.updateModalTitle.textContent = dict.updateTitleAvailable;
    els.updateVersionBadge.textContent = `v${updateInfo.current_version} → v${updateInfo.latest_version}`;
    els.updateAvailableSubtitle.textContent = dict.updateSubtitleAvailable;
    els.updateNotesHeading.textContent = dict.updateNotesHeading(updateInfo.latest_version);
    const sizeLabel = updateInfo.asset_size > 0 ? ` • ${formatBytesLocalized(updateInfo.asset_size)}` : '';
    const pkgLabel = formatUpdatePackageBadge(updateInfo.asset_name);
    els.updatePkgBadge.textContent = `${pkgLabel}${sizeLabel}`;
    els.updatePreserveHint.textContent = dict.updatePreserveHint;
    els.btnUpdateLater.textContent = dict.updateLaterBtn;
    els.btnUpdateNow.textContent = dict.updateNowBtn;

    const notes = getLocalizedReleaseNotes(updateInfo);
    const displayNotes = notes.length > 0 ? notes : [dict.updateFallbackNote];
    els.updateNotesList.innerHTML = '';
    for (const item of displayNotes) {
      const li = document.createElement('li');
      li.textContent = `• ${item}`;
      els.updateNotesList.appendChild(li);
    }
  } else if (updateState === 'downloading' || updateState === 'ready') {
    const isReady = updateState === 'ready';
    const pkgLabel = formatUpdatePackageBadge(updateInfo.asset_name);
    els.updateModalTitle.textContent = isReady ? dict.updateTitleReady : dict.updateTitleDownloading;
    els.updateVersionBadge.textContent = `v${updateInfo.latest_version}`;
    els.updateAssetFileLabel.textContent = updateInfo.asset_name || 'Nuvio-DeskRemote-Companion';
    const pct = isReady ? 100 : updateProgress.percent;
    const total = updateProgress.total || updateInfo.asset_size || 0;
    const dl = isReady ? total : updateProgress.downloaded;
    els.updateProgressLabel.textContent =
      total > 0 ? `${pct}% • ${formatBytesLocalized(dl)} / ${formatBytesLocalized(total)}` : `${pct}%`;
    els.updateProgressBar.style.width = `${Math.max(isReady ? 100 : 2, pct)}%`;
    els.updateProgressStatus.textContent = isReady ? dict.updateReadySub : dict.updateDownloadingSub(pkgLabel);
    els.updateShaBadge.classList.toggle('hidden', !isReady || !updateShaVerified);
    els.btnUpdateCancel.textContent = dict.updateCancelBtn;
    els.btnUpdateInstall.textContent = dict.updateInstallBtn;
    els.btnUpdateInstall.classList.toggle('hidden', !isReady);
  } else if (updateState === 'error') {
    els.updateModalTitle.textContent = dict.updateTitleError;
    els.updateVersionBadge.textContent = 'GitHub API';
    els.updateErrorText.textContent =
      updateErrorKind === 'integrity' ? dict.updateErrorIntegrity : dict.updateErrorNetwork;
    els.btnUpdateCloseErr.textContent = dict.updateCloseBtn;
    els.btnUpdateRetry.textContent = dict.updateRetryBtn;
  }
}

async function checkForUpdates(manual = false) {
  if (!invoke || updateState === 'downloading') return;
  if (manual && els.headerVersionLabel) {
    els.headerVersionLabel.textContent = t().checkingUpdates;
  }
  try {
    const res = await invoke('check_github_update');
    if (res?.current_version) {
      installedVersion = res.current_version;
    }
    if (res?.update_available) {
      updateInfo = res;
      els.updateDot?.classList.remove('hidden');
      if (els.headerVersionLabel) {
        els.headerVersionLabel.textContent = `v${res.latest_version}`;
      }
      if (manual || shouldShowAutoUpdatePrompt(res.latest_version)) {
        updateState = 'available';
        renderUpdateModal();
        if (!manual) {
          void invoke('show_window_for_update').catch(() => {});
        }
      }
    } else if (manual && els.headerVersionLabel) {
      els.headerVersionLabel.textContent = t().upToDateToast(installedVersion);
      setTimeout(() => {
        if (els.headerVersionLabel && !updateInfo) {
          els.headerVersionLabel.textContent = `v${installedVersion}`;
        }
      }, 3000);
    } else if (els.headerVersionLabel) {
      els.headerVersionLabel.textContent = `v${installedVersion}`;
    }
  } catch {
    if (manual && els.headerVersionLabel) {
      els.headerVersionLabel.textContent = `v${installedVersion}`;
    }
  }
}

async function startUpdateDownload() {
  if (!invoke || !updateInfo) return;
  if (els.btnUpdateInstall) els.btnUpdateInstall.disabled = false;
  updateShaVerified = false;
  updateProgress = { downloaded: 0, total: updateInfo.asset_size || 0, percent: 0 };
  updateState = 'downloading';
  renderUpdateModal();

  try {
    const res = await invoke('download_github_update');
    updateShaVerified = Boolean(res?.sha256_verified);
    updateState = 'ready';
    renderUpdateModal();
  } catch (err) {
    const msg = String(err || '');
    if (msg.toLowerCase().includes('cancelled')) {
      updateState = 'available';
      renderUpdateModal();
      return;
    }
    updateErrorKind = msg.toLowerCase().includes('sha-256') ? 'integrity' : 'network';
    updateState = 'error';
    renderUpdateModal();
  }
}

async function initAppVersionAndAutoUpdate() {
  if (!invoke) return;
  try {
    const ver = await invoke('get_app_version');
    if (ver) {
      installedVersion = ver;
      if (els.headerVersionLabel) els.headerVersionLabel.textContent = `v${ver}`;
    }
  } catch {
    // keep default label
  }
  setTimeout(() => {
    void checkForUpdates(false);
  }, 2500);
  setInterval(() => {
    void checkForUpdates(false);
  }, UPDATE_CHECK_INTERVAL_MS);
}

els.btnCheckUpdate?.addEventListener('click', () => {
  if (updateInfo && updateState === 'hidden') {
    updateState = 'available';
    renderUpdateModal();
  } else {
    void checkForUpdates(true);
  }
});

els.btnUpdateLater?.addEventListener('click', () => {
  if (updateInfo?.latest_version) saveDismissedUpdate(updateInfo.latest_version);
  updateState = 'hidden';
  renderUpdateModal();
});

els.btnUpdateNow?.addEventListener('click', () => {
  void startUpdateDownload();
});

els.btnUpdateCancel?.addEventListener('click', async () => {
  if (updateState === 'downloading' && invoke) {
    try {
      await invoke('cancel_github_update');
    } catch {
      // ignore
    }
  } else {
    updateState = 'hidden';
    renderUpdateModal();
  }
});

els.btnUpdateInstall?.addEventListener('click', async () => {
  if (!invoke) return;
  els.btnUpdateInstall.disabled = true;
  try {
    await invoke('install_downloaded_update');
  } catch (err) {
    els.btnUpdateInstall.disabled = false;
    const msg = String(err || '').toLowerCase();
    if (msg.includes('cancelled') || msg.includes('elevation')) {
      return;
    }
    updateErrorKind = msg.includes('sha-256') ? 'integrity' : 'network';
    updateState = 'error';
    renderUpdateModal();
  }
});

els.btnUpdateCloseErr?.addEventListener('click', () => {
  updateState = 'hidden';
  renderUpdateModal();
});

els.btnUpdateRetry?.addEventListener('click', () => {
  void startUpdateDownload();
});

els.updateModalBackdrop?.addEventListener('click', (ev) => {
  if (ev.target !== els.updateModalBackdrop) return;
  if (updateState === 'available') {
    if (updateInfo?.latest_version) saveDismissedUpdate(updateInfo.latest_version);
    updateState = 'hidden';
    renderUpdateModal();
  } else if (updateState === 'error') {
    updateState = 'hidden';
    renderUpdateModal();
  }
});

if (listen) {
  void listen('focus-pairing', () => {
    void refreshPairInfo(true);
    els.pairingCard.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
  void listen('update-download-progress', (event) => {
    if (updateState !== 'downloading' || !event?.payload) return;
    updateProgress = {
      downloaded: Number(event.payload.downloaded || 0),
      total: Number(event.payload.total || 0),
      percent: Number(event.payload.percent || 0),
    };
    renderUpdateModal();
  });
}

applyStaticTranslations();
void initAutostartToggle();
void initAppVersionAndAutoUpdate();
void refreshStatusAndConfig();
void refreshPairInfo(false);

setInterval(() => {
  if (document.hidden) return;
  if (pinSecondsLeft > 0) {
    pinSecondsLeft -= 1;
    updateCountdownUi();
    if (pinSecondsLeft === 0) {
      void refreshPairInfo(true);
    }
  }
}, 1000);

setInterval(() => {
  if (document.hidden) return;
  void refreshStatusAndConfig();
  void refreshPairInfo(false);
}, 5000);

document.addEventListener('visibilitychange', () => {
  if (!document.hidden) {
    void refreshStatusAndConfig();
    void refreshPairInfo(false);
  }
});
