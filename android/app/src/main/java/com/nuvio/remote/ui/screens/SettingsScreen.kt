package com.nuvio.remote.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.ExpandMore
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.Wifi
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nuvio.remote.connection.ConnState
import com.nuvio.remote.connection.EndpointUrlResolver
import com.nuvio.remote.connection.NuvioBridgeStateHolder
import com.nuvio.remote.connection.NuvioBridgeStatus
import com.nuvio.remote.connection.NuvioWakeInfo
import com.nuvio.remote.connection.NuvioWakeOnLan
import com.nuvio.remote.connection.QrPairKind
import com.nuvio.remote.connection.QrPairParser
import com.nuvio.remote.connection.QrPairPayload
import com.nuvio.remote.connection.ScreenProfile
import com.nuvio.remote.data.AppPrefs
import com.nuvio.remote.discovery.PcService
import com.nuvio.remote.pairing.PairResult
import com.nuvio.remote.pairing.PairingManager
import com.nuvio.remote.pairing.SavedPcProfile
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioGlassSwitch
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.components.StatusLed
import com.nuvio.remote.ui.i18n.AppLanguage
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.ResolvedLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.AppColorTheme
import com.nuvio.remote.ui.theme.AppThemeMode
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.LocalReducedMotion
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioSemanticMotion
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioScrollFreeze
import com.nuvio.remote.ui.theme.nuvioScrollableContentPadding
import com.nuvio.remote.update.ManualUpdateCheckStatus
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

/**
 * Settings tab in 3 layers (DESIGN-SPEC §5.21.3):
 * - Layer 1: Unified PC Connection & Services (100% opaque, jargon-free).
 * - Layer 2: Daily Preferences (4 groups preserving 100% of settings).
 * - Layer 3: Collapsed "Advanced connection" drawer (IP, tunnel, manual QR/PIN, saved PCs, 2-tap unpair).
 */
