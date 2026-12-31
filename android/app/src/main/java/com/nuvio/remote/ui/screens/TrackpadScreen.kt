package com.nuvio.remote.ui.screens

import android.os.SystemClock
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.expandVertically
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.shrinkVertically
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Apps
import androidx.compose.material.icons.rounded.DesktopWindows
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.TouchApp
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.em
import androidx.compose.ui.unit.sp
import com.nuvio.remote.connection.MouseButtons
import com.nuvio.remote.connection.NuvioConnection
import com.nuvio.remote.ui.components.AudioMixerSheetDialog
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioGlassSlider
import com.nuvio.remote.ui.components.NuvioGlassSwitch
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.components.RemoteTextInputBar
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.ResolvedLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.LiquidSplitSdfBridge
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.LocalReducedMotion
import com.nuvio.remote.ui.theme.NuvioLayout
import com.nuvio.remote.ui.theme.NuvioMotion
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioSemanticMotion
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.rememberCtaBrush
import com.nuvio.remote.ui.theme.rememberPillActiveBrush
import kotlin.math.abs
import kotlin.math.roundToInt

private const val SENSITIVITY_MIN = 0.6f
private const val SENSITIVITY_MAX = 4.0f
internal const val DEFAULT_SENSITIVITY_EXPANDED = false
private val SPEED_PRESETS = listOf(1.0f, 1.8f, 2.5f, 3.5f)

/**
 * Trackpad tab exclusive to PC Mode:
 * opaque precision dot-grid touch surface, side scroll rail,
 * left/middle/right mouse buttons, PC shortcuts, and floating remote keyboard.
 */
@Composable
fun TrackpadScreen(
    conn: NuvioConnection,
    modifier: Modifier = Modifier,
    initialSensitivity: Float = 1.6f,
    onSensitivityChange: (Float) -> Unit = {},
    leftHanded: Boolean = false,
    onLeftHandedChange: (Boolean) -> Unit = {},
    lateralPadSharedModifier: Modifier = Modifier,
    lateralBottomRowModifier: Modifier = Modifier,
    lateralSplitProgress: Float = 1f,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val textInputFocusTick by conn.textInputFocusTick.collectAsState()
    val audioMixerState by conn.audioMixerState.collectAsState()

    var sensitivity by remember(initialSensitivity) {
        mutableFloatStateOf(initialSensitivity.coerceIn(SENSITIVITY_MIN, SENSITIVITY_MAX))
    }
    var keyboardVisible by remember { mutableStateOf(false) }
    var gestureDragActive by remember { mutableStateOf(false) }
    var sensitivityExpanded by rememberSaveable { mutableStateOf(DEFAULT_SENSITIVITY_EXPANDED) }
    var showAudioMixerDialog by remember { mutableStateOf(false) }

    DisposableEffect(Unit) {
        onDispose {
            if (gestureDragActive) {
                conn.sendMouseHold(MouseButtons.LEFT, false)
            }
        }
    }

    val gestureCallbacks = rememberTrackpadGestureCallbacks(
        conn = conn,
        hapticsEnabled = hapticsEnabled,
        onGestureDragChange = { gestureDragActive = it },
    )

    Box(
        modifier = modifier
            .fillMaxSize()
            .padding(horizontal = NuvioLayout.screenHorizontalMargin, vertical = 6.dp),
    ) {
        Column(
            modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            TrackpadToolsDrawer(
                sensitivity = sensitivity,
                expanded = sensitivityExpanded,
                leftHanded = leftHanded,
                keyboardVisible = keyboardVisible,
                onToggleExpanded = { sensitivityExpanded = !sensitivityExpanded },
                onSensitivityChange = { next ->
                    sensitivity = next
                    onSensitivityChange(next)
                },
                onLeftHandedChange = onLeftHandedChange,
                onToggleKeyboard = { keyboardVisible = !keyboardVisible },
                onOpenAudioOutput = {
                    conn.requestAudioMixer()
                    showAudioMixerDialog = true
                },
                onProjectDisplay = { conn.sendKey("WinP") },
                onWindowsOverview = { conn.sendKey("WinTab") },
            )

            TrackpadSurfaceRow(
                sensitivity = sensitivity,
                dragLocked = gestureDragActive,
                leftHanded = leftHanded,
                splitProgress = lateralSplitProgress,
                padSharedModifier = lateralPadSharedModifier,
                callbacks = gestureCallbacks,
                onScroll = { delta ->
                    if (conn.sendMouseScroll(delta) && hapticsEnabled) Haptics.scroll(context)
                },
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
            )

            MouseButtonsRow(
                dragLocked = gestureDragActive,
                onClickButton = { btn ->
                    if (conn.sendMouseClick(btn) && hapticsEnabled) Haptics.action(context)
                },
                modifier = lateralBottomRowModifier,
            )
        }

        RemoteTextInputBar(
            visible = keyboardVisible,
            onVisibilityChange = { keyboardVisible = it },
            onSendText = { conn.sendType(it) },
            onSendKey = { key, repeat -> conn.sendKey(key, repeat) },
            focusTick = textInputFocusTick,
            placeholder = l10n("Type on PC via Trackpad…", "Digitar no PC via Trackpad…"),
            showSpecialKeys = true,
            modifier = Modifier
                .align(Alignment.BottomCenter)
                .padding(bottom = 8.dp),
        )
    }

    if (showAudioMixerDialog) {
        AudioMixerSheetDialog(
            state = audioMixerState,
            onRefresh = { conn.requestAudioMixer() },
            onSelectOutput = { id -> conn.setAudioMixerOutput(id) },
            onSetAppVolume = { pid, vol, muted -> conn.setAudioMixerApp(pid, vol, muted) },
            onDismiss = { showAudioMixerDialog = false },
        )
    }
}

