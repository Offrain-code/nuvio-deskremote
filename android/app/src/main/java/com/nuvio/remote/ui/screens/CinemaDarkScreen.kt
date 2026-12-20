package com.nuvio.remote.ui.screens

import android.text.format.DateFormat
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.systemBars
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Audiotrack
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Forward10
import androidx.compose.material.icons.rounded.Pause
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Replay10
import androidx.compose.material.icons.rounded.Subtitles
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nuvio.remote.connection.NuvioNowPlaying
import com.nuvio.remote.connection.computeFilmEndsAtEpochMs
import com.nuvio.remote.connection.formatMediaTime
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.ResolvedLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioTypography
import kotlinx.coroutines.delay
import java.util.Date
import kotlin.math.abs

private const val GESTURE_THRESHOLD_PX = 90f
private const val CINEMA_FG_ALPHA = 0.72f
private const val CINEMA_MUTED_ALPHA = 0.44f
private const val CINEMA_BORDER_ALPHA = 0.22f
private const val CINEMA_DOT_ALPHA = 0.08f
private const val CINEMA_TRACK_ALPHA = 0.16f

/**
 * Pure OLED Cinema Dark Mode (#000000, zero glass, no bottom dock) for dark rooms
 * (DESIGN-SPEC.md section 5.21.6.2).
 */
@Composable
fun CinemaDarkScreen(
    nowPlaying: NuvioNowPlaying?,
    onKey: (String) -> Unit,
    onSeekTo: (Long) -> Unit,
    onSetVolume: (Int) -> Unit,
    onExit: () -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val lang = LocalAppLanguage.current
    var gestureHint by remember { mutableStateOf<String?>(null) }
    var clockTick by remember { mutableLongStateOf(System.currentTimeMillis()) }

    BackHandler(onBack = onExit)

    LaunchedEffect(nowPlaying?.isPlaying, nowPlaying?.receivedAtMs) {
        while (nowPlaying != null) {
            clockTick = System.currentTimeMillis()
            delay(if (nowPlaying.isPlaying) 1_000L else 15_000L)
        }
    }

    LaunchedEffect(gestureHint) {
        if (gestureHint != null) {
            delay(1_400L)
            gestureHint = null
        }
    }

    val fg = Color.White.copy(alpha = CINEMA_FG_ALPHA)
    val fgMuted = Color.White.copy(alpha = CINEMA_MUTED_ALPHA)
    val border = Color.White.copy(alpha = CINEMA_BORDER_ALPHA)

    val livePos = nowPlaying?.positionAt(clockTick) ?: 0L
    val duration = nowPlaying?.durationMs ?: 0L
    val progressFrac = if (duration > 0L) (livePos.toFloat() / duration.toFloat()).coerceIn(0f, 1f) else 0f
    val endsAt = remember(nowPlaying, livePos, duration, clockTick, lang) {
        formatCinemaEndsAt(context, nowPlaying, livePos, duration, clockTick, lang)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black)
            .windowInsetsPadding(WindowInsets.systemBars)
            .padding(horizontal = 16.dp, vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        CinemaTopControls(
            fg = fg,
            border = border,
            onSubtitles = {
                if (hapticsEnabled) Haptics.action(context)
                onKey("S")
                gestureHint = l10n(lang, "Subtitles", "Legendas")
            },
            onAudio = {
                if (hapticsEnabled) Haptics.action(context)
                onKey("A")
                gestureHint = l10n(lang, "Audio", "Áudio")
            },
            onExit = onExit,
        )

        CinemaMediaSummary(
            nowPlaying = nowPlaying,
            livePos = livePos,
            duration = duration,
            endsAt = endsAt,
            fg = fg,
            fgMuted = fgMuted,
        )

        CinemaGesturePad(
            fg = fg,
            fgMuted = fgMuted,
            border = border,
            gestureHint = gestureHint,
            onTapPlayPause = {
                if (hapticsEnabled) Haptics.playPause(context)
                onKey("Space")
                gestureHint = "Play / Pause"
            },
            onLongPressExit = {
                if (hapticsEnabled) Haptics.toggle(context)
                onExit()
            },
            onHorizontalStep = { dir ->
                if (hapticsEnabled) Haptics.action(context)
                gestureHint = applyCinemaHorizontalGesture(nowPlaying, livePos, duration, dir, lang, onKey, onSeekTo)
            },
            onVerticalStep = { dir ->
                if (hapticsEnabled) Haptics.volume(context)
                gestureHint = applyCinemaVerticalGesture(nowPlaying, dir, onKey, onSetVolume)
            },
            modifier = Modifier.weight(1f),
        )

        CinemaTransportButtons(
            isPlaying = nowPlaying?.isPlaying == true,
            fg = fg,
            border = border,
            onRewind = {
                if (hapticsEnabled) Haptics.action(context)
                gestureHint = applyCinemaHorizontalGesture(nowPlaying, livePos, duration, -1, lang, onKey, onSeekTo)
            },
            onPlayPause = {
                if (hapticsEnabled) Haptics.playPause(context)
                onKey("Space")
                gestureHint = "Play / Pause"
            },
            onForward = {
                if (hapticsEnabled) Haptics.action(context)
                gestureHint = applyCinemaHorizontalGesture(nowPlaying, livePos, duration, 1, lang, onKey, onSeekTo)
            },
        )

        CinemaProgressFooter(
            livePos = livePos,
            duration = duration,
            progressFrac = progressFrac,
            fg = fg,
            fgMuted = fgMuted,
        )
    }
}

