package com.nuvio.remote.ui.screens

import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.gestures.waitForUpOrCancellation
import androidx.compose.foundation.horizontalScroll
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
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.rounded.QueueMusic
import androidx.compose.material.icons.rounded.CalendarMonth
import androidx.compose.material.icons.rounded.Explore
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.LiveTv
import androidx.compose.material.icons.rounded.Movie
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.OpenWith
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Slideshow
import androidx.compose.material.icons.rounded.SportsEsports
import androidx.compose.material.icons.rounded.TouchApp
import androidx.compose.material.icons.rounded.VideoLibrary
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nuvio.remote.connection.AppsSubTab
import com.nuvio.remote.connection.NuvioNowPlaying
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.components.rememberRemoteBitmap
import com.nuvio.remote.ui.components.resolveSwipeStepDirection
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.LocalReducedMotion
import com.nuvio.remote.ui.theme.NuvioLayout
import com.nuvio.remote.ui.theme.NuvioMotion
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioSemanticMotion
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioGlass
import com.nuvio.remote.ui.theme.nuvioGlassPress
import com.nuvio.remote.ui.theme.rememberNuvioGlassPressState
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch

private const val QUADRANT_REPEAT_INITIAL_MS = 320L
private const val QUADRANT_REPEAT_INTERVAL_MS = 110L
private const val MINI_POSTER_MAX_PX = 128
internal const val MINI_PLAYER_SWIPE_EXPAND_DP = 36
internal const val MINI_PLAYER_MAX_DRAG_UP_DP = 18

internal fun shouldExpandMiniPlayerOnDrag(accumulatedDragY: Float, thresholdPx: Float): Boolean =
    thresholdPx > 0f && -accumulatedDragY >= thresholdPx

internal fun dampedMiniPlayerDragOffsetPx(
    accumulatedDragY: Float,
    maxOffsetUpPx: Float,
    reducedMotion: Boolean,
): Float {
    if (reducedMotion || maxOffsetUpPx <= 0f || accumulatedDragY >= 0f) return 0f
    val distance = -accumulatedDragY
    val damped = maxOffsetUpPx * (distance / (distance + maxOffsetUpPx))
    return -damped.coerceIn(0f, maxOffsetUpPx)
}

private data class RemoteModuleShortcut(
    val label: String,
    val navAction: String,
    val icon: ImageVector,
    val opensSearch: Boolean = false,
    val appsSubTab: AppsSubTab? = null,
)

@Composable
internal fun RemoteModulesStrip(
    onNav: (String) -> Unit,
    onOpenSearch: () -> Unit,
    onOpenAppsSubTab: (AppsSubTab) -> Unit = {},
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val modules = listOf(
        RemoteModuleShortcut(
            label = l10n("Library", "Biblioteca"),
            navAction = "library",
            icon = Icons.Rounded.VideoLibrary,
            appsSubTab = AppsSubTab.WATCH,
        ),
        RemoteModuleShortcut("YouTube", "youtube", Icons.Rounded.Slideshow, appsSubTab = AppsSubTab.YOUTUBE),
        RemoteModuleShortcut("Live TV", "live", Icons.Rounded.LiveTv, appsSubTab = AppsSubTab.LIVE_TV),
        RemoteModuleShortcut(l10n("Search", "Buscar"), "search", Icons.Rounded.Search, opensSearch = true),
        RemoteModuleShortcut(l10n("Discover", "Descobrir"), "discover", Icons.Rounded.Explore),
        RemoteModuleShortcut(
            label = l10n("Music", "Música"),
            navAction = "music",
            icon = Icons.AutoMirrored.Rounded.QueueMusic,
            appsSubTab = AppsSubTab.MUSIC,
        ),
        RemoteModuleShortcut(l10n("Games", "Jogos"), "game", Icons.Rounded.SportsEsports),
        RemoteModuleShortcut(l10n("Calendar", "Agenda"), "calendar", Icons.Rounded.CalendarMonth),
    )

    Row(
        modifier = modifier
            .fillMaxWidth()
            .graphicsLayer(compositingStrategy = CompositingStrategy.Offscreen)
            .drawWithCache {
                val fadePx = 24.dp.toPx()
                val fadeBrush = if (size.width > fadePx) {
                    Brush.horizontalGradient(
                        colors = listOf(Color.Black, Color.Transparent),
                        startX = size.width - fadePx,
                        endX = size.width,
                    )
                } else {
                    null
                }
                onDrawWithContent {
                    drawContent()
                    if (fadeBrush != null) {
                        drawRect(brush = fadeBrush, blendMode = BlendMode.DstIn)
                    }
                }
            }
            .horizontalScroll(rememberScrollState()),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        for (item in modules) {
            RemoteModuleChip(
                label = item.label,
                icon = item.icon,
                onClick = {
                    if (hapticsEnabled) Haptics.tab(context)
                    onNav(item.navAction)
                    if (item.opensSearch) {
                        onOpenSearch()
                    } else if (item.appsSubTab != null) {
                        onOpenAppsSubTab(item.appsSubTab)
                    }
                },
            )
        }
    }
}

