package com.nuvio.remote.ui

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.BoundsTransform
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.BoxWithConstraints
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
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.DesktopWindows
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.SettingsRemote
import androidx.compose.material.icons.rounded.SwapHoriz
import androidx.compose.material.icons.rounded.TouchApp
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import com.nuvio.remote.connection.AppsSubTab
import com.nuvio.remote.connection.ConnState
import com.nuvio.remote.connection.NuvioConnection
import com.nuvio.remote.connection.NuvioRoute
import com.nuvio.remote.connection.NuvioScreenState
import com.nuvio.remote.connection.NuvioTab
import com.nuvio.remote.connection.PrivateListeningState
import com.nuvio.remote.connection.QrPairPayload
import com.nuvio.remote.connection.ScreenProfile
import com.nuvio.remote.connection.popNuvioRoute
import com.nuvio.remote.connection.pushNuvioRoute
import com.nuvio.remote.data.AppPrefs
import com.nuvio.remote.discovery.PcService
import com.nuvio.remote.media.PrivateListeningBridge
import com.nuvio.remote.media.PrivateListeningService
import com.nuvio.remote.pairing.PairingManager
import com.nuvio.remote.ui.components.AutoUpdateDialog
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.MultiPcSheetDialog
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.components.OfflineConnectionBanner
import com.nuvio.remote.ui.components.PrivateListeningBanner
import com.nuvio.remote.ui.components.PrivateListeningSheetDialog
import com.nuvio.remote.ui.components.StatusLed
import com.nuvio.remote.ui.components.reconnectOrOpenSettings
import com.nuvio.remote.ui.components.shouldEnableRouteHaptics
import com.nuvio.remote.ui.components.shouldShowOfflineBanner
import com.nuvio.remote.ui.i18n.AppLanguage
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.ResolvedLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.screens.AppsScreen
import com.nuvio.remote.ui.screens.CinemaDarkScreen
import com.nuvio.remote.ui.screens.DeepLinkPairConfirmDialog
import com.nuvio.remote.ui.screens.DeepLinkPairEffect
import com.nuvio.remote.ui.screens.GuidedOnboardingScreen
import com.nuvio.remote.ui.screens.LiveTvOverlaySheet
import com.nuvio.remote.ui.screens.RemoteScreen
import com.nuvio.remote.ui.screens.RemoteVolumeHudEvent
import com.nuvio.remote.ui.screens.ScreenShareScreen
import com.nuvio.remote.ui.screens.SettingsScreen
import com.nuvio.remote.ui.screens.TonightOverlaySheet
import com.nuvio.remote.ui.screens.TrackpadScreen
import com.nuvio.remote.ui.screens.appendRecentSearch
import com.nuvio.remote.ui.screens.handleRemoteStatusTap
import com.nuvio.remote.ui.screens.needsInitialOnboarding
import com.nuvio.remote.ui.screens.shouldShowBottomDock
import com.nuvio.remote.ui.theme.AppColorTheme
import com.nuvio.remote.ui.theme.AppThemeMode
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LiquidDockLensOverlay
import com.nuvio.remote.ui.theme.LocalBackdropFreeze
import com.nuvio.remote.ui.theme.LocalGlassBackdrop
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioChromeInsets
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.LocalReducedMotion
import com.nuvio.remote.ui.theme.NuvioAmbientBackdropStage
import com.nuvio.remote.ui.theme.NuvioChromeInsets
import com.nuvio.remote.ui.theme.NuvioGlassInteractionSpec
import com.nuvio.remote.ui.theme.NuvioGlassTheme
import com.nuvio.remote.ui.theme.NuvioLayout
import com.nuvio.remote.ui.theme.NuvioMotion
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioSemanticMotion
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.accentForScreen
import com.nuvio.remote.ui.theme.nuvioGlass
import com.nuvio.remote.ui.theme.nuvioGlassPress
import com.nuvio.remote.ui.theme.recordNuvioBackdrop
import com.nuvio.remote.ui.theme.rememberDampedDockDragState
import com.nuvio.remote.ui.theme.rememberGlassBackdropState
import com.nuvio.remote.ui.theme.rememberNuvioGlassPressState
import com.nuvio.remote.ui.theme.rememberPillActiveBrush
import com.nuvio.remote.update.AppUpdateController
import com.nuvio.remote.update.ManualUpdateCheckStatus
import com.nuvio.remote.webrtc.ScreenStreamController
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.distinctUntilChanged
import kotlinx.coroutines.flow.map

/**
 * Visual root using the single Liquid Glass theme, shared atmospheric backdrop stage,
 * and strict separation between Nuvio Mode (Remote, Apps) and PC Mode (Trackpad, Screen).
 */