@Composable
private fun rememberTrackpadGestureCallbacks(
    conn: NuvioConnection,
    hapticsEnabled: Boolean,
    onGestureDragChange: (Boolean) -> Unit,
): TrackpadGestureCallbacks {
    val context = LocalContext.current
    return TrackpadGestureCallbacks(
        onMove = { dx, dy -> conn.sendMouseMove(dx, dy) },
        onTap = {
            if (conn.sendMouseClick(MouseButtons.LEFT) && hapticsEnabled) Haptics.action(context)
        },
        onTwoFingerTap = {
            if (conn.sendMouseClick(MouseButtons.RIGHT) && hapticsEnabled) Haptics.action(context)
        },
        onGestureDragChange = { active ->
            onGestureDragChange(active)
            val sent = conn.sendMouseHold(MouseButtons.LEFT, active)
            if (sent && hapticsEnabled) {
                if (active) Haptics.toggle(context) else Haptics.action(context)
            }
        },
        onScroll = { delta ->
            if (conn.sendMouseScroll(delta) && hapticsEnabled) Haptics.scroll(context)
        },
        onZoom = { delta ->
            if (conn.sendMouseZoom(delta) && hapticsEnabled) Haptics.scroll(context)
        },
        onThreeFingerSwipe = { dir ->
            val key = when (dir) {
                ThreeFingerDirection.UP -> "WinTab"
                ThreeFingerDirection.DOWN -> "WinD"
                ThreeFingerDirection.LEFT, ThreeFingerDirection.RIGHT -> "AltTab"
            }
            if (conn.sendKey(key) && hapticsEnabled) Haptics.toggle(context)
        },
    )
}