@Suppress("LongMethod", "LongParameterList")
@Composable
fun SettingsScreen(
    pairing: PairingManager,
    bridge: NuvioBridgeStateHolder,
    wakeInfo: NuvioWakeInfo?,
    connState: ConnState,
    savedHost: String,
    tunnelUrl: String?,
    tunnelStatus: String = "off",
    tunnelError: String? = null,
    isTunnelActive: Boolean = false,
    onConnect: (host: String, port: Int) -> Unit,
    onDisconnect: () -> Unit = {},
    appLanguage: AppLanguage,
    onAppLanguageChange: (AppLanguage) -> Unit,
    appThemeMode: AppThemeMode = AppThemeMode.SYSTEM,
    onAppThemeModeChange: (AppThemeMode) -> Unit = {},
    appColorTheme: AppColorTheme = AppColorTheme.OBSIDIAN,
    onAppColorThemeChange: (AppColorTheme) -> Unit = {},
    hapticsEnabled: Boolean,
    onHapticsChange: (Boolean) -> Unit,
    trackpadLeftHanded: Boolean = false,
    onTrackpadLeftHandedChange: (Boolean) -> Unit = {},
    defaultProfile: ScreenProfile,
    onDefaultProfileChange: (ScreenProfile) -> Unit,
    discovered: PcService?,
    onRefreshDiscovery: () -> Unit,
    hiddenAppsSubTabs: Set<String> = emptySet(),
    onToggleAppsSubTab: (String, Boolean) -> Unit = { _, _ -> },
    installedVersion: String = "0.0.0",
    manualUpdateStatus: ManualUpdateCheckStatus = ManualUpdateCheckStatus.IDLE,
    onCheckForUpdates: () -> Unit = {},
    onOpenMultiPc: () -> Unit = {},
    onProfilesChanged: () -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val coroutineScope = rememberCoroutineScope()
    val lang = LocalAppLanguage.current
    var hostInput by remember(savedHost) { mutableStateOf(savedHost.ifBlank { PairingManager.DEFAULT_HOST }) }
    var isPaired by remember(pairing, connState) { mutableStateOf(pairing.isPaired()) }
    var showPinDialog by remember { mutableStateOf(false) }
    var qrScanTarget by remember { mutableStateOf<String?>(null) }
    var qrBridgePin by remember { mutableStateOf<String?>(null) }
    var qrPairStatus by remember { mutableStateOf<String?>(null) }
    var advancedExpanded by rememberSaveable { mutableStateOf(false) }
    var appearanceExpanded by rememberSaveable { mutableStateOf(false) }
    var callsExpanded by rememberSaveable { mutableStateOf(false) }
    var appsSubTabsExpanded by rememberSaveable { mutableStateOf(false) }
    var savedProfiles by remember(pairing, connState) { mutableStateOf(pairing.savedProfiles()) }
    var activeProfileId by remember(pairing, connState) { mutableStateOf(pairing.activeProfile()?.id) }
    val ctx = LocalContext.current
    val settingsPrefs = remember(ctx) { AppPrefs(ctx) }
    var pauseOnCall by remember { mutableStateOf(settingsPrefs.pauseOnCall) }
    var resumeAfterCall by remember { mutableStateOf(settingsPrefs.resumeAfterCall) }
    val activePcName = remember(savedProfiles, activeProfileId, discovered) {
        savedProfiles.firstOrNull { it.id == activeProfileId }?.name
            ?: discovered?.hostname
            ?: l10n(lang, "Windows Computer", "Computador Windows")
    }

    LazyColumn(
        modifier = modifier.fillMaxSize().nuvioScrollFreeze(),
        contentPadding = nuvioScrollableContentPadding(),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        // LAYER 1: Unified PC Connection & Services
        item {
            MyComputerCard(
                pcName = activePcName,
                connState = connState,
                isTunnelActive = isTunnelActive,
                isPaired = isPaired,
                wakeInfo = wakeInfo,
                discovered = discovered,
                savedProfileCount = savedProfiles.size,
                qrPairStatus = qrPairStatus,
                onUseDiscovered = { svc ->
                    hostInput = svc.ip
                    onConnect(svc.ip, svc.port)
                },
                onReconnect = {
                    val target = hostInput.trim().ifEmpty { savedHost }
                    if (target.isNotEmpty()) onConnect(target, 8787) else advancedExpanded = true
                },
                onOpenMultiPc = {
                    if (savedProfiles.isNotEmpty()) onOpenMultiPc() else advancedExpanded = true
                },
            )
        }

        item {
            ConnectionsOverviewCard(
                bridge = bridge,
                tunnelUrl = tunnelUrl,
                tunnelStatus = tunnelStatus,
                connState = connState,
                isTunnelActive = isTunnelActive,
                onLinkNuvio = { qrScanTarget = "bridge" },
                onOpenAdvanced = { advancedExpanded = true },
            )
        }

        // LAYER 2: Daily Preferences (4 groups)
        item {
            AppearanceAndControlsCard(
                expanded = appearanceExpanded,
                onToggle = { appearanceExpanded = !appearanceExpanded },
                appThemeMode = appThemeMode,
                onAppThemeModeChange = onAppThemeModeChange,
                appColorTheme = appColorTheme,
                onAppColorThemeChange = onAppColorThemeChange,
                hapticsEnabled = hapticsEnabled,
                onHapticsChange = onHapticsChange,
                trackpadLeftHanded = trackpadLeftHanded,
                onTrackpadLeftHandedChange = onTrackpadLeftHandedChange,
            )
        }

        item {
            CollapsibleSettingsSection(
                title = l10n("Phone calls", "Chamadas telefônicas"),
                summary = if (pauseOnCall) {
                    l10n("Auto-pause active", "Pausa automática ativa")
                } else {
                    l10n("Disabled", "Desativado")
                },
                expanded = callsExpanded,
                onToggle = { callsExpanded = !callsExpanded },
            ) {
                CallAutoPauseSettingsCard(
                    pauseOnCall = pauseOnCall,
                    resumeAfterCall = resumeAfterCall,
                    onPauseOnCallChange = { enabled ->
                        pauseOnCall = enabled
                        settingsPrefs.pauseOnCall = enabled
                    },
                    onResumeAfterCallChange = { enabled ->
                        resumeAfterCall = enabled
                        settingsPrefs.resumeAfterCall = enabled
                    },
                )
            }
        }

        item {
            CollapsibleSettingsSection(
                title = l10n("Apps sub-tabs", "Sub-abas da aba Apps"),
                summary = if (hiddenAppsSubTabs.isEmpty()) {
                    l10n("All sub-tabs visible", "Todas as sub-abas visíveis")
                } else {
                    l10n("${hiddenAppsSubTabs.size} hidden", "${hiddenAppsSubTabs.size} oculta(s)")
                },
                expanded = appsSubTabsExpanded,
                onToggle = { appsSubTabsExpanded = !appsSubTabsExpanded },
            ) {
                AppsSubTabsVisibilityCard(
                    hiddenSubTabs = hiddenAppsSubTabs,
                    hapticsEnabled = hapticsEnabled,
                    onToggleSubTab = onToggleAppsSubTab,
                )
            }
        }

        item {
            SystemAndUpdatesCard(
                appLanguage = appLanguage,
                onAppLanguageChange = onAppLanguageChange,
                hapticsEnabled = hapticsEnabled,
                defaultProfile = defaultProfile,
                onSelectProfile = onDefaultProfileChange,
                installedVersion = installedVersion,
                manualUpdateStatus = manualUpdateStatus,
                onCheckForUpdates = onCheckForUpdates,
            )
        }

        // LAYER 3: Collapsed Advanced Connection Drawer
        item {
            AdvancedConnectionDrawer(
                expanded = advancedExpanded,
                onToggle = { advancedExpanded = !advancedExpanded },
                hostInput = hostInput,
                onHostInputChange = { hostInput = it },
                isPaired = isPaired,
                bridge = bridge,
                externalBridgePin = qrBridgePin,
                onConsumeExternalBridgePin = { qrBridgePin = null },
                tunnelUrl = tunnelUrl,
                tunnelStatus = tunnelStatus,
                tunnelError = tunnelError,
                connState = connState,
                isTunnelActive = isTunnelActive,
                savedProfiles = savedProfiles,
                activeProfileId = activeProfileId,
                onConnectHost = {
                    val target = hostInput.trim()
                    if (target.isNotEmpty()) onConnect(target, 8787)
                },
                onRefreshDiscovery = onRefreshDiscovery,
                onConnectRemote = { url ->
                    onConnect(url, 443)
                },
                onOpenQrScanner = { qrScanTarget = "pc" },
                onOpenBridgeQrScanner = { qrScanTarget = "bridge" },
                onOpenPinDialog = { showPinDialog = true },
                onSelectProfile = { profile ->
                    val switched = pairing.switchActiveProfile(profile.id) ?: profile
                    savedProfiles = pairing.savedProfiles()
                    activeProfileId = switched.id
                    hostInput = switched.host
                    isPaired = pairing.isPaired()
                    onProfilesChanged()
                    onConnect(switched.host, switched.port)
                },
                onRenameProfile = { id, nextName ->
                    savedProfiles = pairing.renameProfile(id, nextName)
                    onProfilesChanged()
                },
                onRemoveProfile = { id ->
                    val removingActive = id == activeProfileId
                    savedProfiles = pairing.removeProfile(id)
                    activeProfileId = pairing.activeProfile()?.id
                    isPaired = pairing.isPaired()
                    onProfilesChanged()
                    if (removingActive) {
                        val next = pairing.activeProfile()
                        if (next != null) {
                            hostInput = next.host
                            onConnect(next.host, next.port)
                        } else {
                            onDisconnect()
                        }
                    }
                },
                onUnpair = {
                    val targetHost = hostInput.trim().ifEmpty { savedHost }
                    coroutineScope.launch {
                        withContext(Dispatchers.IO) {
                            if (targetHost.isNotEmpty()) {
                                pairing.revokeCurrentDevice(targetHost)
                            }
                        }
                        pairing.unpair()
                        savedProfiles = pairing.savedProfiles()
                        activeProfileId = pairing.activeProfile()?.id
                        isPaired = pairing.isPaired()
                        hostInput = pairing.savedHost.orEmpty()
                        onProfilesChanged()
                        val nextProfile = pairing.activeProfile()
                        if (nextProfile != null) {
                            onConnect(nextProfile.host, nextProfile.port)
                        } else {
                            onDisconnect()
                        }
                    }
                },
            )
        }
    }

    if (showPinDialog) {
        PairPinDialog(
            pairing = pairing,
            host = hostInput.trim().ifEmpty { PairingManager.DEFAULT_HOST },
            onDismiss = { showPinDialog = false },
            onPairedSuccess = {
                isPaired = true
                savedProfiles = pairing.savedProfiles()
                activeProfileId = pairing.activeProfile()?.id
                showPinDialog = false
                onProfilesChanged()
                onConnect(hostInput.trim().ifEmpty { PairingManager.DEFAULT_HOST }, 8787)
            },
        )
    }

    if (qrScanTarget != null) {
        val target = qrScanTarget
        QrScannerDialog(
            onScanned = { payload ->
                qrScanTarget = null
                handleQrPayload(
                    target = target,
                    payload = payload,
                    lang = lang,
                    pairing = pairing,
                    bridge = bridge,
                    scope = coroutineScope,
                    onHostResolved = { hostInput = it },
                    onStatus = { qrPairStatus = it },
                    onPaired = { host, port ->
                        isPaired = true
                        savedProfiles = pairing.savedProfiles()
                        activeProfileId = pairing.activeProfile()?.id
                        qrPairStatus = null
                        onProfilesChanged()
                        onConnect(host, port)
                    },
                    onBridgePin = { qrBridgePin = it },
                    onConnectOnly = onConnect,
                )
            },
            onManualFallback = {
                qrScanTarget = null
                if (target == "pc") showPinDialog = true else advancedExpanded = true
            },
            onDismiss = { qrScanTarget = null },
        )
    }
}

