package com.nuvio.remote.ui.screens

import android.graphics.Bitmap
import android.text.format.DateFormat
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.PlaylistPlay
import androidx.compose.material.icons.automirrored.rounded.QueueMusic
import androidx.compose.material.icons.rounded.Audiotrack
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Favorite
import androidx.compose.material.icons.rounded.FavoriteBorder
import androidx.compose.material.icons.rounded.Forward10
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
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nuvio.remote.connection.NuvioNowPlaying
import com.nuvio.remote.connection.NuvioScreenState
import com.nuvio.remote.connection.computeFilmEndsAtEpochMs
import com.nuvio.remote.connection.formatMediaTime
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioGlassSlider
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.components.rememberRemoteBitmap
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.ResolvedLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.NuvioGlassBlendGroup
import com.nuvio.remote.ui.theme.NuvioGlassInteractionSpec
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.accentForScreen
import com.nuvio.remote.ui.theme.nuvioGlass
import com.nuvio.remote.ui.theme.nuvioGlassPress
import com.nuvio.remote.ui.theme.registerInGlassBlendGroup
import com.nuvio.remote.ui.theme.rememberNuvioGlassPressState
import kotlinx.coroutines.delay
import java.util.Date
import java.util.Locale

private const val PLAYER_POSTER_MAX_PX = 256

enum class PlayerSheetType {
    NONE,
    SUBTITLES,
    AUDIO,
    SOURCES,
    QUEUE,
    SPEED_TIMER,
    LYRICS,
    TRIVIA,
}

/**
 * Player state body inside DynamicContextDock (DESIGN-SPEC.md section 5.2 B.1 & B.2).
 * Adapts automatically between Movies/Shows and Music (`kind == "music"`),
 * with a clean fallback when the native Nuvio bridge is not yet linked.
 */