@Composable
private fun RemoteModuleChip(label: String, icon: ImageVector, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val pressState = rememberNuvioGlassPressState(growthDp = 6.dp)
    val pillShape = RoundedCornerShape(NuvioRadius.pill)
    Box(
        modifier = Modifier
            .defaultMinSize(minHeight = 48.dp)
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
                .clip(pillShape)
                .nuvioGlassPress(state = pressState, inflate = false)
                .nuvioGlass(
                    shape = pillShape,
                    variant = GlassVariant.REGULAR,
                    pressed = pressState.isPressed,
                )
                .padding(horizontal = 13.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            NuvioIcon(
                imageVector = icon,
                contentDescription = null,
                tint = scheme.textSecondary,
                modifier = Modifier.size(16.dp),
            )
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.textPrimary,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

/**
 * Large rectangular Liquid Glass navigation surface (DESIGN-SPEC §5.22):
 * morphs cleanly between Gestures (swipe + tap OK + long-press Details) and Arrows (4 quadrants + OK).
 */
@Composable
internal fun RemoteNavigationPad(
    swipeMode: Boolean,
    showGestureHint: Boolean,
    onSelectMode: (Boolean) -> Unit,
    onDirection: (String) -> Unit,
    onOk: () -> Unit,
    onInfo: () -> Unit,
    onDismissHint: () -> Unit,
    modifier: Modifier = Modifier,
    contentAlpha: Float = 1f,
    contentScale: Float = 1f,
) {
    val reducedMotion = LocalReducedMotion.current
    val padShape = RoundedCornerShape(NuvioRadius.xl)
    val safeContentScale = if (reducedMotion) {
        1f
    } else {
        contentScale.coerceIn(
            NuvioSemanticMotion.CONTENT_MIN_SCALE,
            1f,
        )
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .nuvioGlass(shape = padShape, variant = GlassVariant.REGULAR, elevated = true)
            .clip(padShape),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    alpha = contentAlpha.coerceIn(0f, 1f)
                    scaleX = safeContentScale
                    scaleY = safeContentScale
                },
        ) {
            AnimatedContent(
                targetState = swipeMode,
                transitionSpec = {
                    NuvioMotion.morphEnter(reducedMotion) togetherWith NuvioMotion.morphExit(reducedMotion)
                },
                label = "remotePadMode",
                modifier = Modifier.fillMaxSize(),
            ) { isGestures ->
                if (isGestures) {
                    GesturePadSurface(
                        showHint = showGestureHint,
                        onDirection = {
                            onDismissHint()
                            onDirection(it)
                        },
                        onOk = {
                            onDismissHint()
                            onOk()
                        },
                        onInfo = {
                            onDismissHint()
                            onInfo()
                        },
                    )
                } else {
                    ArrowsQuadrantPadSurface(
                        onDirection = onDirection,
                        onOk = onOk,
                        onInfo = onInfo,
                    )
                }
            }

            PadModeToggleButton(
                swipeMode = swipeMode,
                onToggle = { onSelectMode(!swipeMode) },
                modifier = Modifier
                    .align(Alignment.TopEnd)
                    .padding(top = 6.dp, end = 6.dp),
            )
        }
    }
}

@Composable
private fun PadModeToggleButton(swipeMode: Boolean, onToggle: () -> Unit, modifier: Modifier = Modifier) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val icon = if (swipeMode) Icons.Rounded.OpenWith else Icons.Rounded.TouchApp
    val desc = if (swipeMode) {
        l10n("Switch to arrows pad", "Trocar para setas")
    } else {
        l10n("Switch to gestures pad", "Trocar para gestos")
    }

    Box(
        modifier = modifier
            .size(48.dp)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
            ) {
                if (hapticsEnabled) Haptics.toggle(context)
                onToggle()
            },
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .size(36.dp)
                .nuvioGlass(shape = CircleShape, variant = GlassVariant.REGULAR),
            contentAlignment = Alignment.Center,
        ) {
            NuvioIcon(
                imageVector = icon,
                contentDescription = desc,
                tint = scheme.textPrimary,
                modifier = Modifier.size(18.dp),
            )
        }
    }
}