private fun formatPairFailureMessage(res: PairResult, host: String, lang: ResolvedLanguage): String = when (res) {
    is PairResult.WrongPin -> l10n(
        lang,
        "QR code expired or invalid. Generate a new code on the PC.",
        "Código QR expirado ou incorreto. Gere um novo código no PC.",
    )
    is PairResult.RateLimited -> l10n(
        lang,
        "Too many attempts. Wait ${res.retryAfterSeconds}s.",
        "Muitas tentativas. Aguarde ${res.retryAfterSeconds}s.",
    )
    PairResult.LanOnly -> l10n(
        lang,
        "Pairing is only allowed on local Wi-Fi.",
        "Pareamento permitido somente no Wi-Fi local.",
    )
    PairResult.NetworkError -> l10n(
        lang,
        "Could not reach $host on Wi-Fi.",
        "Não foi possível alcançar $host no Wi-Fi.",
    )
    is PairResult.Paired -> ""
}

@Suppress("LongParameterList")
private fun handleQrPayload(
    target: String?,
    payload: QrPairPayload,
    lang: ResolvedLanguage,
    pairing: PairingManager,
    bridge: NuvioBridgeStateHolder,
    scope: kotlinx.coroutines.CoroutineScope,
    onHostResolved: (String) -> Unit,
    onStatus: (String?) -> Unit,
    onPaired: (String, Int) -> Unit,
    onBridgePin: (String) -> Unit,
    onConnectOnly: (String, Int) -> Unit,
) {
    val scannedHost = payload.host?.trim().orEmpty()
    val scannedPin = payload.pin?.trim().orEmpty()
    val isBridge = payload.kind == QrPairKind.NUVIO_BRIDGE || (target == "bridge" && scannedHost.isEmpty())
    when {
        isBridge -> if (scannedPin.length == 6) {
            onBridgePin(scannedPin)
            bridge.pairWithPin(scannedPin)
        }
        scannedHost.isNotEmpty() && !QrPairParser.isSafeLanPairTarget(payload) -> {
            onStatus(
                l10n(
                    lang,
                    "Pairing is only allowed on local Wi-Fi.",
                    "Pareamento permitido somente no Wi-Fi local.",
                ),
            )
        }
        scannedHost.isNotEmpty() && scannedPin.length == 6 -> {
            onHostResolved(scannedHost)
            onStatus(l10n(lang, "Pairing with $scannedHost…", "Pareando com $scannedHost…"))
            scope.launch {
                val res = withContext(Dispatchers.IO) {
                    pairing.pair(scannedHost, payload.port ?: 8765, scannedPin)
                }
                if (res is PairResult.Paired) {
                    val wsPort = if (payload.port == null || payload.port == 8765) 8787 else payload.port
                    onPaired(scannedHost, wsPort)
                } else {
                    onStatus(formatPairFailureMessage(res, scannedHost, lang))
                }
            }
        }
        scannedHost.isNotEmpty() -> {
            onHostResolved(scannedHost)
            onConnectOnly(scannedHost, payload.port ?: 8787)
        }
        scannedPin.length == 6 -> {
            onBridgePin(scannedPin)
            bridge.pairWithPin(scannedPin)
        }
    }
}

@Suppress("LongParameterList")
@Composable
private fun MyComputerCard(
    pcName: String,
    connState: ConnState,
    isTunnelActive: Boolean,
    isPaired: Boolean,
    wakeInfo: NuvioWakeInfo?,
    discovered: PcService?,
    savedProfileCount: Int,
    qrPairStatus: String?,
    onUseDiscovered: (PcService) -> Unit,
    onReconnect: () -> Unit,
    onOpenMultiPc: () -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    val isOffline = connState is ConnState.Disconnected || connState is ConnState.Failed
    val connectedViaTunnel = isTunnelActive ||
        (connState is ConnState.Connected && EndpointUrlResolver.isRemoteTunnelHost(connState.host))
    val statusText = when (connState) {
        is ConnState.Connected -> if (connectedViaTunnel) {
            l10n(lang, "Connected away from home (4G/5G)", "Conectado fora de casa (4G/5G)")
        } else {
            l10n(lang, "Connected on home Wi-Fi", "Conectado no Wi-Fi de casa")
        }
        is ConnState.Connecting -> l10n(lang, "Connecting to PC…", "Conectando ao computador…")
        is ConnState.Failed,
        is ConnState.Disconnected,
        -> l10n(lang, "PC offline or asleep", "Computador desligado ou em suspensão")
    }
    val connectedHost = (connState as? ConnState.Connected)?.host.orEmpty()
    val discoveredToShow = discovered?.takeIf {
        EndpointUrlResolver.extractHostOnly(connectedHost) != it.ip
    }

    SettingsSectionCard(title = l10n("MY COMPUTER", "MEU COMPUTADOR")) {
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                NuvioText(
                    text = pcName,
                    style = NuvioTypography.CardTitle,
                    color = scheme.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                    modifier = Modifier.weight(1f).padding(end = 8.dp),
                )
                StatusLed(connState = connState)
            }
            NuvioText(
                text = statusText,
                style = NuvioTypography.BodyRegular,
                color = if (connState is ConnState.Connected) scheme.statusOnlineOnCell else scheme.textSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.Lock,
                    contentDescription = l10n("Pairing status", "Estado do pareamento"),
                    tint = if (isPaired) scheme.statusOnlineOnCell else scheme.textMuted,
                    modifier = Modifier.size(14.dp),
                )
                NuvioText(
                    text = if (isPaired) {
                        l10n("Phone authorized", "Celular autorizado")
                    } else {
                        l10n("Pairing pending (home Wi-Fi only)", "Pareamento pendente (somente Wi-Fi)")
                    },
                    style = NuvioTypography.KeyShortcutBadge,
                    color = scheme.textMuted,
                )
            }
        }

        if (!qrPairStatus.isNullOrBlank()) {
            NuvioText(
                text = qrPairStatus,
                style = NuvioTypography.KeyShortcutBadge,
                color = scheme.statusWarning,
            )
        }

        if (discoveredToShow != null) {
            DiscoveredLanBannerRow(discovered = discoveredToShow, onUseDiscovered = onUseDiscovered)
        }

        ConnectAndWakeSection(
            isOffline = isOffline,
            wakeInfo = wakeInfo,
            onConnect = onReconnect,
        )

        SettingsButton(
            label = if (savedProfileCount > 0) {
                l10n(
                    "Switch or connect another PC ($savedProfileCount saved)",
                    "Trocar ou conectar outro PC ($savedProfileCount salvos)",
                )
            } else {
                l10n("Connect another PC", "Conectar outro computador")
            },
            highlighted = false,
            onClick = onOpenMultiPc,
            modifier = Modifier.fillMaxWidth(),
        )
    }
}