private fun formatCinemaEndsAt(
    context: android.content.Context,
    nowPlaying: NuvioNowPlaying?,
    livePos: Long,
    duration: Long,
    clockTick: Long,
    lang: ResolvedLanguage,
): String? {
    if (nowPlaying == null || nowPlaying.isMusic || duration <= 0L) return null
    val epoch = computeFilmEndsAtEpochMs(livePos, duration, nowPlaying.speedPercent, clockTick) ?: return null
    val formatted = DateFormat.getTimeFormat(context).format(Date(epoch))
    return l10n(lang, "Ends at $formatted", "Termina às $formatted")
}

private fun applyCinemaHorizontalGesture(
    nowPlaying: NuvioNowPlaying?,
    livePos: Long,
    duration: Long,
    dir: Int,
    lang: ResolvedLanguage,
    onKey: (String) -> Unit,
    onSeekTo: (Long) -> Unit,
): String = when {
    nowPlaying?.isMusic == true -> {
        onKey(if (dir > 0) "PageDown" else "PageUp")
        if (dir > 0) {
            l10n(lang, "Next track", "Próxima faixa")
        } else {
            l10n(lang, "Previous track", "Faixa anterior")
        }
    }
    duration > 0L -> {
        onSeekTo((livePos + dir * 10_000L).coerceIn(0L, duration))
        if (dir > 0) "+10s" else "−10s"
    }
    else -> {
        onKey(if (dir > 0) "Right" else "Left")
        if (dir > 0) l10n(lang, "Forward", "Avançar") else l10n(lang, "Back", "Voltar")
    }
}

private fun applyCinemaVerticalGesture(
    nowPlaying: NuvioNowPlaying?,
    dir: Int,
    onKey: (String) -> Unit,
    onSetVolume: (Int) -> Unit,
): String {
    val vol = nowPlaying?.volume
    if (vol == null) {
        onKey(if (dir > 0) "Up" else "Down")
        return if (dir > 0) "Volume +" else "Volume −"
    }
    val next = (vol + dir * 5).coerceIn(0, nowPlaying.volumeMax)
    onSetVolume(next)
    return "Volume $next%"
}