@Composable
private fun TrackpadSurfaceRow(
    sensitivity: Float,
    dragLocked: Boolean,
    leftHanded: Boolean,
    splitProgress: Float,
    padSharedModifier: Modifier,
    callbacks: TrackpadGestureCallbacks,
    onScroll: (Int) -> Unit,
    modifier: Modifier = Modifier,
) {
    val density = LocalDensity.current
    val reducedMotion = LocalReducedMotion.current
    val railWidthPx = with(density) { 48.dp.toPx() }
    val gapPx = with(density) { 8.dp.toPx() }
    val cornerPx = with(density) { 22.dp.toPx() }
    val contentAlpha = NuvioSemanticMotion.incomingContentAlpha(splitProgress, reducedMotion)
    val contentScale = NuvioSemanticMotion.incomingContentScale(splitProgress, reducedMotion)

    Box(modifier = modifier) {
        LiquidSplitSdfBridge(
            progress = splitProgress,
            railWidthPx = railWidthPx,
            gapPx = gapPx,
            leftHanded = leftHanded,
            cornerRadiusPx = cornerPx,
            modifier = Modifier.fillMaxSize(),
        )

        Row(
            modifier = Modifier.fillMaxSize(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (leftHanded) {
                TrackpadScrollRail(
                    onScroll = onScroll,
                    modifier = Modifier
                        .width(48.dp)
                        .fillMaxHeight()
                        .graphicsLayer {
                            alpha = contentAlpha
                            scaleX = contentScale
                            scaleY = contentScale
                        },
                )
            }
            TrackpadTouchSurface(
                sensitivity = sensitivity,
                dragLocked = dragLocked,
                callbacks = callbacks,
                contentAlpha = contentAlpha,
                contentScale = contentScale,
                modifier = padSharedModifier
                    .weight(1f)
                    .fillMaxHeight(),
            )
            if (!leftHanded) {
                TrackpadScrollRail(
                    onScroll = onScroll,
                    modifier = Modifier
                        .width(48.dp)
                        .fillMaxHeight()
                        .graphicsLayer {
                            alpha = contentAlpha
                            scaleX = contentScale
                            scaleY = contentScale
                        },
                )
            }
        }
    }
}

internal enum class TrackpadQuickActionsMode {
    STANDARD_4_COL,
    COMPACT_4_COL,
    ACCESSIBLE_GRID_2X2,
}

internal fun resolveTrackpadQuickActionsMode(maxWidth: Dp, fontScale: Float): TrackpadQuickActionsMode = when {
    maxWidth < 328.dp || fontScale >= 1.25f -> TrackpadQuickActionsMode.ACCESSIBLE_GRID_2X2
    maxWidth < 360.dp || fontScale >= 1.15f -> TrackpadQuickActionsMode.COMPACT_4_COL
    else -> TrackpadQuickActionsMode.STANDARD_4_COL
}

private data class TrackpadActionSpec(
    val label: String,
    val icon: ImageVector,
    val active: Boolean,
    val onClick: () -> Unit,
)

@Composable
private fun TrackpadQuickActions(
    keyboardVisible: Boolean,
    onToggleKeyboard: () -> Unit,
    onOpenAudioOutput: () -> Unit,
    onProjectDisplay: () -> Unit,
    onWindowsOverview: () -> Unit,
) {
    val fontScale = LocalDensity.current.fontScale
    BoxWithConstraints(modifier = Modifier.fillMaxWidth()) {
        val mode = resolveTrackpadQuickActionsMode(maxWidth, fontScale)
        val compactLabels = mode == TrackpadQuickActionsMode.COMPACT_4_COL
        val kbLabel = l10n("Keyboard", "Teclado")
        val audioLabel = if (compactLabels) l10n("Audio", "Áudio") else l10n("Audio Out", "Saída Áudio")
        val displayLabel = if (compactLabels) "Win+P" else l10n("Win+P", "Tela Win+P")
        val windowsLabel = l10n("Windows", "Janelas")
        val actions = listOf(
            TrackpadActionSpec(kbLabel, Icons.Rounded.Keyboard, keyboardVisible, onToggleKeyboard),
            TrackpadActionSpec(audioLabel, Icons.AutoMirrored.Rounded.VolumeUp, false, onOpenAudioOutput),
            TrackpadActionSpec(displayLabel, Icons.Rounded.DesktopWindows, false, onProjectDisplay),
            TrackpadActionSpec(windowsLabel, Icons.Rounded.Apps, false, onWindowsOverview),
        )

        if (mode == TrackpadQuickActionsMode.ACCESSIBLE_GRID_2X2) {
            Column(
                modifier = Modifier.fillMaxWidth(),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    actions.take(2).forEach { act ->
                        TrackpadActionChip(
                            label = act.label,
                            icon = act.icon,
                            active = act.active,
                            mode = mode,
                            onClick = act.onClick,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    actions.drop(2).forEach { act ->
                        TrackpadActionChip(
                            label = act.label,
                            icon = act.icon,
                            active = act.active,
                            mode = mode,
                            onClick = act.onClick,
                            modifier = Modifier.weight(1f),
                        )
                    }
                }
            }
        } else {
            val gap = if (compactLabels) 4.dp else 6.dp
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(gap),
            ) {
                actions.forEach { act ->
                    TrackpadActionChip(
                        label = act.label,
                        icon = act.icon,
                        active = act.active,
                        mode = mode,
                        onClick = act.onClick,
                        modifier = Modifier.weight(1f),
                    )
                }
            }
        }
    }
}

@Composable
private fun TrackpadActionChip(
    label: String,
    icon: ImageVector,
    active: Boolean,
    mode: TrackpadQuickActionsMode,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val reducedMotion = LocalReducedMotion.current
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && !reducedMotion) 0.96f else 1f,
        animationSpec = NuvioMotion.snappyPressSpring(reducedMotion),
        label = "trackpadChipScale",
    )

    val fg = if (active) scheme.ctaFg else scheme.textPrimary
    val ctaBrush = rememberCtaBrush(scheme)
    val chipShape = RoundedCornerShape(NuvioRadius.button)
    val bgModifier = if (active) {
        Modifier
            .background(ctaBrush, chipShape)
            .border(1.dp, scheme.ctaBorder, chipShape)
    } else {
        Modifier
            .background(if (pressed) scheme.contentCellPressed else scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, chipShape)
    }

    val chipModifier = Modifier
        .fillMaxWidth()
        .graphicsLayer {
            scaleX = scale
            scaleY = scale
        }
        .clip(chipShape)
        .then(bgModifier)

    Box(
        modifier = modifier
            .defaultMinSize(minHeight = NuvioLayout.minTouchTarget)
            .clickable(
                interactionSource = interactionSource,
                indication = null,
            ) {
                if (hapticsEnabled) Haptics.action(context)
                onClick()
            },
        contentAlignment = Alignment.Center,
    ) {
        if (mode == TrackpadQuickActionsMode.ACCESSIBLE_GRID_2X2) {
            Row(
                modifier = chipModifier
                    .height(NuvioLayout.chipHeight)
                    .padding(horizontal = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(6.dp, Alignment.CenterHorizontally),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                NuvioIcon(
                    imageVector = icon,
                    contentDescription = label,
                    tint = fg,
                    modifier = Modifier.size(16.dp),
                )
                NuvioText(
                    text = label,
                    style = NuvioTypography.KeyLabelCompact.copy(fontSize = 12.sp, fontWeight = FontWeight.SemiBold),
                    color = fg,
                    maxLines = 1,
                    softWrap = false,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        } else {
            val isCompact = mode == TrackpadQuickActionsMode.COMPACT_4_COL
            val textStyle = if (isCompact) {
                NuvioTypography.KeyLabelCompact.copy(fontSize = 11.sp, letterSpacing = (-0.01).em)
            } else {
                NuvioTypography.KeyLabelCompact
            }
            Column(
                modifier = chipModifier
                    .height(if (isCompact) 42.dp else 44.dp)
                    .padding(horizontal = 2.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(3.dp, Alignment.CenterVertically),
            ) {
                NuvioIcon(
                    imageVector = icon,
                    contentDescription = label,
                    tint = fg,
                    modifier = Modifier.size(if (isCompact) 15.dp else 16.dp),
                )
                NuvioText(
                    text = label,
                    style = textStyle,
                    color = fg,
                    maxLines = 1,
                    softWrap = false,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
private fun TrackpadTouchSurface(
    sensitivity: Float,
    dragLocked: Boolean,
    callbacks: TrackpadGestureCallbacks,
    modifier: Modifier = Modifier,
    contentAlpha: Float = 1f,
    contentScale: Float = 1f,
) {
    val scheme = LocalNuvioColors.current
    val density = LocalDensity.current
    val doubleTapTracker = remember(density) {
        DoubleTapDragTracker(
            holdEngageMs = DoubleTapDragTracker.DEFAULT_HOLD_ENGAGE_MS,
            maxDoubleTapDistancePx = with(density) { 44.dp.toPx() },
            engageMovePx = with(density) { 10.dp.toPx() },
            maxTapMovePx = with(density) { 10.dp.toPx() },
        )
    }
    val threeFingerThresholdPx = remember(density) { with(density) { THREE_FINGER_THRESHOLD_DP.toPx() } }
    val twoFingerMoveSlopPx = remember(density) { with(density) { TWO_FINGER_MOVE_SLOP_DP.toPx() } }

    val surfaceBrush = remember(scheme.trackpadSurfaceTop, scheme.trackpadSurfaceBottom) {
        Brush.verticalGradient(listOf(scheme.trackpadSurfaceTop, scheme.trackpadSurfaceBottom))
    }

    Box(
        modifier = modifier
            .clip(RoundedCornerShape(NuvioRadius.card))
            .background(surfaceBrush)
            .border(
                width = 1.dp,
                color = if (dragLocked) scheme.statusWarning else scheme.contentBorder,
                shape = RoundedCornerShape(NuvioRadius.card),
            )
            .trackpadGestures(
                sensitivity = sensitivity,
                density = density.density,
                threeFingerThresholdPx = threeFingerThresholdPx,
                twoFingerMoveSlopPx = twoFingerMoveSlopPx,
                tracker = doubleTapTracker,
                callbacks = callbacks,
            ),
    ) {
        Canvas(modifier = Modifier.fillMaxSize()) {
            val step = 16.dp.toPx()
            val dotRadius = 1.1.dp.toPx()
            var y = step
            while (y < size.height - step * 0.5f) {
                var x = step
                while (x < size.width - step * 0.5f) {
                    drawCircle(
                        color = scheme.trackpadDots,
                        radius = dotRadius,
                        center = Offset(x, y),
                    )
                    x += step
                }
                y += step
            }
        }

        Column(
            modifier = Modifier
                .align(Alignment.Center)
                .graphicsLayer {
                    alpha = contentAlpha
                    scaleX = contentScale
                    scaleY = contentScale
                }
                .padding(horizontal = 16.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.spacedBy(6.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(52.dp)
                    .clip(CircleShape)
                    .background(scheme.contentCellSurface)
                    .border(
                        width = 1.dp,
                        color = if (dragLocked) scheme.statusWarning else scheme.contentBorder,
                        shape = CircleShape,
                    ),
                contentAlignment = Alignment.Center,
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.TouchApp,
                    contentDescription = null,
                    tint = if (dragLocked) scheme.statusWarning else scheme.textSecondary,
                    modifier = Modifier.size(22.dp),
                )
            }
            NuvioText(
                text = if (dragLocked) {
                    l10n("Drag active • tap to release", "Arraste ativo • toque para soltar")
                } else {
                    l10n("PC Touch Surface", "Área tátil do PC")
                },
                style = NuvioTypography.KeyLabelPrimary,
                color = if (dragLocked) scheme.statusWarning else scheme.textPrimary,
                textAlign = TextAlign.Center,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
            NuvioText(
                text = l10n(
                    "1 tap: click • 2 fingers: scroll / pinch zoom\n" +
                        "2-finger tap: right click • 3-finger swipe: windows",
                    "1 toque: clique • 2 dedos: rolar / pinça zoom\n" +
                        "Toque 2 dedos: direito • 3 dedos: janelas",
                ),
                style = NuvioTypography.KeyShortcutBadge,
                color = scheme.textMuted,
                textAlign = TextAlign.Center,
                maxLines = 2,
            )
        }
    }
}

@Composable
private fun TrackpadScrollRail(onScroll: (Int) -> Unit, modifier: Modifier = Modifier) {
    val scheme = LocalNuvioColors.current
    var scrollAccum by remember { mutableFloatStateOf(0f) }

    Box(
        modifier = modifier
            .clip(RoundedCornerShape(NuvioRadius.card))
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.card))
            .pointerInput(onScroll) {
                detectDragGestures(
                    onDragEnd = { scrollAccum = 0f },
                    onDragCancel = { scrollAccum = 0f },
                ) { change, dragAmount ->
                    change.consume()
                    scrollAccum += dragAmount.y * 0.16f
                    val delta = scrollAccum.toInt()
                    if (delta != 0) {
                        scrollAccum -= delta
                        onScroll(delta)
                    }
                }
            },
        contentAlignment = Alignment.Center,
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(vertical = 12.dp),
            horizontalAlignment = Alignment.CenterHorizontally,
            verticalArrangement = Arrangement.SpaceBetween,
        ) {
            NuvioIcon(
                imageVector = Icons.Rounded.KeyboardArrowUp,
                contentDescription = l10n("Scroll up", "Rolar para cima"),
                tint = scheme.textMuted,
                modifier = Modifier.size(18.dp),
            )
            NuvioIcon(
                imageVector = Icons.Rounded.KeyboardArrowDown,
                contentDescription = l10n("Scroll down", "Rolar para baixo"),
                tint = scheme.textMuted,
                modifier = Modifier.size(18.dp),
            )
        }
    }
}

@Composable
private fun MouseButtonsRow(
    dragLocked: Boolean,
    onClickButton: (MouseButtons) -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        MouseButtonTile(
            label = if (dragLocked) l10n("Left (Hold)", "Esquerdo (Seg.)") else l10n("Left", "Esquerdo"),
            highlighted = dragLocked,
            onClick = { onClickButton(MouseButtons.LEFT) },
            modifier = Modifier.weight(1.35f),
        )
        MouseButtonTile(
            label = l10n("Middle", "Meio"),
            highlighted = false,
            onClick = { onClickButton(MouseButtons.MIDDLE) },
            modifier = Modifier.weight(0.90f),
        )
        MouseButtonTile(
            label = l10n("Right", "Direito"),
            highlighted = false,
            onClick = { onClickButton(MouseButtons.RIGHT) },
            modifier = Modifier.weight(1.35f),
        )
    }
}

@Composable
private fun MouseButtonTile(label: String, highlighted: Boolean, onClick: () -> Unit, modifier: Modifier = Modifier) {
    val scheme = LocalNuvioColors.current
    val reducedMotion = LocalReducedMotion.current
    val interactionSource = remember { MutableInteractionSource() }
    val pressed by interactionSource.collectIsPressedAsState()
    val scale by animateFloatAsState(
        targetValue = if (pressed && !reducedMotion) 0.96f else 1f,
        animationSpec = NuvioMotion.snappyPressSpring(reducedMotion),
        label = "mouseBtnScale",
    )

    val activeBrush = rememberPillActiveBrush(scheme)
    val fg = if (highlighted) scheme.pillActiveFg else scheme.textPrimary
    val btnShape = RoundedCornerShape(NuvioRadius.button)
    val bgModifier = if (highlighted) {
        Modifier.background(activeBrush)
    } else {
        Modifier
            .background(if (pressed) scheme.contentCellPressed else scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, btnShape)
    }

    Box(
        modifier = modifier
            .defaultMinSize(minHeight = NuvioLayout.primaryCtaHeight)
            .clickable(
                interactionSource = interactionSource,
                indication = null,
                onClick = onClick,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(NuvioLayout.primaryCtaHeight)
                .graphicsLayer {
                    scaleX = scale
                    scaleY = scale
                }
                .clip(btnShape)
                .then(bgModifier),
            contentAlignment = Alignment.Center,
        ) {
            NuvioText(
                text = label,
                style = NuvioTypography.KeyLabelPrimary,
                color = fg,
                maxLines = 1,
                softWrap = false,
                overflow = TextOverflow.Ellipsis,
            )
        }
    }
}

@Suppress("LongMethod", "LongParameterList")
@Composable
private fun TrackpadToolsDrawer(
    sensitivity: Float,
    expanded: Boolean,
    leftHanded: Boolean,
    keyboardVisible: Boolean,
    onToggleExpanded: () -> Unit,
    onSensitivityChange: (Float) -> Unit,
    onLeftHandedChange: (Boolean) -> Unit,
    onToggleKeyboard: () -> Unit,
    onOpenAudioOutput: () -> Unit,
    onProjectDisplay: () -> Unit,
    onWindowsOverview: () -> Unit,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val reducedMotion = LocalReducedMotion.current
    val lang = LocalAppLanguage.current
    val headerShape = RoundedCornerShape(NuvioRadius.card)
    val stateDesc = if (expanded) l10n("Expanded", "Expandido") else l10n("Collapsed", "Recolhido")
    val chevronRotation by animateFloatAsState(
        targetValue = if (expanded) 180f else 0f,
        animationSpec = NuvioSemanticMotion.liquidSpringDefault(reducedMotion),
        label = "trackpadToolsChevronRotation",
    )

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(headerShape)
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, headerShape),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .defaultMinSize(minHeight = 48.dp)
                .clickable(
                    role = Role.Button,
                    interactionSource = remember { MutableInteractionSource() },
                    indication = null,
                ) {
                    if (hapticsEnabled) Haptics.tab(context)
                    onToggleExpanded()
                }
                .semantics {
                    stateDescription = stateDesc
                }
                .padding(horizontal = 14.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.Tune,
                    contentDescription = null,
                    tint = scheme.textMuted,
                    modifier = Modifier.size(16.dp),
                )
                NuvioText(
                    text = l10n("Tools", "Ferramentas"),
                    style = NuvioTypography.KeyLabelCompact,
                    color = scheme.textSecondary,
                )
            }
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                val sensFormatted = "%.1fx".format(sensitivity).let {
                    if (lang == ResolvedLanguage.PT_BR) it.replace('.', ',') else it
                }
                NuvioText(
                    text = sensFormatted,
                    style = NuvioTypography.TabularMeta,
                    color = scheme.textPrimary,
                )
                NuvioText(
                    text = if (expanded) l10n("Hide", "Recolher") else l10n("Open", "Abrir"),
                    style = NuvioTypography.KeyLabelCompact,
                    color = scheme.textMuted,
                )
                NuvioIcon(
                    imageVector = Icons.Rounded.KeyboardArrowDown,
                    contentDescription = null,
                    tint = scheme.textSecondary,
                    modifier = Modifier
                        .size(18.dp)
                        .graphicsLayer { rotationZ = chevronRotation },
                )
            }
        }

        AnimatedVisibility(
            visible = expanded,
            enter = if (reducedMotion) {
                androidx.compose.animation.EnterTransition.None
            } else {
                expandVertically(
                    animationSpec = NuvioSemanticMotion.liquidSpringDefault(false),
                ) + fadeIn(
                    animationSpec = androidx.compose.animation.core.tween(
                        NuvioSemanticMotion.SPATIAL_CROSSFADE_DURATION_MS,
                    ),
                )
            },
            exit = if (reducedMotion) {
                androidx.compose.animation.ExitTransition.None
            } else {
                shrinkVertically(
                    animationSpec = NuvioSemanticMotion.liquidSpringDefault(false),
                ) + fadeOut(
                    animationSpec = androidx.compose.animation.core.tween(
                        NuvioSemanticMotion.PAD_RECEDE_DURATION_MS,
                    ),
                )
            },
        ) {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(start = 14.dp, end = 14.dp, bottom = 12.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                TrackpadQuickActions(
                    keyboardVisible = keyboardVisible,
                    onToggleKeyboard = onToggleKeyboard,
                    onOpenAudioOutput = onOpenAudioOutput,
                    onProjectDisplay = onProjectDisplay,
                    onWindowsOverview = onWindowsOverview,
                )

                NuvioGlassSlider(
                    value = sensitivity,
                    onValueChange = onSensitivityChange,
                    valueRange = SENSITIVITY_MIN..SENSITIVITY_MAX,
                )

                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(NuvioLayout.minTouchTarget),
                    contentAlignment = Alignment.Center,
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(NuvioLayout.chipHeight)
                            .clip(RoundedCornerShape(NuvioRadius.button))
                            .background(scheme.contentCellSurface)
                            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.button)),
                    )
                    val presetActiveBrush = rememberPillActiveBrush(scheme)
                    Row(
                        modifier = Modifier.fillMaxSize(),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        SPEED_PRESETS.forEach { preset ->
                            val isSelected = abs(sensitivity - preset) < 0.15f
                            Box(
                                modifier = Modifier
                                    .weight(1f)
                                    .fillMaxHeight()
                                    .clickable(
                                        interactionSource = remember { MutableInteractionSource() },
                                        indication = null,
                                    ) {
                                        if (hapticsEnabled) Haptics.tab(context)
                                        onSensitivityChange(preset)
                                    },
                                contentAlignment = Alignment.Center,
                            ) {
                                if (isSelected) {
                                    Box(
                                        modifier = Modifier
                                            .fillMaxWidth()
                                            .padding(horizontal = 3.dp)
                                            .height(30.dp)
                                            .clip(RoundedCornerShape(NuvioRadius.sm))
                                            .background(presetActiveBrush),
                                    )
                                }
                                val presetText = "%.1fx".format(preset).let {
                                    if (lang == ResolvedLanguage.PT_BR) it.replace('.', ',') else it
                                }
                                NuvioText(
                                    text = presetText,
                                    style = NuvioTypography.KeyLabelCompact,
                                    color = if (isSelected) scheme.pillActiveFg else scheme.textSecondary,
                                    maxLines = 1,
                                    softWrap = false,
                                )
                            }
                        }
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = 48.dp)
                        .clip(RoundedCornerShape(14.dp))
                        .background(scheme.contentCellSurface)
                        .border(1.dp, scheme.contentBorder, RoundedCornerShape(14.dp))
                        .clickable {
                            if (hapticsEnabled) Haptics.toggle(context)
                            onLeftHandedChange(!leftHanded)
                        }
                        .padding(horizontal = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    NuvioText(
                        text = l10n("Left-handed scroll rail", "Trilha de rolagem à esquerda"),
                        style = NuvioTypography.KeyLabelCompact,
                        color = scheme.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f).padding(end = 8.dp),
                    )
                    NuvioGlassSwitch(
                        checked = leftHanded,
                        onCheckedChange = { next ->
                            if (hapticsEnabled) Haptics.toggle(context)
                            onLeftHandedChange(next)
                        },
                    )
                }
            }
        }
    }
}

