package com.nuvio.remote.ui.screens

import android.graphics.Bitmap
import android.text.format.DateFormat
import androidx.compose.animation.AnimatedVisibilityScope
import androidx.compose.animation.BoundsTransform
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionScope
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.PlaylistPlay
import androidx.compose.material.icons.automirrored.rounded.QueueMusic
import androidx.compose.material.icons.automirrored.rounded.Subject
import androidx.compose.material.icons.rounded.Audiotrack
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.Forward10
import androidx.compose.material.icons.rounded.LiveTv
import androidx.compose.material.icons.rounded.Movie
import androidx.compose.material.icons.rounded.MusicNote
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Radio
import androidx.compose.material.icons.rounded.Repeat
import androidx.compose.material.icons.rounded.RepeatOne
import androidx.compose.material.icons.rounded.Replay10
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material.icons.rounded.SkipNext
import androidx.compose.material.icons.rounded.SkipPrevious
import androidx.compose.material.icons.rounded.Subtitles
import androidx.compose.material.icons.rounded.Timer
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nuvio.remote.connection.NuvioNowPlaying
import com.nuvio.remote.connection.NuvioScreenState
import com.nuvio.remote.connection.computeFilmEndsAtEpochMs
import com.nuvio.remote.connection.formatMediaTime
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.ResolvedLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.LocalReducedMotion
import com.nuvio.remote.ui.theme.NuvioLayout
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioSemanticMotion
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.accentForScreen
import com.nuvio.remote.ui.theme.nuvioGlass
import com.nuvio.remote.ui.theme.nuvioGlassPress
import com.nuvio.remote.ui.theme.rememberNuvioGlassPressState
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import java.util.Date
import java.util.Locale

private const val SWIPE_MINIMIZE_DP = 54
internal const val NOW_PLAYING_MAX_DRAG_DOWN_DP = 36
private const val LIVE_BADGE_RED = 0xFFDC2626
private const val HERO_HEIGHT_FRACTION_COMPACT = 0.48f
private const val HERO_HEIGHT_FRACTION_STANDARD = 0.50f
private const val HERO_TOP_SCRIM_HEIGHT_DP = 112
private const val COMPACT_SCREEN_HEIGHT_DP = 780

internal fun dampedNowPlayingDragDownPx(
    accumulatedDragY: Float,
    maxOffsetDownPx: Float,
    reducedMotion: Boolean,
): Float {
    if (reducedMotion || maxOffsetDownPx <= 0f || accumulatedDragY <= 0f) return 0f
    val damped = maxOffsetDownPx * (accumulatedDragY / (accumulatedDragY + maxOffsetDownPx))
    return damped.coerceIn(0f, maxOffsetDownPx)
}

internal fun nowPlayingDragDownScale(offsetPx: Float, maxOffsetDownPx: Float, reducedMotion: Boolean): Float {
    if (reducedMotion || maxOffsetDownPx <= 0f || offsetPx <= 0f) return 1f
    val ratio = (offsetPx / maxOffsetDownPx).coerceIn(0f, 1f)
    return 1f - 0.03f * ratio
}

@Composable
private fun Modifier.nowPlayingSwipeDown(
    swipeThresholdPx: Float,
    maxDragDownPx: Float,
    reducedMotion: Boolean,
    hapticsEnabled: Boolean,
    onMinimize: () -> Unit,
): Modifier {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val dragOffsetY = remember { Animatable(0f) }
    return this
        .graphicsLayer {
            val offset = if (reducedMotion) 0f else dragOffsetY.value
            val scale = nowPlayingDragDownScale(offset, maxDragDownPx, reducedMotion)
            translationY = offset
            scaleX = scale
            scaleY = scale
        }
        .pointerInput(onMinimize, swipeThresholdPx, maxDragDownPx, reducedMotion, hapticsEnabled) {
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
                accumY = (accumY + dragAmount).coerceAtLeast(0f)
                if (dragAmount > 0f && accumY >= swipeThresholdPx) {
                    triggered = true
                    if (hapticsEnabled) Haptics.tab(context)
                    onMinimize()
                } else if (!reducedMotion) {
                    val offset = dampedNowPlayingDragDownPx(accumY, maxDragDownPx, reducedMotion = false)
                    scope.launch { dragOffsetY.snapTo(offset) }
                }
            }
        }
}