@Composable
private fun DiscoveredLanBannerRow(discovered: PcService, onUseDiscovered: (PcService) -> Unit) {
    val scheme = LocalNuvioColors.current
    val shape = RoundedCornerShape(NuvioRadius.md)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 52.dp)
            .clip(shape)
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, shape)
            .padding(horizontal = 12.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            modifier = Modifier.weight(1f).padding(end = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NuvioIcon(
                imageVector = Icons.Rounded.Wifi,
                contentDescription = l10n("Computer on network", "Computador na rede"),
                tint = scheme.statusOnlineOnCell,
                modifier = Modifier.size(18.dp),
            )
            Column {
                NuvioText(
                    text = discovered.hostname,
                    style = NuvioTypography.KeyLabelCompact,
                    color = scheme.textPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                NuvioText(
                    text = discovered.ip,
                    style = NuvioTypography.TabularMeta,
                    color = scheme.textMuted,
                    maxLines = 1,
                )
            }
        }
        SettingsButton(
            label = l10n("Use", "Usar"),
            highlighted = false,
            fillWidth = false,
            onClick = { onUseDiscovered(discovered) },
        )
    }
}

@Composable
private fun ConnectionsOverviewCard(
    bridge: NuvioBridgeStateHolder,
    tunnelUrl: String?,
    tunnelStatus: String,
    connState: ConnState,
    isTunnelActive: Boolean,
    onLinkNuvio: () -> Unit,
    onOpenAdvanced: () -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    val bridgeStatus by bridge.status.collectAsState()
    val bridgeLinked = bridgeStatus == NuvioBridgeStatus.CONNECTED
    val (tunnelBadgeText, tunnelBadgeColor) = resolveTunnelBadge(
        isTunnelActive = isTunnelActive,
        connState = connState,
        hasTunnel = !tunnelUrl.isNullOrBlank(),
        tunnelStatus = tunnelStatus,
        scheme = scheme,
        lang = lang,
    )

    SettingsSectionCard(title = l10n("CONNECTIONS", "CONEXÕES")) {
        ConnectionSummaryRow(
            title = "Nuvio Player",
            subtitle = l10n("Posters, subtitles, and playback", "Pôster, legendas e controle"),
            badgeText = if (bridgeLinked) l10n("Synced", "Sincronizado") else l10n("Link", "Vincular"),
            badgeColor = if (bridgeLinked) scheme.statusOnlineOnCell else scheme.statusWarning,
            onClick = if (bridgeLinked) onOpenAdvanced else onLinkNuvio,
        )
        ConnectionSummaryRow(
            title = l10n("Away from home (4G/5G)", "Fora de casa (4G/5G)"),
            subtitle = l10n("Automatic Wi-Fi / mobile switching", "Troca automática Wi-Fi / 4G"),
            badgeText = tunnelBadgeText,
            badgeColor = tunnelBadgeColor,
            onClick = onOpenAdvanced,
        )
    }
}

private fun resolveTunnelBadge(
    isTunnelActive: Boolean,
    connState: ConnState,
    hasTunnel: Boolean,
    tunnelStatus: String,
    scheme: com.nuvio.remote.ui.theme.NuvioColorScheme,
    lang: ResolvedLanguage,
): Pair<String, Color> = when {
    isTunnelActive && connState is ConnState.Connected -> l10n(lang, "Active", "Ativo") to scheme.statusOnlineOnCell
    hasTunnel -> l10n(lang, "Automatic", "Automático") to scheme.statusOnlineOnCell
    tunnelStatus == "error" -> l10n(lang, "Error", "Erro") to scheme.statusErrorOnCell
    tunnelStatus == "downloading" || tunnelStatus == "starting" ->
        l10n(lang, "Starting", "Iniciando") to scheme.statusWarning
    else -> l10n(lang, "Off", "Desligado") to scheme.textMuted
}

@Composable
private fun ConnectionSummaryRow(
    title: String,
    subtitle: String,
    badgeText: String,
    badgeColor: Color,
    onClick: () -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val shape = RoundedCornerShape(NuvioRadius.md)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 52.dp)
            .clip(shape)
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, shape)
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
            NuvioText(
                text = title,
                style = NuvioTypography.KeyLabelPrimary,
                color = scheme.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            NuvioText(
                text = subtitle,
                style = NuvioTypography.KeyShortcutBadge,
                color = scheme.textMuted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        Box(
            modifier = Modifier
                .clip(RoundedCornerShape(NuvioRadius.xs))
                .background(scheme.contentCardSurface)
                .border(1.dp, badgeColor.copy(alpha = 0.40f), RoundedCornerShape(NuvioRadius.xs))
                .padding(horizontal = 9.dp, vertical = 4.dp),
        ) {
            NuvioText(
                text = badgeText,
                style = NuvioTypography.KeyShortcutBadge.copy(fontWeight = FontWeight.SemiBold),
                color = badgeColor,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

@Composable
private fun CollapsibleSettingsSection(
    title: String,
    summary: String,
    expanded: Boolean,
    onToggle: () -> Unit,
    content: @Composable () -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val reducedMotion = LocalReducedMotion.current
    val shape = RoundedCornerShape(NuvioRadius.lg)
    val chevronRotation by animateFloatAsState(
        targetValue = if (expanded) 180f else 0f,
        animationSpec = NuvioSemanticMotion.liquidSpringDefault(reducedMotion),
        label = "settingsSectionChevronRotation",
    )

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, shape)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .defaultMinSize(minHeight = 48.dp)
                .clickable {
                    if (hapticsEnabled) Haptics.tab(context)
                    onToggle()
                },
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                NuvioText(
                    text = title,
                    style = NuvioTypography.CardTitle,
                    color = scheme.textPrimary,
                )
                NuvioText(
                    text = summary,
                    style = NuvioTypography.KeyShortcutBadge,
                    color = scheme.textMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            NuvioIcon(
                imageVector = Icons.Rounded.ExpandMore,
                contentDescription = if (expanded) l10n("Collapse", "Recolher") else l10n("Expand", "Expandir"),
                tint = scheme.textSecondary,
                modifier = Modifier
                    .size(22.dp)
                    .graphicsLayer { rotationZ = chevronRotation },
            )
        }

        AnimatedVisibility(
            visible = expanded,
            enter = if (reducedMotion) {
                EnterTransition.None
            } else {
                expandVertically(
                    animationSpec = NuvioSemanticMotion.liquidSpringDefault(false),
                ) + fadeIn(tween(NuvioSemanticMotion.SPATIAL_CROSSFADE_DURATION_MS))
            },
            exit = if (reducedMotion) {
                ExitTransition.None
            } else {
                shrinkVertically(
                    animationSpec = NuvioSemanticMotion.liquidSpringDefault(false),
                ) + fadeOut(tween(NuvioSemanticMotion.PAD_RECEDE_DURATION_MS))
            },
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                content()
            }
        }
    }
}

@Suppress("LongParameterList")
@Composable
private fun AppearanceAndControlsCard(
    expanded: Boolean,
    onToggle: () -> Unit,
    appThemeMode: AppThemeMode,
    onAppThemeModeChange: (AppThemeMode) -> Unit,
    appColorTheme: AppColorTheme,
    onAppColorThemeChange: (AppColorTheme) -> Unit,
    hapticsEnabled: Boolean,
    onHapticsChange: (Boolean) -> Unit,
    trackpadLeftHanded: Boolean,
    onTrackpadLeftHandedChange: (Boolean) -> Unit,
) {
    val context = LocalContext.current
    val scheme = LocalNuvioColors.current
    val modeLabel = when (appThemeMode) {
        AppThemeMode.SYSTEM -> l10n("System", "Sistema")
        AppThemeMode.DARK -> l10n("Dark", "Escuro")
        AppThemeMode.LIGHT -> l10n("Light", "Claro")
    }

    CollapsibleSettingsSection(
        title = l10n("Appearance & controls", "Aparência e controles"),
        summary = "${colorThemeTitle(appColorTheme)} • $modeLabel",
        expanded = expanded,
        onToggle = onToggle,
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NuvioText(
                text = l10n("Appearance mode", "Modo de luz"),
                style = NuvioTypography.KeyShortcutBadge,
                color = scheme.textSecondary,
            )
            NuvioText(
                text = l10n("Active: ${colorThemeTitle(appColorTheme)}", "Ativo: ${colorThemeTitle(appColorTheme)}"),
                style = NuvioTypography.KeyShortcutBadge,
                color = scheme.textMuted,
            )
        }

        ThemeSelectorRow(
            selectedTheme = appThemeMode,
            hapticsEnabled = hapticsEnabled,
            onSelectTheme = onAppThemeModeChange,
        )

        NuvioText(
            text = l10n("Color theme", "Tema de cor"),
            style = NuvioTypography.KeyShortcutBadge,
            color = scheme.textSecondary,
        )

        ThemePaletteSwatchGrid(
            selectedTheme = appColorTheme,
            hapticsEnabled = hapticsEnabled,
            onSelectTheme = onAppColorThemeChange,
        )

        SettingsToggleCell(
            title = l10n("Haptic feedback", "Vibração tátil"),
            subtitle = "",
            checked = hapticsEnabled,
            onCheckedChange = { next ->
                if (next) Haptics.toggle(context)
                onHapticsChange(next)
            },
        )

        SettingsToggleCell(
            title = l10n("Left-handed trackpad", "Modo canhoto no Trackpad"),
            subtitle = l10n(
                "Moves the scroll rail to the left edge",
                "Move a faixa de rolagem para a borda esquerda",
            ),
            checked = trackpadLeftHanded,
            onCheckedChange = { next ->
                if (hapticsEnabled) Haptics.toggle(context)
                onTrackpadLeftHandedChange(next)
            },
        )
    }
}