internal enum class ThreeFingerDirection {
    UP,
    DOWN,
    LEFT,
    RIGHT,
}

private data class TrackpadGestureCallbacks(
    val onMove: (Int, Int) -> Unit,
    val onTap: () -> Unit,
    val onTwoFingerTap: () -> Unit,
    val onGestureDragChange: (Boolean) -> Unit,
    val onScroll: (Int) -> Unit,
    val onZoom: (Int) -> Unit,
    val onThreeFingerSwipe: (ThreeFingerDirection) -> Unit,
)

internal fun classifyThreeFingerSwipe(dx: Float, dy: Float, thresholdPx: Float = 48f): ThreeFingerDirection? {
    if (abs(dx) < thresholdPx && abs(dy) < thresholdPx) return null
    return if (abs(dy) >= abs(dx)) {
        if (dy < 0f) ThreeFingerDirection.UP else ThreeFingerDirection.DOWN
    } else {
        if (dx < 0f) ThreeFingerDirection.LEFT else ThreeFingerDirection.RIGHT
    }
}

private const val PINCH_ZOOM_DEADZONE = 0.025f
private const val PINCH_ZOOM_GAIN = 14f
private val THREE_FINGER_THRESHOLD_DP = 40.dp
private val TWO_FINGER_MOVE_SLOP_DP = 4.dp
private const val TWO_FINGER_SCROLL_DP_GAIN = 0.36f
private const val ACCEL_MIN_DT_MS = 4L
private const val ACCEL_MAX_DT_MS = 120L
private const val ACCEL_SLOW_SPEED_DP_S = 120f
private const val ACCEL_FAST_SPEED_DP_S = 420f
private const val ACCEL_PEAK_SPEED_DP_S = 1100f
private const val ACCEL_SLOW_MIN_GAIN = 0.62f
private const val ACCEL_MID_MAX_GAIN = 1.55f
private const val ACCEL_PEAK_GAIN = 2.20f