@Composable
private fun GesturePadSurface(showHint: Boolean, onDirection: (String) -> Unit, onOk: () -> Unit, onInfo: () -> Unit) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val stepPx = with(LocalDensity.current) { 30.dp.toPx() }
    val desc = l10n(
        "Navigation pad: swipe to move, tap for OK, hold for details",
        "Área de navegação: deslize para navegar, toque para OK, segure para detalhes",
    )

    Box(
        modifier = Modifier
            .fillMaxSize()
            .semantics { contentDescription = desc }
            .pointerInput(onOk, onInfo, hapticsEnabled) {
                detectTapGestures(
                    onTap = {
                        if (hapticsEnabled) Haptics.ok(context)
                        onOk()
                    },
                    onLongPress = {
                        if (hapticsEnabled) Haptics.toggle(context)
                        onInfo()
                    },
                )
            }
            .pointerInput(stepPx, onDirection, hapticsEnabled) {
                var accX = 0f
                var accY = 0f
                detectDragGestures(
                    onDragStart = {
                        accX = 0f
                        accY = 0f
                    },
                    onDragEnd = {
                        accX = 0f
                        accY = 0f
                    },
                    onDragCancel = {
                        accX = 0f
                        accY = 0f
                    },
                ) { change, dragAmount ->
                    change.consume()
                    accX += dragAmount.x
                    accY += dragAmount.y
                    val dir = resolveSwipeStepDirection(accX, accY, stepPx)
                    if (dir != null) {
                        if (hapticsEnabled) Haptics.dpad(context)
                        onDirection(dir)
                        accX = 0f
                        accY = 0f
                    }
                }
            },
        contentAlignment = Alignment.Center,
    ) {
        PadEdgeChevrons(tint = scheme.textMuted.copy(alpha = 0.72f))
        if (showHint) {
            NuvioText(
                text = l10n(
                    "Swipe to navigate • Tap for OK",
                    "Deslize para navegar • Toque para OK",
                ),
                style = NuvioTypography.KeyLabelPrimary,
                color = scheme.textSecondary,
                textAlign = TextAlign.Center,
                modifier = Modifier.padding(horizontal = 36.dp),
            )
        }
    }
}