@Composable
private fun SettingsToggleCell(title: String, subtitle: String, checked: Boolean, onCheckedChange: (Boolean) -> Unit) {
    val scheme = LocalNuvioColors.current
    val shape = RoundedCornerShape(NuvioRadius.md)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 52.dp)
            .clip(shape)
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, shape)
            .clickable { onCheckedChange(!checked) }
            .padding(horizontal = 12.dp, vertical = 6.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
            NuvioText(
                text = title,
                style = NuvioTypography.KeyLabelPrimary,
                color = scheme.textPrimary,
            )
            if (subtitle.isNotEmpty()) {
                NuvioText(
                    text = subtitle,
                    style = NuvioTypography.KeyShortcutBadge,
                    color = scheme.textMuted,
                )
            }
        }
        NuvioGlassSwitch(
            checked = checked,
            onCheckedChange = onCheckedChange,
        )
    }
}

@Composable
private fun SystemAndUpdatesCard(
    appLanguage: AppLanguage,
    onAppLanguageChange: (AppLanguage) -> Unit,
    hapticsEnabled: Boolean,
    defaultProfile: ScreenProfile,
    onSelectProfile: (ScreenProfile) -> Unit,
    installedVersion: String,
    manualUpdateStatus: ManualUpdateCheckStatus,
    onCheckForUpdates: () -> Unit,
) {
    val context = LocalContext.current
    val scheme = LocalNuvioColors.current

    SettingsSectionCard(title = l10n("SYSTEM, LANGUAGE & UPDATES", "SISTEMA, IDIOMA E ATUALIZAÇÕES")) {
        NuvioText(
            text = l10n("App language", "Idioma do aplicativo"),
            style = NuvioTypography.KeyShortcutBadge,
            color = scheme.textSecondary,
        )

        LanguageSelectorRow(
            selectedLanguage = appLanguage,
            hapticsEnabled = hapticsEnabled,
            onSelectLanguage = onAppLanguageChange,
        )

        NuvioText(
            text = l10n("Default screen share quality:", "Qualidade padrão do espelhamento de tela:"),
            style = NuvioTypography.KeyShortcutBadge,
            color = scheme.textSecondary,
        )

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp),
            contentAlignment = Alignment.Center,
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(38.dp)
                    .clip(RoundedCornerShape(NuvioRadius.md))
                    .background(scheme.contentCellSurface)
                    .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.md)),
            )
            Row(
                modifier = Modifier.fillMaxSize(),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                ScreenProfile.entries.forEach { profile ->
                    val selected = profile == defaultProfile
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .fillMaxHeight()
                            .clickable(
                                interactionSource = remember { MutableInteractionSource() },
                                indication = null,
                            ) {
                                if (hapticsEnabled) Haptics.tab(context)
                                onSelectProfile(profile)
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        if (selected) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 3.dp)
                                    .height(32.dp)
                                    .clip(RoundedCornerShape(NuvioRadius.sm))
                                    .background(
                                        Brush.verticalGradient(
                                            listOf(scheme.ctaBgTop, scheme.ctaBgBottom),
                                        ),
                                    )
                                    .border(1.dp, scheme.ctaBorder, RoundedCornerShape(NuvioRadius.sm)),
                            )
                        }
                        NuvioText(
                            text = profile.shortLabel,
                            style = NuvioTypography.TabularMeta.copy(fontSize = 11.sp),
                            color = if (selected) scheme.ctaFg else scheme.textSecondary,
                            maxLines = 1,
                            softWrap = false,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }

        SettingsButton(
            label = if (manualUpdateStatus == ManualUpdateCheckStatus.CHECKING) {
                l10n("Checking for updates…", "Verificando atualizações…")
            } else {
                l10n("Check for updates (v$installedVersion)", "Verificar atualizações (v$installedVersion)")
            },
            highlighted = false,
            enabled = manualUpdateStatus != ManualUpdateCheckStatus.CHECKING,
            onClick = onCheckForUpdates,
            modifier = Modifier.fillMaxWidth(),
        )

        if (manualUpdateStatus == ManualUpdateCheckStatus.UP_TO_DATE) {
            NuvioText(
                text = l10n(
                    "You are on the latest version (v$installedVersion).",
                    "Você já está na versão mais recente (v$installedVersion).",
                ),
                style = NuvioTypography.KeyShortcutBadge,
                color = scheme.statusOnlineOnCell,
            )
        } else if (manualUpdateStatus == ManualUpdateCheckStatus.FAILED) {
            NuvioText(
                text = l10n(
                    "Could not reach GitHub Releases. Check your internet connection.",
                    "Não foi possível consultar o GitHub Releases. Verifique sua conexão.",
                ),
                style = NuvioTypography.KeyShortcutBadge,
                color = scheme.statusWarning,
            )
        }
    }
}