internal fun computeAcceleratedMouseDelta(panPx: Offset, dtMs: Long, density: Float, sensitivity: Float): Offset {
    if (panPx == Offset.Zero) return Offset.Zero
    val safeDensity = density.coerceAtLeast(1f)
    val safeDtSec = dtMs.coerceIn(ACCEL_MIN_DT_MS, ACCEL_MAX_DT_MS) / 1000f
    val speedDpPerSec = (panPx.getDistance() / safeDensity) / safeDtSec
    val gain = when {
        speedDpPerSec < ACCEL_SLOW_SPEED_DP_S -> {
            val t = (speedDpPerSec / ACCEL_SLOW_SPEED_DP_S).coerceIn(0f, 1f)
            ACCEL_SLOW_MIN_GAIN + (1f - ACCEL_SLOW_MIN_GAIN) * t
        }
        speedDpPerSec < ACCEL_FAST_SPEED_DP_S -> {
            val t = ((speedDpPerSec - ACCEL_SLOW_SPEED_DP_S) / (ACCEL_FAST_SPEED_DP_S - ACCEL_SLOW_SPEED_DP_S))
                .coerceIn(0f, 1f)
            1f + (ACCEL_MID_MAX_GAIN - 1f) * t
        }
        else -> {
            val t = ((speedDpPerSec - ACCEL_FAST_SPEED_DP_S) / (ACCEL_PEAK_SPEED_DP_S - ACCEL_FAST_SPEED_DP_S))
                .coerceIn(0f, 1f)
            ACCEL_MID_MAX_GAIN + (ACCEL_PEAK_GAIN - ACCEL_MID_MAX_GAIN) * t
        }
    }
    val scale = sensitivity * gain
    return Offset(panPx.x * scale, panPx.y * scale)
}