@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
fun NuvioRemoteRoot(
    conn: NuvioConnection,
    pairing: PairingManager,
    controller: ScreenStreamController,
    tab: NuvioTab,
    onTabChange: (NuvioTab) -> Unit,
    appLanguage: AppLanguage,
    resolvedLanguage: ResolvedLanguage,
    onAppLanguageChange: (AppLanguage) -> Unit,
    hapticsEnabled: Boolean,
    onHapticsChange: (Boolean) -> Unit,
    defaultProfile: ScreenProfile,
    onDefaultProfileChange: (ScreenProfile) -> Unit,
    discovered: PcService?,
    onRefreshDiscovery: () -> Unit,
    onConnect: (host: String, port: Int) -> Unit,
    pendingDeepLinkPair: QrPairPayload? = null,
    onConsumeDeepLinkPair: () -> Unit = {},
    remoteVolumeHudEvent: RemoteVolumeHudEvent? = null,
    onSetRemoteVolume: (Int) -> Unit = {},
    onToggleRemoteMute: () -> Unit = {},
) {
    val context = LocalContext.current
    val appPrefs = remember(context) { AppPrefs(context) }
    val updateController = remember(context, appPrefs) {
        AppUpdateController(context.applicationContext, appPrefs)
    }
    val updateUiState by updateController.uiState.collectAsState()
    val manualUpdateStatus by updateController.manualCheckStatus.collectAsState()
    val stageBackdropState = rememberGlassBackdropState()
    val pageBackdropState = rememberGlassBackdropState()

    DisposableEffect(updateController) {
        onDispose { updateController.dispose() }
    }
    LaunchedEffect(updateController) {
        updateController.checkForUpdates(manual = false)
    }
    val connState by conn.connState.collectAsState()
    val serverState by conn.serverState.collectAsState()
    val lastError by conn.lastError.collectAsState()
    val textInputFocusTick by conn.textInputFocusTick.collectAsState()
    val isTunnelActive by conn.isTunnelActive.collectAsState()
    val liveWakeInfo by conn.bridge.wakeInfo.collectAsState()
    val privateListeningState by conn.privateListeningState.collectAsState()

    val backStack = remember { mutableStateListOf(NuvioRoute.fromTab(tab)) }
    var isScreenImmersive by remember { mutableStateOf(false) }
    var isCinemaMode by rememberSaveable { mutableStateOf(false) }
    var activeAppsSubTab by rememberSaveable { mutableStateOf(AppsSubTab.WATCH) }
    var hiddenAppsSubTabs by remember { mutableStateOf(appPrefs.hiddenAppsSubTabs) }
    val visibleAppsSubTabs = remember(hiddenAppsSubTabs) { AppsSubTab.visibleTabs(hiddenAppsSubTabs) }
    LaunchedEffect(visibleAppsSubTabs) {
        if (activeAppsSubTab !in visibleAppsSubTabs) {
            activeAppsSubTab = visibleAppsSubTabs.first()
        }
    }
    var activeMonitor by remember { mutableIntStateOf(appPrefs.screenMonitor.coerceIn(1, 2)) }
    var curtainActive by remember { mutableStateOf(false) }
    var appThemeMode by remember { mutableStateOf(AppThemeMode.fromWire(appPrefs.appThemeMode)) }
    var appColorTheme by remember { mutableStateOf(AppColorTheme.fromWire(appPrefs.appColorTheme)) }
    var trackpadLeftHanded by remember { mutableStateOf(appPrefs.trackpadLeftHanded) }
    var remoteSwipeMode by remember { mutableStateOf(appPrefs.remoteSwipeMode) }
    var remotePadHintDismissed by remember { mutableStateOf(appPrefs.remotePadHintDismissed) }
    var recentRemoteSearches by remember { mutableStateOf(appPrefs.recentRemoteSearches) }
    var isRemoteSearchOverlayOpen by remember { mutableStateOf(false) }
    var isRemoteInNowPlaying by remember { mutableStateOf(false) }
    var showMultiPcSheet by remember { mutableStateOf(false) }
    var showPrivateListeningSheet by remember { mutableStateOf(false) }
    var confirmDeepLinkPair by remember { mutableStateOf<QrPairPayload?>(null) }
    var profilesRevision by remember { mutableIntStateOf(0) }
    val resolvedDarkTheme = resolveDarkTheme(appThemeMode, isSystemInDarkTheme())
    val savedProfiles = remember(profilesRevision, connState) { pairing.savedProfiles() }
    val activeProfileId = remember(profilesRevision, connState) { pairing.activeProfile()?.id }
    val activePcName = remember(savedProfiles, activeProfileId) {
        savedProfiles.firstOrNull { it.id == activeProfileId }?.name ?: "PC"
    }
    var onboardingActive by rememberSaveable {
        mutableStateOf(needsInitialOnboarding(pairing))
    }

    PrivateListeningServiceEffects(
        context = context,
        conn = conn,
        privateListeningState = privateListeningState,
        activePcName = activePcName,
        pingMsProvider = { conn.pingMs.value },
        onHideSheet = { showPrivateListeningSheet = false },
    )

    CallAutoPauseAndSleepEffects(
        context = context,
        appPrefs = appPrefs,
        conn = conn,
    )

    LaunchedEffect(liveWakeInfo) {
        liveWakeInfo?.let {
            appPrefs.saveWakeInfo(it)
            pairing.updateActiveProfileMeta(wakeMacs = it.macs, wakeBroadcasts = it.broadcasts)
            profilesRevision += 1
        }
    }

    fun navigateToTab(targetTab: NuvioTab) {
        val next = pushNuvioRoute(backStack.toList(), NuvioRoute.fromTab(targetTab))
        backStack.clear()
        backStack.addAll(next)
        onTabChange(targetTab)
    }

    DeepLinkPairEffect(
        pendingDeepLinkPair = pendingDeepLinkPair,
        pairing = pairing,
        profilesRevision = profilesRevision,
        onRequireOnboarding = { onboardingActive = true },
        onConsumeDeepLinkPair = onConsumeDeepLinkPair,
        onRequestPairConfirm = { payload ->
            confirmDeepLinkPair = payload
            isCinemaMode = false
        },
    )

    LaunchedEffect(tab) {
        syncBackStackForTab(backStack, tab)
        if (tab != NuvioTab.SCREEN) isScreenImmersive = false
    }

    LaunchedEffect(connState) {
        if (connState !is ConnState.Connected) curtainActive = false
    }

    val currentRoute = backStack.lastOrNull() ?: NuvioRoute.Remote
    BackHandler(enabled = backStack.size > 1 && !isScreenImmersive) {
        val popped = popNuvioRoute(backStack.toList())
        backStack.clear()
        backStack.addAll(popped)
        onTabChange(popped.last().tab)
    }

    NuvioGlassTheme(
        hapticsEnabled = hapticsEnabled,
        darkTheme = resolvedDarkTheme,
        colorTheme = appColorTheme,
        backdropState = stageBackdropState,
        resolvedLanguage = resolvedLanguage,
    ) {
        val reducedMotion = LocalReducedMotion.current
        val freeze = LocalBackdropFreeze.current
        val ambientState = if (currentRoute is NuvioRoute.Remote) serverState else NuvioScreenState.HOME
        val enableAmbientDrift = !isCinemaMode && currentRoute !is NuvioRoute.Screen
        var topChromeHeightPx by remember { mutableIntStateOf(0) }
        var bottomDockHeightPx by remember { mutableIntStateOf(0) }

        LaunchedEffect(currentRoute) {
            freeze?.freezeForTransition()
        }

        val chromeInsets = rememberNuvioChromeInsets(
            isScreenImmersive = isScreenImmersive,
            topChromeHeightPx = topChromeHeightPx,
            bottomDockHeightPx = bottomDockHeightPx,
        )

        if (isCinemaMode) {
            val cinemaNowPlaying by conn.bridge.nowPlaying.collectAsState()
            CinemaDarkScreen(
                nowPlaying = cinemaNowPlaying,
                onKey = { conn.sendKey(it) },
                onSeekTo = { conn.bridge.seekTo(it) },
                onSetVolume = { conn.bridge.setVolume(it) },
                onExit = { isCinemaMode = false },
            )
        } else if (onboardingActive) {
            NuvioAmbientBackdropStage(
                backdropState = stageBackdropState,
                activeContext = NuvioScreenState.HOME,
                enableAmbientDrift = true,
                recordStageOnly = true,
                modifier = Modifier.fillMaxSize(),
            ) {
                Box(modifier = Modifier.fillMaxSize()) {
                    GuidedOnboardingScreen(
                        pairing = pairing,
                        bridge = conn.bridge,
                        discovered = discovered,
                        appLanguage = appLanguage,
                        onAppLanguageChange = onAppLanguageChange,
                        onRefreshDiscovery = onRefreshDiscovery,
                        onConnect = onConnect,
                        onProfilesChanged = { profilesRevision += 1 },
                        onFinished = {
                            onboardingActive = false
                            navigateToTab(NuvioTab.REMOTE)
                        },
                    )
                    CompositionLocalProvider(LocalGlassBackdrop provides stageBackdropState) {
                        DeepLinkPairConfirmDialog(
                            payload = confirmDeepLinkPair,
                            pairing = pairing,
                            onDismiss = { confirmDeepLinkPair = null },
                            onPaired = { host, wsPort ->
                                confirmDeepLinkPair = null
                                profilesRevision += 1
                                onConnect(host, wsPort)
                                onboardingActive = false
                                navigateToTab(NuvioTab.REMOTE)
                            },
                        )
                    }
                }
            }
        } else {
            CompositionLocalProvider(LocalNuvioChromeInsets provides chromeInsets) {
                Box(modifier = Modifier.fillMaxSize()) {
                    // Base recorded live page layer (ambient stage + route content) refracted by floating glass chrome
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .recordNuvioBackdrop(backdropState = pageBackdropState, freeze = freeze),
                    ) {
                        NuvioAmbientBackdropStage(
                            backdropState = stageBackdropState,
                            activeContext = ambientState,
                            enableAmbientDrift = enableAmbientDrift,
                            recordStageOnly = true,
                            modifier = Modifier.fillMaxSize(),
                        ) {
                            val lateralSplitState = rememberLateralSplitState(
                                currentRoute = currentRoute,
                                remoteInNowPlaying = isRemoteInNowPlaying,
                                reducedMotion = reducedMotion,
                            )
                            val padBoundsTransform = remember(reducedMotion) {
                                BoundsTransform { _, _ -> NuvioSemanticMotion.liquidSpringDefault(reducedMotion) }
                            }
                            val routeDensity = LocalDensity.current
                            SharedTransitionLayout(modifier = Modifier.fillMaxSize()) {
                                AnimatedContent(
                                    targetState = currentRoute,
                                    transitionSpec = {
                                        buildRouteContentTransform(
                                            remoteInNowPlaying = isRemoteInNowPlaying,
                                            reducedMotion = reducedMotion,
                                            density = routeDensity,
                                        )
                                    },
                                    label = "nuvio_route_transition",
                                    modifier = Modifier.fillMaxSize(),
                                ) { route ->
                                    val routeHapticsEnabled = shouldEnableRouteHaptics(hapticsEnabled, route, connState)
                                    val canSplitPad = lateralSplitState.canSplit(route, isRemoteInNowPlaying)
                                    val padSharedModifier = rememberLateralPadModifier(
                                        enabled = canSplitPad,
                                        sharedTransitionScope = this@SharedTransitionLayout,
                                        animatedVisibilityScope = this@AnimatedContent,
                                        boundsTransform = padBoundsTransform,
                                    )
                                    val bottomRowModifier = buildLateralBottomRowModifier(
                                        enabled = canSplitPad,
                                        reducedMotion = reducedMotion,
                                        route = route,
                                        animatedVisibilityScope = this@AnimatedContent,
                                    )
                                    CompositionLocalProvider(LocalHapticsEnabled provides routeHapticsEnabled) {
                                        NuvioRouteHost(
                                            route = route,
                                            isScreenImmersive = isScreenImmersive,
                                            conn = conn,
                                            pairing = pairing,
                                            appPrefs = appPrefs,
                                            controller = controller,
                                            connState = connState,
                                            serverState = serverState,
                                            appsSubTab = activeAppsSubTab,
                                            wakeInfo = liveWakeInfo ?: appPrefs.savedWakeInfo(),
                                            activeMonitor = activeMonitor,
                                            onMonitorChange = { monitor ->
                                                activeMonitor = monitor
                                                appPrefs.screenMonitor = monitor
                                            },
                                            curtainActive = curtainActive,
                                            onCurtainChange = { curtainActive = it },
                                            textInputFocusTick = textInputFocusTick,
                                            appLanguage = appLanguage,
                                            onAppLanguageChange = onAppLanguageChange,
                                            appThemeMode = appThemeMode,
                                            onAppThemeModeChange = { nextTheme ->
                                                appThemeMode = nextTheme
                                                appPrefs.appThemeMode = nextTheme.wire
                                            },
                                            appColorTheme = appColorTheme,
                                            onAppColorThemeChange = { nextColor ->
                                                appColorTheme = nextColor
                                                appPrefs.appColorTheme = nextColor.wire
                                            },
                                            trackpadLeftHanded = trackpadLeftHanded,
                                            onTrackpadLeftHandedChange = { left ->
                                                trackpadLeftHanded = left
                                                appPrefs.trackpadLeftHanded = left
                                            },
                                            remoteSwipeMode = remoteSwipeMode,
                                            onRemoteSwipeModeChange = { swipe ->
                                                remoteSwipeMode = swipe
                                                appPrefs.remoteSwipeMode = swipe
                                            },
                                            hapticsEnabled = hapticsEnabled,
                                            onHapticsChange = onHapticsChange,
                                            defaultProfile = defaultProfile,
                                            onDefaultProfileChange = onDefaultProfileChange,
                                            discovered = discovered,
                                            onRefreshDiscovery = onRefreshDiscovery,
                                            onConnect = onConnect,
                                            onImmersiveChange = { isScreenImmersive = it },
                                            onOpenPrivateListening = { showPrivateListeningSheet = true },
                                            onOpenCinemaMode = { isCinemaMode = true },
                                            onNavigateTab = ::navigateToTab,
                                            onOpenYouTubeTab = {
                                                activeAppsSubTab = AppsSubTab.YOUTUBE
                                                navigateToTab(NuvioTab.APPS)
                                            },
                                            onOpenAppsSubTab = { targetSubTab ->
                                                activeAppsSubTab = targetSubTab
                                                navigateToTab(NuvioTab.APPS)
                                            },
                                            hiddenAppsSubTabs = hiddenAppsSubTabs,
                                            onToggleAppsSubTab = { prefKey, visible ->
                                                val next = if (visible) {
                                                    hiddenAppsSubTabs - prefKey
                                                } else {
                                                    hiddenAppsSubTabs + prefKey
                                                }
                                                hiddenAppsSubTabs = next
                                                appPrefs.hiddenAppsSubTabs = next
                                            },
                                            installedVersion = updateController.installedVersion,
                                            manualUpdateStatus = manualUpdateStatus,
                                            onCheckForUpdates = { updateController.checkForUpdates(manual = true) },
                                            onOpenMultiPc = { showMultiPcSheet = true },
                                            onProfilesChanged = { profilesRevision += 1 },
                                            activePcName = activePcName,
                                            isTunnelActive = isTunnelActive,
                                            remoteVolumeHudEvent = remoteVolumeHudEvent,
                                            recentRemoteSearches = recentRemoteSearches,
                                            remotePadHintDismissed = remotePadHintDismissed,
                                            onDismissRemotePadHint = {
                                                remotePadHintDismissed = true
                                                appPrefs.remotePadHintDismissed = true
                                            },
                                            onSaveRecentRemoteSearch = { q ->
                                                val updated = appendRecentSearch(recentRemoteSearches, q)
                                                recentRemoteSearches = updated
                                                appPrefs.recentRemoteSearches = updated
                                            },
                                            onSetRemoteVolume = onSetRemoteVolume,
                                            onToggleRemoteMute = onToggleRemoteMute,
                                            onRemoteStatusClick = {
                                                handleRemoteStatusTap(
                                                    lastError = lastError,
                                                    hasProfiles = savedProfiles.isNotEmpty(),
                                                    onClearError = { conn.clearError() },
                                                    onOpenMultiPc = { showMultiPcSheet = true },
                                                    onOpenSettings = { navigateToTab(NuvioTab.SETTINGS) },
                                                )
                                            },
                                            onRemoteSearchOverlayVisibleChange = { isRemoteSearchOverlayOpen = it },
                                            onRemoteNowPlayingVisibleChange = { isRemoteInNowPlaying = it },
                                            lateralPadSharedModifier = padSharedModifier,
                                            lateralBottomRowModifier = bottomRowModifier,
                                            lateralSplitProgress = lateralSplitState.progress,
                                        )
                                    }
                                }
                            }
                        }
                    }

                    // Floating glass chrome and dialogs sit outside recordNuvioBackdrop and refract pageBackdropState
                    CompositionLocalProvider(LocalGlassBackdrop provides pageBackdropState) {
                        NuvioFloatingTopChrome(
                            visible = !isScreenImmersive,
                            onHeightChange = { topChromeHeightPx = it },
                        ) {
                            NuvioTopChromeSection(
                                currentRoute = currentRoute,
                                connState = connState,
                                serverState = serverState,
                                appsSubTab = activeAppsSubTab,
                                visibleAppsSubTabs = visibleAppsSubTabs,
                                pingMsFlow = conn.pingMs,
                                isTunnelActive = isTunnelActive,
                                curtainActive = curtainActive,
                                activeMonitor = activeMonitor,
                                lastError = lastError,
                                hasSavedProfiles = savedProfiles.isNotEmpty(),
                                privateListeningState = privateListeningState,
                                activePcName = activePcName,
                                hapticsEnabled = hapticsEnabled,
                                onClearError = { conn.clearError() },
                                onOpenMultiPc = { showMultiPcSheet = true },
                                onOpenSettings = { navigateToTab(NuvioTab.SETTINGS) },
                                onSelectNuvioState = { conn.sendSetState(it) },
                                onSelectAppsSubTab = { activeAppsSubTab = it },
                                onAltTab = { conn.sendKey("AltTab") },
                                onToggleCurtain = {
                                    val next = !curtainActive
                                    curtainActive = next
                                    conn.sendWindow(if (next) "curtain_on" else "curtain_off")
                                },
                                onSelectMonitor = { monitor ->
                                    activeMonitor = monitor
                                    appPrefs.screenMonitor = monitor
                                },
                                onOpenPrivateListening = { showPrivateListeningSheet = true },
                                onStopPrivateListening = {
                                    conn.stopPrivateListening()
                                    showPrivateListeningSheet = false
                                },
                            )
                            OfflineConnectionBanner(
                                visible = shouldShowOfflineBanner(currentRoute, connState),
                                connState = connState,
                                wakeInfo = liveWakeInfo ?: appPrefs.savedWakeInfo(),
                                hapticsEnabled = hapticsEnabled,
                                onReconnect = {
                                    reconnectOrOpenSettings(conn, pairing, appPrefs) {
                                        navigateToTab(NuvioTab.SETTINGS)
                                    }
                                },
                            )
                        }

                        Phase3NuvioOverlaysHost(
                            currentRoute = currentRoute,
                            conn = conn,
                        )

                        // Floating bottom glass dock with LiquidDockLens
                        NuvioFloatingBottomDock(
                            visible = shouldShowBottomDock(
                                isScreenImmersive = isScreenImmersive,
                                currentRoute = currentRoute,
                                isRemoteSearchOverlayOpen = isRemoteSearchOverlayOpen,
                            ),
                            onHeightChange = { bottomDockHeightPx = it },
                        ) {
                            NuvioGlassDock(
                                selectedTab = currentRoute.tab,
                                onSelectTab = ::navigateToTab,
                            )
                        }

                        AutoUpdateDialog(
                            state = updateUiState,
                            onUpdateNow = { updateController.startDownload() },
                            onLater = { updateController.dismissLater() },
                            onCancelDownload = { updateController.cancelDownload() },
                            onInstallNow = { updateController.installReadyApk() },
                            onRetry = { updateController.retry() },
                            onCloseError = { updateController.closeModal() },
                        )

                        DeepLinkPairConfirmDialog(
                            payload = confirmDeepLinkPair,
                            pairing = pairing,
                            onDismiss = { confirmDeepLinkPair = null },
                            onPaired = { host, wsPort ->
                                confirmDeepLinkPair = null
                                profilesRevision += 1
                                onConnect(host, wsPort)
                                onboardingActive = false
                                navigateToTab(NuvioTab.REMOTE)
                            },
                        )

                        Phase3EcosystemDialogsHost(
                            showMultiPcSheet = showMultiPcSheet,
                            showPrivateListeningSheet = showPrivateListeningSheet,
                            profiles = savedProfiles,
                            activeProfileId = activeProfileId,
                            activePcName = activePcName,
                            conn = conn,
                            connState = connState,
                            pingMsFlow = conn.pingMs,
                            privateListeningState = privateListeningState,
                            pairing = pairing,
                            appPrefs = appPrefs,
                            onProfilesChanged = { profilesRevision += 1 },
                            onConnect = onConnect,
                            onOpenSettings = { navigateToTab(NuvioTab.SETTINGS) },
                            onDismissMultiPc = { showMultiPcSheet = false },
                            onDismissPrivateListening = { showPrivateListeningSheet = false },
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun NuvioTopChromeSection(
    currentRoute: NuvioRoute,
    connState: ConnState,
    serverState: NuvioScreenState,
    appsSubTab: AppsSubTab,
    visibleAppsSubTabs: List<AppsSubTab>,
    pingMsFlow: StateFlow<Int>,
    isTunnelActive: Boolean,
    curtainActive: Boolean,
    activeMonitor: Int,
    lastError: String?,
    hasSavedProfiles: Boolean,
    privateListeningState: PrivateListeningState,
    activePcName: String,
    hapticsEnabled: Boolean,
    onClearError: () -> Unit,
    onOpenMultiPc: () -> Unit,
    onOpenSettings: () -> Unit,
    onSelectNuvioState: (NuvioScreenState) -> Unit,
    onSelectAppsSubTab: (AppsSubTab) -> Unit,
    onAltTab: () -> Unit,
    onToggleCurtain: () -> Unit,
    onSelectMonitor: (Int) -> Unit,
    onOpenPrivateListening: () -> Unit,
    onStopPrivateListening: () -> Unit,
) {
    val context = LocalContext.current
    if (currentRoute !is NuvioRoute.Remote) {
        NuvioGlassTopBar(
            currentRoute = currentRoute,
            connState = connState,
            serverState = serverState,
            appsSubTab = appsSubTab,
            visibleAppsSubTabs = visibleAppsSubTabs,
            pingMsFlow = pingMsFlow,
            isTunnelActive = isTunnelActive,
            curtainActive = curtainActive,
            activeMonitor = activeMonitor,
            onStatusClick = {
                when {
                    !lastError.isNullOrBlank() -> onClearError()
                    hasSavedProfiles -> onOpenMultiPc()
                    else -> onOpenSettings()
                }
            },
            onSelectNuvioState = onSelectNuvioState,
            onSelectAppsSubTab = onSelectAppsSubTab,
            onAltTab = onAltTab,
            onToggleCurtain = onToggleCurtain,
            onSelectMonitor = onSelectMonitor,
        )
    }
    if (currentRoute is NuvioRoute.Remote && !lastError.isNullOrBlank()) {
        Spacer(Modifier.height(54.dp))
    }
    ConnectionErrorBanner(
        error = lastError,
        onDismiss = {
            if (hapticsEnabled) Haptics.tab(context)
            onClearError()
        },
    )
    if (
        (currentRoute is NuvioRoute.Trackpad || currentRoute is NuvioRoute.Screen) &&
        privateListeningState != PrivateListeningState.IDLE
    ) {
        val pingMs by pingMsFlow.collectAsState()
        PrivateListeningBanner(
            state = privateListeningState,
            pcName = activePcName,
            pingMs = pingMs,
            onOpenSheet = onOpenPrivateListening,
            onStop = onStopPrivateListening,
        )
    }
}

@Composable
private fun PrivateListeningServiceEffects(
    context: android.content.Context,
    conn: NuvioConnection,
    privateListeningState: PrivateListeningState,
    activePcName: String,
    pingMsProvider: () -> Int,
    onHideSheet: () -> Unit,
) {
    DisposableEffect(conn) {
        PrivateListeningBridge.onMutePc = { conn.sendWindow("mute_toggle") }
        PrivateListeningBridge.onStop = {
            conn.stopPrivateListening()
            onHideSheet()
        }
        onDispose {
            PrivateListeningBridge.onMutePc = null
            PrivateListeningBridge.onStop = null
        }
    }

    LaunchedEffect(privateListeningState, activePcName) {
        if (privateListeningState != PrivateListeningState.IDLE) {
            PrivateListeningService.start(context, activePcName, pingMsProvider())
        } else {
            PrivateListeningService.stop(context)
        }
    }
}

@Composable
private fun CallAutoPauseAndSleepEffects(context: android.content.Context, appPrefs: AppPrefs, conn: NuvioConnection) {
    DisposableEffect(context, conn) {
        val observer = com.nuvio.remote.media.CallPauseObserver(
            context = context,
            isPlayingProvider = { conn.bridge.nowPlaying.value?.isPlaying == true },
            resumeAfterCallProvider = { appPrefs.resumeAfterCall },
            onPause = { conn.sendKey("Space") },
            onResume = { conn.sendKey("Space") },
        )
        if (appPrefs.pauseOnCall) observer.start()
        onDispose { observer.stop() }
    }

    val sleepMinutesFlow = remember(conn) {
        conn.bridge.nowPlaying.map { it?.sleepMinutes ?: 0 }.distinctUntilChanged()
    }
    val sleepMins by sleepMinutesFlow.collectAsState(initial = 0)
    LaunchedEffect(sleepMins == 1, appPrefs.sleepFadeOutEnabled) {
        val startVol = conn.bridge.nowPlaying.value?.volume ?: -1
        if (sleepMins == 1 && appPrefs.sleepFadeOutEnabled && startVol > 10) {
            val steps = 6
            for (step in 1..steps) {
                kotlinx.coroutines.delay(9_500L)
                val nextVol = ((startVol * (steps - step)) / steps).coerceAtLeast(0)
                conn.bridge.setVolume(nextVol)
            }
        }
    }
}

@Composable
private fun Phase3EcosystemDialogsHost(
    showMultiPcSheet: Boolean,
    showPrivateListeningSheet: Boolean,
    profiles: List<com.nuvio.remote.pairing.SavedPcProfile>,
    activeProfileId: String?,
    activePcName: String,
    conn: NuvioConnection,
    connState: ConnState,
    pingMsFlow: StateFlow<Int>,
    privateListeningState: PrivateListeningState,
    pairing: PairingManager,
    appPrefs: AppPrefs,
    onProfilesChanged: () -> Unit,
    onConnect: (host: String, port: Int) -> Unit,
    onOpenSettings: () -> Unit,
    onDismissMultiPc: () -> Unit,
    onDismissPrivateListening: () -> Unit,
) {
    if (showMultiPcSheet) {
        val pingMs by pingMsFlow.collectAsState()
        MultiPcSheetDialog(
            profiles = profiles,
            activeProfileId = activeProfileId,
            connState = connState,
            pingMs = pingMs,
            onSelectProfile = { target ->
                onDismissMultiPc()
                val switched = pairing.switchActiveProfile(target.id) ?: target
                appPrefs.savedLanHost = switched.host
                if (switched.tunnelUrl.isNotBlank()) appPrefs.savedTunnelUrl = switched.tunnelUrl
                onProfilesChanged()
                onConnect(switched.host, switched.port)
            },
            onAddPc = {
                onDismissMultiPc()
                onOpenSettings()
            },
            onManageProfiles = {
                onDismissMultiPc()
                onOpenSettings()
            },
            onDismiss = onDismissMultiPc,
        )
    }

    if (showPrivateListeningSheet) {
        val context = LocalContext.current
        val pingMs by pingMsFlow.collectAsState()
        PrivateListeningSheetDialog(
            state = privateListeningState,
            pcName = activePcName,
            pingMs = pingMs,
            onMutePc = { conn.sendWindow("mute_toggle") },
            onVolumeDown = {
                com.nuvio.remote.ui.components.adjustLocalPhoneMediaVolume(
                    context,
                    android.media.AudioManager.ADJUST_LOWER,
                )
            },
            onVolumeUp = {
                com.nuvio.remote.ui.components.adjustLocalPhoneMediaVolume(
                    context,
                    android.media.AudioManager.ADJUST_RAISE,
                )
            },
            onStop = {
                conn.stopPrivateListening()
                onDismissPrivateListening()
            },
            onDismiss = onDismissPrivateListening,
        )
    }
}

private fun resolveDarkTheme(mode: AppThemeMode, systemDark: Boolean): Boolean = when (mode) {
    AppThemeMode.SYSTEM -> systemDark
    AppThemeMode.DARK -> true
    AppThemeMode.LIGHT -> false
}

private fun syncBackStackForTab(backStack: MutableList<NuvioRoute>, tab: NuvioTab) {
    if (backStack.lastOrNull()?.tab == tab) return
    val next = pushNuvioRoute(backStack.toList(), NuvioRoute.fromTab(tab))
    backStack.clear()
    backStack.addAll(next)
}

@Composable
private fun Phase3NuvioOverlaysHost(currentRoute: NuvioRoute, conn: NuvioConnection) {
    val liveTvScreen by conn.bridge.phase3.liveTv.collectAsState()
    val tonightScreen by conn.bridge.phase3.tonight.collectAsState()
    var dismissedLiveTv by remember { mutableStateOf(false) }
    var dismissedTonight by remember { mutableStateOf(false) }

    LaunchedEffect(liveTvScreen == null) {
        if (liveTvScreen == null) dismissedLiveTv = false
    }
    LaunchedEffect(tonightScreen == null) {
        if (tonightScreen == null) dismissedTonight = false
    }

    val inNuvioMode = currentRoute is NuvioRoute.Remote || currentRoute is NuvioRoute.Apps
    LiveTvOverlaySheet(
        screen = liveTvScreen,
        visible = inNuvioMode && liveTvScreen != null && !dismissedLiveTv,
        onDismiss = { dismissedLiveTv = true },
        onLiveTvDo = { conn.bridge.phase3.sendLiveTvDo(it) },
        onKey = { conn.sendKey(it) },
    )
    TonightOverlaySheet(
        screen = tonightScreen,
        visible = inNuvioMode && tonightScreen != null && !dismissedTonight,
        onDismiss = { dismissedTonight = true },
        onTonightDo = { action, num -> conn.bridge.phase3.sendTonightDo(action, num) },
    )
}

@Composable
private fun NuvioRouteHost(
    route: NuvioRoute,
    isScreenImmersive: Boolean,
    conn: NuvioConnection,
    pairing: PairingManager,
    appPrefs: AppPrefs,
    controller: ScreenStreamController,
    connState: ConnState,
    serverState: NuvioScreenState,
    appsSubTab: AppsSubTab,
    wakeInfo: com.nuvio.remote.connection.NuvioWakeInfo?,
    activeMonitor: Int,
    onMonitorChange: (Int) -> Unit,
    curtainActive: Boolean,
    onCurtainChange: (Boolean) -> Unit,
    textInputFocusTick: Long,
    appLanguage: AppLanguage,
    onAppLanguageChange: (AppLanguage) -> Unit,
    appThemeMode: AppThemeMode,
    onAppThemeModeChange: (AppThemeMode) -> Unit,
    appColorTheme: AppColorTheme,
    onAppColorThemeChange: (AppColorTheme) -> Unit,
    trackpadLeftHanded: Boolean,
    onTrackpadLeftHandedChange: (Boolean) -> Unit,
    remoteSwipeMode: Boolean,
    onRemoteSwipeModeChange: (Boolean) -> Unit,
    hapticsEnabled: Boolean,
    onHapticsChange: (Boolean) -> Unit,
    defaultProfile: ScreenProfile,
    onDefaultProfileChange: (ScreenProfile) -> Unit,
    discovered: PcService?,
    onRefreshDiscovery: () -> Unit,
    onConnect: (host: String, port: Int) -> Unit,
    onImmersiveChange: (Boolean) -> Unit,
    onOpenPrivateListening: () -> Unit,
    onOpenCinemaMode: () -> Unit,
    onNavigateTab: (NuvioTab) -> Unit,
    onOpenYouTubeTab: () -> Unit,
    onOpenAppsSubTab: (AppsSubTab) -> Unit,
    hiddenAppsSubTabs: Set<String>,
    onToggleAppsSubTab: (String, Boolean) -> Unit,
    installedVersion: String,
    manualUpdateStatus: ManualUpdateCheckStatus,
    onCheckForUpdates: () -> Unit,
    onOpenMultiPc: () -> Unit,
    onProfilesChanged: () -> Unit,
    activePcName: String,
    isTunnelActive: Boolean,
    remoteVolumeHudEvent: RemoteVolumeHudEvent?,
    recentRemoteSearches: List<String>,
    remotePadHintDismissed: Boolean,
    onDismissRemotePadHint: () -> Unit,
    onSaveRecentRemoteSearch: (String) -> Unit,
    onSetRemoteVolume: (Int) -> Unit,
    onToggleRemoteMute: () -> Unit,
    onRemoteStatusClick: () -> Unit,
    onRemoteSearchOverlayVisibleChange: (Boolean) -> Unit,
    onRemoteNowPlayingVisibleChange: (Boolean) -> Unit = {},
    lateralPadSharedModifier: Modifier = Modifier,
    lateralBottomRowModifier: Modifier = Modifier,
    lateralSplitProgress: Float = 1f,
) {
    val chromeInsets = LocalNuvioChromeInsets.current
    val isCockpitRoute = route is NuvioRoute.Trackpad ||
        (route is NuvioRoute.Screen && !isScreenImmersive)
    val routeModifier = when {
        isScreenImmersive || route is NuvioRoute.Remote -> Modifier.fillMaxSize()
        isCockpitRoute ->
            Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.statusBars)
                .windowInsetsPadding(WindowInsets.navigationBars)
                .padding(top = chromeInsets.topBarHeight, bottom = chromeInsets.bottomDockHeight)
        else ->
            Modifier
                .fillMaxSize()
                .windowInsetsPadding(WindowInsets.statusBars)
                .windowInsetsPadding(WindowInsets.navigationBars)
    }
    Box(modifier = routeModifier) {
        when (route) {
            NuvioRoute.Remote -> RemoteScreen(
                connState = connState,
                activePcName = activePcName,
                isTunnelActive = isTunnelActive,
                serverState = serverState,
                bridge = conn.bridge,
                textInputFocusTick = textInputFocusTick,
                volumeHudEvent = remoteVolumeHudEvent,
                recentSearches = recentRemoteSearches,
                padHintDismissed = remotePadHintDismissed,
                onDismissPadHint = onDismissRemotePadHint,
                onSaveRecentSearch = onSaveRecentRemoteSearch,
                onSetRemoteVolume = onSetRemoteVolume,
                onToggleRemoteMute = onToggleRemoteMute,
                onStatusClick = onRemoteStatusClick,
                onSearchOverlayVisibleChange = onRemoteSearchOverlayVisibleChange,
                onNav = { conn.sendNav(it) },
                onKey = { key ->
                    conn.sendKey(key)
                    if (key == "Y") onOpenYouTubeTab()
                },
                onType = { conn.sendType(it) },
                onSelectState = { conn.sendSetState(it) },
                onOpenAppsTab = { onNavigateTab(NuvioTab.APPS) },
                onOpenAppsSubTab = onOpenAppsSubTab,
                onOpenCinemaMode = onOpenCinemaMode,
                swipePadMode = remoteSwipeMode,
                onSwipePadModeChange = onRemoteSwipeModeChange,
                wakeInfo = wakeInfo,
                onReconnect = {
                    reconnectOrOpenSettings(conn, pairing, appPrefs) {
                        onNavigateTab(NuvioTab.SETTINGS)
                    }
                },
                onNowPlayingVisibleChange = onRemoteNowPlayingVisibleChange,
                lateralPadSharedModifier = lateralPadSharedModifier,
                lateralBottomRowModifier = lateralBottomRowModifier,
                lateralSplitProgress = lateralSplitProgress,
            )
            NuvioRoute.Trackpad -> TrackpadScreen(
                conn = conn,
                initialSensitivity = appPrefs.mouseSensitivity,
                onSensitivityChange = { appPrefs.mouseSensitivity = it },
                leftHanded = trackpadLeftHanded,
                onLeftHandedChange = onTrackpadLeftHandedChange,
                lateralPadSharedModifier = lateralPadSharedModifier,
                lateralBottomRowModifier = lateralBottomRowModifier,
                lateralSplitProgress = lateralSplitProgress,
            )
            NuvioRoute.Screen -> ScreenShareScreen(
                conn = conn,
                controller = controller,
                defaultProfile = defaultProfile,
                onDefaultProfileChange = onDefaultProfileChange,
                activeMonitor = activeMonitor,
                onMonitorChange = onMonitorChange,
                onImmersiveChange = onImmersiveChange,
                curtainActive = curtainActive,
                onCurtainChange = onCurtainChange,
                onOpenPrivateListening = onOpenPrivateListening,
            )
            NuvioRoute.Apps -> AppsScreen(
                subTab = appsSubTab,
                bridge = conn.bridge,
                onKey = { conn.sendKey(it) },
                onWindowAction = { conn.sendWindow(it) },
                onTogglePlayerMode = {
                    val next = if (serverState == NuvioScreenState.PLAYER) {
                        NuvioScreenState.HOME
                    } else {
                        NuvioScreenState.PLAYER
                    }
                    conn.sendSetState(next)
                },
                onOpenRemoteTab = { onNavigateTab(NuvioTab.REMOTE) },
            )
            NuvioRoute.Settings -> {
                val tunnelUrl by conn.tunnelUrl.collectAsState()
                val tunnelStatus by conn.tunnelStatus.collectAsState()
                val tunnelError by conn.tunnelError.collectAsState()
                val tunnelActive by conn.isTunnelActive.collectAsState()
                val autoSyncEnabled by conn.autoSyncEnabled.collectAsState()
                val autoSyncState by conn.autoSyncState.collectAsState()
                SettingsScreen(
                    pairing = pairing,
                    bridge = conn.bridge,
                    wakeInfo = wakeInfo,
                    connState = connState,
                    savedHost = pairing.savedHost ?: "",
                    tunnelUrl = tunnelUrl,
                    tunnelStatus = tunnelStatus,
                    tunnelError = tunnelError,
                    isTunnelActive = tunnelActive,
                    autoSyncEnabled = autoSyncEnabled,
                    autoSyncState = autoSyncState,
                    onFetchAutoSync = { conn.fetchAutoSyncAndConnect() },
                    onConnect = onConnect,
                    onConnectRemoteTunnel = { url -> conn.applyManualTunnelUrlAndConnect(url) },
                    onDisconnect = { conn.disconnect() },
                    appLanguage = appLanguage,
                    onAppLanguageChange = onAppLanguageChange,
                    appThemeMode = appThemeMode,
                    onAppThemeModeChange = onAppThemeModeChange,
                    appColorTheme = appColorTheme,
                    onAppColorThemeChange = onAppColorThemeChange,
                    hapticsEnabled = hapticsEnabled,
                    onHapticsChange = onHapticsChange,
                    trackpadLeftHanded = trackpadLeftHanded,
                    onTrackpadLeftHandedChange = onTrackpadLeftHandedChange,
                    defaultProfile = defaultProfile,
                    onDefaultProfileChange = onDefaultProfileChange,
                    discovered = discovered,
                    onRefreshDiscovery = onRefreshDiscovery,
                    hiddenAppsSubTabs = hiddenAppsSubTabs,
                    onToggleAppsSubTab = onToggleAppsSubTab,
                    installedVersion = installedVersion,
                    manualUpdateStatus = manualUpdateStatus,
                    onCheckForUpdates = onCheckForUpdates,
                    onOpenMultiPc = onOpenMultiPc,
                    onProfilesChanged = onProfilesChanged,
                )
            }
        }
    }
}

@Composable
private fun NuvioGlassTopBar(
    currentRoute: NuvioRoute,
    connState: ConnState,
    serverState: NuvioScreenState,
    appsSubTab: AppsSubTab,
    visibleAppsSubTabs: List<AppsSubTab>,
    pingMsFlow: StateFlow<Int>,
    isTunnelActive: Boolean,
    curtainActive: Boolean,
    activeMonitor: Int,
    onStatusClick: () -> Unit,
    onSelectNuvioState: (NuvioScreenState) -> Unit,
    onSelectAppsSubTab: (AppsSubTab) -> Unit,
    onAltTab: () -> Unit,
    onToggleCurtain: () -> Unit,
    onSelectMonitor: (Int) -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val reducedMotion = LocalReducedMotion.current
    val scheme = LocalNuvioColors.current
    val accent = accentForScreen(serverState)
    val barTint = when {
        connState is ConnState.Failed -> scheme.statusError
        connState is ConnState.Connecting -> scheme.statusWarning
        currentRoute is NuvioRoute.Remote && accent.surfaceTint.alpha > 0.01f -> accent.primary
        else -> Color.Unspecified
    }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = NuvioLayout.screenHorizontalMargin, vertical = 4.dp)
            .height(NuvioLayout.minTouchTarget)
            .nuvioGlass(
                shape = CircleShape,
                variant = GlassVariant.REGULAR,
                elevated = connState is ConnState.Connected,
                accentTint = barTint,
            )
            .padding(start = 14.dp, end = 6.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .weight(1f)
                .animateContentSize(animationSpec = NuvioSemanticMotion.liquidSpringDefault(reducedMotion))
                .defaultMinSize(minHeight = NuvioLayout.minTouchTarget)
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    if (hapticsEnabled) Haptics.tab(context)
                    onStatusClick()
                },
        ) {
            StatusLed(connState = connState)
            Spacer(Modifier.width(7.dp))
            TopBarConnectionStatusText(
                connState = connState,
                isTunnelActive = isTunnelActive,
                pingMsFlow = pingMsFlow,
            )
        }

        Spacer(Modifier.width(6.dp))
        TopBarContextSlot(
            currentRoute = currentRoute,
            connState = connState,
            serverState = serverState,
            appsSubTab = appsSubTab,
            visibleAppsSubTabs = visibleAppsSubTabs,
            curtainActive = curtainActive,
            activeMonitor = activeMonitor,
            onSelectNuvioState = onSelectNuvioState,
            onSelectAppsSubTab = onSelectAppsSubTab,
            onAltTab = onAltTab,
            onToggleCurtain = onToggleCurtain,
            onSelectMonitor = onSelectMonitor,
        )
    }
}

@Composable
private fun TopBarConnectionStatusText(connState: ConnState, isTunnelActive: Boolean, pingMsFlow: StateFlow<Int>) {
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    val pingMs by pingMsFlow.collectAsState()
    val statusText = when (connState) {
        is ConnState.Connected -> {
            val routeLabel = if (isTunnelActive) {
                l10n(lang, "Remote", "Remoto")
            } else {
                l10n(lang, "Home (Wi-Fi)", "Casa (Wi-Fi)")
            }
            if (pingMs > 0) {
                "$routeLabel • $pingMs ms"
            } else {
                l10n(lang, "Connected ($routeLabel)", "Conectado ($routeLabel)")
            }
        }
        is ConnState.Connecting -> l10n(lang, "Connecting…", "Conectando…")
        is ConnState.Failed -> l10n(lang, "Offline", "Sem conexão")
        is ConnState.Disconnected -> l10n(lang, "Pair PC", "Parear PC")
    }
    NuvioText(
        text = statusText,
        style = NuvioTypography.TabularMeta,
        color = scheme.textPrimary,
        maxLines = 1,
        overflow = TextOverflow.Ellipsis,
    )
}

@Composable
private fun TopBarContextSlot(
    currentRoute: NuvioRoute,
    connState: ConnState,
    serverState: NuvioScreenState,
    appsSubTab: AppsSubTab,
    visibleAppsSubTabs: List<AppsSubTab>,
    curtainActive: Boolean,
    activeMonitor: Int,
    onSelectNuvioState: (NuvioScreenState) -> Unit,
    onSelectAppsSubTab: (AppsSubTab) -> Unit,
    onAltTab: () -> Unit,
    onToggleCurtain: () -> Unit,
    onSelectMonitor: (Int) -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current

    when (currentRoute) {
        NuvioRoute.Remote -> NuvioModeSegmentedControl(
            serverState = serverState,
            onSelectState = { state ->
                if (hapticsEnabled) Haptics.toggle(context)
                onSelectNuvioState(state)
            },
        )
        NuvioRoute.Apps -> AppsSubTabSegmentedControl(
            selectedTab = appsSubTab,
            visibleTabs = visibleAppsSubTabs,
            onSelect = { target ->
                if (hapticsEnabled) Haptics.toggle(context)
                onSelectAppsSubTab(target)
            },
        )
        NuvioRoute.Trackpad -> Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            TopActionPill(
                label = "Alt+Tab",
                icon = Icons.Rounded.SwapHoriz,
                active = false,
                onClick = {
                    if (hapticsEnabled) Haptics.action(context)
                    onAltTab()
                },
            )
            TopActionPill(
                label = l10n("Curtain", "Cortina"),
                icon = Icons.Rounded.VisibilityOff,
                active = curtainActive,
                onClick = {
                    if (hapticsEnabled) Haptics.toggle(context)
                    onToggleCurtain()
                },
            )
        }
        NuvioRoute.Screen -> Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
            TopActionPill(
                label = "PC 1",
                icon = null,
                active = activeMonitor == 1,
                onClick = {
                    if (hapticsEnabled) Haptics.toggle(context)
                    onSelectMonitor(1)
                },
            )
            TopActionPill(
                label = "TV 2",
                icon = null,
                active = activeMonitor == 2,
                onClick = {
                    if (hapticsEnabled) Haptics.toggle(context)
                    onSelectMonitor(2)
                },
            )
        }
        NuvioRoute.Settings -> Box(
            modifier = Modifier
                .height(NuvioLayout.chipHeight)
                .clip(CircleShape)
                .background(scheme.contentCellSurface)
                .border(1.dp, scheme.contentBorder, CircleShape)
                .padding(horizontal = 12.dp),
            contentAlignment = Alignment.Center,
        ) {
            NuvioText(
                text = if (connState is ConnState.Connected) {
                    l10n("Paired", "Pareamento ativo")
                } else {
                    l10n("Not paired", "Não pareado")
                },
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.textSecondary,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun NuvioModeSegmentedControl(serverState: NuvioScreenState, onSelectState: (NuvioScreenState) -> Unit) {
    val lang = LocalAppLanguage.current
    val activeIdx = when (serverState) {
        NuvioScreenState.PLAYER -> 1
        NuvioScreenState.SEARCH -> 2
        NuvioScreenState.HOME, NuvioScreenState.DETAIL, NuvioScreenState.UNKNOWN -> 0
    }
    val items = remember(lang) {
        listOf(
            l10n(lang, "Browse", "Navegar") to NuvioScreenState.HOME,
            "Player" to NuvioScreenState.PLAYER,
            l10n(lang, "Keyboard", "Teclado") to NuvioScreenState.SEARCH,
        )
    }
    com.nuvio.remote.ui.components.LiquidSegmentedControl(
        labels = items.map { it.first },
        selectedIndex = activeIdx,
        onSelectIndex = { idx ->
            items.getOrNull(idx)?.second?.let { target ->
                if (target != serverState) onSelectState(target)
            }
        },
        pillHeight = 32.dp,
        itemHorizontalPadding = 8.dp,
    )
}

@Composable
private fun AppsSubTabSegmentedControl(
    selectedTab: AppsSubTab,
    visibleTabs: List<AppsSubTab>,
    onSelect: (AppsSubTab) -> Unit,
) {
    val lang = LocalAppLanguage.current
    val scheme = LocalNuvioColors.current
    if (visibleTabs.size <= 1) {
        val onlyTab = visibleTabs.firstOrNull() ?: AppsSubTab.MODULES
        Box(
            modifier = Modifier
                .height(30.dp)
                .clip(CircleShape)
                .background(scheme.pillActiveBgTop)
                .border(1.dp, scheme.pillActiveBorder, CircleShape)
                .padding(horizontal = 12.dp),
            contentAlignment = Alignment.Center,
        ) {
            NuvioText(
                text = onlyTab.label(lang),
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.pillActiveFg,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        return
    }
    val isScrollable = visibleTabs.size >= 5
    val segmented = @Composable {
        com.nuvio.remote.ui.components.LiquidSegmentedControl(
            labels = visibleTabs.map { it.label(lang) },
            selectedIndex = visibleTabs.indexOf(selectedTab).coerceAtLeast(0),
            onSelectIndex = { idx ->
                visibleTabs.getOrNull(idx)?.let { target ->
                    if (target != selectedTab) onSelect(target)
                }
            },
            pillHeight = 30.dp,
            itemHorizontalPadding = when {
                isScrollable -> 12.dp
                visibleTabs.size >= 4 -> 6.dp
                else -> 10.dp
            },
        )
    }
    if (isScrollable) {
        Row(modifier = Modifier.horizontalScroll(rememberScrollState())) {
            segmented()
        }
    } else {
        segmented()
    }
}

@Composable
private fun TopActionPill(label: String, icon: ImageVector?, active: Boolean, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val activeBrush = rememberPillActiveBrush(scheme)
    val fgColor = if (active) scheme.pillActiveFg else scheme.textPrimary
    val pressState = rememberNuvioGlassPressState(growthDp = 14.dp)
    Box(
        modifier = Modifier
            .defaultMinSize(minWidth = NuvioLayout.minTouchTarget, minHeight = NuvioLayout.minTouchTarget)
            .nuvioGlassPress(state = pressState, inflate = true)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            modifier = Modifier
                .height(NuvioLayout.chipHeight)
                .then(
                    if (active) {
                        Modifier
                            .clip(CircleShape)
                            .background(activeBrush)
                            .border(1.dp, scheme.pillActiveBorder, CircleShape)
                    } else {
                        Modifier.nuvioGlass(
                            shape = CircleShape,
                            variant = GlassVariant.REGULAR,
                            interaction = NuvioGlassInteractionSpec(
                                isButton = true,
                                pressState = pressState,
                            ),
                        )
                    },
                )
                .padding(horizontal = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            icon?.let {
                NuvioIcon(
                    imageVector = it,
                    contentDescription = label,
                    tint = fgColor,
                    modifier = Modifier.size(14.dp),
                )
            }
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelCompact,
                color = fgColor,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

@Composable
private fun ConnectionErrorBanner(error: String?, onDismiss: () -> Unit) {
    val err = error?.takeIf { it.isNotBlank() } ?: return
    val scheme = LocalNuvioColors.current
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = NuvioLayout.screenHorizontalMargin, vertical = 2.dp)
            .heightIn(min = NuvioLayout.minTouchTarget)
            .nuvioGlass(
                shape = RoundedCornerShape(NuvioRadius.button),
                variant = GlassVariant.REGULAR,
                elevated = true,
                accentTint = scheme.statusError,
            )
            .clickable(onClick = onDismiss)
            .padding(horizontal = 14.dp, vertical = 8.dp),
        contentAlignment = Alignment.CenterStart,
    ) {
        NuvioText(
            text = err,
            style = NuvioTypography.KeyLabelCompact,
            color = scheme.statusError,
            maxLines = 2,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun NuvioGlassDock(selectedTab: NuvioTab, onSelectTab: (NuvioTab) -> Unit) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val reducedMotion = LocalReducedMotion.current
    val scheme = LocalNuvioColors.current
    val density = LocalDensity.current
    val tabs = NuvioTab.entries
    val selectedIndex = tabs.indexOf(selectedTab).coerceAtLeast(0)
    val dragState = rememberDampedDockDragState(selectedIndex = selectedIndex, tabCount = tabs.size)
    val tabsReplicaLayer = rememberGraphicsLayer()
    val latestOnSelectTab by rememberUpdatedState(onSelectTab)
    val latestSelectedTab by rememberUpdatedState(selectedTab)
    val latestHapticsEnabled by rememberUpdatedState(hapticsEnabled)

    LaunchedEffect(selectedIndex, reducedMotion) {
        dragState.syncSelectedIndex(selectedIndex, reducedMotion)
    }

    val activeBrush = rememberPillActiveBrush(scheme)
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .graphicsLayer { clip = false }
            .padding(horizontal = NuvioLayout.screenHorizontalMargin, vertical = 6.dp),
    ) {
        BoxWithConstraints(
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp)
                .graphicsLayer { clip = false }
                .nuvioGlass(
                    shape = CircleShape,
                    variant = GlassVariant.REGULAR,
                    elevated = true,
                    interaction = NuvioGlassInteractionSpec(sheet = false),
                )
                .padding(horizontal = 5.dp),
        ) {
            val slotWidth = maxWidth / tabs.size
            val slotWidthPx = with(density) { slotWidth.toPx() }
            val dockHeightPx = with(density) { 56.dp.toPx() }

            // Resting high-contrast pill (fades out cleanly during first 15% of pressProgress)
            val pillStretchX = if (reducedMotion) 1f else 1f + dragState.velocityStretch
            val pillStretchY = if (reducedMotion) 1f else 1f - dragState.velocityStretch * 0.4f
            Box(
                modifier = Modifier
                    .align(Alignment.CenterStart)
                    .graphicsLayer {
                        translationX = dragState.currentPosition * slotWidthPx
                        scaleX = pillStretchX
                        scaleY = pillStretchY
                        alpha = if (reducedMotion) 1f else dragState.restingPillAlpha
                    }
                    .width(slotWidth)
                    .height(NuvioLayout.topIconButtonSize)
                    .clip(CircleShape)
                    .background(activeBrush)
                    .border(1.dp, scheme.pillActiveBorder, CircleShape),
            )

            // Interactive tab row recorded into tabsReplicaLayer for LiquidDockLens optical magnification
            Row(
                modifier = Modifier
                    .align(Alignment.Center)
                    .fillMaxWidth()
                    .height(48.dp)
                    .pointerInput(tabs, slotWidthPx, reducedMotion) {
                        awaitPointerEventScope {
                            var activeDrag = false
                            while (true) {
                                val event = awaitPointerEvent()
                                val change = event.changes.firstOrNull() ?: continue
                                if (change.pressed) {
                                    val dx = change.position.x - change.previousPosition.x
                                    if (!activeDrag) {
                                        activeDrag = true
                                        dragState.startDrag(
                                            change.position.x,
                                            change.position.y,
                                            slotWidthPx,
                                            reducedMotion,
                                        )
                                    } else {
                                        dragState.updateDrag(
                                            change.position.x,
                                            change.position.y,
                                            dx,
                                            slotWidthPx,
                                            reducedMotion,
                                        )
                                    }
                                } else if (activeDrag) {
                                    activeDrag = false
                                    val targetIdx = dragState.endDrag(reducedMotion)
                                    val targetTab = tabs.getOrNull(targetIdx) ?: latestSelectedTab
                                    if (latestHapticsEnabled) Haptics.tab(context)
                                    latestOnSelectTab(targetTab)
                                }
                            }
                        }
                    }
                    .drawWithContent {
                        val w = size.width.toInt().coerceAtLeast(1)
                        val h = size.height.toInt().coerceAtLeast(1)
                        tabsReplicaLayer.record(size = IntSize(w, h)) {
                            this@drawWithContent.drawContent()
                        }
                        drawLayer(tabsReplicaLayer)
                    },
                verticalAlignment = Alignment.CenterVertically,
            ) {
                tabs.forEach { item ->
                    DockTabButton(
                        tab = item,
                        selected = item == selectedTab && dragState.pressProgress < 0.25f,
                        reducedMotion = reducedMotion,
                        modifier = Modifier.weight(1f).height(48.dp),
                        onClick = {
                            if (hapticsEnabled) Haptics.tab(context)
                            onSelectTab(item)
                        },
                    )
                }
            }

            // Crystalline LiquidDockLens droplet (1.34x, blur 8dp->0dp,
            // chromatic dispersion + 1.18x icon magnification)
            LiquidDockLensOverlay(
                dragState = dragState,
                slotWidthPx = slotWidthPx,
                dockHeightPx = dockHeightPx,
                tabsReplicaLayer = tabsReplicaLayer,
                modifier = Modifier.align(Alignment.TopStart),
            )
        }
    }
}

@Composable
private fun DockTabButton(
    tab: NuvioTab,
    selected: Boolean,
    reducedMotion: Boolean,
    modifier: Modifier = Modifier,
    onClick: () -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    val label = tab.label(lang)
    val scale by animateFloatAsState(
        targetValue = if (selected && !reducedMotion) 1.03f else 1f,
        animationSpec = NuvioMotion.smoothSpring(reducedMotion),
        label = "dock_item_scale",
    )
    val contentColor = if (selected) scheme.pillActiveFg else scheme.textSecondary
    val icon = when (tab) {
        NuvioTab.REMOTE -> Icons.Rounded.SettingsRemote
        NuvioTab.TRACKPAD -> Icons.Rounded.TouchApp
        NuvioTab.SCREEN -> Icons.Rounded.DesktopWindows
        NuvioTab.APPS -> Icons.Rounded.Apps
        NuvioTab.SETTINGS -> Icons.Rounded.Settings
    }

    Column(
        modifier = modifier
            .defaultMinSize(minHeight = 48.dp)
            .graphicsLayer {
                scaleX = scale
                scaleY = scale
            }
            .clip(CircleShape)
            .semantics {
                role = Role.Tab
                this.selected = selected
                onClick(label = label) {
                    onClick()
                    true
                }
            },
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.Center,
    ) {
        NuvioIcon(
            imageVector = icon,
            contentDescription = label,
            tint = contentColor,
            modifier = Modifier.size(19.dp),
        )
        Spacer(Modifier.height(2.dp))
        NuvioText(
            text = label,
            style = NuvioTypography.DockTabLabel.copy(
                fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
            ),
            color = contentColor,
            maxLines = 1,
            softWrap = false,
            overflow = TextOverflow.Ellipsis,
        )
    }
}

@Composable
private fun rememberNuvioChromeInsets(
    isScreenImmersive: Boolean,
    topChromeHeightPx: Int,
    bottomDockHeightPx: Int,
): NuvioChromeInsets {
    if (isScreenImmersive) return NuvioChromeInsets()
    val density = LocalDensity.current
    return NuvioChromeInsets(
        topBarHeight = with(density) { topChromeHeightPx.toDp() }.coerceAtLeast(68.dp),
        bottomDockHeight = with(density) { bottomDockHeightPx.toDp() }.coerceAtLeast(72.dp),
    )
}

@Composable
private fun BoxScope.NuvioFloatingTopChrome(
    visible: Boolean,
    onHeightChange: (Int) -> Unit,
    content: @Composable () -> Unit,
) {
    if (!visible) return
    Box(
        modifier = Modifier
            .align(Alignment.TopCenter)
            .fillMaxWidth()
            .windowInsetsPadding(WindowInsets.statusBars)
            .onSizeChanged { onHeightChange(it.height) },
    ) { content() }
}

@Composable
private fun BoxScope.NuvioFloatingBottomDock(
    visible: Boolean,
    onHeightChange: (Int) -> Unit,
    content: @Composable () -> Unit,
) {
    if (!visible) return
    Box(
        modifier = Modifier
            .align(Alignment.BottomCenter)
            .fillMaxWidth()
            .windowInsetsPadding(WindowInsets.navigationBars)
            .onSizeChanged { onHeightChange(it.height) },
    ) { content() }
}