@Suppress("LongMethod", "LongParameterList")
@Composable
private fun AdvancedConnectionDrawer(
    expanded: Boolean,
    onToggle: () -> Unit,
    hostInput: String,
    onHostInputChange: (String) -> Unit,
    isPaired: Boolean,
    bridge: NuvioBridgeStateHolder,
    externalBridgePin: String?,
    onConsumeExternalBridgePin: () -> Unit,
    tunnelUrl: String?,
    tunnelStatus: String,
    tunnelError: String?,
    connState: ConnState,
    isTunnelActive: Boolean,
    savedProfiles: List<SavedPcProfile>,
    activeProfileId: String?,
    onConnectHost: () -> Unit,
    onRefreshDiscovery: () -> Unit,
    onConnectRemote: (String) -> Unit,
    onOpenQrScanner: () -> Unit,
    onOpenBridgeQrScanner: () -> Unit,
    onOpenPinDialog: () -> Unit,
    onSelectProfile: (SavedPcProfile) -> Unit,
    onRenameProfile: (String, String) -> Unit,
    onRemoveProfile: (String) -> Unit,
    onUnpair: () -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val reducedMotion = LocalReducedMotion.current
    var confirmingUnpair by remember { mutableStateOf(false) }
    val shape = RoundedCornerShape(NuvioRadius.lg)
    val chevronRotation by animateFloatAsState(
        targetValue = if (expanded) 180f else 0f,
        animationSpec = NuvioSemanticMotion.liquidSpringDefault(reducedMotion),
        label = "advancedConnectionChevronRotation",
    )

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, shape)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .defaultMinSize(minHeight = 48.dp)
                .clickable {
                    if (hapticsEnabled) Haptics.tab(context)
                    onToggle()
                },
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Column(modifier = Modifier.weight(1f).padding(end = 8.dp)) {
                NuvioText(
                    text = l10n("Advanced connection", "Conexão avançada"),
                    style = NuvioTypography.CardTitle,
                    color = scheme.textPrimary,
                )
                NuvioText(
                    text = l10n(
                        "Manual IP, remote link, PIN, saved PCs, and unpair",
                        "IP manual, link remoto, PIN, PCs salvos e desparear",
                    ),
                    style = NuvioTypography.KeyShortcutBadge,
                    color = scheme.textMuted,
                )
            }
            NuvioIcon(
                imageVector = Icons.Rounded.ExpandMore,
                contentDescription = if (expanded) l10n("Collapse", "Recolher") else l10n("Expand", "Expandir"),
                tint = scheme.textSecondary,
                modifier = Modifier
                    .size(22.dp)
                    .graphicsLayer { rotationZ = chevronRotation },
            )
        }

        AnimatedVisibility(
            visible = expanded,
            enter = if (reducedMotion) {
                EnterTransition.None
            } else {
                expandVertically(
                    animationSpec = NuvioSemanticMotion.liquidSpringDefault(false),
                ) + fadeIn(tween(NuvioSemanticMotion.SPATIAL_CROSSFADE_DURATION_MS))
            },
            exit = if (reducedMotion) {
                ExitTransition.None
            } else {
                shrinkVertically(
                    animationSpec = NuvioSemanticMotion.liquidSpringDefault(false),
                ) + fadeOut(tween(NuvioSemanticMotion.PAD_RECEDE_DURATION_MS))
            },
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(14.dp)) {
                // Block 1: Local Wi-Fi address
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    NuvioText(
                        text = l10n("LOCAL ADDRESS (WI-FI)", "ENDEREÇO LOCAL (WI-FI)"),
                        style = NuvioTypography.SectionMicroTitle,
                        color = scheme.textMuted,
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        HostInputBox(
                            value = hostInput,
                            onValueChange = onHostInputChange,
                            placeholder = l10n("PC local Wi-Fi address", "Endereço do PC no Wi-Fi"),
                            modifier = Modifier.weight(1f),
                        )
                        Box(
                            modifier = Modifier
                                .size(48.dp)
                                .clickable {
                                    if (hostInput.isNotBlank()) {
                                        val mgr = context.getSystemService(Context.CLIPBOARD_SERVICE)
                                            as? ClipboardManager
                                        mgr?.setPrimaryClip(ClipData.newPlainText("Nuvio IP", hostInput))
                                        if (hapticsEnabled) Haptics.action(context)
                                    }
                                },
                            contentAlignment = Alignment.Center,
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(40.dp)
                                    .clip(RoundedCornerShape(NuvioRadius.md))
                                    .background(scheme.contentCellSurface)
                                    .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.md)),
                                contentAlignment = Alignment.Center,
                            ) {
                                NuvioIcon(
                                    imageVector = Icons.Rounded.ContentCopy,
                                    contentDescription = l10n("Copy IP", "Copiar IP"),
                                    tint = scheme.textSecondary,
                                    modifier = Modifier.size(18.dp),
                                )
                            }
                        }
                    }
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        SettingsButton(
                            label = l10n("Connect IP", "Conectar IP"),
                            highlighted = true,
                            onClick = onConnectHost,
                            modifier = Modifier.weight(1f),
                        )
                        SettingsButton(
                            label = l10n("Scan Wi-Fi", "Buscar Wi-Fi"),
                            highlighted = false,
                            onClick = onRefreshDiscovery,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }

                // Block 2: Remote Access (Tunnel)
                RemoteAccessSectionBody(
                    tunnelUrl = tunnelUrl,
                    tunnelStatus = tunnelStatus,
                    tunnelError = tunnelError,
                    connState = connState,
                    isTunnelActive = isTunnelActive,
                    onConnectRemote = onConnectRemote,
                )

                // Block 3: Manual Pairing (QR / PIN + Nuvio Bridge)
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    NuvioText(
                        text = l10n("MANUAL PAIRING (QR OR PIN)", "PAREAMENTO MANUAL (QR OU PIN)"),
                        style = NuvioTypography.SectionMicroTitle,
                        color = scheme.textMuted,
                    )
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        SettingsButton(
                            label = l10n("Scan QR", "Escanear QR"),
                            highlighted = false,
                            onClick = onOpenQrScanner,
                            modifier = Modifier.weight(1f),
                        )
                        SettingsButton(
                            label = l10n("Enter 6-digit PIN", "Digitar código PIN"),
                            highlighted = false,
                            onClick = onOpenPinDialog,
                            modifier = Modifier.weight(1.2f),
                        )
                    }
                    NuvioBridgePairingBody(
                        bridge = bridge,
                        externalPin = externalBridgePin,
                        onConsumeExternalPin = onConsumeExternalBridgePin,
                        onOpenQrScanner = onOpenBridgeQrScanner,
                    )
                }

                // Block 4: Saved PCs
                if (savedProfiles.isNotEmpty()) {
                    SavedPcsSettingsCard(
                        profiles = savedProfiles,
                        activeProfileId = activeProfileId,
                        onSelectProfile = onSelectProfile,
                        onRenameProfile = onRenameProfile,
                        onRemoveProfile = onRemoveProfile,
                    )
                }

                // Block 5: 2-tap Unpair action
                if (isPaired) {
                    DangerSettingsButton(
                        label = if (confirmingUnpair) {
                            l10n("Tap again to unpair", "Toque novamente para remover")
                        } else {
                            l10n("Unpair this phone", "Remover pareamento deste celular")
                        },
                        onClick = {
                            if (confirmingUnpair) {
                                confirmingUnpair = false
                                onUnpair()
                            } else {
                                confirmingUnpair = true
                            }
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun DangerSettingsButton(label: String, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val shape = RoundedCornerShape(NuvioRadius.md)
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 48.dp)
            .clickable(onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(42.dp)
                .clip(shape)
                .background(scheme.statusError.copy(alpha = 0.12f))
                .border(1.dp, scheme.statusError.copy(alpha = 0.45f), shape)
                .padding(horizontal = 14.dp),
            contentAlignment = Alignment.Center,
        ) {
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelCompact.copy(fontWeight = FontWeight.SemiBold),
                color = scheme.statusErrorOnCell,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun ConnectAndWakeSection(isOffline: Boolean, wakeInfo: NuvioWakeInfo?, onConnect: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    val scope = rememberCoroutineScope()
    var wakeFeedback by remember { mutableStateOf<String?>(null) }
    var wakeSuccess by remember { mutableStateOf(false) }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        SettingsButton(
            label = if (isOffline) l10n("Reconnect", "Reconectar") else l10n("Reconnect", "Reconectar"),
            highlighted = !isOffline,
            onClick = onConnect,
            modifier = Modifier.weight(1f),
        )
        SettingsButton(
            label = l10n("Wake PC", "Acordar PC"),
            highlighted = isOffline,
            onClick = {
                if (wakeInfo == null || wakeInfo.macs.isEmpty()) {
                    wakeSuccess = false
                    wakeFeedback = l10n(
                        lang,
                        "Connect to Nuvio at least once to save your PC MAC address.",
                        "Conecte ao Nuvio pelo menos uma vez para salvar o endereço MAC do PC.",
                    )
                } else {
                    wakeSuccess = false
                    wakeFeedback = l10n(
                        lang,
                        "Sending Wake-on-LAN packet over Wi-Fi…",
                        "Enviando pacote Wake-on-LAN na rede Wi-Fi…",
                    )
                    scope.launch {
                        val sent = NuvioWakeOnLan.sendWake(wakeInfo)
                        wakeSuccess = sent
                        wakeFeedback = if (sent) {
                            l10n(
                                lang,
                                "Magic packet sent to PC (${wakeInfo.macs.size} adapter).",
                                "Pacote mágico enviado ao PC (${wakeInfo.macs.size} adaptador).",
                            )
                        } else {
                            l10n(
                                lang,
                                "Failed to send Wake-on-LAN. Check that you are on local Wi-Fi.",
                                "Falha ao enviar Wake-on-LAN. Confira se está no Wi-Fi de casa.",
                            )
                        }
                    }
                }
            },
            modifier = Modifier.weight(1f),
        )
    }

    wakeFeedback?.let { msg ->
        NuvioText(
            text = msg,
            style = NuvioTypography.KeyShortcutBadge,
            color = if (wakeSuccess) scheme.statusOnlineOnCell else scheme.statusWarning,
        )
    }
}

@Composable
private fun NuvioBridgePairingBody(
    bridge: NuvioBridgeStateHolder,
    externalPin: String?,
    onConsumeExternalPin: () -> Unit,
    onOpenQrScanner: () -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val bridgeStatus by bridge.status.collectAsState()
    val pairFeedback by bridge.pairFeedback.collectAsState()
    var pinInput by remember { mutableStateOf("") }
    var showPinBox by remember { mutableStateOf(false) }
    val linked = bridgeStatus == NuvioBridgeStatus.CONNECTED

    if (!externalPin.isNullOrBlank()) {
        pinInput = externalPin.filter(Char::isDigit).take(6)
        showPinBox = true
        onConsumeExternalPin()
    }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        if (!linked || showPinBox) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .defaultMinSize(minHeight = 48.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(40.dp)
                            .clip(RoundedCornerShape(NuvioRadius.md))
                            .background(scheme.contentCellSurface)
                            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.md))
                            .padding(horizontal = 12.dp),
                        contentAlignment = Alignment.Center,
                    ) {
                        if (pinInput.isEmpty()) {
                            NuvioText(
                                text = "000 000",
                                style = NuvioTypography.TabularMeta,
                                color = scheme.textMuted,
                            )
                        }
                        BasicTextField(
                            value = pinInput,
                            onValueChange = { raw -> pinInput = raw.filter(Char::isDigit).take(6) },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                            cursorBrush = SolidColor(scheme.textPrimary),
                            textStyle = NuvioTypography.KeyLabelPrimary.copy(
                                color = scheme.textPrimary,
                                textAlign = TextAlign.Center,
                                letterSpacing = 2.sp,
                                fontFeatureSettings = "tnum",
                            ),
                            modifier = Modifier.fillMaxWidth(),
                        )
                    }
                }
                SettingsButton(
                    label = "QR",
                    highlighted = false,
                    fillWidth = false,
                    onClick = onOpenQrScanner,
                )
                SettingsButton(
                    label = l10n("Link", "Vincular"),
                    highlighted = true,
                    enabled = pinInput.length == 6,
                    fillWidth = false,
                    onClick = {
                        bridge.pairWithPin(pinInput)
                        pinInput = ""
                        showPinBox = false
                    },
                )
            }
        } else {
            SettingsButton(
                label = l10n("Resync Nuvio Player code", "Ressincronizar código do Nuvio Player"),
                highlighted = false,
                onClick = { showPinBox = true },
                modifier = Modifier.fillMaxWidth(),
            )
        }

        pairFeedback?.let { fb ->
            NuvioText(
                text = fb.message,
                style = NuvioTypography.KeyShortcutBadge,
                color = if (fb.ok) scheme.statusOnlineOnCell else scheme.statusErrorOnCell,
            )
        }
    }
}