@Composable
fun PlayerNowPlayingDock(
    nowPlaying: NuvioNowPlaying?,
    bridgeConnected: Boolean,
    expanded: Boolean,
    activeSheet: PlayerSheetType = PlayerSheetType.NONE,
    onKey: (String) -> Unit,
    onSeekTo: (Long) -> Unit,
    onControl: (action: String, value: Int?) -> Unit,
    onOpenSheet: (PlayerSheetType) -> Unit,
) {
    val isMusic = nowPlaying?.isMusic == true
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current

    var clockTick by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(nowPlaying?.isPlaying, nowPlaying?.receivedAtMs) {
        while (nowPlaying != null) {
            clockTick = System.currentTimeMillis()
            delay(if (nowPlaying.isPlaying) 1_000L else 15_000L)
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        if (nowPlaying != null) {
            NowPlayingMiniCard(
                nowPlaying = nowPlaying,
                nowMs = clockTick,
                onSeekTo = onSeekTo,
                onOpenSpeedTimer = { onOpenSheet(PlayerSheetType.SPEED_TIMER) },
            )
        }

        PlayerTransportRow(
            isMusic = isMusic,
            isPlaying = nowPlaying?.isPlaying == true,
            bridgeConnected = bridgeConnected,
            currentPositionMs = nowPlaying?.positionAt(clockTick) ?: 0L,
            durationMs = nowPlaying?.durationMs ?: 0L,
            onKey = onKey,
            onSeekTo = onSeekTo,
            onPlayPauseHaptic = { if (hapticsEnabled) Haptics.playPause(context) },
        )

        if (expanded) {
            if (isMusic) {
                MusicBottomActionsRow(
                    nowPlaying = nowPlaying,
                    onControl = onControl,
                    onOpenQueue = { onOpenSheet(PlayerSheetType.QUEUE) },
                )
            } else {
                FilmBottomActionsRow(
                    bridgeConnected = bridgeConnected,
                    activeSheet = activeSheet,
                    onKey = onKey,
                    onOpenSheet = onOpenSheet,
                )
            }
        }
    }
}

@Composable
private fun NowPlayingMiniCard(
    nowPlaying: NuvioNowPlaying,
    nowMs: Long,
    onSeekTo: (Long) -> Unit,
    onOpenSpeedTimer: () -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val context = LocalContext.current
    val lang = LocalAppLanguage.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val art = rememberRemoteBitmap(nowPlaying.imageUrl, maxDimensionPx = PLAYER_POSTER_MAX_PX)
    val livePos = nowPlaying.positionAt(nowMs)
    val duration = nowPlaying.durationMs
    var scrubbingFrac by remember(nowPlaying.title) { mutableStateOf<Float?>(null) }

    val currentScrub = scrubbingFrac
    val displayPos = if (currentScrub != null && duration > 0L) {
        (currentScrub * duration).toLong()
    } else {
        livePos
    }
    val sliderFrac = if (duration > 0L) {
        (scrubbingFrac ?: (livePos.toFloat() / duration.toFloat())).coerceIn(0f, 1f)
    } else {
        0f
    }

    val endsAtLabel = remember(nowPlaying.isMusic, livePos, duration, nowPlaying.speedPercent, nowMs, lang) {
        if (nowPlaying.isMusic || duration <= 0L) {
            null
        } else {
            computeFilmEndsAtEpochMs(livePos, duration, nowPlaying.speedPercent, nowMs)?.let { epoch ->
                val formatted = DateFormat.getTimeFormat(context).format(Date(epoch))
                l10n(lang, "Ends at $formatted", "Termina às $formatted")
            }
        }
    }

    val speedPercent = nowPlaying.speedPercent ?: 100
    val sleepMinutes = nowPlaying.sleepMinutes ?: 0
    val speedTimerText = formatSpeedTimerLabel(speedPercent, sleepMinutes, lang)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(16.dp))
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(16.dp))
            .padding(horizontal = 10.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(2.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            PosterThumbnail(bitmap = art, isMusic = nowPlaying.isMusic)
            Column(
                modifier = Modifier.weight(1f),
                verticalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    NuvioText(
                        text = nowPlaying.title,
                        style = NuvioTypography.KeyLabelPrimary,
                        color = scheme.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f),
                    )
                    if (nowPlaying.isMusic) {
                        val playerAccent = accentForScreen(NuvioScreenState.PLAYER)
                        Box(
                            modifier = Modifier
                                .padding(start = 6.dp)
                                .clip(CircleShape)
                                .background(playerAccent.surfaceTint)
                                .border(1.dp, playerAccent.primary.copy(alpha = 0.35f), CircleShape)
                                .padding(horizontal = 8.dp, vertical = 3.dp),
                        ) {
                            NuvioText(
                                text = "YT Music",
                                style = NuvioTypography.KeyShortcutBadge,
                                color = playerAccent.primary,
                                maxLines = 1,
                                softWrap = false,
                            )
                        }
                    } else {
                        NowPlayingSpeedTimerChip(
                            label = speedTimerText,
                            active = speedPercent != 100 || sleepMinutes > 0,
                            onClick = {
                                if (hapticsEnabled) Haptics.action(context)
                                onOpenSpeedTimer()
                            },
                        )
                    }
                }
                val subLine = listOfNotNull(nowPlaying.subtitle?.takeIf { it.isNotBlank() }, endsAtLabel)
                    .joinToString(" • ")
                if (subLine.isNotEmpty()) {
                    NuvioText(
                        text = subLine,
                        style = NuvioTypography.KeyShortcutBadge,
                        color = scheme.textSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }

        if (duration > 0L) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                NuvioText(
                    text = formatMediaTime(displayPos),
                    style = NuvioTypography.KeyShortcutBadge,
                    color = scheme.textSecondary,
                    maxLines = 1,
                )
                NuvioGlassSlider(
                    value = sliderFrac,
                    onValueChange = { frac ->
                        scrubbingFrac = frac
                    },
                    onValueChangeFinished = {
                        val finalFrac = scrubbingFrac
                        scrubbingFrac = null
                        if (finalFrac != null && duration > 0L) {
                            onSeekTo((finalFrac * duration).toLong())
                        }
                    },
                    modifier = Modifier.weight(1f),
                )
                NuvioText(
                    text = formatMediaTime(duration),
                    style = NuvioTypography.KeyShortcutBadge,
                    color = scheme.textMuted,
                    maxLines = 1,
                )
            }
        }
    }
}

private fun formatSpeedTimerLabel(speedPercent: Int, sleepMinutes: Int, lang: ResolvedLanguage): String {
    val numLocale = if (lang == ResolvedLanguage.PT_BR) Locale("pt", "BR") else Locale.US
    return when {
        sleepMinutes > 0 -> "${sleepMinutes}m"
        speedPercent == 100 -> "1x • Timer"
        else -> String.format(numLocale, "%.2gx", speedPercent / 100.0)
    }
}

