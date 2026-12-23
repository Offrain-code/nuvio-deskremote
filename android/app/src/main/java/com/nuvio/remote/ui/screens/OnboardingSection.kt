package com.nuvio.remote.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.DesktopWindows
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Tv
import androidx.compose.material.icons.rounded.Wifi
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nuvio.remote.connection.NuvioBridgeStateHolder
import com.nuvio.remote.connection.NuvioBridgeStatus
import com.nuvio.remote.connection.QrPairKind
import com.nuvio.remote.connection.QrPairParser
import com.nuvio.remote.connection.QrPairPayload
import com.nuvio.remote.discovery.PcService
import com.nuvio.remote.pairing.PairResult
import com.nuvio.remote.pairing.PairingManager
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.i18n.AppLanguage
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.ResolvedLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.LocalReducedMotion
import com.nuvio.remote.ui.theme.NuvioMotion
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioGlass
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

internal fun needsInitialOnboarding(pairing: PairingManager): Boolean =
    !pairing.isPaired() && pairing.savedProfiles().isEmpty()

/**
 * Validates external `nuviodesk://pair` deep links (LAN_ONLY check) without auto-pairing,
 * forwarding valid payloads to [DeepLinkPairConfirmDialog], and triggers onboarding when
 * the user unpairs their last saved PC.
 */
@Composable
internal fun DeepLinkPairEffect(
    pendingDeepLinkPair: QrPairPayload?,
    pairing: PairingManager,
    profilesRevision: Int,
    onRequireOnboarding: () -> Unit,
    onConsumeDeepLinkPair: () -> Unit,
    onRequestPairConfirm: (QrPairPayload) -> Unit,
) {
    LaunchedEffect(profilesRevision) {
        if (!pairing.isPaired() && pairing.savedProfiles().isEmpty()) {
            onRequireOnboarding()
        }
    }

    LaunchedEffect(pendingDeepLinkPair) {
        val payload = pendingDeepLinkPair ?: return@LaunchedEffect
        val host = payload.host?.trim().orEmpty()
        val pin = payload.pin?.trim().orEmpty()
        val isValid = host.isNotEmpty() && pin.length == 6 && QrPairParser.isSafeLanPairTarget(payload)
        onConsumeDeepLinkPair()
        if (isValid) {
            onRequestPairConfirm(payload)
        }
    }
}

/**
 * Liquid Glass confirmation modal shown before executing a `nuviodesk://pair` deep link.
 * Keeps target PC metadata inside an opaque inner block while applying glass only to the outer modal.
 */