@Composable
private fun CinemaTopControls(
    fg: Color,
    border: Color,
    onSubtitles: () -> Unit,
    onAudio: () -> Unit,
    onExit: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        CinemaHeaderChip(
            label = l10n("Exit", "Sair"),
            icon = Icons.Rounded.Close,
            fg = fg,
            border = border,
            onClick = onExit,
        )
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            CinemaHeaderChip(
                label = l10n("Subtitles", "Legendas"),
                icon = Icons.Rounded.Subtitles,
                fg = fg,
                border = border,
                onClick = onSubtitles,
            )
            CinemaHeaderChip(
                label = l10n("Audio", "Áudio"),
                icon = Icons.Rounded.Audiotrack,
                fg = fg,
                border = border,
                onClick = onAudio,
            )
        }
    }
}

@Composable
private fun CinemaHeaderChip(label: String, icon: ImageVector, fg: Color, border: Color, onClick: () -> Unit) {
    Box(
        modifier = Modifier
            .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Row(
            modifier = Modifier
                .height(34.dp)
                .clip(CircleShape)
                .background(Color.Black)
                .border(1.dp, border, CircleShape)
                .padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            NuvioIcon(
                imageVector = icon,
                contentDescription = label,
                tint = fg,
                modifier = Modifier.size(14.dp),
            )
            NuvioText(
                text = label,
                style = NuvioTypography.KeyShortcutBadge,
                color = fg,
                maxLines = 1,
                softWrap = false,
            )
        }
    }
}