@Composable
private fun PadEdgeChevrons(tint: Color) {
    Box(modifier = Modifier.fillMaxSize()) {
        NuvioIcon(
            imageVector = Icons.Rounded.KeyboardArrowUp,
            contentDescription = null,
            tint = tint,
            modifier = Modifier.align(Alignment.TopCenter).padding(top = 14.dp).size(20.dp),
        )
        NuvioIcon(
            imageVector = Icons.Rounded.KeyboardArrowDown,
            contentDescription = null,
            tint = tint,
            modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = 14.dp).size(20.dp),
        )
        NuvioIcon(
            imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowLeft,
            contentDescription = null,
            tint = tint,
            modifier = Modifier.align(Alignment.CenterStart).padding(start = 14.dp).size(20.dp),
        )
        NuvioIcon(
            imageVector = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
            contentDescription = null,
            tint = tint,
            modifier = Modifier.align(Alignment.CenterEnd).padding(end = 14.dp).size(20.dp),
        )
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun ArrowsQuadrantPadSurface(onDirection: (String) -> Unit, onOk: () -> Unit, onInfo: () -> Unit) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val dividerColor = scheme.glassBorder.copy(alpha = 0.25f)
    val okPress = rememberNuvioGlassPressState(growthDp = 8.dp)

    Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
        Column(modifier = Modifier.fillMaxSize()) {
            RepeatableDirectionZone(
                icon = Icons.Rounded.KeyboardArrowUp,
                description = l10n("Up", "Cima"),
                onStep = { onDirection("up") },
                modifier = Modifier.weight(1f).fillMaxWidth().padding(top = 12.dp),
            )
            Box(modifier = Modifier.fillMaxWidth().height(1.dp).background(dividerColor))
            Row(modifier = Modifier.weight(1.3f).fillMaxWidth()) {
                RepeatableDirectionZone(
                    icon = Icons.AutoMirrored.Rounded.KeyboardArrowLeft,
                    description = l10n("Left", "Esquerda"),
                    onStep = { onDirection("left") },
                    modifier = Modifier.weight(1f).fillMaxHeight(),
                )
                Box(modifier = Modifier.width(1.dp).fillMaxHeight().background(dividerColor))
                RepeatableDirectionZone(
                    icon = Icons.AutoMirrored.Rounded.KeyboardArrowRight,
                    description = l10n("Right", "Direita"),
                    onStep = { onDirection("right") },
                    modifier = Modifier.weight(1f).fillMaxHeight(),
                )
            }
            Box(modifier = Modifier.fillMaxWidth().height(1.dp).background(dividerColor))
            RepeatableDirectionZone(
                icon = Icons.Rounded.KeyboardArrowDown,
                description = l10n("Down", "Baixo"),
                onStep = { onDirection("down") },
                modifier = Modifier.weight(1f).fillMaxWidth(),
            )
        }

        Box(
            modifier = Modifier
                .size(68.dp)
                .nuvioGlassPress(state = okPress, inflate = true)
                .nuvioGlass(shape = CircleShape, variant = GlassVariant.REGULAR, elevated = true)
                .combinedClickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = {
                        if (hapticsEnabled) Haptics.ok(context)
                        onOk()
                    },
                    onLongClick = {
                        if (hapticsEnabled) Haptics.toggle(context)
                        onInfo()
                    },
                ),
            contentAlignment = Alignment.Center,
        ) {
            NuvioText(
                text = "OK",
                style = NuvioTypography.DisplayKey,
                color = scheme.textPrimary,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun RepeatableDirectionZone(
    icon: ImageVector,
    description: String,
    onStep: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val scope = rememberCoroutineScope()

    Box(
        modifier = modifier
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .semantics {
                contentDescription = description
                role = Role.Button
            }
            .pointerInput(onStep, hapticsEnabled) {
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false)
                    if (hapticsEnabled) Haptics.dpad(context)
                    onStep()
                    val repeatJob = scope.launch {
                        delay(QUADRANT_REPEAT_INITIAL_MS)
                        while (true) {
                            if (hapticsEnabled) Haptics.dpad(context)
                            onStep()
                            delay(QUADRANT_REPEAT_INTERVAL_MS)
                        }
                    }
                    waitForUpOrCancellation()
                    repeatJob.cancel()
                }
            },
        contentAlignment = Alignment.Center,
    ) {
        NuvioIcon(
            imageVector = icon,
            contentDescription = null,
            tint = scheme.textPrimary.copy(alpha = 0.85f),
            modifier = Modifier.size(24.dp),
        )
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
internal fun RemoteBackHomeRow(
    onBack: () -> Unit,
    onHome: () -> Unit,
    onLongPressHome: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val backPress = rememberNuvioGlassPressState(growthDp = 8.dp)
    val homePress = rememberNuvioGlassPressState(growthDp = 8.dp)

    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(
            modifier = Modifier
                .weight(1f)
                .height(NuvioLayout.primaryCtaHeight)
                .nuvioGlassPress(state = backPress, inflate = false)
                .nuvioGlass(shape = RoundedCornerShape(NuvioRadius.pill), variant = GlassVariant.REGULAR)
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    if (hapticsEnabled) Haptics.action(context)
                    onBack()
                },
            contentAlignment = Alignment.Center,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                NuvioIcon(
                    imageVector = Icons.AutoMirrored.Rounded.ArrowBack,
                    contentDescription = null,
                    tint = scheme.textPrimary,
                    modifier = Modifier.size(18.dp),
                )
                NuvioText(
                    text = l10n("Back", "Voltar"),
                    style = NuvioTypography.KeyLabelPrimary,
                    color = scheme.textPrimary,
                    maxLines = 1,
                )
            }
        }

        Box(
            modifier = Modifier
                .weight(1f)
                .height(NuvioLayout.primaryCtaHeight)
                .nuvioGlassPress(state = homePress, inflate = false)
                .nuvioGlass(shape = RoundedCornerShape(NuvioRadius.pill), variant = GlassVariant.REGULAR)
                .combinedClickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                    onClick = {
                        if (hapticsEnabled) Haptics.action(context)
                        onHome()
                    },
                    onLongClick = {
                        if (hapticsEnabled) Haptics.toggle(context)
                        onLongPressHome()
                    },
                ),
            contentAlignment = Alignment.Center,
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.Home,
                    contentDescription = null,
                    tint = scheme.textPrimary,
                    modifier = Modifier.size(18.dp),
                )
                NuvioText(
                    text = l10n("Home", "Início"),
                    style = NuvioTypography.KeyLabelPrimary,
                    color = scheme.textPrimary,
                    maxLines = 1,
                )
            }
        }
    }
}

