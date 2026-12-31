package com.nuvio.remote.ui.screens

import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.ime
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.union
import androidx.compose.foundation.layout.windowInsetsPadding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.automirrored.rounded.VolumeOff
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Search
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.components.rememberVoiceSearchLauncher
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.LocalReducedMotion
import com.nuvio.remote.ui.theme.NuvioLayout
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioSemanticMotion
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioGlass
import kotlinx.coroutines.delay

private const val VOICE_CYAN_HEX = 0xFF38BDF8
private const val VOLUME_HUD_AUTO_HIDE_MS = 2_200L

/**
 * Overlay — Keyboard & Voice Search anchored above the Android IME via imePadding()
 * (DESIGN-SPEC §5.22). Temporarily hides the bottom dock while active.
 */
@Composable
internal fun RemoteSearchOverlay(
    visible: Boolean,
    recentSearches: List<String>,
    textInputFocusTick: Long,
    onSendType: (String) -> Unit,
    onKey: (String) -> Unit,
    onSaveRecentSearch: (String) -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val reducedMotion = LocalReducedMotion.current
    val scheme = LocalNuvioColors.current
    val keyboard = LocalSoftwareKeyboardController.current
    val focusRequester = remember { FocusRequester() }
    var query by remember { mutableStateOf("") }

    BackHandler(enabled = visible) {
        keyboard?.hide()
        onDismiss()
    }

    val applyQueryChange: (String) -> Unit = { next ->
        syncRemoteSearchInput(
            previous = query,
            next = next,
            onSendType = onSendType,
            onKey = onKey,
        )
        query = next
    }

    val submitQuery: () -> Unit = {
        val clean = query.trim()
        if (clean.isNotEmpty()) onSaveRecentSearch(clean)
        onKey("Enter")
        query = ""
        keyboard?.hide()
        onDismiss()
    }

    val launchVoice = rememberVoiceSearchLauncher { spoken ->
        if (query.isNotEmpty()) {
            repeat(query.length) { onKey("Backspace") }
        }
        onSendType(spoken)
        query = spoken
        onSaveRecentSearch(spoken)
    }

    LaunchedEffect(visible, textInputFocusTick) {
        if (visible) {
            delay(80L)
            runCatching { focusRequester.requestFocus() }
            keyboard?.show()
        } else {
            query = ""
        }
    }

    AnimatedVisibility(
        visible = visible,
        enter = if (reducedMotion) {
            EnterTransition.None
        } else {
            fadeIn(tween(NuvioSemanticMotion.SPATIAL_CROSSFADE_DURATION_MS))
        },
        exit = if (reducedMotion) {
            ExitTransition.None
        } else {
            fadeOut(tween(NuvioSemanticMotion.PAD_RECEDE_DURATION_MS))
        },
        modifier = modifier.fillMaxSize(),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color.Black.copy(alpha = 0.36f))
                .clickable(
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    keyboard?.hide()
                    onDismiss()
                },
        ) {
            Column(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .animateEnterExit(
                        enter = if (reducedMotion) {
                            EnterTransition.None
                        } else {
                            slideInVertically(
                                animationSpec = NuvioSemanticMotion.liquidSpringDefault(false),
                                initialOffsetY = { it / 2 },
                            )
                        },
                        exit = if (reducedMotion) {
                            ExitTransition.None
                        } else {
                            slideOutVertically(
                                animationSpec = NuvioSemanticMotion.liquidSpringDefault(false),
                                targetOffsetY = { it / 2 },
                            )
                        },
                    )
                    .windowInsetsPadding(WindowInsets.ime.union(WindowInsets.navigationBars))
                    .padding(horizontal = NuvioLayout.screenHorizontalMargin, vertical = 10.dp)
                    .nuvioGlass(
                        shape = RoundedCornerShape(NuvioRadius.xl),
                        variant = GlassVariant.REGULAR,
                        elevated = true,
                    )
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = {},
                    )
                    .padding(horizontal = 12.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                if (recentSearches.isNotEmpty()) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        for (item in recentSearches) {
                            RecentSearchChip(
                                label = item,
                                onClick = {
                                    if (hapticsEnabled) Haptics.tab(context)
                                    applyQueryChange(item)
                                },
                            )
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    SearchPillInput(
                        value = query,
                        onValueChange = applyQueryChange,
                        focusRequester = focusRequester,
                        onClear = {
                            if (hapticsEnabled) Haptics.action(context)
                            repeat(query.length.coerceAtLeast(1)) { onKey("Backspace") }
                            query = ""
                        },
                        onSubmit = submitQuery,
                        modifier = Modifier.weight(1f),
                    )

                    VoiceCircleButton(
                        onClick = {
                            if (hapticsEnabled) Haptics.action(context)
                            launchVoice()
                        },
                    )

                    Box(
                        modifier = Modifier
                            .size(48.dp)
                            .nuvioGlass(shape = CircleShape, variant = GlassVariant.REGULAR)
                            .clickable(
                                interactionSource = remember { MutableInteractionSource() },
                                indication = null,
                            ) {
                                if (hapticsEnabled) Haptics.ok(context)
                                submitQuery()
                            },
                        contentAlignment = Alignment.Center,
                    ) {
                        NuvioIcon(
                            imageVector = Icons.AutoMirrored.Rounded.ArrowForward,
                            contentDescription = l10n("Search", "Buscar"),
                            tint = scheme.textPrimary,
                            modifier = Modifier.size(20.dp),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun RecentSearchChip(label: String, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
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
                .clip(RoundedCornerShape(NuvioRadius.pill))
                .background(scheme.contentCellSurface)
                .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.pill))
                .padding(horizontal = 11.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(5.dp),
        ) {
            NuvioIcon(
                imageVector = Icons.Rounded.History,
                contentDescription = null,
                tint = scheme.textMuted,
                modifier = Modifier.size(14.dp),
            )
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelCompact,
                color = scheme.textPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Composable
private fun SearchPillInput(
    value: String,
    onValueChange: (String) -> Unit,
    focusRequester: FocusRequester,
    onClear: () -> Unit,
    onSubmit: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val scheme = LocalNuvioColors.current
    Row(
        modifier = modifier
            .height(48.dp)
            .clip(RoundedCornerShape(NuvioRadius.pill))
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.pill))
            .padding(start = 14.dp, end = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        NuvioIcon(
            imageVector = Icons.Rounded.Search,
            contentDescription = null,
            tint = scheme.textMuted,
            modifier = Modifier.size(18.dp),
        )
        Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
            if (value.isEmpty()) {
                NuvioText(
                    text = l10n("Search in Nuvio…", "Buscar no Nuvio…"),
                    style = NuvioTypography.KeyLabelPrimary,
                    color = scheme.textMuted,
                    maxLines = 1,
                )
            }
            BasicTextField(
                value = value,
                onValueChange = onValueChange,
                singleLine = true,
                textStyle = NuvioTypography.KeyLabelPrimary.copy(color = scheme.textPrimary),
                cursorBrush = SolidColor(Color(VOICE_CYAN_HEX)),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { onSubmit() }),
                modifier = Modifier
                    .fillMaxWidth()
                    .focusRequester(focusRequester),
            )
        }
        if (value.isNotEmpty()) {
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                        onClick = onClear,
                    ),
                contentAlignment = Alignment.Center,
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.Close,
                    contentDescription = l10n("Clear", "Limpar"),
                    tint = scheme.textSecondary,
                    modifier = Modifier.size(18.dp),
                )
            }
        }
    }
}