private fun Modifier.trackpadGestures(
    sensitivity: Float,
    density: Float,
    threeFingerThresholdPx: Float,
    twoFingerMoveSlopPx: Float,
    tracker: DoubleTapDragTracker,
    callbacks: TrackpadGestureCallbacks,
): Modifier = this
    .pointerInput(sensitivity, density, threeFingerThresholdPx, twoFingerMoveSlopPx, tracker, callbacks) {
        val state = TrackpadMotionAccumulator(
            density = density,
            threeFingerThresholdPx = threeFingerThresholdPx,
            twoFingerMoveSlopPx = twoFingerMoveSlopPx,
        )
        awaitEachGesture {
            val firstDown = awaitFirstDown(requireUnconsumed = false)
            val downMs = SystemClock.elapsedRealtime()
            tracker.onPointerDown(firstDown.position, downMs)
            val session = TrackpadGestureSession(lastPos = firstDown.position, lastMoveMs = downMs)
            try {
                var active = true
                while (active) {
                    val event = awaitTrackpadEventWithHoldTimeout(tracker, session) {
                        callbacks.onGestureDragChange(true)
                    }
                    if (event != null) {
                        active = state.processEvent(
                            event = event,
                            session = session,
                            sensitivity = sensitivity,
                            tracker = tracker,
                            callbacks = callbacks,
                        )
                    }
                }
            } finally {
                if (!session.finishedNormally && tracker.onCancel()) {
                    callbacks.onGestureDragChange(false)
                }
            }
        }
    }
    .pointerInput(callbacks, tracker) {
        detectTapGestures(
            onTap = {
                if (!tracker.isDragging) callbacks.onTap()
            },
        )
    }