@Composable
private fun RemoteAccessSectionBody(
    tunnelUrl: String?,
    tunnelStatus: String,
    tunnelError: String?,
    connState: ConnState,
    isTunnelActive: Boolean,
    onConnectRemote: (String) -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    var copiedNotice by remember(tunnelUrl) { mutableStateOf(false) }
    val hasTunnel = !tunnelUrl.isNullOrBlank()
    val visual = resolveRemoteAccessVisualState(
        scheme = scheme,
        hasTunnel = hasTunnel,
        tunnelStatus = tunnelStatus,
        tunnelError = tunnelError,
        connState = connState,
        isTunnelActive = isTunnelActive,
        copiedNotice = copiedNotice,
    )

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        NuvioText(
            text = l10n("REMOTE ACCESS (TUNNEL)", "ACESSO FORA DE CASA (TÚNEL)"),
            style = NuvioTypography.SectionMicroTitle,
            color = scheme.textMuted,
        )
        Row(
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(8.dp)
                    .clip(CircleShape)
                    .background(visual.dotColor),
            )
            NuvioText(
                text = visual.headline,
                style = NuvioTypography.KeyLabelCompact,
                color = visual.headlineColor,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        NuvioText(
            text = visual.detail,
            style = NuvioTypography.KeyShortcutBadge,
            color = visual.detailColor,
        )
        if (hasTunnel) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                SettingsButton(
                    label = visual.connectLabel,
                    highlighted = true,
                    onClick = {
                        if (hapticsEnabled) Haptics.action(context)
                        tunnelUrl?.let(onConnectRemote)
                    },
                    modifier = Modifier.weight(1.25f),
                )
                SettingsButton(
                    label = l10n("Copy link", "Copiar link"),
                    highlighted = false,
                    onClick = {
                        val mgr = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                        mgr?.setPrimaryClip(ClipData.newPlainText("Nuvio DeskRemote", tunnelUrl))
                        if (hapticsEnabled) Haptics.action(context)
                        copiedNotice = true
                    },
                    modifier = Modifier.weight(1f),
                )
            }
        }
    }
}