@Composable
private fun VoiceCircleButton(onClick: () -> Unit) {
    val cyan = Color(VOICE_CYAN_HEX)
    Box(
        modifier = Modifier
            .size(48.dp)
            .clip(CircleShape)
            .background(cyan.copy(alpha = 0.22f))
            .border(1.dp, cyan.copy(alpha = 0.55f), CircleShape)
            .clickable(
                interactionSource = remember { MutableInteractionSource() },
                indication = null,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        NuvioIcon(
            imageVector = Icons.Rounded.Mic,
            contentDescription = l10n("Voice search", "Busca por voz"),
            tint = cyan,
            modifier = Modifier.size(22.dp),
        )
    }
}

private fun syncRemoteSearchInput(
    previous: String,
    next: String,
    onSendType: (String) -> Unit,
    onKey: (String) -> Unit,
) {
    if (next == previous) return
    when {
        next.startsWith(previous) -> {
            val added = next.substring(previous.length)
            if (added.isNotEmpty()) onSendType(added)
        }
        previous.startsWith(next) -> {
            repeat(previous.length - next.length) { onKey("Backspace") }
        }
        else -> {
            repeat(previous.length) { onKey("Backspace") }
            if (next.isNotEmpty()) onSendType(next)
        }
    }
}

private fun volumeHudEnter(reducedMotion: Boolean): EnterTransition = if (reducedMotion) {
    EnterTransition.None
} else {
    fadeIn(tween(180)) +
        slideInVertically(NuvioSemanticMotion.liquidSpringDefault(false)) { -it / 2 } +
        scaleIn(NuvioSemanticMotion.liquidSpringDefault(false), initialScale = 0.96f)
}

private fun volumeHudExit(reducedMotion: Boolean): ExitTransition = if (reducedMotion) {
    ExitTransition.None
} else {
    fadeOut(tween(160)) +
        slideOutVertically(NuvioSemanticMotion.liquidSpringDefault(false)) { -it / 2 } +
        scaleOut(NuvioSemanticMotion.liquidSpringDefault(false), targetScale = 0.96f)
}

/**
 * Temporary floating Liquid Glass Volume + Mute HUD triggered by physical Android Volume keys
 * on the Remote tab (auto-hides after 2.2s, DESIGN-SPEC §5.22).
 */
@Composable
internal fun RemoteVolumeHud(
    event: RemoteVolumeHudEvent?,
    onSetVolume: (Int) -> Unit,
    onToggleMute: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val reducedMotion = LocalReducedMotion.current
    val scheme = LocalNuvioColors.current
    var visible by remember { mutableStateOf(false) }
    var interactionTick by remember { mutableLongStateOf(0L) }
    var dragPercent by remember { mutableStateOf<Int?>(null) }

    LaunchedEffect(event?.tick, interactionTick) {
        if (event != null) {
            visible = true
            delay(VOLUME_HUD_AUTO_HIDE_MS)
            visible = false
            dragPercent = null
        }
    }

    AnimatedVisibility(
        visible = visible && event != null,
        enter = volumeHudEnter(reducedMotion),
        exit = volumeHudExit(reducedMotion),
        modifier = modifier,
    ) {
        val current = event ?: return@AnimatedVisibility
        val serverPct = current.volume?.let { vol ->
            ((vol * 100) / current.volumeMax.coerceAtLeast(1)).coerceIn(0, 100)
        }
        val shownPct = dragPercent ?: serverPct
        val isMuted = dragPercent == null && current.muted
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = NuvioLayout.screenHorizontalMargin)
                .height(50.dp)
                .nuvioGlass(
                    shape = RoundedCornerShape(NuvioRadius.pill),
                    variant = GlassVariant.REGULAR,
                    elevated = true,
                )
                .padding(start = 14.dp, end = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            NuvioIcon(
                imageVector = if (isMuted) {
                    Icons.AutoMirrored.Rounded.VolumeOff
                } else {
                    Icons.AutoMirrored.Rounded.VolumeUp
                },
                contentDescription = null,
                tint = if (isMuted) scheme.statusWarning else scheme.textPrimary,
                modifier = Modifier.size(18.dp),
            )

            DraggableVolumeTrack(
                fillFraction = if (isMuted) 0f else (shownPct ?: 50) / 100f,
                onPercentChanged = { pct ->
                    dragPercent = pct
                    interactionTick++
                    onSetVolume(pct)
                },
                modifier = Modifier.weight(1f),
            )

            NuvioText(
                text = when {
                    isMuted -> l10n("Muted", "Mudo")
                    shownPct != null -> "$shownPct%"
                    else -> "TV"
                },
                style = NuvioTypography.TabularMeta,
                color = scheme.textSecondary,
                maxLines = 1,
            )

            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clickable(
                        interactionSource = remember { MutableInteractionSource() },
                        indication = null,
                    ) {
                        if (hapticsEnabled) Haptics.toggle(context)
                        dragPercent = null
                        interactionTick++
                        onToggleMute()
                    },
                contentAlignment = Alignment.Center,
            ) {
                NuvioIcon(
                    imageVector = Icons.AutoMirrored.Rounded.VolumeOff,
                    contentDescription = l10n("Toggle mute", "Alternar mudo"),
                    tint = if (isMuted) scheme.statusWarning else scheme.textPrimary,
                    modifier = Modifier.size(20.dp),
                )
            }
        }
    }
}