@Composable
private fun CinemaMediaSummary(
    nowPlaying: NuvioNowPlaying?,
    livePos: Long,
    duration: Long,
    endsAt: String?,
    fg: Color,
    fgMuted: Color,
) {
    val heading = listOfNotNull(nowPlaying?.title, nowPlaying?.subtitle)
        .joinToString(" • ")
        .ifBlank { l10n("Nuvio Player", "Player Nuvio") }
    val timeSummary = if (duration > 0L) {
        "$heading • ${formatMediaTime(livePos)} / ${formatMediaTime(duration)}"
    } else {
        heading
    }
    Column(
        modifier = Modifier.fillMaxWidth(),
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        NuvioText(
            text = timeSummary,
            style = NuvioTypography.TabularMeta,
            color = fg,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            textAlign = TextAlign.Center,
        )
        if (!endsAt.isNullOrBlank()) {
            NuvioText(
                text = endsAt,
                style = NuvioTypography.TabularMeta,
                color = fgMuted,
                maxLines = 1,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun CinemaGesturePad(
    fg: Color,
    fgMuted: Color,
    border: Color,
    gestureHint: String?,
    onTapPlayPause: () -> Unit,
    onLongPressExit: () -> Unit,
    onHorizontalStep: (Int) -> Unit,
    onVerticalStep: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val currentTapPlayPause by rememberUpdatedState(onTapPlayPause)
    val currentLongPressExit by rememberUpdatedState(onLongPressExit)
    val currentHorizontalStep by rememberUpdatedState(onHorizontalStep)
    val currentVerticalStep by rememberUpdatedState(onVerticalStep)
    val padShape = RoundedCornerShape(NuvioRadius.xl)
    val dotColor = Color.White.copy(alpha = CINEMA_DOT_ALPHA)

    Box(
        modifier = modifier
            .fillMaxWidth()
            .clip(padShape)
            .border(1.dp, border, padShape)
            .drawBehind {
                val spacing = 22.dp.toPx()
                val radius = 1.25.dp.toPx()
                var y = spacing
                while (y < size.height - spacing * 0.5f) {
                    var x = spacing
                    while (x < size.width - spacing * 0.5f) {
                        drawCircle(color = dotColor, radius = radius, center = Offset(x, y))
                        x += spacing
                    }
                    y += spacing
                }
            }
            .pointerInput(Unit) {
                detectTapGestures(
                    onTap = { currentTapPlayPause() },
                    onLongPress = { currentLongPressExit() },
                )
            }
            .pointerInput(Unit) {
                var accumX = 0f
                var accumY = 0f
                detectDragGestures(
                    onDragStart = {
                        accumX = 0f
                        accumY = 0f
                    },
                    onDragEnd = {
                        accumX = 0f
                        accumY = 0f
                    },
                ) { change, dragAmount ->
                    change.consume()
                    accumX += dragAmount.x
                    accumY += dragAmount.y
                    if (abs(accumX) >= GESTURE_THRESHOLD_PX && abs(accumX) > abs(accumY)) {
                        currentHorizontalStep(if (accumX > 0f) 1 else -1)
                        accumX = 0f
                        accumY = 0f
                    } else if (abs(accumY) >= GESTURE_THRESHOLD_PX && abs(accumY) > abs(accumX)) {
                        currentVerticalStep(if (accumY < 0f) 1 else -1)
                        accumX = 0f
                        accumY = 0f
                    }
                }
            }
            .padding(20.dp),
        contentAlignment = Alignment.Center,
    ) {
        Column(
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            NuvioText(
                text = gestureHint ?: l10n("Dark-Room Gesture Pad", "Pad Gestual no Escuro"),
                style = NuvioTypography.KeyLabelPrimary,
                color = fg,
                textAlign = TextAlign.Center,
            )
            NuvioText(
                text = l10n(
                    "Tap: Play/Pause • Horizontal: −10s/+10s • Vertical: Volume • Hold 1s: Exit",
                    "Toque: Play/Pause • Horizontal: −10s/+10s • Vertical: Volume • Segurar 1s: Sair",
                ),
                style = NuvioTypography.KeyShortcutBadge,
                color = fgMuted,
                textAlign = TextAlign.Center,
            )
        }
    }
}

@Composable
private fun CinemaTransportButtons(
    isPlaying: Boolean,
    fg: Color,
    border: Color,
    onRewind: () -> Unit,
    onPlayPause: () -> Unit,
    onForward: () -> Unit,
) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(20.dp, Alignment.CenterHorizontally),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        CinemaTransportCircle(
            icon = Icons.Rounded.Replay10,
            description = "−10s",
            sizeDp = 48.dp,
            fg = fg,
            border = border,
            onClick = onRewind,
        )
        CinemaTransportCircle(
            icon = if (isPlaying) Icons.Rounded.Pause else Icons.Rounded.PlayArrow,
            description = if (isPlaying) l10n("Pause", "Pausar") else "Play",
            sizeDp = 64.dp,
            fg = fg,
            border = fg.copy(alpha = 0.42f),
            onClick = onPlayPause,
        )
        CinemaTransportCircle(
            icon = Icons.Rounded.Forward10,
            description = "+10s",
            sizeDp = 48.dp,
            fg = fg,
            border = border,
            onClick = onForward,
        )
    }
}

@Composable
private fun CinemaTransportCircle(
    icon: ImageVector,
    description: String,
    sizeDp: androidx.compose.ui.unit.Dp,
    fg: Color,
    border: Color,
    onClick: () -> Unit,
) {
    Box(
        modifier = Modifier
            .size(sizeDp)
            .clip(CircleShape)
            .background(Color.Black)
            .border(1.dp, border, CircleShape)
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
            tint = fg,
            modifier = Modifier.size(if (sizeDp >= 60.dp) 28.dp else 22.dp),
        )
    }
}

@Composable
private fun CinemaProgressFooter(livePos: Long, duration: Long, progressFrac: Float, fg: Color, fgMuted: Color) {
    Column(
        modifier = Modifier.fillMaxWidth().padding(bottom = 4.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(3.dp)
                .clip(CircleShape)
                .background(Color.White.copy(alpha = CINEMA_TRACK_ALPHA)),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(progressFrac)
                    .fillMaxHeight()
                    .background(fg),
            )
        }
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            NuvioText(
                text = formatMediaTime(livePos),
                style = NuvioTypography.TabularMeta,
                color = fgMuted,
            )
            NuvioText(
                text = formatMediaTime(duration),
                style = NuvioTypography.TabularMeta,
                color = fgMuted,
            )
        }
    }
}