@Composable
internal fun RemoteMiniPlayerBar(
    nowPlaying: NuvioNowPlaying,
    onPlayPause: () -> Unit,
    onExpand: () -> Unit,
    modifier: Modifier = Modifier,
    artModifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val reducedMotion = LocalReducedMotion.current
    val scheme = LocalNuvioColors.current
    val scope = rememberCoroutineScope()
    val dragOffsetY = remember { Animatable(0f) }
    val density = LocalDensity.current
    val swipeThresholdPx = with(density) { MINI_PLAYER_SWIPE_EXPAND_DP.dp.toPx() }
    val maxDragUpPx = with(density) { MINI_PLAYER_MAX_DRAG_UP_DP.dp.toPx() }
    val art = rememberRemoteBitmap(nowPlaying.imageUrl, maxDimensionPx = MINI_POSTER_MAX_PX)
    val label = listOfNotNull(
        nowPlaying.title.takeIf { it.isNotBlank() },
        nowPlaying.subtitle?.takeIf { it.isNotBlank() },
    ).joinToString(" • ")

    Row(
        modifier = modifier
            .fillMaxWidth()
            .height(56.dp)
            .graphicsLayer {
                translationY = if (reducedMotion) 0f else dragOffsetY.value
            }
            .clip(RoundedCornerShape(NuvioRadius.lg))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.lg))
            .pointerInput(onExpand, swipeThresholdPx, maxDragUpPx, reducedMotion, hapticsEnabled) {
                var accumY = 0f
                var triggered = false
                val settleBack = {
                    accumY = 0f
                    if (!triggered) {
                        scope.launch {
                            dragOffsetY.animateTo(
                                targetValue = 0f,
                                animationSpec = NuvioSemanticMotion.liquidSpringDefault(reducedMotion),
                            )
                        }
                    }
                }
                detectVerticalDragGestures(
                    onDragStart = {
                        accumY = 0f
                        triggered = false
                    },
                    onDragEnd = { settleBack() },
                    onDragCancel = { settleBack() },
                ) { change, dragAmount ->
                    if (triggered) return@detectVerticalDragGestures
                    change.consume()
                    accumY = (accumY + dragAmount).coerceAtMost(0f)
                    if (dragAmount < 0f && shouldExpandMiniPlayerOnDrag(accumY, swipeThresholdPx)) {
                        triggered = true
                        if (hapticsEnabled) Haptics.tab(context)
                        onExpand()
                    } else if (!reducedMotion) {
                        val offset = dampedMiniPlayerDragOffsetPx(accumY, maxDragUpPx, reducedMotion = false)
                        scope.launch { dragOffsetY.snapTo(offset) }
                    }
                }
            }
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
            ) {
                if (hapticsEnabled) Haptics.tab(context)
                onExpand()
            }
            .padding(start = 8.dp, end = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        Box(
            modifier = artModifier
                .size(40.dp)
                .clip(RoundedCornerShape(NuvioRadius.xs))
                .background(scheme.contentCellSurface),
            contentAlignment = Alignment.Center,
        ) {
            if (art != null) {
                Image(
                    bitmap = art.asImageBitmap(),
                    contentDescription = null,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                )
            } else {
                NuvioIcon(
                    imageVector = if (nowPlaying.isMusic) Icons.Rounded.MusicNote else Icons.Rounded.Movie,
                    contentDescription = null,
                    tint = scheme.textSecondary,
                    modifier = Modifier.size(18.dp),
                )
            }
        }

        NuvioText(
            text = label.ifBlank { l10n("Now playing", "Reproduzindo") },
            style = NuvioTypography.KeyLabelPrimary,
            color = scheme.textPrimary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )

        Box(
            modifier = Modifier
                .size(48.dp)
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    if (hapticsEnabled) Haptics.playPause(context)
                    onPlayPause()
                },
            contentAlignment = Alignment.Center,
        ) {
            NuvioIcon(
                imageVector = if (nowPlaying.isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                contentDescription = if (nowPlaying.isPlaying) l10n("Pause", "Pausar") else l10n("Play", "Reproduzir"),
                tint = scheme.textPrimary,
                modifier = Modifier.size(22.dp),
            )
        }

        Box(
            modifier = Modifier
                .size(48.dp)
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    if (hapticsEnabled) Haptics.tab(context)
                    onExpand()
                },
            contentAlignment = Alignment.Center,
        ) {
            NuvioIcon(
                imageVector = Icons.Rounded.KeyboardArrowUp,
                contentDescription = l10n("Expand player", "Expandir player"),
                tint = scheme.textSecondary,
                modifier = Modifier.size(20.dp),
            )
        }
    }
}