@Composable
private fun DraggableVolumeTrack(fillFraction: Float, onPercentChanged: (Int) -> Unit, modifier: Modifier = Modifier) {
    val scheme = LocalNuvioColors.current
    var trackWidthPx by remember { mutableIntStateOf(1) }

    Box(
        modifier = modifier
            .height(36.dp)
            .onSizeChanged { trackWidthPx = it.width.coerceAtLeast(1) }
            .pointerInput(onPercentChanged) {
                detectTapGestures { offset ->
                    val pct = ((offset.x / trackWidthPx) * 100f).toInt().coerceIn(0, 100)
                    onPercentChanged(pct)
                }
            }
            .pointerInput(onPercentChanged) {
                detectHorizontalDragGestures { change, _ ->
                    change.consume()
                    val pct = ((change.position.x / trackWidthPx) * 100f).toInt().coerceIn(0, 100)
                    onPercentChanged(pct)
                }
            },
        contentAlignment = Alignment.CenterStart,
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(8.dp)
                .clip(RoundedCornerShape(NuvioRadius.pill))
                .background(scheme.textMuted.copy(alpha = 0.25f)),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(fillFraction.coerceIn(0f, 1f))
                    .height(8.dp)
                    .clip(RoundedCornerShape(NuvioRadius.pill))
                    .background(scheme.textPrimary),
            )
        }
    }
}