@Suppress("LongMethod")
@Composable
internal fun DeepLinkPairConfirmDialog(
    payload: QrPairPayload?,
    pairing: PairingManager,
    onDismiss: () -> Unit,
    onPaired: (host: String, wsPort: Int) -> Unit,
) {
    val visible = payload != null
    val scheme = LocalNuvioColors.current
    val reducedMotion = LocalReducedMotion.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var isPairing by remember(payload) { mutableStateOf(false) }
    var hasError by remember(payload) { mutableStateOf(false) }

    BackHandler(enabled = visible) {
        if (!isPairing) {
            onDismiss()
        }
    }

    AnimatedVisibility(
        visible = visible,
        enter = NuvioMotion.morphEnter(reducedMotion),
        exit = NuvioMotion.morphExit(reducedMotion),
    ) {
        val activePayload = payload ?: return@AnimatedVisibility
        val host = activePayload.host?.trim().orEmpty()
        val pin = activePayload.pin?.trim().orEmpty()
        val pairPort = activePayload.port ?: 8765
        val pcName = activePayload.name?.trim().takeIf { !it.isNullOrBlank() }
            ?: l10n("Local PC", "PC na rede local")

        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(scheme.modalScrim)
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = { if (!isPairing) onDismiss() },
                )
                .padding(20.dp),
            contentAlignment = Alignment.Center,
        ) {
            Column(
                modifier = Modifier
                    .widthIn(max = 344.dp)
                    .fillMaxWidth()
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = {},
                    )
                    .nuvioGlass(
                        shape = RoundedCornerShape(NuvioRadius.xl),
                        variant = GlassVariant.REGULAR,
                        elevated = true,
                    )
                    .padding(16.dp),
                verticalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                NuvioText(
                    text = l10n("Pair with this PC?", "Parear com este PC?"),
                    style = NuvioTypography.ScreenTitle,
                    color = scheme.textPrimary,
                )
                NuvioText(
                    text = l10n(
                        "Confirm only if you opened this link from your own computer on this local network.",
                        "Confirme apenas se você abriu este link no seu computador nesta rede local.",
                    ),
                    style = NuvioTypography.KeyLabelCompact,
                    color = scheme.textSecondary,
                )
                DeepLinkPcSummaryBlock(pcName = pcName, endpoint = "$host:$pairPort")
                if (hasError) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .clip(RoundedCornerShape(NuvioRadius.md))
                            .background(scheme.contentCellSurface)
                            .border(1.dp, scheme.statusErrorOnCell, RoundedCornerShape(NuvioRadius.md))
                            .padding(horizontal = 12.dp, vertical = 10.dp),
                    ) {
                        NuvioText(
                            text = l10n(
                                "Could not pair. Check the PC and try again.",
                                "Não foi possível parear. Verifique o PC e tente novamente.",
                            ),
                            style = NuvioTypography.KeyLabelCompact,
                            color = scheme.statusErrorOnCell,
                        )
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .defaultMinSize(minHeight = 48.dp)
                            .clip(RoundedCornerShape(NuvioRadius.md))
                            .background(scheme.contentCellSurface)
                            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.md))
                            .clickable(enabled = !isPairing) {
                                if (hapticsEnabled) Haptics.action(context)
                                onDismiss()
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        NuvioText(
                            text = l10n("Cancel", "Cancelar"),
                            style = NuvioTypography.CardTitle,
                            color = if (isPairing) scheme.textMuted else scheme.textPrimary,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                    Box(
                        modifier = Modifier
                            .weight(1f)
                            .defaultMinSize(minHeight = 48.dp)
                            .clip(RoundedCornerShape(NuvioRadius.md))
                            .background(Brush.verticalGradient(listOf(scheme.ctaBgTop, scheme.ctaBgBottom)))
                            .border(1.dp, scheme.ctaBorder, RoundedCornerShape(NuvioRadius.md))
                            .clickable(enabled = !isPairing) {
                                if (hapticsEnabled) Haptics.action(context)
                                isPairing = true
                                hasError = false
                                scope.launch {
                                    val res = withContext(Dispatchers.IO) {
                                        pairing.pair(host, pairPort, pin)
                                    }
                                    if (res is PairResult.Paired) {
                                        val wsPort = if (pairPort == 8765) 8787 else pairPort
                                        isPairing = false
                                        onPaired(host, wsPort)
                                    } else {
                                        isPairing = false
                                        hasError = true
                                    }
                                }
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        NuvioText(
                            text = if (isPairing) {
                                l10n("Pairing…", "Pareando…")
                            } else {
                                l10n("Pair PC", "Parear PC")
                            },
                            style = NuvioTypography.CardTitle,
                            color = scheme.ctaFg,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun DeepLinkPcSummaryBlock(pcName: String, endpoint: String) {
    val scheme = LocalNuvioColors.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(NuvioRadius.md))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.md))
            .padding(12.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        NuvioIcon(
            imageVector = Icons.Rounded.DesktopWindows,
            contentDescription = null,
            tint = scheme.textSecondary,
            modifier = Modifier.size(20.dp),
        )
        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            NuvioText(
                text = pcName,
                style = NuvioTypography.CardTitle,
                color = scheme.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            NuvioText(
                text = endpoint,
                style = NuvioTypography.TabularMeta,
                color = scheme.textSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            NuvioText(
                text = l10n("Local network (LAN)", "Rede local (LAN)"),
                style = NuvioTypography.KeyShortcutBadge,
                color = scheme.textMuted,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

/**
 * Full-screen 2-step guided onboarding (DESIGN-SPEC §5.21.4):
 * - No bottom dock or tab top bar during first-run setup.
 * - Step 1: Connect to PC (auto Wi-Fi discovery, universal QR scanner, manual IP/PIN fallback).
 * - Step 2: Optional Nuvio Player bridge link (auto-skips if already synced, non-blocking "Do later").
 */
@Suppress("LongMethod")
@Composable
fun GuidedOnboardingScreen(
    pairing: PairingManager,
    bridge: NuvioBridgeStateHolder,
    discovered: PcService?,
    appLanguage: AppLanguage,
    onAppLanguageChange: (AppLanguage) -> Unit,
    onRefreshDiscovery: () -> Unit,
    onConnect: (host: String, port: Int) -> Unit,
    onProfilesChanged: () -> Unit,
    onFinished: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scope = rememberCoroutineScope()
    val lang = LocalAppLanguage.current
    val bridgeStatus by bridge.status.collectAsState()
    var step by rememberSaveable { mutableIntStateOf(if (pairing.isPaired()) 2 else 1) }
    var pairedPcLabel by rememberSaveable { mutableStateOf(pairing.activeProfile()?.name ?: "PC") }
    var hostInput by rememberSaveable { mutableStateOf(pairing.savedHost.orEmpty()) }
    var statusMessage by remember { mutableStateOf<String?>(null) }
    var showQrScanner by remember { mutableStateOf(false) }
    var showPinDialog by remember { mutableStateOf(false) }
    var showManualFallback by rememberSaveable { mutableStateOf(false) }
    var showBridgePinInput by rememberSaveable { mutableStateOf(false) }
    var bridgePin by remember { mutableStateOf("") }

    LaunchedEffect(step, bridgeStatus) {
        if (step == 2 && bridgeStatus == NuvioBridgeStatus.CONNECTED) {
            delay(700L)
            onFinished()
        }
    }

    Column(
        modifier = modifier
            .fillMaxSize()
            .windowInsetsPadding(WindowInsets.statusBars)
            .windowInsetsPadding(WindowInsets.navigationBars)
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 20.dp, vertical = 16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp),
    ) {
        OnboardingStepHeader(
            step = step,
            pairedPcLabel = pairedPcLabel,
            appLanguage = appLanguage,
            onAppLanguageChange = onAppLanguageChange,
        )

        if (step == 1) {
            OnboardingStepOneContent(
                discovered = discovered,
                hostInput = hostInput,
                statusMessage = statusMessage,
                showManualFallback = showManualFallback,
                onHostInputChange = { hostInput = it },
                onRefreshDiscovery = onRefreshDiscovery,
                onConnectDiscovered = { svc ->
                    hostInput = svc.ip
                    pairedPcLabel = svc.hostname
                    onConnect(svc.ip, svc.port)
                    showPinDialog = true
                },
                onOpenQrScanner = { showQrScanner = true },
                onToggleManualFallback = { showManualFallback = !showManualFallback },
                onOpenPinDialog = { showPinDialog = true },
            )
        } else {
            OnboardingStepTwoContent(
                bridgeLinked = bridgeStatus == NuvioBridgeStatus.CONNECTED,
                statusMessage = statusMessage,
                showBridgePinInput = showBridgePinInput,
                bridgePin = bridgePin,
                onBridgePinChange = { bridgePin = it.filter(Char::isDigit).take(6) },
                onOpenQrScanner = { showQrScanner = true },
                onToggleBridgePinInput = { showBridgePinInput = !showBridgePinInput },
                onSubmitBridgePin = {
                    if (bridgePin.length == 6) {
                        bridge.pairWithPin(bridgePin)
                        bridgePin = ""
                        showBridgePinInput = false
                    }
                },
                onFinish = onFinished,
            )
        }
    }

    if (showPinDialog) {
        val targetHost = hostInput.trim().ifEmpty { discovered?.ip ?: PairingManager.DEFAULT_HOST }
        PairPinDialog(
            pairing = pairing,
            host = targetHost,
            onDismiss = { showPinDialog = false },
            onPairedSuccess = {
                showPinDialog = false
                pairedPcLabel = pairing.activeProfile()?.name ?: discovered?.hostname ?: targetHost
                onProfilesChanged()
                onConnect(targetHost, 8787)
                statusMessage = null
                step = 2
            },
        )
    }

    if (showQrScanner) {
        QrScannerDialog(
            onScanned = { payload ->
                showQrScanner = false
                handleOnboardingQrPayload(
                    step = step,
                    payload = payload,
                    lang = lang,
                    pairing = pairing,
                    bridge = bridge,
                    scope = scope,
                    onHostResolved = { hostInput = it },
                    onStatus = { statusMessage = it },
                    onPcPaired = { host, port, label ->
                        pairedPcLabel = label
                        onProfilesChanged()
                        onConnect(host, port)
                        statusMessage = null
                        step = 2
                    },
                    onBridgePairedTriggered = {
                        statusMessage = l10n(
                            lang,
                            "Linking with Nuvio Player…",
                            "Vinculando com o Nuvio Player…",
                        )
                    },
                )
            },
            onManualFallback = {
                showQrScanner = false
                if (step == 1) showPinDialog = true else showBridgePinInput = true
            },
            onDismiss = { showQrScanner = false },
        )
    }
}

@Suppress("LongParameterList")
private fun handleOnboardingQrPayload(
    step: Int,
    payload: QrPairPayload,
    lang: ResolvedLanguage,
    pairing: PairingManager,
    bridge: NuvioBridgeStateHolder,
    scope: kotlinx.coroutines.CoroutineScope,
    onHostResolved: (String) -> Unit,
    onStatus: (String?) -> Unit,
    onPcPaired: (String, Int, String) -> Unit,
    onBridgePairedTriggered: () -> Unit,
) {
    val scannedHost = payload.host?.trim().orEmpty()
    val scannedPin = payload.pin?.trim().orEmpty()
    val isBridgePayload = payload.kind == QrPairKind.NUVIO_BRIDGE || (step == 2 && scannedHost.isEmpty())

    if (isBridgePayload && scannedPin.length == 6) {
        bridge.pairWithPin(scannedPin)
        onBridgePairedTriggered()
        return
    }

    if (scannedHost.isNotEmpty() && !QrPairParser.isSafeLanPairTarget(payload)) {
        onStatus(
            l10n(
                lang,
                "Pairing is only allowed on local Wi-Fi.",
                "Pareamento permitido somente no Wi-Fi local.",
            ),
        )
        return
    }

    if (scannedHost.isNotEmpty() && scannedPin.length == 6) {
        onHostResolved(scannedHost)
        onStatus(l10n(lang, "Pairing with $scannedHost…", "Pareando com $scannedHost…"))
        scope.launch {
            val res = withContext(Dispatchers.IO) {
                pairing.pair(scannedHost, payload.port ?: 8765, scannedPin)
            }
            if (res is PairResult.Paired) {
                val wsPort = if (payload.port == null || payload.port == 8765) 8787 else payload.port
                val label = pairing.activeProfile()?.name ?: payload.name ?: scannedHost
                onPcPaired(scannedHost, wsPort, label)
            } else {
                onStatus(formatOnboardingPairError(res, scannedHost, lang))
            }
        }
    } else if (scannedHost.isNotEmpty()) {
        onHostResolved(scannedHost)
        onStatus(
            l10n(
                lang,
                "PC address detected ($scannedHost). Enter the 6-digit PIN shown on your PC.",
                "Endereço do PC detectado ($scannedHost). Digite o PIN de 6 dígitos exibido no PC.",
            ),
        )
    }
}

private fun formatOnboardingPairError(res: PairResult, host: String, lang: ResolvedLanguage): String = when (res) {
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

@Composable
private fun OnboardingStepHeader(
    step: Int,
    pairedPcLabel: String,
    appLanguage: AppLanguage,
    onAppLanguageChange: (AppLanguage) -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val resolved = LocalAppLanguage.current
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                Box(
                    modifier = Modifier
                        .width(36.dp)
                        .height(5.dp)
                        .clip(CircleShape)
                        .background(scheme.textPrimary),
                )
                Box(
                    modifier = Modifier
                        .width(36.dp)
                        .height(5.dp)
                        .clip(CircleShape)
                        .background(if (step >= 2) scheme.textPrimary else scheme.contentBorder),
                )
            }
            NuvioText(
                text = l10n("Step $step of 2", "Passo $step de 2"),
                style = NuvioTypography.TabularMeta,
                color = scheme.textMuted,
            )
        }

        if (step == 1) {
            val isPt = appLanguage == AppLanguage.PORTUGUESE_BR ||
                (appLanguage == AppLanguage.SYSTEM && resolved == ResolvedLanguage.PT_BR)
            Box(
                modifier = Modifier
                    .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                    ) {
                        onAppLanguageChange(if (isPt) AppLanguage.ENGLISH else AppLanguage.PORTUGUESE_BR)
                    },
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    modifier = Modifier
                        .clip(RoundedCornerShape(NuvioRadius.pill))
                        .background(scheme.contentCardSurface)
                        .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.pill))
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                ) {
                    NuvioText(
                        text = if (isPt) "PT-BR | EN" else "EN | PT-BR",
                        style = NuvioTypography.TabularMeta,
                        color = scheme.textSecondary,
                    )
                }
            }
        } else {
            Row(
                modifier = Modifier
                    .clip(RoundedCornerShape(NuvioRadius.pill))
                    .background(scheme.contentCardSurface)
                    .border(1.dp, scheme.statusOnline.copy(alpha = 0.45f), RoundedCornerShape(NuvioRadius.pill))
                    .padding(horizontal = 10.dp, vertical = 6.dp),
                horizontalArrangement = Arrangement.spacedBy(5.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.Check,
                    contentDescription = null,
                    tint = scheme.statusOnlineOnCell,
                    modifier = Modifier.size(14.dp),
                )
                NuvioText(
                    text = l10n("$pairedPcLabel connected", "$pairedPcLabel conectado"),
                    style = NuvioTypography.KeyShortcutBadge,
                    color = scheme.statusOnlineOnCell,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Suppress("LongParameterList")
@Composable
private fun OnboardingStepOneContent(
    discovered: PcService?,
    hostInput: String,
    statusMessage: String?,
    showManualFallback: Boolean,
    onHostInputChange: (String) -> Unit,
    onRefreshDiscovery: () -> Unit,
    onConnectDiscovered: (PcService) -> Unit,
    onOpenQrScanner: () -> Unit,
    onToggleManualFallback: () -> Unit,
    onOpenPinDialog: () -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val reducedMotion = LocalReducedMotion.current

    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        NuvioText(
            text = l10n("Connect to your computer", "Conecte ao seu computador"),
            style = NuvioTypography.DisplayHero,
            color = scheme.textPrimary,
        )
        NuvioText(
            text = l10n(
                "Open Nuvio DeskRemote on your PC connected to the same Wi-Fi.",
                "Abra o Nuvio DeskRemote no Windows ou Linux conectado ao mesmo Wi-Fi.",
            ),
            style = NuvioTypography.BodyRegular,
            color = scheme.textSecondary,
        )
    }

    if (!statusMessage.isNullOrBlank()) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(NuvioRadius.md))
                .background(scheme.contentCardSurface)
                .border(1.dp, scheme.statusWarning.copy(alpha = 0.45f), RoundedCornerShape(NuvioRadius.md))
                .padding(horizontal = 12.dp, vertical = 10.dp),
        ) {
            NuvioText(
                text = statusMessage,
                style = NuvioTypography.BodyRegular,
                color = scheme.statusWarning,
            )
        }
    }

    // Auto Wi-Fi discovery card (100% opaque)
    OnboardingOpaqueCard(
        borderColor = if (discovered != null) scheme.statusOnline.copy(alpha = 0.45f) else scheme.contentBorder,
    ) {
        if (discovered != null) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 56.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.DesktopWindows,
                    contentDescription = l10n("Discovered computer", "Computador encontrado"),
                    tint = scheme.statusOnlineOnCell,
                    modifier = Modifier.size(22.dp),
                )
                Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                    NuvioText(
                        text = discovered.hostname,
                        style = NuvioTypography.CardTitle,
                        color = scheme.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                    NuvioText(
                        text = l10n(
                            "Found on Wi-Fi • ${discovered.ip}",
                            "Encontrado no Wi-Fi • ${discovered.ip}",
                        ),
                        style = NuvioTypography.TabularMeta,
                        color = scheme.statusOnlineOnCell,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                OnboardingTranslucentCta(
                    label = l10n("Connect", "Conectar"),
                    fillWidth = false,
                    onClick = { onConnectDiscovered(discovered) },
                )
            }
        } else {
            Row(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.Wifi,
                    contentDescription = null,
                    tint = scheme.textMuted,
                    modifier = Modifier.size(20.dp),
                )
                NuvioText(
                    text = l10n(
                        "Looking for computers on your Wi-Fi…",
                        "Procurando computadores ligados no Wi-Fi…",
                    ),
                    style = NuvioTypography.BodyRegular,
                    color = scheme.textSecondary,
                )
            }
            OnboardingSecondaryButton(
                label = l10n("Scan again", "Buscar novamente"),
                icon = Icons.Rounded.Refresh,
                onClick = onRefreshDiscovery,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }

    // Divider
    Row(
        modifier = Modifier.fillMaxWidth(),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(Modifier.weight(1f).height(1.dp).background(scheme.contentBorder))
        NuvioText(
            text = l10n("or use the camera", "ou use a câmera"),
            style = NuvioTypography.KeyShortcutBadge,
            color = scheme.textMuted,
        )
        Box(Modifier.weight(1f).height(1.dp).background(scheme.contentBorder))
    }

    // Primary translucent CTA (zero solid blue/purple)
    OnboardingTranslucentCta(
        label = l10n("Scan PC QR Code", "Escanear QR do PC"),
        icon = Icons.Rounded.QrCodeScanner,
        minVisualHeight = 52.dp,
        onClick = onOpenQrScanner,
        modifier = Modifier.fillMaxWidth(),
    )

    // Discreet manual fallback
    OnboardingSecondaryButton(
        label = l10n("Connect manually (IP or code)", "Conectar manualmente (IP ou código)"),
        onClick = onToggleManualFallback,
        modifier = Modifier.fillMaxWidth(),
    )

    AnimatedVisibility(
        visible = showManualFallback,
        enter = NuvioMotion.morphEnter(reducedMotion),
        exit = NuvioMotion.morphExit(reducedMotion),
    ) {
        OnboardingOpaqueCard(borderColor = scheme.contentBorder) {
            NuvioText(
                text = l10n("MANUAL CONNECTION", "CONEXÃO MANUAL"),
                style = NuvioTypography.SectionMicroTitle,
                color = scheme.textMuted,
            )
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .defaultMinSize(minHeight = 48.dp),
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(42.dp)
                        .clip(RoundedCornerShape(NuvioRadius.md))
                        .background(scheme.contentCellSurface)
                        .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.md))
                        .padding(horizontal = 12.dp),
                    contentAlignment = Alignment.CenterStart,
                ) {
                    if (hostInput.isEmpty()) {
                        NuvioText(
                            text = l10n("e.g. 192.168.0.50", "Ex.: 192.168.0.50"),
                            style = NuvioTypography.BodyRegular,
                            color = scheme.textMuted,
                        )
                    }
                    BasicTextField(
                        value = hostInput,
                        onValueChange = onHostInputChange,
                        singleLine = true,
                        cursorBrush = SolidColor(scheme.textPrimary),
                        textStyle = NuvioTypography.BodyRegular.copy(color = scheme.textPrimary),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
            }
            OnboardingTranslucentCta(
                label = l10n("Enter 6-digit PIN code", "Digitar código PIN (6 dígitos)"),
                onClick = onOpenPinDialog,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

@Suppress("LongParameterList")
@Composable
private fun OnboardingStepTwoContent(
    bridgeLinked: Boolean,
    statusMessage: String?,
    showBridgePinInput: Boolean,
    bridgePin: String,
    onBridgePinChange: (String) -> Unit,
    onOpenQrScanner: () -> Unit,
    onToggleBridgePinInput: () -> Unit,
    onSubmitBridgePin: () -> Unit,
    onFinish: () -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val reducedMotion = LocalReducedMotion.current

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NuvioText(
                text = l10n("Link Nuvio Player", "Vincular Nuvio Player"),
                style = NuvioTypography.DisplayHero,
                color = scheme.textPrimary,
                modifier = Modifier.weight(1f, fill = false),
            )
            Box(
                modifier = Modifier
                    .clip(RoundedCornerShape(NuvioRadius.xs))
                    .background(scheme.contentCardSurface)
                    .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.xs))
                    .padding(horizontal = 8.dp, vertical = 4.dp),
            ) {
                NuvioText(
                    text = l10n("Optional", "Opcional"),
                    style = NuvioTypography.KeyShortcutBadge,
                    color = scheme.textSecondary,
                )
            }
        }
        NuvioText(
            text = l10n(
                "See posters, subtitles, audio tracks, and switch episodes right from your phone.",
                "Veja pôster, legendas, faixas de áudio e troque de episódio direto pelo celular.",
            ),
            style = NuvioTypography.BodyRegular,
            color = scheme.textSecondary,
        )
    }

    if (bridgeLinked) {
        OnboardingOpaqueCard(borderColor = scheme.statusOnline.copy(alpha = 0.50f)) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.Check,
                    contentDescription = null,
                    tint = scheme.statusOnlineOnCell,
                    modifier = Modifier.size(20.dp),
                )
                NuvioText(
                    text = l10n("Nuvio Player synced", "Nuvio Player sincronizado"),
                    style = NuvioTypography.CardTitle,
                    color = scheme.statusOnlineOnCell,
                )
            }
            OnboardingTranslucentCta(
                label = l10n("Start using", "Começar a usar"),
                onClick = onFinish,
                modifier = Modifier.fillMaxWidth(),
            )
        }
        return
    }

    if (!statusMessage.isNullOrBlank()) {
        NuvioText(
            text = statusMessage,
            style = NuvioTypography.BodyRegular,
            color = scheme.statusWarning,
        )
    }

    OnboardingOpaqueCard(borderColor = scheme.contentBorder) {
        Row(
            horizontalArrangement = Arrangement.spacedBy(12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            NuvioIcon(
                imageVector = Icons.Rounded.Tv,
                contentDescription = null,
                tint = scheme.ctxPlayer,
                modifier = Modifier.size(24.dp),
            )
            Column(verticalArrangement = Arrangement.spacedBy(2.dp)) {
                NuvioText(
                    text = l10n("In Nuvio on your PC, open:", "No Nuvio do PC, abra:"),
                    style = NuvioTypography.BodyRegular,
                    color = scheme.textSecondary,
                )
                NuvioText(
                    text = l10n("Settings → Mobile Remote", "Ajustes → Controle pelo celular"),
                    style = NuvioTypography.CardTitle,
                    color = scheme.textPrimary,
                )
            }
        }
    }

    OnboardingTranslucentCta(
        label = l10n("Scan Nuvio QR Code", "Escanear QR do Nuvio"),
        icon = Icons.Rounded.QrCodeScanner,
        minVisualHeight = 52.dp,
        onClick = onOpenQrScanner,
        modifier = Modifier.fillMaxWidth(),
    )

    OnboardingSecondaryButton(
        label = l10n("Enter 6-digit Nuvio code", "Digitar código de 6 dígitos do Nuvio"),
        onClick = onToggleBridgePinInput,
        modifier = Modifier.fillMaxWidth(),
    )

    AnimatedVisibility(
        visible = showBridgePinInput,
        enter = NuvioMotion.morphEnter(reducedMotion),
        exit = NuvioMotion.morphExit(reducedMotion),
    ) {
        OnboardingOpaqueCard(borderColor = scheme.contentBorder) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .height(44.dp)
                        .clip(RoundedCornerShape(NuvioRadius.md))
                        .background(scheme.contentCellSurface)
                        .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.md))
                        .padding(horizontal = 12.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    if (bridgePin.isEmpty()) {
                        NuvioText("000 000", style = NuvioTypography.TabularMeta, color = scheme.textMuted)
                    }
                    BasicTextField(
                        value = bridgePin,
                        onValueChange = onBridgePinChange,
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        cursorBrush = SolidColor(scheme.textPrimary),
                        textStyle = NuvioTypography.CardTitle.copy(
                            color = scheme.textPrimary,
                            textAlign = TextAlign.Center,
                            letterSpacing = 2.sp,
                            fontFeatureSettings = "tnum",
                        ),
                        modifier = Modifier.fillMaxWidth(),
                    )
                }
                OnboardingTranslucentCta(
                    label = l10n("Link", "Vincular"),
                    enabled = bridgePin.length == 6,
                    fillWidth = false,
                    onClick = onSubmitBridgePin,
                )
            }
        }
    }

    Spacer(Modifier.height(4.dp))

    OnboardingSecondaryButton(
        label = l10n("Do later", "Fazer depois"),
        onClick = onFinish,
        modifier = Modifier.fillMaxWidth(),
    )
}

