package com.nuvio.remote.ui.components

import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectHorizontalDragGestures
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.sizeIn
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.selection.toggleable
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicText
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ColorFilter
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.rememberVectorPainter
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInParent
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.ProgressBarRangeInfo
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.progressBarRangeInfo
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.setProgress
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.dp
import com.nuvio.remote.ui.theme.GlassVariant
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.LocalReducedMotion
import com.nuvio.remote.ui.theme.NuvioMotion
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioGlass
import com.nuvio.remote.ui.theme.rememberPillActiveBrush
import kotlin.math.abs
import kotlin.math.roundToInt

/** Native Compose text primitive without Material 3 dependency. */
@Composable
fun NuvioText(
    text: String,
    modifier: Modifier = Modifier,
    color: Color = Color.Unspecified,
    style: TextStyle = NuvioTypography.BodyRegular,
    maxLines: Int = Int.MAX_VALUE,
    softWrap: Boolean = true,
    overflow: TextOverflow = TextOverflow.Clip,
    textAlign: TextAlign? = null,
    fontWeight: FontWeight? = null,
    fontSize: TextUnit = TextUnit.Unspecified,
    shadow: Shadow? = null,
) {
    val resolvedColor = if (color != Color.Unspecified) color else LocalNuvioColors.current.textPrimary
    val mergedStyle = style.merge(
        color = resolvedColor,
        fontWeight = fontWeight,
        fontSize = fontSize,
        textAlign = textAlign ?: style.textAlign,
        shadow = shadow,
    )
    BasicText(
        text = text,
        modifier = modifier,
        style = mergedStyle,
        softWrap = softWrap,
        overflow = overflow,
        maxLines = maxLines,
    )
}

/** Native Compose vector icon without Material 3, preserving accessibility description. */
@Composable
fun NuvioIcon(
    imageVector: ImageVector,
    contentDescription: String?,
    modifier: Modifier = Modifier,
    tint: Color = Color.Unspecified,
) {
    val resolvedTint = if (tint != Color.Unspecified) tint else LocalNuvioColors.current.textPrimary
    val painter = rememberVectorPainter(imageVector)
    Image(
        painter = painter,
        contentDescription = contentDescription,
        modifier = modifier,
        contentScale = ContentScale.Fit,
        colorFilter = ColorFilter.tint(resolvedTint),
    )
}

/**
 * Liquid Glass v3.1 toggle switch (52x30dp track, >= 48dp touch target).
 * On press, the 24dp thumb inflates into a 34x26dp crystalline glass lens capsule
 * with Fresnel rim and elastic `liquidSlideBounceSpring` landing.
 */
@Composable
fun NuvioGlassSwitch(
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit,
    modifier: Modifier = Modifier,
    enabled: Boolean = true,
) {
    val scheme = LocalNuvioColors.current
    val reducedMotion = LocalReducedMotion.current
    val interactionSource = remember { MutableInteractionSource() }
    val isPressed by interactionSource.collectIsPressedAsState()

    val trackColor by animateColorAsState(
        targetValue = if (checked) scheme.statusOnline else scheme.contentCellPressed,
        animationSpec = NuvioMotion.effectCriticalSpring(reducedMotion),
        label = "switchTrack",
    )
    val thumbColor by animateColorAsState(
        targetValue = if (checked) Color.White else scheme.textSecondary,
        animationSpec = NuvioMotion.effectCriticalSpring(reducedMotion),
        label = "switchThumb",
    )
    val thumbProgress by animateFloatAsState(
        targetValue = if (checked) 1f else 0f,
        animationSpec = NuvioMotion.liquidSlideBounceSpring(reducedMotion),
        label = "switchOffset",
    )
    val lensPress by animateFloatAsState(
        targetValue = if (isPressed && enabled && !reducedMotion) 1f else 0f,
        animationSpec = NuvioMotion.lensThumbInflateSpring(reducedMotion),
        label = "switchLensPress",
    )
    val slidePx = with(LocalDensity.current) { 22.dp.toPx() }
    val capsuleShape = RoundedCornerShape(999.dp)
    val fillAlpha = 1f - (0.74f * lensPress)
    val fresnelAlpha = 0.25f + (0.60f * lensPress)

    Box(
        modifier = modifier
            .sizeIn(minWidth = 52.dp, minHeight = 48.dp)
            .toggleable(
                value = checked,
                enabled = enabled,
                role = Role.Switch,
                interactionSource = interactionSource,
                indication = null,
                onValueChange = onCheckedChange,
            ),
        contentAlignment = Alignment.Center,
    ) {
        Box(
            modifier = Modifier
                .width(52.dp)
                .height(30.dp)
                .clip(capsuleShape)
                .background(trackColor)
                .border(1.dp, scheme.contentBorder, capsuleShape)
                .padding(3.dp),
            contentAlignment = Alignment.CenterStart,
        ) {
            Box(
                modifier = Modifier
                    .graphicsLayer {
                        translationX = thumbProgress * slidePx
                        scaleX = 1f + (0.416f * lensPress)
                        scaleY = 1f + (0.083f * lensPress)
                    }
                    .size(24.dp)
                    .clip(capsuleShape)
                    .background(thumbColor.copy(alpha = fillAlpha))
                    .border(
                        width = if (lensPress > 0.05f) 1.25.dp else 0.75.dp,
                        color = Color.White.copy(alpha = fresnelAlpha),
                        shape = capsuleShape,
                    ),
            )
        }
    }
}

