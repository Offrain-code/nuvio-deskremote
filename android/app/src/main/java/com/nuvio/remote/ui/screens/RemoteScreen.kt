package com.nuvio.remote.ui.screens

import androidx.activity.compose.BackHandler
import androidx.annotation.VisibleForTesting
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.AnimatedVisibilityScope
import androidx.compose.animation.BoundsTransform
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionLayout
import androidx.compose.animation.SharedTransitionScope
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.tween
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Fullscreen
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import com.nuvio.remote.connection.ConnState
import com.nuvio.remote.connection.NuvioBridgeStateHolder
import com.nuvio.remote.connection.NuvioBridgeStatus
import com.nuvio.remote.connection.NuvioScreenState
import com.nuvio.remote.connection.NuvioWakeInfo
import com.nuvio.remote.connection.NuvioWakeOnLan
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.components.StatusLed
import com.nuvio.remote.ui.components.rememberRemoteBitmap
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioChromeInsets
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.LocalReducedMotion
import com.nuvio.remote.ui.theme.NuvioSemanticMotion
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioGlass
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

private const val HERO_POSTER_MAX_PX = 640
private const val ACTIVE_KEYBOARD_CYAN = 0xFF38BDF8

internal data class RemoteCockpitMetrics(
    val horizontalPadding: Dp,
    val rockerWidth: Dp,
    val rockerHeight: Dp,
    val dpadDiameter: Dp,
    val centerOkSize: Dp,
    val satelliteSize: Dp,
    val sideGap: Dp,
)

private val COMPACT_NARROW_MAX_WIDTH = 345.dp
private val COMPACT_NARROW_MAX_HEIGHT = 430.dp
private val COMPACT_STD_MAX_WIDTH = 375.dp
private val COMPACT_STD_MAX_HEIGHT = 490.dp
private const val LARGE_FONT_SCALE = 1.20f

@VisibleForTesting
internal fun computeCockpitMetrics(
    maxWidth: Dp,
    maxHeight: Dp,
    isPlayer: Boolean,
    isSheetExpanded: Boolean = false,
    fontScale: Float = 1f,
): RemoteCockpitMetrics {
    val isNarrow = maxWidth < COMPACT_NARROW_MAX_WIDTH || maxHeight < COMPACT_NARROW_MAX_HEIGHT
    if (isNarrow) {
        val hPad = 10.dp
        val rockerW = 48.dp
        val maxFitDpad = (maxWidth - hPad * 2 - rockerW * 2 - 16.dp).coerceAtLeast(144.dp)
        return RemoteCockpitMetrics(
            horizontalPadding = hPad,
            rockerWidth = rockerW,
            rockerHeight = 144.dp,
            dpadDiameter = minOf(156.dp, maxFitDpad),
            centerOkSize = 48.dp,
            satelliteSize = 36.dp,
            sideGap = 4.dp,
        )
    }

    val isStandard = maxWidth <= COMPACT_STD_MAX_WIDTH ||
        maxHeight <= COMPACT_STD_MAX_HEIGHT ||
        isPlayer ||
        isSheetExpanded ||
        fontScale >= LARGE_FONT_SCALE
    if (isStandard) {
        val hPad = 14.dp
        val rockerW = if (maxWidth < 360.dp) 48.dp else 50.dp
        val targetDpad = if (isPlayer) 160.dp else 166.dp
        val maxFitDpad = (maxWidth - hPad * 2 - rockerW * 2 - 16.dp).coerceAtLeast(144.dp)
        return RemoteCockpitMetrics(
            horizontalPadding = hPad,
            rockerWidth = rockerW,
            rockerHeight = if (isPlayer) 148.dp else 156.dp,
            dpadDiameter = minOf(targetDpad, maxFitDpad),
            centerOkSize = if (isPlayer) 48.dp else 52.dp,
            satelliteSize = 38.dp,
            sideGap = if (isPlayer) 6.dp else 8.dp,
        )
    }

    val hPad = 16.dp
    val rockerW = 52.dp
    val maxFitDpad = (maxWidth - hPad * 2 - rockerW * 2 - 16.dp).coerceAtLeast(166.dp)
    return RemoteCockpitMetrics(
        horizontalPadding = hPad,
        rockerWidth = rockerW,
        rockerHeight = 170.dp,
        dpadDiameter = minOf(186.dp, maxFitDpad),
        centerOkSize = 64.dp,
        satelliteSize = 42.dp,
        sideGap = 12.dp,
    )
}