private suspend fun androidx.compose.ui.input.pointer.AwaitPointerEventScope.awaitTrackpadEventWithHoldTimeout(
    tracker: DoubleTapDragTracker,
    session: TrackpadGestureSession,
    onDragEngaged: () -> Unit,
): androidx.compose.ui.input.pointer.PointerEvent? {
    if (session.maxPointers != 1 || !tracker.isArmed) return awaitPointerEvent()
    val waitMs = tracker.remainingHoldMs(SystemClock.elapsedRealtime())
    val awaited = withTimeoutOrNull(waitMs) { awaitPointerEvent() }
    if (awaited == null && tracker.onHoldTimeout(SystemClock.elapsedRealtime())) {
        onDragEngaged()
    }
    return awaited
}

private class TrackpadGestureSession(
    var lastPos: Offset,
    var lastMoveMs: Long = 0L,
    var maxPointers: Int = 1,
    var twoFingerMoved: Boolean = false,
    var threeFingerDx: Float = 0f,
    var threeFingerDy: Float = 0f,
    var threeFingerTriggered: Boolean = false,
    var finishedNormally: Boolean = false,
)

private class TrackpadMotionAccumulator(
    private val density: Float,
    private val threeFingerThresholdPx: Float,
    private val twoFingerMoveSlopPx: Float,
) {
    private var accX = 0f
    private var accY = 0f
    private var scrollAcc = 0f
    private var zoomAcc = 0f

    fun processEvent(
        event: androidx.compose.ui.input.pointer.PointerEvent,
        session: TrackpadGestureSession,
        sensitivity: Float,
        tracker: DoubleTapDragTracker,
        callbacks: TrackpadGestureCallbacks,
    ): Boolean {
        val activePointers = event.changes.count { it.pressed }
        if (activePointers > session.maxPointers) session.maxPointers = activePointers
        if (activePointers == 0) {
            finishTrackpadGesture(event, session, tracker, callbacks)
            return false
        }
        val pan = event.calculatePan()
        when {
            activePointers >= 3 -> {
                if (tracker.onCancel()) callbacks.onGestureDragChange(false)
                session.twoFingerMoved = true
                dispatchThreeFinger(pan, session, callbacks.onThreeFingerSwipe)
            }
            activePointers == 2 -> {
                if (tracker.onCancel()) callbacks.onGestureDragChange(false)
                val zoom = event.calculateZoom()
                session.twoFingerMoved = dispatchTwoFinger(pan, zoom, session.twoFingerMoved, callbacks)
            }
            else -> {
                val primary = event.changes.first { it.pressed }
                session.lastPos = primary.position
                if (pan != Offset.Zero) {
                    val nowMs = SystemClock.elapsedRealtime()
                    val dtMs = if (session.lastMoveMs > 0L) nowMs - session.lastMoveMs else 16L
                    session.lastMoveMs = nowMs
                    val engaged = tracker.onPointerMove(
                        primary.position,
                        pan.getDistance(),
                        nowMs,
                    )
                    if (engaged) callbacks.onGestureDragChange(true)
                    dispatchSingleFinger(pan, dtMs, sensitivity, callbacks.onMove)
                }
            }
        }
        event.changes.forEach {
            if (it.positionChanged() || tracker.isDragging) it.consume()
        }
        return true
    }

    private fun finishTrackpadGesture(
        event: androidx.compose.ui.input.pointer.PointerEvent,
        session: TrackpadGestureSession,
        tracker: DoubleTapDragTracker,
        callbacks: TrackpadGestureCallbacks,
    ) {
        session.finishedNormally = true
        zoomAcc = 0f
        if (session.maxPointers >= 3) {
            event.changes.forEach { it.consume() }
            if (tracker.onCancel()) callbacks.onGestureDragChange(false)
            return
        }
        if (session.maxPointers == 2) {
            event.changes.forEach { it.consume() }
            if (tracker.onCancel()) callbacks.onGestureDragChange(false)
            if (!session.twoFingerMoved) callbacks.onTwoFingerTap()
            return
        }
        val upPos = event.changes.firstOrNull()?.position ?: session.lastPos
        if (tracker.onPointerUp(upPos, SystemClock.elapsedRealtime())) {
            event.changes.forEach { it.consume() }
            callbacks.onGestureDragChange(false)
        }
    }

    private fun dispatchThreeFinger(
        pan: Offset,
        session: TrackpadGestureSession,
        onThreeFingerSwipe: (ThreeFingerDirection) -> Unit,
    ) {
        if (session.threeFingerTriggered) return
        session.threeFingerDx += pan.x
        session.threeFingerDy += pan.y
        val dir = classifyThreeFingerSwipe(session.threeFingerDx, session.threeFingerDy, threeFingerThresholdPx)
        if (dir != null) {
            session.threeFingerTriggered = true
            onThreeFingerSwipe(dir)
        }
    }

    private fun dispatchTwoFinger(
        pan: Offset,
        zoom: Float,
        alreadyMoved: Boolean,
        callbacks: TrackpadGestureCallbacks,
    ): Boolean {
        val isPinch = abs(zoom - 1f) > PINCH_ZOOM_DEADZONE
        val moved = alreadyMoved || isPinch || pan.getDistance() > twoFingerMoveSlopPx
        if (isPinch) {
            zoomAcc += (zoom - 1f) * PINCH_ZOOM_GAIN
            val step = zoomAcc.toInt()
            if (step != 0) {
                zoomAcc -= step
                callbacks.onZoom(step)
            }
            return moved
        }
        scrollAcc += (pan.y / density.coerceAtLeast(1f)) * TWO_FINGER_SCROLL_DP_GAIN
        val step = scrollAcc.toInt()
        if (step != 0) {
            scrollAcc -= step
            callbacks.onScroll(step)
        }
        return moved
    }

    fun dispatchSingleFinger(pan: Offset, dtMs: Long, sensitivity: Float, onMove: (Int, Int) -> Unit) {
        val accelerated = computeAcceleratedMouseDelta(pan, dtMs, density, sensitivity)
        accX += accelerated.x
        accY += accelerated.y
        val dx = accX.roundToInt()
        val dy = accY.roundToInt()
        if (dx != 0 || dy != 0) {
            accX -= dx
            accY -= dy
            onMove(dx, dy)
        }
    }
}