@Composable
private fun OnboardingOpaqueCard(borderColor: androidx.compose.ui.graphics.Color, content: @Composable () -> Unit) {
    val scheme = LocalNuvioColors.current
    val shape = RoundedCornerShape(NuvioRadius.lg)
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(scheme.contentCardSurface)
            .border(1.dp, borderColor, shape)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        content()
    }
}

@Composable
private fun OnboardingTranslucentCta(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
    enabled: Boolean = true,
    fillWidth: Boolean = true,
    minVisualHeight: androidx.compose.ui.unit.Dp = 44.dp,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val shape = RoundedCornerShape(NuvioRadius.md)

    Box(
        modifier = modifier
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                enabled = enabled,
            ) {
                if (hapticsEnabled) Haptics.action(context)
                onClick()
            },
        contentAlignment = Alignment.Center,
    ) {
        Row(
            modifier = Modifier
                .then(if (fillWidth) Modifier.fillMaxWidth() else Modifier)
                .heightIn(min = minVisualHeight)
                .clip(shape)
                .background(Brush.verticalGradient(listOf(scheme.ctaBgTop, scheme.ctaBgBottom)))
                .border(1.dp, scheme.ctaBorder, shape)
                .padding(horizontal = 16.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (icon != null) {
                NuvioIcon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = if (enabled) scheme.ctaFg else scheme.textMuted,
                    modifier = Modifier.size(18.dp),
                )
            }
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelPrimary.copy(fontWeight = FontWeight.SemiBold),
                color = if (enabled) scheme.ctaFg else scheme.textMuted,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun OnboardingSecondaryButton(
    label: String,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    icon: ImageVector? = null,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val shape = RoundedCornerShape(NuvioRadius.md)

    Box(
        modifier = modifier
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
            ) {
                if (hapticsEnabled) Haptics.action(context)
                onClick()
            },
        contentAlignment = Alignment.Center,
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 44.dp)
                .clip(shape)
                .background(scheme.contentCellSurface)
                .border(1.dp, scheme.contentBorder, shape)
                .padding(horizontal = 14.dp, vertical = 10.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            if (icon != null) {
                NuvioIcon(
                    imageVector = icon,
                    contentDescription = null,
                    tint = scheme.textPrimary,
                    modifier = Modifier.size(17.dp),
                )
            }
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.textPrimary,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}