private fun requestSheetData(bridge: NuvioBridgeStateHolder, target: PlayerSheetType) {
    when (target) {
        PlayerSheetType.SUBTITLES -> bridge.requestSubtitles()
        PlayerSheetType.AUDIO -> bridge.requestAudio()
        PlayerSheetType.SOURCES -> bridge.requestSources(force = false)
        PlayerSheetType.QUEUE -> bridge.requestQueue()
        PlayerSheetType.LYRICS -> bridge.phase3.requestLyrics()
        else -> Unit
    }
}

/**
 * Main Nuvio Mode Living Media Companion (DESIGN-SPEC §5.22):
 * State 1 (Navigation + Gestures|Arrows pad + Mini-Player/Live TV bar),
 * State 2 (Living Now Playing with dynamic poster Ambient Glow),
 * Overlay (Keyboard + Voice Search anchored via imePadding()),
 * and floating 2.2s Volume + Mute HUD driven by hardware volume keys.
 */
@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
fun RemoteScreen(
    connState: ConnState,
    activePcName: String,
    isTunnelActive: Boolean,
    serverState: NuvioScreenState,
    bridge: NuvioBridgeStateHolder,
    textInputFocusTick: Long,
    volumeHudEvent: RemoteVolumeHudEvent?,
    recentSearches: List<String>,
    padHintDismissed: Boolean,
    onDismissPadHint: () -> Unit,
    onSaveRecentSearch: (String) -> Unit,
    onSetRemoteVolume: (Int) -> Unit,
    onToggleRemoteMute: () -> Unit,
    onStatusClick: () -> Unit,
    onSearchOverlayVisibleChange: (Boolean) -> Unit,
    onNav: (String) -> Unit,
    onKey: (String) -> Unit,
    onType: (String) -> Unit,
    onSelectState: (NuvioScreenState) -> Unit,
    onOpenAppsTab: () -> Unit,
    onOpenAppsSubTab: (com.nuvio.remote.connection.AppsSubTab) -> Unit = {},
    onOpenCinemaMode: () -> Unit = {},
    swipePadMode: Boolean = true,
    onSwipePadModeChange: (Boolean) -> Unit = {},
    wakeInfo: NuvioWakeInfo? = null,
    onReconnect: () -> Unit = {},
    onNowPlayingVisibleChange: (Boolean) -> Unit = {},
    lateralPadSharedModifier: Modifier = Modifier,
    lateralBottomRowModifier: Modifier = Modifier,
    lateralSplitProgress: Float = 0f,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val reducedMotion = LocalReducedMotion.current
    val chromeInsets = LocalNuvioChromeInsets.current
    val bridgeStatus by bridge.status.collectAsState()
    val nowPlaying by bridge.nowPlaying.collectAsState()
    val liveTvScreen by bridge.phase3.liveTv.collectAsState()
    val sources by bridge.sources.collectAsState()
    val subtitles by bridge.subtitles.collectAsState()
    val audioTracks by bridge.audioTracks.collectAsState()
    val musicQueue by bridge.musicQueue.collectAsState()
    val lyrics by bridge.phase3.lyrics.collectAsState()

    var activeSheet by remember { mutableStateOf(PlayerSheetType.NONE) }
    var searchOverlayOpen by rememberSaveable { mutableStateOf(false) }
    var minimizedMediaKey by rememberSaveable { mutableStateOf<String?>(null) }

    val activeMediaKey = nowPlayingMediaKey(nowPlaying)
    val isLiveTv = isLiveTvSession(nowPlaying, liveTvScreen != null)
    val showNowPlaying = shouldAutoShowNowPlaying(nowPlaying, serverState, minimizedMediaKey)

    LaunchedEffect(showNowPlaying) {
        onNowPlayingVisibleChange(showNowPlaying)
    }

    RemoteScreenEffects(
        activeMediaKey = activeMediaKey,
        minimizedMediaKey = minimizedMediaKey,
        serverState = serverState,
        searchOverlayOpen = searchOverlayOpen,
        sources = sources,
        activeSheet = activeSheet,
        onResetMinimized = { minimizedMediaKey = null },
        onOpenSearchOverlay = { searchOverlayOpen = true },
        onSearchOverlayVisibleChange = onSearchOverlayVisibleChange,
        onActiveSheetChange = { activeSheet = it },
    )

    BackHandler(enabled = activeSheet != PlayerSheetType.NONE) {
        activeSheet = PlayerSheetType.NONE
    }

    val posterBitmap = rememberRemoteBitmap(nowPlaying?.imageUrl, maxDimensionPx = HERO_POSTER_MAX_PX)
    val posterColor = remember(posterBitmap) { extractPosterAmbientColor(posterBitmap) }

    Box(modifier = modifier.fillMaxSize()) {
        if (showNowPlaying) {
            NowPlayingAmbientGlowBackdrop(posterColor = posterColor)
        }

        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding()
                .navigationBarsPadding()
                .padding(bottom = if (searchOverlayOpen) 0.dp else chromeInsets.bottomDockHeight),
        ) {
            RemoteMinimalTopBar(
                connState = connState,
                activePcName = activePcName,
                isTunnelActive = isTunnelActive,
                showMinimize = showNowPlaying,
                keyboardActive = searchOverlayOpen,
                wakeInfo = wakeInfo,
                onReconnect = onReconnect,
                onMinimize = {
                    if (hapticsEnabled) Haptics.tab(context)
                    minimizedMediaKey = activeMediaKey ?: FALLBACK_MEDIA_KEY
                },
                onStatusClick = onStatusClick,
                onToggleKeyboard = {
                    if (hapticsEnabled) Haptics.tab(context)
                    val next = !searchOverlayOpen
                    searchOverlayOpen = next
                    val canOpenSearch = !showNowPlaying && serverState != NuvioScreenState.PLAYER
                    if (next && canOpenSearch && serverState != NuvioScreenState.SEARCH) {
                        onNav("search")
                    }
                },
                onFullscreen = {
                    if (hapticsEnabled) Haptics.action(context)
                    onKey("F11")
                },
            )

            SharedTransitionLayout(
                modifier = Modifier.weight(1f).fillMaxWidth(),
            ) {
                val playerBoundsTransform = remember(reducedMotion) {
                    BoundsTransform { _, _ -> NuvioSemanticMotion.liquidSpringDefault(reducedMotion) }
                }
                AnimatedContent(
                    targetState = showNowPlaying,
                    transitionSpec = {
                        if (reducedMotion) {
                            (EnterTransition.None togetherWith ExitTransition.None)
                                .using(SizeTransform(clip = false))
                        } else {
                            (
                                fadeIn(tween(NuvioSemanticMotion.SPATIAL_CROSSFADE_DURATION_MS)) togetherWith
                                    fadeOut(tween(NuvioSemanticMotion.PAD_RECEDE_DURATION_MS))
                                ).using(SizeTransform(clip = false))
                        }
                    },
                    label = "remoteLivingState",
                    modifier = Modifier.fillMaxSize(),
                ) { isNowPlayingState ->
                    RemoteBodyContent(
                        showNowPlaying = isNowPlayingState,
                        nowPlaying = nowPlaying,
                        posterBitmap = posterBitmap,
                        posterColor = posterColor,
                        bridgeConnected = bridgeStatus == NuvioBridgeStatus.CONNECTED,
                        isLiveTv = isLiveTv,
                        activeSheet = activeSheet,
                        swipePadMode = swipePadMode,
                        showGestureHint = !padHintDismissed,
                        sharedTransitionScope = this@SharedTransitionLayout,
                        animatedVisibilityScope = this@AnimatedContent,
                        playerBoundsTransform = playerBoundsTransform,
                        reducedMotion = reducedMotion,
                        lateralPadSharedModifier = lateralPadSharedModifier,
                        lateralBottomRowModifier = lateralBottomRowModifier,
                        lateralSplitProgress = lateralSplitProgress,
                        onSelectMode = onSwipePadModeChange,
                        onDismissHint = onDismissPadHint,
                        onMinimize = {
                            if (hapticsEnabled) Haptics.tab(context)
                            minimizedMediaKey = activeMediaKey ?: FALLBACK_MEDIA_KEY
                        },
                        onExpandPlayer = { minimizedMediaKey = null },
                        onNav = onNav,
                        onKey = onKey,
                        onOpenSearch = { searchOverlayOpen = true },
                        onOpenAppsTab = onOpenAppsTab,
                        onOpenAppsSubTab = onOpenAppsSubTab,
                        onSeekTo = { bridge.seekTo(it) },
                        onControl = { action, value -> bridge.sendControl(action, value) },
                        onOpenSheet = { target ->
                            if (target == PlayerSheetType.SOURCES) {
                                bridge.requestSources(force = true)
                            } else {
                                requestSheetData(bridge, target)
                            }
                            activeSheet = target
                        },
                        onOpenCinemaMode = onOpenCinemaMode,
                    )
                }
            }
        }

        RemoteVolumeHud(
            event = volumeHudEvent,
            onSetVolume = onSetRemoteVolume,
            onToggleMute = onToggleRemoteMute,
            modifier = Modifier
                .align(Alignment.TopCenter)
                .statusBarsPadding()
                .padding(top = 58.dp),
        )

        RemoteSearchOverlay(
            visible = searchOverlayOpen,
            recentSearches = recentSearches,
            textInputFocusTick = textInputFocusTick,
            onSendType = onType,
            onKey = onKey,
            onSaveRecentSearch = onSaveRecentSearch,
            onDismiss = {
                searchOverlayOpen = false
                if (serverState == NuvioScreenState.SEARCH) {
                    onSelectState(NuvioScreenState.HOME)
                }
            },
        )

        PlayerOverlaySheetHost(
            sheet = activeSheet,
            nowPlaying = nowPlaying,
            subtitles = subtitles,
            audioTracks = audioTracks,
            sources = sources,
            musicQueue = musicQueue,
            lyrics = lyrics,
            onDismiss = { activeSheet = PlayerSheetType.NONE },
            onPickSubtitle = { bridge.pickSubtitle(it) },
            onPickAudio = { bridge.pickAudio(it) },
            onRequestSources = { bridge.requestSources(force = true) },
            onPickSource = { bridge.pickSource(it) },
            onQueueAction = { action, videoId -> bridge.queueAction(action, videoId) },
            onRefreshLyrics = { bridge.phase3.requestLyrics() },
            onSeekTo = { bridge.seekTo(it) },
            onControl = { action, value -> bridge.sendControl(action, value) },
            onKey = onKey,
        )
    }
}