/**
 * State 2 — Living Now Playing panel with full-bleed hero artwork & multi-stop palette dissolve (v1.4.0).
 * Adapts automatically for Movies/Shows, Music (`isMusic`), Live TV, and disconnected bridge fallback.
 */
@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
internal fun RemoteNowPlayingPanel(
    nowPlaying: NuvioNowPlaying?,
    heroBitmap: Bitmap?,
    posterColor: Color?,
    topHeroIsLight: Boolean,
    bottomChromePadding: Dp,
    bridgeConnected: Boolean,
    isLiveTv: Boolean,
    activeSheet: PlayerSheetType,
    onMinimize: () -> Unit,
    onInfo: () -> Unit,
    onKey: (String) -> Unit,
    onNav: (String) -> Unit,
    onSeekTo: (Long) -> Unit,
    onControl: (action: String, value: Int?) -> Unit,
    onOpenSheet: (PlayerSheetType) -> Unit,
    onOpenCinemaMode: () -> Unit,
    modifier: Modifier = Modifier,
    sharedTransitionScope: SharedTransitionScope? = null,
    animatedVisibilityScope: AnimatedVisibilityScope? = null,
    playerBoundsTransform: BoundsTransform? = null,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val reducedMotion = LocalReducedMotion.current
    val scheme = LocalNuvioColors.current
    val isMusic = nowPlaying?.isMusic == true
    val accentFallback = accentForScreen(NuvioScreenState.PLAYER).primary
    val progressAccent = remember(posterColor, scheme.isDark, accentFallback) {
        clampAmbientProgressColor(posterColor, scheme.isDark, accentFallback)
    }
    val targetSurface = remember(posterColor, scheme.isDark, scheme.canvasBackground) {
        resolveNowPlayingSurfaceColor(posterColor, scheme.isDark, scheme.canvasBackground)
    }
    val animatedSurface by animateColorAsState(
        targetValue = targetSurface,
        animationSpec = if (reducedMotion) snap() else tween(durationMillis = 360),
        label = "nowPlayingPaletteSurface",
    )
    val density = LocalDensity.current
    val swipeThresholdPx = with(density) { SWIPE_MINIMIZE_DP.dp.toPx() }
    val maxDragDownPx = with(density) { NOW_PLAYING_MAX_DRAG_DOWN_DP.dp.toPx() }

    val (heroContainerMod, heroArtMod) = if (
        sharedTransitionScope != null &&
        animatedVisibilityScope != null &&
        playerBoundsTransform != null
    ) {
        with(sharedTransitionScope) {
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
    } else {
        Modifier to Modifier
    }

    BoxWithConstraints(
        modifier = modifier
            .then(heroContainerMod)
            .fillMaxSize()
            .background(animatedSurface)
            .nowPlayingSwipeDown(
                swipeThresholdPx = swipeThresholdPx,
                maxDragDownPx = maxDragDownPx,
                reducedMotion = reducedMotion,
                hapticsEnabled = hapticsEnabled,
                onMinimize = onMinimize,
            ),
    ) {
        val isCompactHeight = maxHeight < COMPACT_SCREEN_HEIGHT_DP.dp
        val heroFraction = if (isCompactHeight) HERO_HEIGHT_FRACTION_COMPACT else HERO_HEIGHT_FRACTION_STANDARD
        val heroHeight = maxHeight * heroFraction
        val controlsGap = if (isCompactHeight) 8.dp else 12.dp
        val bottomControlsBackdropBrush = remember(animatedSurface) {
            Brush.verticalGradient(
                colorStops = arrayOf(
                    0.0f to Color.Transparent,
                    0.12f to animatedSurface,
                    1.0f to animatedSurface,
                ),
            )
        }

        NowPlayingFullBleedHero(
            bitmap = heroBitmap,
            isMusic = isMusic,
            isLiveTv = isLiveTv,
            tintedSurface = animatedSurface,
            topHeroIsLight = topHeroIsLight,
            onClick = {
                if (hapticsEnabled) Haptics.action(context)
                onInfo()
            },
            modifier = heroArtMod
                .align(Alignment.TopCenter)
                .fillMaxWidth()
                .height(heroHeight),
        )

        Column(
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .fillMaxWidth()
                .background(bottomControlsBackdropBrush)
                .navigationBarsPadding()
                .padding(top = if (isCompactHeight) 48.dp else 16.dp, bottom = bottomChromePadding)
                .padding(horizontal = NuvioLayout.screenHorizontalMargin),
            verticalArrangement = Arrangement.spacedBy(controlsGap),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            NowPlayingMetadataHeader(
                nowPlaying = nowPlaying,
                isMusic = isMusic,
                onOpenSpeedTimer = { onOpenSheet(PlayerSheetType.SPEED_TIMER) },
            )

            if (isLiveTv) {
                LiveTvStatusBadge()
            } else {
                NowPlayingScrubber(
                    nowPlaying = nowPlaying,
                    accentColor = progressAccent,
                    onSeekTo = onSeekTo,
                )
            }

            NowPlayingTransportRow(
                isMusic = isMusic,
                isLiveTv = isLiveTv,
                isPlaying = nowPlaying?.isPlaying == true,
                bridgeConnected = bridgeConnected,
                currentPosMsProvider = { nowPlaying?.positionAt(System.currentTimeMillis()) ?: 0L },
                durationMs = nowPlaying?.durationMs ?: 0L,
                onKey = onKey,
                onSeekTo = onSeekTo,
            )

            NowPlayingContextPillsRow(
                nowPlaying = nowPlaying,
                isMusic = isMusic,
                isLiveTv = isLiveTv,
                bridgeConnected = bridgeConnected,
                onOpenCinemaMode = onOpenCinemaMode,
                onSkipIntro = {
                    if (bridgeConnected) onControl("SKIP_INTRO", null) else onKey("Tab")
                },
                onNextEpisode = { onControl("NEXT_EPISODE", null) },
                onOpenLyrics = { onOpenSheet(PlayerSheetType.LYRICS) },
                onToggleLike = { onControl("LIKE", null) },
                onOpenGuide = { onNav("live") },
            )

            NowPlayingBorderlessActionsRow(
                nowPlaying = nowPlaying,
                isMusic = isMusic,
                bridgeConnected = bridgeConnected,
                activeSheet = activeSheet,
                onKey = onKey,
                onControl = onControl,
                onOpenSheet = onOpenSheet,
            )

            Spacer(modifier = Modifier.height(2.dp))
        }
    }
}

@Composable
private fun NowPlayingFullBleedHero(
    bitmap: Bitmap?,
    isMusic: Boolean,
    isLiveTv: Boolean,
    tintedSurface: Color,
    topHeroIsLight: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scheme = LocalNuvioColors.current
    val useLightTopScrim = !scheme.isDark && topHeroIsLight
    val reinforceDarkTopScrim = scheme.isDark && topHeroIsLight
    val bottomFadeBrush = remember(tintedSurface) {
        Brush.verticalGradient(
            colorStops = arrayOf(
                0.42f to tintedSurface.copy(alpha = 0f),
                0.62f to tintedSurface.copy(alpha = 0.22f),
                0.80f to tintedSurface.copy(alpha = 0.68f),
                0.94f to tintedSurface.copy(alpha = 0.94f),
                1.0f to tintedSurface,
            ),
        )
    }
    val topMicroScrimBrush = remember(useLightTopScrim, reinforceDarkTopScrim) {
        val scrimBase = if (useLightTopScrim) Color.White else Color.Black
        val topAlpha = if (reinforceDarkTopScrim) 0.58f else 0.24f
        val midAlpha = if (reinforceDarkTopScrim) 0.28f else 0.10f
        Brush.verticalGradient(
            colorStops = arrayOf(
                0.0f to scrimBase.copy(alpha = topAlpha),
                0.55f to scrimBase.copy(alpha = midAlpha),
                1.0f to Color.Transparent,
            ),
        )
    }

    Box(
        modifier = modifier
            .background(tintedSurface)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        if (bitmap != null) {
            Image(
                bitmap = bitmap.asImageBitmap(),
                contentDescription = l10n("Show media details", "Mostrar detalhes da mídia"),
                contentScale = ContentScale.Crop,
                alignment = Alignment.TopCenter,
                modifier = Modifier.fillMaxSize(),
            )
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(HERO_TOP_SCRIM_HEIGHT_DP.dp)
                    .align(Alignment.TopCenter)
                    .background(topMicroScrimBrush),
            )
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(bottomFadeBrush),
            )
        } else {
            val icon = when {
                isLiveTv -> Icons.Rounded.LiveTv
                isMusic -> Icons.Rounded.MusicNote
                else -> Icons.Rounded.Movie
            }
            NuvioIcon(
                imageVector = icon,
                contentDescription = l10n("Show media details", "Mostrar detalhes da mídia"),
                tint = scheme.textMuted,
                modifier = Modifier.size(56.dp),
            )
        }
    }
}