@Composable
private fun NowPlayingSpeedTimerChip(label: String, active: Boolean, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val playerAccent = accentForScreen(NuvioScreenState.PLAYER)
    val bgColor = if (active) playerAccent.surfaceTint else scheme.contentCardSurface
    val borderColor = if (active) playerAccent.primary.copy(alpha = 0.55f) else scheme.contentBorder
    val fgColor = if (active) playerAccent.primary else scheme.textSecondary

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
                .height(28.dp)
                .clip(CircleShape)
                .background(bgColor)
                .border(1.dp, borderColor, CircleShape)
                .padding(horizontal = 9.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            NuvioIcon(
                imageVector = Icons.Rounded.Timer,
                contentDescription = label,
                tint = fgColor,
                modifier = Modifier.size(12.dp),
            )
            NuvioText(
                text = label,
                style = NuvioTypography.TabularMeta,
                color = fgColor,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

@Composable
private fun PosterThumbnail(bitmap: Bitmap?, isMusic: Boolean) {
    val scheme = LocalNuvioColors.current
    val shape = RoundedCornerShape(if (isMusic) 10.dp else 8.dp)
    val sizeMod = if (isMusic) Modifier.size(42.dp) else Modifier.width(34.dp).height(46.dp)

    Box(
        modifier = sizeMod
            .clip(shape)
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, shape),
        contentAlignment = Alignment.Center,
    ) {
        if (bitmap != null) {
            Image(
                bitmap = bitmap.asImageBitmap(),
                contentDescription = null,
                contentScale = ContentScale.Crop,
                modifier = Modifier.matchParentSize(),
            )
        } else {
            val playerAccent = accentForScreen(NuvioScreenState.PLAYER)
            NuvioIcon(
                imageVector = if (isMusic) Icons.Rounded.MusicNote else Icons.Rounded.Movie,
                contentDescription = null,
                tint = playerAccent.primary,
                modifier = Modifier.size(18.dp),
            )
        }
    }
}

@Composable
private fun PlayerTransportRow(
    isMusic: Boolean,
    isPlaying: Boolean,
    bridgeConnected: Boolean,
    currentPositionMs: Long,
    durationMs: Long,
    onKey: (String) -> Unit,
    onSeekTo: (Long) -> Unit,
    onPlayPauseHaptic: () -> Unit,
) {
    NuvioGlassBlendGroup(blendRadius = 12.dp, modifier = Modifier.fillMaxWidth()) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            PlayerActionPill(
                label = if (isMusic) l10n("Previous", "Anterior") else "−10s",
                icon = if (isMusic) Icons.Rounded.SkipPrevious else Icons.Rounded.Replay10,
                primary = false,
                blendShapeId = "player_prev",
                onClick = {
                    if (isMusic) {
                        onKey("PageUp")
                    } else if (bridgeConnected && durationMs > 0L) {
                        onSeekTo((currentPositionMs - 10_000L).coerceAtLeast(0L))
                    } else {
                        onKey("Left")
                    }
                },
                modifier = Modifier.weight(1f),
            )
            PlayerActionPill(
                label = if (isPlaying) l10n("Pause", "Pausar") else "Play / Pause",
                icon = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
                primary = true,
                blendShapeId = "player_play",
                onClick = {
                    onPlayPauseHaptic()
                    onKey("Space")
                },
                modifier = Modifier.weight(1.45f),
            )
            PlayerActionPill(
                label = if (isMusic) l10n("Next", "Próxima") else "+10s",
                icon = if (isMusic) Icons.Rounded.SkipNext else Icons.Rounded.Forward10,
                primary = false,
                blendShapeId = "player_next",
                onClick = {
                    if (isMusic) {
                        onKey("PageDown")
                    } else if (bridgeConnected && durationMs > 0L) {
                        onSeekTo((currentPositionMs + 10_000L).coerceAtMost(durationMs))
                    } else {
                        onKey("Right")
                    }
                },
                modifier = Modifier.weight(1f),
            )
        }
    }
}

@Composable
private fun FilmBottomActionsRow(
    bridgeConnected: Boolean,
    activeSheet: PlayerSheetType,
    onKey: (String) -> Unit,
    onOpenSheet: (PlayerSheetType) -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        PlayerGridCell(
            label = l10n("Subtitles", "Legendas"),
            icon = Icons.Rounded.Subtitles,
            active = activeSheet == PlayerSheetType.SUBTITLES,
            onClick = {
                if (bridgeConnected) onOpenSheet(PlayerSheetType.SUBTITLES) else onKey("S")
            },
            onLongClick = { onOpenSheet(PlayerSheetType.SUBTITLES) },
            modifier = Modifier.weight(1f),
        )
        PlayerGridCell(
            label = l10n("Audio", "Áudio"),
            icon = Icons.Rounded.Audiotrack,
            active = activeSheet == PlayerSheetType.AUDIO,
            onClick = {
                if (bridgeConnected) onOpenSheet(PlayerSheetType.AUDIO) else onKey("A")
            },
            onLongClick = { onOpenSheet(PlayerSheetType.AUDIO) },
            modifier = Modifier.weight(1f),
        )
        PlayerGridCell(
            label = l10n("Sources", "Fontes"),
            icon = Icons.AutoMirrored.Rounded.PlaylistPlay,
            active = activeSheet == PlayerSheetType.SOURCES,
            onClick = {
                if (bridgeConnected) onOpenSheet(PlayerSheetType.SOURCES) else onKey("O")
            },
            modifier = Modifier.weight(1f),
        )
        PlayerGridCell(
            label = l10n("Trivia", "Curiosidades"),
            icon = Icons.Rounded.AutoAwesome,
            active = activeSheet == PlayerSheetType.TRIVIA,
            onClick = { onOpenSheet(PlayerSheetType.TRIVIA) },
            modifier = Modifier.weight(1f),
        )
    }
}