/**
 * Liquid Glass v3.1 tactile slider without Material 3 (>= 48dp vertical hitbox).
 * Resting thumb: compact 22x14dp luminous capsule; scrubbing expands via `lensThumbInflateSpring`
 * into a 36x24dp crystalline 3D lens capsule with velocity stretch and edge micro-bounce.
 */
@Suppress("LongMethod")
@Composable
fun NuvioGlassSlider(
    value: Float,
    onValueChange: (Float) -> Unit,
    modifier: Modifier = Modifier,
    valueRange: ClosedFloatingPointRange<Float> = 0f..1f,
    steps: Int = 0,
    onValueChangeFinished: (() -> Unit)? = null,
) {
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val scheme = LocalNuvioColors.current
    val reducedMotion = LocalReducedMotion.current
    val density = LocalDensity.current
    val currentOnValueChange by androidx.compose.runtime.rememberUpdatedState(onValueChange)
    val currentOnValueChangeFinished by androidx.compose.runtime.rememberUpdatedState(onValueChangeFinished)
    val currentHaptics by androidx.compose.runtime.rememberUpdatedState(hapticsEnabled)

    val span = (valueRange.endInclusive - valueRange.start).coerceAtLeast(0.0001f)
    val fraction = ((value - valueRange.start) / span).coerceIn(0f, 1f)
    var isScrubbing by remember { mutableStateOf(false) }
    var targetVelocityStretch by remember { mutableFloatStateOf(0f) }
    var targetEdgeBouncePx by remember { mutableFloatStateOf(0f) }

    val lensPress by animateFloatAsState(
        targetValue = if (isScrubbing && !reducedMotion) 1f else 0f,
        animationSpec = NuvioMotion.lensThumbInflateSpring(reducedMotion),
        label = "sliderLensPress",
    )
    val velocityStretch by animateFloatAsState(
        targetValue = if (reducedMotion) 0f else targetVelocityStretch,
        animationSpec = NuvioMotion.jellyStretchSpring(reducedMotion),
        label = "sliderVelocityStretch",
    )
    val edgeBouncePx by animateFloatAsState(
        targetValue = if (reducedMotion) 0f else targetEdgeBouncePx,
        animationSpec = NuvioMotion.jellyStretchSpring(reducedMotion),
        label = "sliderEdgeBounce",
    )
    val animatedFraction by animateFloatAsState(
        targetValue = fraction,
        animationSpec = NuvioMotion.liquidDragFollowSpring(reducedMotion),
        label = "sliderFraction",
    )

    fun mapOffsetToValue(xPx: Float, widthPx: Float): Float {
        val rawFrac = (xPx / widthPx.coerceAtLeast(1f)).coerceIn(0f, 1f)
        val snappedFrac = if (steps > 0) {
            val segments = steps + 1
            (rawFrac * segments).roundToInt().toFloat() / segments
        } else {
            rawFrac
        }
        return (valueRange.start + snappedFrac * span).coerceIn(valueRange.start, valueRange.endInclusive)
    }

    BoxWithConstraints(
        modifier = modifier
            .fillMaxWidth()
            .height(48.dp)
            .semantics {
                progressBarRangeInfo = ProgressBarRangeInfo(value, valueRange, steps)
                setProgress { targetValue ->
                    val clamped = targetValue.coerceIn(valueRange.start, valueRange.endInclusive)
                    currentOnValueChange(clamped)
                    currentOnValueChangeFinished?.invoke()
                    true
                }
            }
            .pointerInput(valueRange, steps) {
                detectTapGestures { offset ->
                    val next = mapOffsetToValue(offset.x, size.width.toFloat())
                    if (currentHaptics) Haptics.action(context)
                    currentOnValueChange(next)
                    currentOnValueChangeFinished?.invoke()
                }
            }
            .pointerInput(valueRange, steps, reducedMotion) {
                val maxBouncePx = with(density) { 4.dp.toPx() }
                detectHorizontalDragGestures(
                    onDragStart = {
                        isScrubbing = true
                        targetVelocityStretch = 0f
                        targetEdgeBouncePx = 0f
                    },
                    onDragEnd = {
                        isScrubbing = false
                        targetVelocityStretch = 0f
                        targetEdgeBouncePx = 0f
                        currentOnValueChangeFinished?.invoke()
                    },
                    onDragCancel = {
                        isScrubbing = false
                        targetVelocityStretch = 0f
                        targetEdgeBouncePx = 0f
                        currentOnValueChangeFinished?.invoke()
                    },
                ) { change, dragAmount ->
                    change.consume()
                    val next = mapOffsetToValue(change.position.x, size.width.toFloat())
                    val widthF = size.width.toFloat().coerceAtLeast(1f)
                    targetVelocityStretch = (abs(dragAmount) / (widthF * 0.14f)).coerceIn(0f, 0.22f)
                    targetEdgeBouncePx = when {
                        change.position.x <= 0f -> -maxBouncePx
                        change.position.x >= widthF -> maxBouncePx
                        else -> 0f
                    }
                    currentOnValueChange(next)
                }
            },
        contentAlignment = Alignment.CenterStart,
    ) {
        val thumbW = 22.dp
        val thumbH = 14.dp
        val maxOffsetPx = with(density) { (maxWidth - thumbW).coerceAtLeast(0.dp).toPx() }
        val activeColor = scheme.textPrimary
        val capsuleShape = RoundedCornerShape(999.dp)
        val restingThumbFill = scheme.sliderThumbRestingFill
        val lensFillAlpha = 1f - (0.78f * lensPress)
        val fresnelBrush = Brush.verticalGradient(
            colors = listOf(
                Color.White.copy(alpha = 0.55f + 0.35f * lensPress),
                scheme.pillActiveBorder,
            ),
        )

        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(5.dp)
                .clip(capsuleShape)
                .background(scheme.contentCellPressed)
                .border(0.75.dp, scheme.contentBorder, capsuleShape),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(animatedFraction.coerceAtLeast(0.02f))
                    .height(5.dp)
                    .clip(capsuleShape)
                    .background(activeColor),
            )
        }
        Box(
            modifier = Modifier
                .graphicsLayer {
                    translationX = (maxOffsetPx * animatedFraction) + edgeBouncePx
                    val baseScaleX = 1f + (0.636f * lensPress)
                    val baseScaleY = 1f + (0.714f * lensPress)
                    scaleX = baseScaleX * (1f + velocityStretch)
                    scaleY = baseScaleY / (1f + velocityStretch * 0.45f)
                }
                .width(thumbW)
                .height(thumbH)
                .clip(capsuleShape)
                .background(restingThumbFill.copy(alpha = restingThumbFill.alpha * lensFillAlpha))
                .border(
                    width = if (lensPress > 0.05f) 1.25.dp else 1.dp,
                    brush = fresnelBrush,
                    shape = capsuleShape,
                ),
        )
    }
}