@Composable
private fun remoteAccessHeadline(hasTunnel: Boolean, tunnelStatus: String): String = when {
    hasTunnel -> l10n("Ready for mobile data (4G/5G)", "Pronto para usar no 4G/5G")
    tunnelStatus == "downloading" -> l10n(
        "Downloading remote tunnel module on PC…",
        "Baixando módulo de acesso remoto no computador…",
    )
    tunnelStatus == "starting" -> l10n(
        "Starting remote tunnel on PC…",
        "Iniciando túnel remoto no computador…",
    )
    tunnelStatus == "error" -> l10n(
        "Remote tunnel failed on PC",
        "Falha no túnel remoto do computador",
    )
    else -> l10n("Remote tunnel off or waiting for PC", "Aguardando endereço remoto do computador")
}

@Composable
private fun remoteAccessDetail(
    copiedNotice: Boolean,
    hasTunnel: Boolean,
    tunnelStatus: String,
    tunnelError: String?,
): String = when {
    copiedNotice -> l10n(
        "Remote URL copied to clipboard.",
        "Endereço remoto copiado para a área de transferência.",
    )
    hasTunnel -> l10n(
        "When leaving home Wi-Fi, the app keeps a secure connection through your PC's remote tunnel URL.",
        "Quando sair do Wi-Fi de casa, o aplicativo mantém a conexão segura pelo endereço remoto do computador.",
    )
    tunnelStatus == "error" && tunnelError == "download_failed" -> l10n(
        "The PC could not download cloudflared. Check internet on the PC and click Retry in the Companion.",
        "O computador não conseguiu baixar o cloudflared. Verifique a internet e clique em Tentar novamente.",
    )
    tunnelStatus == "error" -> l10n(
        "Could not start the remote tunnel on the PC. Open the Companion and click Retry.",
        "Não foi possível iniciar o túnel remoto no PC. Abra o Companion e clique em Tentar novamente.",
    )
    tunnelStatus == "downloading" || tunnelStatus == "starting" -> l10n(
        "Keep the Companion open while the remote address is being prepared.",
        "Aguarde alguns segundos enquanto o Companion prepara o endereço remoto.",
    )
    else -> l10n(
        "Optional: enable Remote Tunnel in the Companion on home Wi-Fi to sync access away.",
        "Opcional: ative o Acesso Remoto no Companion no Wi-Fi de casa para sincronizar.",
    )
}

private data class RemoteAccessVisualState(
    val dotColor: Color,
    val headlineColor: Color,
    val detailColor: Color,
    val headline: String,
    val detail: String,
    val connectLabel: String,
)

private fun resolveRemoteAccessDotColor(
    scheme: com.nuvio.remote.ui.theme.NuvioColorScheme,
    hasTunnel: Boolean,
    tunnelStatus: String,
    connState: ConnState,
    isTunnelActive: Boolean,
): Color = when {
    isTunnelActive && connState is ConnState.Connected -> scheme.statusOnlineOnCell
    isTunnelActive && connState is ConnState.Connecting -> scheme.statusWarning
    isTunnelActive && connState is ConnState.Failed -> scheme.statusErrorOnCell
    hasTunnel -> scheme.statusOnlineOnCell
    tunnelStatus == "error" -> scheme.statusErrorOnCell
    tunnelStatus == "downloading" || tunnelStatus == "starting" -> scheme.statusWarning
    else -> scheme.textMuted
}

@Composable
private fun resolveRemoteAccessVisualState(
    scheme: com.nuvio.remote.ui.theme.NuvioColorScheme,
    hasTunnel: Boolean,
    tunnelStatus: String,
    tunnelError: String?,
    connState: ConnState,
    isTunnelActive: Boolean,
    copiedNotice: Boolean,
): RemoteAccessVisualState {
    val dotColor = resolveRemoteAccessDotColor(scheme, hasTunnel, tunnelStatus, connState, isTunnelActive)
    val failed = isTunnelActive && connState is ConnState.Failed
    val connecting = isTunnelActive && connState is ConnState.Connecting
    val headline = when {
        isTunnelActive && connState is ConnState.Connected -> l10n(
            "Connected via remote tunnel",
            "Conectado fora de casa",
        )
        connecting -> l10n("Connecting via remote tunnel…", "Conectando fora de casa…")
        failed -> l10n("Remote connection failed", "Falha ao conectar fora de casa")
        else -> remoteAccessHeadline(hasTunnel, tunnelStatus)
    }
    val detail = if (failed) {
        l10n(
            "Could not reach your PC through the saved tunnel. Check if Remote Access is enabled on the PC.",
            "Não foi possível alcançar o PC pelo túnel salvo. Verifique se o Acesso Remoto está ativo no PC.",
        )
    } else {
        remoteAccessDetail(copiedNotice, hasTunnel, tunnelStatus, tunnelError)
    }
    val headlineColor = if (hasTunnel || tunnelStatus == "error" || failed) dotColor else scheme.textSecondary
    val detailColor = when {
        failed -> scheme.statusErrorOnCell
        copiedNotice -> scheme.statusOnlineOnCell
        else -> scheme.textMuted
    }
    val connectLabel = if (connecting) {
        l10n("Connecting…", "Conectando…")
    } else {
        l10n("Connect remote", "Conectar remoto")
    }
    return RemoteAccessVisualState(dotColor, headlineColor, detailColor, headline, detail, connectLabel)
}