@Composable
private fun MusicBottomActionsRow(
    nowPlaying: NuvioNowPlaying,
    onControl: (action: String, value: Int?) -> Unit,
    onOpenQueue: () -> Unit,
) {
    val shuffleOn = nowPlaying.shuffle == true
    val repeatMode = nowPlaying.repeat ?: 0
    val liked = nowPlaying.liked == true

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(5.dp),
    ) {
        PlayerGridCell(
            label = l10n("Shuffle", "Aleatório"),
            icon = Icons.Rounded.Shuffle,
            active = shuffleOn,
            onClick = { onControl("SHUFFLE", if (shuffleOn) 0 else 1) },
            modifier = Modifier.weight(1f),
        )
        PlayerGridCell(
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
        PlayerGridCell(
            label = l10n("Like", "Curtir"),
            icon = if (liked) Icons.Rounded.Favorite else Icons.Rounded.FavoriteBorder,
            active = liked,
            onClick = { onControl("LIKE", null) },
            modifier = Modifier.weight(1f),
        )
        PlayerGridCell(
            label = l10n("Radio", "Rádio"),
            icon = Icons.Rounded.Radio,
            active = false,
            onClick = { onControl("RADIO", null) },
            modifier = Modifier.weight(1f),
        )
        PlayerGridCell(
            label = l10n("Queue", "Fila"),
            icon = Icons.AutoMirrored.Rounded.QueueMusic,
            active = false,
            onClick = onOpenQueue,
            modifier = Modifier.weight(1f),
        )
    }
}

@Composable
private fun PlayerActionPill(
    label: String,
    icon: ImageVector,
    primary: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    blendShapeId: String? = null,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val pressState = rememberNuvioGlassPressState(growthDp = 14.dp)
    val fg = if (primary) scheme.pillActiveFg else scheme.textPrimary
    val pillShape = RoundedCornerShape(14.dp)
    val bg = if (primary) {
        Modifier
            .registerInGlassBlendGroup(
                blendShapeId = blendShapeId,
                pressed = pressState.isPressed,
                pressState = pressState,
            )
            .clip(pillShape)
            .background(Brush.verticalGradient(listOf(scheme.pillActiveBgTop, scheme.pillActiveBgBottom)))
            .background(scheme.ctxPlayer.copy(alpha = 0.10f))
            .border(1.dp, scheme.pillActiveBorder, pillShape)
    } else if (blendShapeId != null) {
        Modifier.nuvioGlass(
            shape = pillShape,
            variant = GlassVariant.REGULAR,
            pressed = pressState.isPressed,
            interaction = NuvioGlassInteractionSpec(
                sheet = false,
                isButton = true,
                pressState = pressState,
                blendShapeId = blendShapeId,
            ),
        )
    } else {
        Modifier
            .clip(pillShape)
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, pillShape)
    }

    Box(
        modifier = modifier
            .defaultMinSize(minHeight = 48.dp)
            .nuvioGlassPress(state = pressState, inflate = true)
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
                .height(38.dp)
                .then(bg)
                .padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp, Alignment.CenterHorizontally),
        ) {
            NuvioIcon(imageVector = icon, contentDescription = label, tint = fg, modifier = Modifier.size(16.dp))
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelCompact,
                color = fg,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
private fun PlayerGridCell(
    label: String,
    icon: ImageVector,
    active: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
    onLongClick: (() -> Unit)? = null,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val playerAccent = accentForScreen(NuvioScreenState.PLAYER)
    val borderColor = if (active) playerAccent.primary.copy(alpha = 0.7f) else scheme.contentBorder
    val bgColor = if (active) playerAccent.surfaceTint else scheme.contentCellSurface
    val fgColor = if (active) playerAccent.primary else scheme.textPrimary

    Box(
        modifier = modifier
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .combinedClickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = {
                    if (hapticsEnabled) Haptics.action(context)
                    onClick()
                },
                onLongClick = onLongClick?.let { longAction ->
                    {
                        if (hapticsEnabled) Haptics.toggle(context)
                        longAction()
                    }
                },
            ),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .height(48.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(bgColor)
                .border(1.dp, borderColor, RoundedCornerShape(12.dp))
                .padding(horizontal = 1.dp, vertical = 4.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(2.dp, Alignment.CenterVertically),
        ) {
            NuvioIcon(imageVector = icon, contentDescription = label, tint = fgColor, modifier = Modifier.size(16.dp))
            NuvioText(
                text = label,
                style = NuvioTypography.KeyShortcutBadge.copy(fontSize = 10.sp, letterSpacing = (-0.2).sp),
                color = if (active) fgColor else scheme.textSecondary,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}