@Composable
private fun RemoteScreenEffects(
    activeMediaKey: String?,
    minimizedMediaKey: String?,
    serverState: NuvioScreenState,
    searchOverlayOpen: Boolean,
    sources: com.nuvio.remote.connection.NuvioSourceList?,
    activeSheet: PlayerSheetType,
    onResetMinimized: () -> Unit,
    onOpenSearchOverlay: () -> Unit,
    onSearchOverlayVisibleChange: (Boolean) -> Unit,
    onActiveSheetChange: (PlayerSheetType) -> Unit,
) {
    LaunchedEffect(activeMediaKey) {
        if (activeMediaKey != null && minimizedMediaKey != activeMediaKey) {
            onResetMinimized()
        }
    }
    LaunchedEffect(serverState) {
        if (serverState == NuvioScreenState.SEARCH) onOpenSearchOverlay()
    }
    LaunchedEffect(searchOverlayOpen, activeSheet) {
        onSearchOverlayVisibleChange(searchOverlayOpen || activeSheet != PlayerSheetType.NONE)
    }
    LaunchedEffect(sources == null) {
        if (sources == null && activeSheet == PlayerSheetType.SOURCES) {
            onActiveSheetChange(PlayerSheetType.NONE)
        }
    }
}

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
private fun RemoteBodyContent(
    showNowPlaying: Boolean,
    nowPlaying: com.nuvio.remote.connection.NuvioNowPlaying?,
    posterBitmap: android.graphics.Bitmap?,
    posterColor: Color?,
    bridgeConnected: Boolean,
    isLiveTv: Boolean,
    activeSheet: PlayerSheetType,
    swipePadMode: Boolean,
    showGestureHint: Boolean,
    sharedTransitionScope: SharedTransitionScope,
    animatedVisibilityScope: AnimatedVisibilityScope,
    playerBoundsTransform: BoundsTransform,
    reducedMotion: Boolean,
    lateralPadSharedModifier: Modifier = Modifier,
    lateralBottomRowModifier: Modifier = Modifier,
    lateralSplitProgress: Float = 0f,
    onSelectMode: (Boolean) -> Unit,
    onDismissHint: () -> Unit,
    onMinimize: () -> Unit,
    onExpandPlayer: () -> Unit,
    onNav: (String) -> Unit,
    onKey: (String) -> Unit,
    onOpenSearch: () -> Unit,
    onOpenAppsTab: () -> Unit,
    onOpenAppsSubTab: (com.nuvio.remote.connection.AppsSubTab) -> Unit,
    onSeekTo: (Long) -> Unit,
    onControl: (action: String, value: Int?) -> Unit,
    onOpenSheet: (PlayerSheetType) -> Unit,
    onOpenCinemaMode: () -> Unit,
) {
    if (showNowPlaying) {
        RemoteNowPlayingPanel(
            nowPlaying = nowPlaying,
            posterBitmap = posterBitmap,
            posterColor = posterColor,
            bridgeConnected = bridgeConnected,
            isLiveTv = isLiveTv,
            activeSheet = activeSheet,
            onMinimize = onMinimize,
            onInfo = { onKey("I") },
            onKey = onKey,
            onNav = onNav,
            onSeekTo = onSeekTo,
            onControl = onControl,
            onOpenSheet = onOpenSheet,
            onOpenCinemaMode = onOpenCinemaMode,
            sharedTransitionScope = sharedTransitionScope,
            animatedVisibilityScope = animatedVisibilityScope,
            playerBoundsTransform = playerBoundsTransform,
        )
    } else {
        RemoteNavigationState(
            swipePadMode = swipePadMode,
            showGestureHint = showGestureHint,
            nowPlaying = nowPlaying,
            isLiveTv = isLiveTv,
            sharedTransitionScope = sharedTransitionScope,
            animatedVisibilityScope = animatedVisibilityScope,
            playerBoundsTransform = playerBoundsTransform,
            reducedMotion = reducedMotion,
            lateralPadSharedModifier = lateralPadSharedModifier,
            lateralBottomRowModifier = lateralBottomRowModifier,
            lateralSplitProgress = lateralSplitProgress,
            onSelectMode = onSelectMode,
            onDismissHint = onDismissHint,
            onNav = onNav,
            onKey = onKey,
            onOpenSearch = onOpenSearch,
            onOpenAppsTab = onOpenAppsTab,
            onOpenAppsSubTab = onOpenAppsSubTab,
            onExpandPlayer = onExpandPlayer,
        )
    }
}

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
private fun RemoteNavigationState(
    swipePadMode: Boolean,
    showGestureHint: Boolean,
    nowPlaying: com.nuvio.remote.connection.NuvioNowPlaying?,
    isLiveTv: Boolean,
    sharedTransitionScope: SharedTransitionScope,
    animatedVisibilityScope: AnimatedVisibilityScope,
    playerBoundsTransform: BoundsTransform,
    reducedMotion: Boolean,
    lateralPadSharedModifier: Modifier = Modifier,
    lateralBottomRowModifier: Modifier = Modifier,
    lateralSplitProgress: Float = 0f,
    onSelectMode: (Boolean) -> Unit,
    onDismissHint: () -> Unit,
    onNav: (String) -> Unit,
    onKey: (String) -> Unit,
    onOpenSearch: () -> Unit,
    onOpenAppsTab: () -> Unit,
    onOpenAppsSubTab: (com.nuvio.remote.connection.AppsSubTab) -> Unit,
    onExpandPlayer: () -> Unit,
) {
    val recedeModifier = if (reducedMotion) {
        Modifier
    } else {
        with(animatedVisibilityScope) {
            Modifier.animateEnterExit(
                enter = fadeIn(tween(NuvioSemanticMotion.PAD_RECEDE_DURATION_MS)) +
                    scaleIn(
                        animationSpec = tween(NuvioSemanticMotion.PAD_RECEDE_DURATION_MS),
                        initialScale = NuvioSemanticMotion.PAD_RECEDE_SCALE,
                    ),
                exit = fadeOut(tween(NuvioSemanticMotion.PAD_RECEDE_DURATION_MS)) +
                    scaleOut(
                        animationSpec = tween(NuvioSemanticMotion.PAD_RECEDE_DURATION_MS),
                        targetScale = NuvioSemanticMotion.PAD_RECEDE_SCALE,
                    ),
            )
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 16.dp, vertical = 6.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        RemoteModulesStrip(
            onNav = onNav,
            onOpenSearch = onOpenSearch,
            onOpenAppsSubTab = onOpenAppsSubTab,
            modifier = recedeModifier,
        )

        val padContentAlpha = NuvioSemanticMotion.outgoingContentAlpha(lateralSplitProgress, reducedMotion)
        val padContentScale = NuvioSemanticMotion.outgoingContentScale(lateralSplitProgress, reducedMotion)
        RemoteNavigationPad(
            swipeMode = swipePadMode,
            showGestureHint = showGestureHint,
            onSelectMode = onSelectMode,
            onDirection = onNav,
            onOk = { onNav("ok") },
            onInfo = { onKey("I") },
            onDismissHint = onDismissHint,
            contentAlpha = padContentAlpha,
            contentScale = padContentScale,
            modifier = Modifier
                .weight(1f)
                .then(lateralPadSharedModifier)
                .then(recedeModifier),
        )

        RemoteBackHomeRow(
            onBack = { onNav("back") },
            onHome = { onKey("H") },
            onLongPressHome = onOpenAppsTab,
            modifier = lateralBottomRowModifier.then(recedeModifier),
        )

        when {
            isLiveTv -> RemoteLiveTvQuickBar(
                onChannelDown = { onKey("PageDown") },
                onOpenGuide = { onNav("live") },
                onChannelUp = { onKey("PageUp") },
                modifier = recedeModifier,
            )
            nowPlaying != null -> {
                val (containerHeroMod, artHeroMod) = with(sharedTransitionScope) {
                    val container = Modifier.sharedBounds(
                        sharedContentState = rememberSharedContentState(key = REMOTE_PLAYER_CONTAINER_KEY),
                        animatedVisibilityScope = animatedVisibilityScope,
                        boundsTransform = playerBoundsTransform,
                        resizeMode = SharedTransitionScope.ResizeMode.RemeasureToBounds,
                    )
                    val art = Modifier.sharedBounds(
                        sharedContentState = rememberSharedContentState(key = REMOTE_PLAYER_ARTWORK_KEY),
                        animatedVisibilityScope = animatedVisibilityScope,
                        boundsTransform = playerBoundsTransform,
                    )
                    container to art
                }
                RemoteMiniPlayerBar(
                    nowPlaying = nowPlaying,
                    onPlayPause = { onKey("Space") },
                    onExpand = onExpandPlayer,
                    artModifier = artHeroMod,
                    modifier = containerHeroMod,
                )
            }
        }
    }
}

internal const val REMOTE_PLAYER_CONTAINER_KEY = "remote_player_container"
internal const val REMOTE_PLAYER_ARTWORK_KEY = "remote_player_artwork"

@Composable
private fun RemoteMinimalTopBar(
    connState: ConnState,
    activePcName: String,
    isTunnelActive: Boolean,
    showMinimize: Boolean,
    keyboardActive: Boolean,
    wakeInfo: NuvioWakeInfo?,
    onReconnect: () -> Unit,
    onMinimize: () -> Unit,
    onStatusClick: () -> Unit,
    onToggleKeyboard: () -> Unit,
    onFullscreen: () -> Unit,
) {
    val reducedMotion = LocalReducedMotion.current

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 54.dp)
            .padding(horizontal = 14.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Row(
            modifier = Modifier.weight(1f),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (showMinimize) {
                TopBarGlassIconButton(
                    icon = Icons.Rounded.KeyboardArrowDown,
                    description = l10n("Minimize player", "Minimizar player"),
                    active = false,
                    onClick = onMinimize,
                )
            }
            AnimatedVisibility(
                visible = !showMinimize,
                enter = if (reducedMotion) {
                    EnterTransition.None
                } else {
                    expandVertically(
                        animationSpec = NuvioSemanticMotion.liquidSpringDefault(false),
                        expandFrom = Alignment.Top,
                    ) + fadeIn(tween(NuvioSemanticMotion.SPATIAL_CROSSFADE_DURATION_MS))
                },
                exit = if (reducedMotion) {
                    ExitTransition.None
                } else {
                    shrinkVertically(
                        animationSpec = NuvioSemanticMotion.liquidSpringDefault(false),
                        shrinkTowards = Alignment.Top,
                    ) + fadeOut(tween(NuvioSemanticMotion.PAD_RECEDE_DURATION_MS))
                },
            ) {
                RemoteDynamicIslandStatusPill(
                    connState = connState,
                    activePcName = activePcName,
                    isTunnelActive = isTunnelActive,
                    wakeInfo = wakeInfo,
                    onStatusClick = onStatusClick,
                    onReconnect = onReconnect,
                )
            }
        }

        AnimatedVisibility(
            visible = showMinimize || connState is ConnState.Connected,
            enter = if (reducedMotion) {
                EnterTransition.None
            } else {
                fadeIn(tween(NuvioSemanticMotion.SPATIAL_CROSSFADE_DURATION_MS)) +
                    scaleIn(
                        animationSpec = NuvioSemanticMotion.liquidSpringDefault(false),
                        initialScale = 0.92f,
                    )
            },
            exit = if (reducedMotion) {
                ExitTransition.None
            } else {
                fadeOut(tween(NuvioSemanticMotion.PAD_RECEDE_DURATION_MS)) +
                    scaleOut(
                        animationSpec = NuvioSemanticMotion.liquidSpringDefault(false),
                        targetScale = 0.92f,
                    )
            },
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                TopBarGlassIconButton(
                    icon = Icons.Rounded.Keyboard,
                    description = l10n("Keyboard & voice search", "Teclado e busca por voz"),
                    active = keyboardActive,
                    onClick = onToggleKeyboard,
                )
                TopBarGlassIconButton(
                    icon = Icons.Rounded.Fullscreen,
                    description = l10n("Fullscreen", "Tela cheia"),
                    active = false,
                    onClick = onFullscreen,
                )
            }
        }
    }
}