@Composable
private fun NowPlayingMetadataHeader(nowPlaying: NuvioNowPlaying?, isMusic: Boolean, onOpenSpeedTimer: () -> Unit) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    var headerClockMs by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(nowPlaying?.isPlaying, nowPlaying?.receivedAtMs, nowPlaying?.durationMs, nowPlaying?.speedPercent) {
        while (nowPlaying != null && !isMusic && nowPlaying.durationMs > 0L) {
            headerClockMs = System.currentTimeMillis()
            delay(30_000L)
        }
    }

    val title = nowPlaying?.title?.takeIf { it.isNotBlank() } ?: l10n("Nuvio Player", "Player Nuvio")
    val livePos = nowPlaying?.positionAt(headerClockMs) ?: 0L
    val duration = nowPlaying?.durationMs ?: 0L
    val endsAt = remember(isMusic, livePos, duration, nowPlaying?.speedPercent, headerClockMs, lang) {
        if (isMusic || duration <= 0L) {
            null
        } else {
            computeFilmEndsAtEpochMs(livePos, duration, nowPlaying?.speedPercent, headerClockMs)?.let { epoch ->
                val fmt = DateFormat.getTimeFormat(context).format(Date(epoch))
                l10n(lang, "Ends at $fmt", "Termina às $fmt")
            }
        }
    }
    val subtitleLine = listOfNotNull(nowPlaying?.subtitle?.takeIf { it.isNotBlank() }, endsAt)
        .joinToString(" • ")
    val badgesLine = remember(nowPlaying?.genre, nowPlaying?.rating, nowPlaying?.badge) {
        formatMediaBadgesLine(nowPlaying)
    }

    val speedPercent = nowPlaying?.speedPercent ?: 100
    val sleepMinutes = nowPlaying?.sleepMinutes ?: 0
    val chipLabel = formatLivingTimerChip(isMusic, speedPercent, sleepMinutes, lang)
    val chipActive = sleepMinutes > 0 || (!isMusic && speedPercent != 100)

    Column(
        modifier = Modifier.fillMaxWidth(),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            NuvioText(
                text = title,
                style = NuvioTypography.ScreenTitle,
                color = scheme.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f).padding(end = 8.dp),
            )
            TimerGlassPill(
                label = chipLabel,
                active = chipActive,
                onClick = {
                    if (hapticsEnabled) Haptics.action(context)
                    onOpenSpeedTimer()
                },
            )
        }
        if (subtitleLine.isNotEmpty()) {
            NuvioText(
                text = subtitleLine,
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.textSecondary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
        if (badgesLine.isNotEmpty()) {
            NuvioText(
                text = badgesLine,
                style = NuvioTypography.TabularMeta,
                color = scheme.textSecondary.copy(alpha = 0.88f),
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

private fun formatLivingTimerChip(
    isMusic: Boolean,
    speedPercent: Int,
    sleepMinutes: Int,
    lang: ResolvedLanguage,
): String {
    if (sleepMinutes > 0) return "${sleepMinutes}m"
    if (isMusic) return "Timer"
    if (speedPercent == 100) return "1x • Timer"
    val locale = if (lang == ResolvedLanguage.PT_BR) Locale("pt", "BR") else Locale.US
    return String.format(locale, "%.2gx", speedPercent / 100.0)
}

@Composable
private fun TimerGlassPill(label: String, active: Boolean, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val accent = accentForScreen(NuvioScreenState.PLAYER).primary
    val fg = if (active) accent else scheme.textSecondary

    Box(
        modifier = Modifier
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick,
            ),
        contentAlignment = Alignment.CenterEnd,
    ) {
        Row(
            modifier = Modifier
                .height(NuvioLayout.chipHeight)
                .nuvioGlass(shape = RoundedCornerShape(NuvioRadius.pill), variant = GlassVariant.REGULAR)
                .padding(horizontal = 10.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            NuvioIcon(
                imageVector = Icons.Rounded.Timer,
                contentDescription = label,
                tint = fg,
                modifier = Modifier.size(13.dp),
            )
            NuvioText(
                text = label,
                style = NuvioTypography.TabularMeta,
                color = fg,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

@Composable
private fun LiveTvStatusBadge() {
    Row(
        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.Start,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            modifier = Modifier
                .clip(RoundedCornerShape(NuvioRadius.pill))
                .background(Color(LIVE_BADGE_RED))
                .padding(horizontal = 10.dp, vertical = 4.dp),
        ) {
            NuvioText(
                text = l10n("LIVE", "AO VIVO"),
                style = NuvioTypography.SectionMicroTitle,
                color = Color.White,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun NowPlayingScrubber(nowPlaying: NuvioNowPlaying?, accentColor: Color, onSeekTo: (Long) -> Unit) {
    val scheme = LocalNuvioColors.current
    var clockTick by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(nowPlaying?.isPlaying, nowPlaying?.receivedAtMs) {
        while (nowPlaying != null) {
            clockTick = System.currentTimeMillis()
            delay(if (nowPlaying.isPlaying) 1_000L else 15_000L)
        }
    }
    val duration = nowPlaying?.durationMs ?: 0L
    val livePos = nowPlaying?.positionAt(clockTick) ?: 0L
    var scrubbingFrac by remember(nowPlaying?.title) { mutableStateOf<Float?>(null) }

    val currentScrub = scrubbingFrac
    val displayPos = if (currentScrub != null && duration > 0L) {
        (currentScrub * duration).toLong()
    } else {
        livePos
    }
    val fraction = if (duration > 0L) {
        (scrubbingFrac ?: (livePos.toFloat() / duration.toFloat())).coerceIn(0f, 1f)
    } else {
        0f
    }

    Column(modifier = Modifier.fillMaxWidth()) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(34.dp)
                .pointerInput(duration, onSeekTo) {
                    if (duration <= 0L) return@pointerInput
                    detectTapGestures { offset ->
                        val frac = (offset.x / size.width.toFloat()).coerceIn(0f, 1f)
                        onSeekTo((frac * duration).toLong())
                    }
                }
                .pointerInput(duration, onSeekTo) {
                    if (duration <= 0L) return@pointerInput
                    detectHorizontalDragGestures(
                        onDragEnd = {
                            val target = scrubbingFrac
                            scrubbingFrac = null
                            if (target != null) onSeekTo((target * duration).toLong())
                        },
                        onDragCancel = { scrubbingFrac = null },
                    ) { change, _ ->
                        change.consume()
                        scrubbingFrac = (change.position.x / size.width.toFloat()).coerceIn(0f, 1f)
                    }
                },
            contentAlignment = Alignment.Center,
        ) {
            Canvas(modifier = Modifier.fillMaxWidth().height(16.dp)) {
                val trackH = 4.dp.toPx()
                val cy = size.height / 2f
                val corner = CornerRadius(trackH / 2f, trackH / 2f)
                drawRoundRect(
                    color = scheme.textMuted.copy(alpha = 0.28f),
                    topLeft = Offset(0f, cy - trackH / 2f),
                    size = Size(size.width, trackH),
                    cornerRadius = corner,
                )
                val fillW = (size.width * fraction).coerceIn(0f, size.width)
                if (fillW > 0f) {
                    drawRoundRect(
                        color = accentColor,
                        topLeft = Offset(0f, cy - trackH / 2f),
                        size = Size(fillW, trackH),
                        cornerRadius = corner,
                    )
                }
                val thumbW = 22.dp.toPx()
                val thumbH = 11.dp.toPx()
                val thumbX = fillW.coerceIn(thumbW / 2f, (size.width - thumbW / 2f).coerceAtLeast(thumbW / 2f))
                drawRoundRect(
                    color = accentColor.copy(alpha = 0.85f),
                    topLeft = Offset(thumbX - thumbW / 2f, cy - thumbH / 2f),
                    size = Size(thumbW, thumbH),
                    cornerRadius = CornerRadius(thumbH / 2f, thumbH / 2f),
                )
            }
        }

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            NuvioText(
                text = if (duration > 0L) formatMediaTime(displayPos) else "--:--",
                style = NuvioTypography.TabularMeta,
                color = scheme.textSecondary,
                maxLines = 1,
            )
            NuvioText(
                text = if (duration > 0L) formatMediaTime(duration) else "--:--",
                style = NuvioTypography.TabularMeta,
                color = scheme.textMuted,
                maxLines = 1,
            )
        }
    }
}

@Composable
private fun NowPlayingTransportRow(
    isMusic: Boolean,
    isLiveTv: Boolean,
    isPlaying: Boolean,
    bridgeConnected: Boolean,
    currentPosMsProvider: () -> Long,
    durationMs: Long,
    onKey: (String) -> Unit,
    onSeekTo: (Long) -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val playPress = rememberNuvioGlassPressState(growthDp = 10.dp)

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(32.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        TransportStepControl(
            forward = false,
            isMusic = isMusic,
            isLiveTv = isLiveTv,
            bridgeConnected = bridgeConnected,
            currentPosMsProvider = currentPosMsProvider,
            durationMs = durationMs,
            onKey = onKey,
            onSeekTo = onSeekTo,
        )

        Box(
            modifier = Modifier
                .size(66.dp)
                .nuvioGlassPress(state = playPress, inflate = true)
                .nuvioGlass(shape = CircleShape, variant = GlassVariant.REGULAR, elevated = true)
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    if (hapticsEnabled) Haptics.playPause(context)
                    onKey("Space")
                },
            contentAlignment = Alignment.Center,
        ) {
            NuvioIcon(
                imageVector = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                contentDescription = if (isPlaying) l10n("Pause", "Pausar") else l10n("Play", "Reproduzir"),
                tint = scheme.textPrimary,
                modifier = Modifier.size(30.dp),
            )
        }

        TransportStepControl(
            forward = true,
            isMusic = isMusic,
            isLiveTv = isLiveTv,
            bridgeConnected = bridgeConnected,
            currentPosMsProvider = currentPosMsProvider,
            durationMs = durationMs,
            onKey = onKey,
            onSeekTo = onSeekTo,
        )
    }
}

@Composable
private fun TransportStepControl(
    forward: Boolean,
    isMusic: Boolean,
    isLiveTv: Boolean,
    bridgeConnected: Boolean,
    currentPosMsProvider: () -> Long,
    durationMs: Long,
    onKey: (String) -> Unit,
    onSeekTo: (Long) -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    if (isLiveTv) {
        OpenTransportTextButton(
            label = if (forward) "CH +" else "CH −",
            onClick = {
                if (hapticsEnabled) Haptics.action(context)
                onKey(if (forward) "PageUp" else "PageDown")
            },
        )
        return
    }
    val icon = when {
        isMusic && forward -> Icons.Rounded.SkipNext
        isMusic -> Icons.Rounded.SkipPrevious
        forward -> Icons.Rounded.Forward10
        else -> Icons.Rounded.Replay10
    }
    val desc = when {
        isMusic && forward -> l10n("Next track", "Próxima faixa")
        isMusic -> l10n("Previous track", "Faixa anterior")
        forward -> l10n("Forward 10s", "Avançar 10s")
        else -> l10n("Rewind 10s", "Voltar 10s")
    }
    OpenTransportIconButton(
        icon = icon,
        description = desc,
        onClick = {
            if (hapticsEnabled) Haptics.action(context)
            dispatchTransportStep(
                forward = forward,
                isMusic = isMusic,
                bridgeConnected = bridgeConnected,
                currentPosMs = currentPosMsProvider(),
                durationMs = durationMs,
                onKey = onKey,
                onSeekTo = onSeekTo,
            )
        },
    )
}

private fun dispatchTransportStep(
    forward: Boolean,
    isMusic: Boolean,
    bridgeConnected: Boolean,
    currentPosMs: Long,
    durationMs: Long,
    onKey: (String) -> Unit,
    onSeekTo: (Long) -> Unit,
) {
    if (isMusic) {
        onKey(if (forward) "PageDown" else "PageUp")
        return
    }
    if (bridgeConnected && durationMs > 0L) {
        val target = if (forward) {
            (currentPosMs + 10_000L).coerceAtMost(durationMs)
        } else {
            (currentPosMs - 10_000L).coerceAtLeast(0L)
        }
        onSeekTo(target)
        return
    }
    onKey(if (forward) "Right" else "Left")
}

@Composable
private fun OpenTransportIconButton(icon: ImageVector, description: String, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    Box(
        modifier = Modifier
            .size(52.dp)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        NuvioIcon(
            imageVector = icon,
            contentDescription = description,
            tint = scheme.textPrimary,
            modifier = Modifier.size(30.dp),
        )
    }
}

@Composable
private fun OpenTransportTextButton(label: String, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    Box(
        modifier = Modifier
            .defaultMinSize(minWidth = 56.dp, minHeight = 48.dp)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        NuvioText(
            text = label,
            style = NuvioTypography.DisplayKey,
            color = scheme.textPrimary,
            maxLines = 1,
        )
    }
}

@Composable
private fun NowPlayingContextPillsRow(
    nowPlaying: NuvioNowPlaying?,
    isMusic: Boolean,
    isLiveTv: Boolean,
    bridgeConnected: Boolean,
    onOpenCinemaMode: () -> Unit,
    onSkipIntro: () -> Unit,
    onNextEpisode: () -> Unit,
    onOpenLyrics: () -> Unit,
    onToggleLike: () -> Unit,
    onOpenGuide: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        when {
            isMusic -> {
                ContextGlassPill(
                    label = l10n("Lyrics", "Letra"),
                    icon = Icons.AutoMirrored.Rounded.Subject,
                    onClick = onOpenLyrics,
                )
                val liked = nowPlaying?.liked == true
                ContextGlassPill(
                    label = l10n("Like", "Curtir"),
                    icon = if (liked) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
                    active = liked,
                    onClick = onToggleLike,
                )
                ContextGlassPill(
                    label = "Cinema",
                    icon = Icons.Rounded.DarkMode,
                    onClick = onOpenCinemaMode,
                )
            }
            isLiveTv -> {
                ContextGlassPill(
                    label = "Cinema",
                    icon = Icons.Rounded.DarkMode,
                    onClick = onOpenCinemaMode,
                )
                ContextGlassPill(
                    label = l10n("Guide", "Guia"),
                    icon = Icons.Rounded.LiveTv,
                    onClick = onOpenGuide,
                )
            }
            else -> {
                ContextGlassPill(
                    label = "Cinema",
                    icon = Icons.Rounded.DarkMode,
                    onClick = onOpenCinemaMode,
                )
                val showSkip = !nowPlaying?.skipLabel.isNullOrBlank() || nowPlaying?.canSkip == true
                if (showSkip) {
                    val skipText = nowPlaying?.skipLabel?.takeIf { it.isNotBlank() }
                        ?: l10n("Skip intro", "Pular intro")
                    ContextGlassPill(
                        label = skipText,
                        icon = Icons.Rounded.SkipNext,
                        onClick = onSkipIntro,
                    )
                }
                if (nowPlaying?.canNextEpisode == true || (!bridgeConnected && nowPlaying == null)) {
                    ContextGlassPill(
                        label = l10n("Next ep.", "Próx. ep."),
                        icon = Icons.Rounded.SkipNext,
                        onClick = onNextEpisode,
                    )
                }
            }
        }
    }
}

@Composable
private fun ContextGlassPill(label: String, icon: ImageVector, onClick: () -> Unit, active: Boolean = false) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val accent = accentForScreen(NuvioScreenState.PLAYER).primary
    val fg = if (active) accent else scheme.textPrimary

    Box(
        modifier = Modifier
            .defaultMinSize(minHeight = 48.dp)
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
                .height(NuvioLayout.chipHeight)
                .nuvioGlass(shape = RoundedCornerShape(NuvioRadius.pill), variant = GlassVariant.REGULAR)
                .padding(horizontal = 13.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            NuvioIcon(
                imageVector = icon,
                contentDescription = null,
                tint = fg,
                modifier = Modifier.size(15.dp),
            )
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelCompact,
                color = fg,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

@Composable
private fun NowPlayingBorderlessActionsRow(
    nowPlaying: NuvioNowPlaying?,
    isMusic: Boolean,
    bridgeConnected: Boolean,
    activeSheet: PlayerSheetType,
    onKey: (String) -> Unit,
    onControl: (action: String, value: Int?) -> Unit,
    onOpenSheet: (PlayerSheetType) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceEvenly,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (isMusic) {
            val shuffleOn = nowPlaying?.shuffle == true
            val repeatMode = nowPlaying?.repeat ?: 0
            BorderlessActionItem(
                label = l10n("Shuffle", "Aleatório"),
                icon = Icons.Rounded.Shuffle,
                active = shuffleOn,
                onClick = { onControl("SHUFFLE", if (shuffleOn) 0 else 1) },
                modifier = Modifier.weight(1f),
            )
            BorderlessActionItem(
                label = when (repeatMode) {
                    1 -> l10n("All", "Todos")
                    2 -> "1x"
                    else -> l10n("Repeat", "Repetir")
                },
                icon = if (repeatMode == 2) Icons.Rounded.RepeatOne else Icons.Rounded.Repeat,
                active = repeatMode > 0,
                onClick = { onControl("REPEAT", (repeatMode + 1) % 3) },
                modifier = Modifier.weight(1f),
            )
            BorderlessActionItem(
                label = l10n("Radio", "Rádio"),
                icon = Icons.Rounded.Radio,
                active = false,
                onClick = { onControl("RADIO", null) },
                modifier = Modifier.weight(1f),
            )
            BorderlessActionItem(
                label = l10n("Queue", "Fila"),
                icon = Icons.AutoMirrored.Rounded.QueueMusic,
                active = activeSheet == PlayerSheetType.QUEUE,
                onClick = { onOpenSheet(PlayerSheetType.QUEUE) },
                modifier = Modifier.weight(1f),
            )
        } else {
            BorderlessActionItem(
                label = l10n("Subtitles", "Legendas"),
                icon = Icons.Rounded.Subtitles,
                active = activeSheet == PlayerSheetType.SUBTITLES,
                onClick = { if (bridgeConnected) onOpenSheet(PlayerSheetType.SUBTITLES) else onKey("S") },
                modifier = Modifier.weight(1f),
            )
            BorderlessActionItem(
                label = l10n("Audio", "Áudio"),
                icon = Icons.Rounded.Audiotrack,
                active = activeSheet == PlayerSheetType.AUDIO,
                onClick = { if (bridgeConnected) onOpenSheet(PlayerSheetType.AUDIO) else onKey("A") },
                modifier = Modifier.weight(1f),
            )
            BorderlessActionItem(
                label = l10n("Sources", "Fontes"),
                icon = Icons.AutoMirrored.Rounded.PlaylistPlay,
                active = activeSheet == PlayerSheetType.SOURCES,
                onClick = { if (bridgeConnected) onOpenSheet(PlayerSheetType.SOURCES) else onKey("O") },
                modifier = Modifier.weight(1f),
            )
            BorderlessActionItem(
                label = l10n("Trivia", "Curiosidades"),
                icon = Icons.Rounded.AutoAwesome,
                active = activeSheet == PlayerSheetType.TRIVIA,
                onClick = { onOpenSheet(PlayerSheetType.TRIVIA) },
                modifier = Modifier.weight(1f),
            )
        }
    }
}

@Composable
private fun BorderlessActionItem(
    label: String,
    icon: ImageVector,
    active: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val accent = accentForScreen(NuvioScreenState.PLAYER).primary
    val iconTint = if (active) accent else scheme.textPrimary
    val labelTint = if (active) accent else scheme.textSecondary

    Column(
        modifier = modifier
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
            ) {
                if (hapticsEnabled) Haptics.action(context)
                onClick()
            }
            .padding(vertical = 4.dp),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(4.dp, Alignment.CenterVertically),
    ) {
        NuvioIcon(
            imageVector = icon,
            contentDescription = label,
            tint = iconTint,
            modifier = Modifier.size(20.dp),
        )
        NuvioText(
            text = label,
            style = NuvioTypography.KeyShortcutBadge.copy(fontSize = 11.sp),
            color = labelTint,
            maxLines = 1,
            softWrap = false,
            overflow = TextOverflow.Ellipsis,
        )
    }
}