@Composable
internal fun RemoteLiveTvQuickBar(
    onChannelDown: () -> Unit,
    onOpenGuide: () -> Unit,
    onChannelUp: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current

    Row(
        modifier = modifier
            .fillMaxWidth()
            .height(48.dp)
            .nuvioGlass(shape = RoundedCornerShape(NuvioRadius.pill), variant = GlassVariant.REGULAR)
            .padding(horizontal = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    if (hapticsEnabled) Haptics.action(context)
                    onChannelDown()
                },
            contentAlignment = Alignment.Center,
        ) {
            NuvioText(text = "CH −", style = NuvioTypography.KeyLabelPrimary, color = scheme.textPrimary, maxLines = 1)
        }
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    if (hapticsEnabled) Haptics.tab(context)
                    onOpenGuide()
                },
            contentAlignment = Alignment.Center,
        ) {
            NuvioText(
                text = l10n("Guide", "Guia"),
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.textSecondary,
                maxLines = 1,
            )
        }
        Box(
            modifier = Modifier
                .weight(1f)
                .fillMaxHeight()
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    if (hapticsEnabled) Haptics.action(context)
                    onChannelUp()
                },
            contentAlignment = Alignment.Center,
        ) {
            NuvioText(text = "CH +", style = NuvioTypography.KeyLabelPrimary, color = scheme.textPrimary, maxLines = 1)
        }
    }
}