/**
 * Liquid Glass v3.1 segmented control with a single sliding translucent pill:
 * - Landing uses `liquidSlideBounceSpring` (0.58 / 390, ~7% overshoot);
 * - Continuous horizontal drag uses `liquidDragFollowSpring` (0.72 / 680);
 * - Velocity jelly stretch (`scaleX`/`scaleY`) and +-6dp edge overscroll use `jellyStretchSpring`.
 */
@Suppress("LongMethod", "LongParameterList", "CyclomaticComplexMethod")
@Composable
fun LiquidSegmentedControl(
    labels: List<String>,
    selectedIndex: Int,
    onSelectIndex: (Int) -> Unit,
    modifier: Modifier = Modifier,
    pillHeight: Dp = 32.dp,
    itemHorizontalPadding: Dp = 8.dp,
    fillTrackWidth: Boolean = false,
    useGlassTrack: Boolean = false,
) {
    if (labels.isEmpty()) return
    val scheme = LocalNuvioColors.current
    val density = LocalDensity.current
    val reducedMotion = LocalReducedMotion.current
    val context = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    val currentSelected by androidx.compose.runtime.rememberUpdatedState(selectedIndex.coerceIn(0, labels.lastIndex))
    val currentOnSelect by androidx.compose.runtime.rememberUpdatedState(onSelectIndex)

    val lefts = remember(labels.size) { mutableStateListOf<Int>().apply { repeat(labels.size) { add(0) } } }
    val widths = remember(labels.size) { mutableStateListOf<Int>().apply { repeat(labels.size) { add(0) } } }
    var isDragging by remember { mutableStateOf(false) }
    var dragLeftPx by remember { mutableFloatStateOf(0f) }
    var dragWidthPx by remember { mutableFloatStateOf(0f) }
    var targetStretch by remember { mutableFloatStateOf(0f) }
    var targetOverscrollPx by remember { mutableFloatStateOf(0f) }

    val targetLeft = if (isDragging) dragLeftPx else lefts[currentSelected].toFloat()
    val targetWidth = if (isDragging && dragWidthPx > 0f) dragWidthPx else widths[currentSelected].toFloat()
    val posSpec = if (isDragging) {
        NuvioMotion.liquidDragFollowSpring<Float>(reducedMotion)
    } else {
        NuvioMotion.liquidSlideBounceSpring(reducedMotion)
    }
    val animLeftPx by animateFloatAsState(targetValue = targetLeft, animationSpec = posSpec, label = "segLeft")
    val animWidthPx by animateFloatAsState(targetValue = targetWidth, animationSpec = posSpec, label = "segWidth")
    val jellyStretch by animateFloatAsState(
        targetValue = if (reducedMotion) 0f else targetStretch,
        animationSpec = NuvioMotion.jellyStretchSpring(reducedMotion),
        label = "segJelly",
    )
    val overscrollPx by animateFloatAsState(
        targetValue = if (reducedMotion) 0f else targetOverscrollPx,
        animationSpec = NuvioMotion.jellyStretchSpring(reducedMotion),
        label = "segOverscroll",
    )
    val padXPx = with(density) { 2.dp.toPx() }
    val maxOverscrollPx = with(density) { 6.dp.toPx() }
    val pillWidthDp = with(density) { animWidthPx.coerceAtLeast(0f).toDp() }

    Box(
        modifier = modifier
            .height(48.dp)
            .then(if (fillTrackWidth) Modifier else Modifier.wrapContentWidth())
            .pointerInput(labels.size, reducedMotion) {
                detectHorizontalDragGestures(
                    onDragStart = { offset ->
                        isDragging = true
                        targetStretch = 0f
                        targetOverscrollPx = 0f
                        val idx = resolveSegmentIndex(offset.x, lefts, widths, labels.size, size.width.toFloat())
                        dragLeftPx = lefts[idx].toFloat()
                        dragWidthPx = widths[idx].toFloat()
                    },
                    onDragEnd = {
                        val resolvedIdx = resolveSegmentIndex(
                            dragLeftPx + dragWidthPx * 0.5f,
                            lefts,
                            widths,
                            labels.size,
                            size.width.toFloat(),
                        )
                        isDragging = false
                        targetStretch = 0f
                        targetOverscrollPx = 0f
                        if (resolvedIdx != currentSelected) {
                            if (hapticsEnabled) Haptics.tab(context)
                            currentOnSelect(resolvedIdx)
                        }
                    },
                    onDragCancel = {
                        isDragging = false
                        targetStretch = 0f
                        targetOverscrollPx = 0f
                    },
                ) { change, dragAmount ->
                    change.consume()
                    val widthF = size.width.toFloat().coerceAtLeast(1f)
                    val firstLeft = lefts.firstOrNull()?.toFloat() ?: 0f
                    val lastRight = (lefts.lastOrNull() ?: 0) + (widths.lastOrNull() ?: 0)
                    val idx = resolveSegmentIndex(change.position.x, lefts, widths, labels.size, widthF)
                    dragWidthPx = widths[idx].toFloat().coerceAtLeast(1f)
                    val rawLeft = change.position.x - dragWidthPx * 0.5f
                    val maxLeft = (lastRight - dragWidthPx).coerceAtLeast(firstLeft)
                    dragLeftPx = rawLeft.coerceIn(firstLeft, maxLeft)
                    targetStretch = (abs(dragAmount) / (widthF * 0.14f)).coerceIn(0f, 0.16f)
                    targetOverscrollPx = when {
                        rawLeft < firstLeft -> (rawLeft - firstLeft).coerceIn(-maxOverscrollPx, 0f)
                        rawLeft > maxLeft -> (rawLeft - maxLeft).coerceIn(0f, maxOverscrollPx)
                        else -> 0f
                    }
                    if (idx != currentSelected) {
                        if (hapticsEnabled) Haptics.tab(context)
                        currentOnSelect(idx)
                    }
                }
            },
        contentAlignment = Alignment.CenterStart,
    ) {
        val trackModifier = if (useGlassTrack) {
            Modifier
                .align(Alignment.Center)
                .fillMaxWidth()
                .height(36.dp)
                .nuvioGlass(shape = CircleShape, variant = GlassVariant.REGULAR)
        } else {
            Modifier
                .matchParentSize()
                .padding(vertical = 6.dp)
                .clip(CircleShape)
                .background(scheme.contentCellSurface)
                .border(1.dp, scheme.contentBorder, CircleShape)
        }
        Box(modifier = trackModifier)
        if (animWidthPx > 0f) {
            val activeBrush = rememberPillActiveBrush(scheme)
            Box(
                modifier = Modifier
                    .align(Alignment.CenterStart)
                    .graphicsLayer {
                        translationX = animLeftPx + padXPx + overscrollPx
                        scaleX = 1f + jellyStretch
                        scaleY = 1f / (1f + jellyStretch * 0.45f)
                    }
                    .width(pillWidthDp)
                    .height(pillHeight)
                    .clip(CircleShape)
                    .background(activeBrush)
                    .border(1.dp, scheme.pillActiveBorder, CircleShape),
            )
        }
        Row(
            modifier = Modifier
                .then(if (fillTrackWidth) Modifier.fillMaxSize() else Modifier)
                .padding(horizontal = 2.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            labels.forEachIndexed { idx, label ->
                val isSelected = idx == currentSelected
                Box(
                    modifier = Modifier
                        .then(if (fillTrackWidth) Modifier.weight(1f).fillMaxHeight() else Modifier)
                        .defaultMinSize(minWidth = 48.dp, minHeight = 48.dp)
                        .onGloballyPositioned { coords ->
                            val l = coords.positionInParent().x.toInt()
                            val w = coords.size.width
                            if (lefts[idx] != l) lefts[idx] = l
                            if (widths[idx] != w) widths[idx] = w
                        }
                        .semantics {
                            role = Role.Tab
                            selected = isSelected
                            contentDescription = label
                        }
                        .clip(CircleShape)
                        .clickable(
                            interactionSource = remember { MutableInteractionSource() },
                            indication = null,
                        ) {
                            if (idx != currentSelected) {
                                if (hapticsEnabled) Haptics.tab(context)
                                currentOnSelect(idx)
                            }
                        }
                        .padding(horizontal = itemHorizontalPadding),
                    contentAlignment = Alignment.Center,
                ) {
                    NuvioText(
                        text = label,
                        style = NuvioTypography.KeyLabelCompact.copy(
                            fontWeight = if (isSelected) FontWeight.Bold else FontWeight.SemiBold,
                        ),
                        color = if (isSelected) scheme.pillActiveFg else scheme.textSecondary,
                        maxLines = 1,
                        softWrap = false,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

private fun resolveSegmentIndex(
    xPx: Float,
    lefts: List<Int>,
    widths: List<Int>,
    count: Int,
    totalWidthPx: Float,
): Int {
    for (i in 0 until count) {
        val l = lefts[i].toFloat()
        val r = l + widths[i].toFloat()
        if (widths[i] > 0 && xPx >= l && xPx <= r) return i
    }
    val frac = (xPx / totalWidthPx.coerceAtLeast(1f)).coerceIn(0f, 0.999f)
    return (frac * count).toInt().coerceIn(0, count - 1)
}