@Composable
private fun RemoteDynamicIslandStatusPill(
    connState: ConnState,
    activePcName: String,
    isTunnelActive: Boolean,
    wakeInfo: NuvioWakeInfo?,
    onStatusClick: () -> Unit,
    onReconnect: () -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val reducedMotion = LocalReducedMotion.current
    val scheme = LocalNuvioColors.current
    val scope = rememberCoroutineScope()
    var waking by remember { mutableStateOf(false) }
    var wakeSent by remember { mutableStateOf(false) }
    val isOffline = connState !is ConnState.Connected
    val statusText = when {
        wakeSent -> l10n("Wake sent", "WoL enviado")
        connState is ConnState.Connected -> {
            val net = if (isTunnelActive) "4G/5G" else "Wi-Fi"
            "$activePcName ($net)"
        }
        connState is ConnState.Connecting -> l10n("Connecting…", "Conectando…")
        else -> l10n("Offline…", "Sem conexão…")
    }

    Row(
        modifier = Modifier
            .animateContentSize(animationSpec = NuvioSemanticMotion.liquidSpringDefault(reducedMotion))
            .defaultMinSize(minHeight = 48.dp)
            .nuvioGlass(
                shape = CircleShape,
                variant = GlassVariant.REGULAR,
                accentTint = if (isOffline) scheme.statusWarning else Color.Unspecified,
            )
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onStatusClick,
            )
            .padding(horizontal = 12.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        StatusLed(connState = connState)
        AnimatedContent(
            targetState = statusText,
            transitionSpec = {
                if (reducedMotion) {
                    EnterTransition.None togetherWith ExitTransition.None
                } else {
                    fadeIn(tween(160)) togetherWith fadeOut(tween(120))
                }
            },
            label = "dynamicIslandStatusText",
            modifier = Modifier.weight(1f, fill = false),
        ) { animatedStatus ->
            NuvioText(
                text = animatedStatus,
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        if (isOffline && wakeInfo != null && wakeInfo.macs.isNotEmpty()) {
            DynamicIslandActionChip(
                label = if (waking) "…" else l10n("Wake", "Acordar PC"),
                onClick = {
                    if (waking) return@DynamicIslandActionChip
                    if (hapticsEnabled) Haptics.action(context)
                    waking = true
                    scope.launch {
                        val sent = withContext(Dispatchers.IO) { NuvioWakeOnLan.sendWake(wakeInfo) }
                        waking = false
                        wakeSent = sent
                        if (sent) {
                            delay(2_500L)
                            wakeSent = false
                        }
                    }
                },
            )
        }
        if (isOffline) {
            DynamicIslandActionChip(
                label = l10n("Retry", "Reconectar"),
                onClick = {
                    if (hapticsEnabled) Haptics.action(context)
                    onReconnect()
                },
            )
        }
    }
}

@Composable
private fun DynamicIslandActionChip(label: String, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    Box(
        modifier = Modifier
            .defaultMinSize(minHeight = 48.dp)
            .clip(CircleShape)
            .clickable(onClick = onClick)
            .padding(horizontal = 2.dp),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .defaultMinSize(minHeight = 30.dp)
                .clip(CircleShape)
                .background(scheme.pillActiveBgTop)
                .border(1.dp, scheme.pillActiveBorder, CircleShape)
                .padding(horizontal = 10.dp, vertical = 4.dp),
            contentAlignment = Alignment.Center,
        ) {
            NuvioText(
                text = label,
                style = NuvioTypography.KeyShortcutBadge,
                color = scheme.pillActiveFg,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

@Composable
private fun TopBarGlassIconButton(icon: ImageVector, description: String, active: Boolean, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val cyan = Color(ACTIVE_KEYBOARD_CYAN)
    Box(
        modifier = Modifier
            .size(48.dp)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        val visualMod = if (active) {
            Modifier
                .size(38.dp)
                .clip(CircleShape)
                .background(cyan.copy(alpha = 0.22f))
                .border(1.dp, cyan.copy(alpha = 0.6f), CircleShape)
        } else {
            Modifier
                .size(38.dp)
                .nuvioGlass(shape = CircleShape, variant = GlassVariant.REGULAR)
        }
        Box(modifier = visualMod, contentAlignment = Alignment.Center) {
            NuvioIcon(
                imageVector = icon,
                contentDescription = description,
                tint = if (active) cyan else scheme.textPrimary,
                modifier = Modifier.size(19.dp),
            )
        }
    }
}
