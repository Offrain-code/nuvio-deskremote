package com.nuvio.remote.ui.theme

import android.os.Build
import androidx.compose.animation.core.Animatable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.RenderEffect
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.layout
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.roundToInt

private const val LENS_GROWTH_SCALE = 1.34f
private const val LENS_MAGNIFY_SCALE = 1.18f
private const val MAX_VELOCITY_STRETCH = 0.18f
private const val RESTING_PILL_FADE_THRESHOLD = 0.15f

/**
 * Maps a horizontal pointer coordinate inside the dock row to a continuous tab index `[0, tabCount - 1]`.
 */
fun computeDockFraction(xPx: Float, slotWidthPx: Float, tabCount: Int): Float {
    if (slotWidthPx <= 1f || tabCount <= 1) return 0f
    return ((xPx / slotWidthPx) - 0.5f).coerceIn(0f, (tabCount - 1).toFloat())
}

/**
 * Interactive drag & press physics state for `LiquidDockLens` (`DESIGN-SPEC §5.18.4`).
 */
@Stable
class DampedDockDragState(
    private val scope: CoroutineScope,
    initialIndex: Int,
    private val tabCount: Int,
) {
    private val indexAnim = Animatable(initialIndex.toFloat())
    private val pressAnim = Animatable(0f)
    private val stretchAnim = Animatable(0f)
    private var lastDragFraction: Float = initialIndex.toFloat()
    private var dragStretch by mutableFloatStateOf(0f)

    var isDragging by mutableStateOf(false)
        private set
    val velocityStretch: Float
        get() = if (isDragging) dragStretch else stretchAnim.value
    var touchLocal by mutableStateOf(Offset(-1000f, -1000f))
        private set

    val currentPosition: Float get() = indexAnim.value
    val pressProgress: Float get() = pressAnim.value

    /** Fades the opaque resting pill out cleanly across the first 15% of pressProgress. */
    val restingPillAlpha: Float
        get() = (1f - (pressAnim.value / RESTING_PILL_FADE_THRESHOLD)).coerceIn(0f, 1f)

    fun syncSelectedIndex(index: Int, reducedMotion: Boolean) {
        if (isDragging) return
        val target = index.coerceIn(0, tabCount - 1).toFloat()
        val distance = abs(target - indexAnim.value)
        lastDragFraction = target
        if (abs(indexAnim.targetValue - target) < 0.001f) return
        val impulse = if (!reducedMotion && distance > 0.05f) {
            (distance * 0.09f).coerceIn(0f, MAX_VELOCITY_STRETCH)
        } else {
            0f
        }
        scope.launch {
            coroutineScope {
                launch {
                    indexAnim.animateTo(target, NuvioSemanticMotion.liquidSpringElastic(reducedMotion))
                }
                launch {
                    if (impulse > 0f) {
                        stretchAnim.snapTo(impulse)
                        stretchAnim.animateTo(0f, NuvioSemanticMotion.liquidSpringDefault(false))
                    } else {
                        stretchAnim.snapTo(0f)
                    }
                }
            }
        }
    }

    fun startDrag(xPx: Float, yPx: Float, slotWidthPx: Float, reducedMotion: Boolean) {
        isDragging = true
        touchLocal = Offset(xPx, yPx)
        val frac = if (slotWidthPx > 1f) {
            computeDockFraction(xPx, slotWidthPx, tabCount)
        } else {
            lastDragFraction
        }
        lastDragFraction = frac
        scope.launch {
            indexAnim.animateTo(frac, NuvioMotion.liquidDragFollowSpring(reducedMotion))
        }
        scope.launch {
            pressAnim.animateTo(
                targetValue = 1f,
                animationSpec = NuvioMotion.lensThumbInflateSpring(reducedMotion),
            )
        }
    }

    fun updateDrag(xPx: Float, yPx: Float, deltaX: Float, slotWidthPx: Float, reducedMotion: Boolean = false) {
        touchLocal = Offset(xPx, yPx)
        if (slotWidthPx > 1f) {
            val frac = computeDockFraction(xPx, slotWidthPx, tabCount)
            lastDragFraction = frac
            scope.launch {
                indexAnim.animateTo(frac, NuvioMotion.liquidDragFollowSpring(reducedMotion))
            }
            dragStretch = if (reducedMotion) {
                0f
            } else {
                (abs(deltaX) / (slotWidthPx * 0.65f)).coerceIn(0f, MAX_VELOCITY_STRETCH)
            }
        }
    }

    fun endDrag(reducedMotion: Boolean): Int {
        val releaseStretch = if (reducedMotion) 0f else dragStretch
        isDragging = false
        dragStretch = 0f
        val targetIdx = lastDragFraction.roundToInt().coerceIn(0, tabCount - 1)
        lastDragFraction = targetIdx.toFloat()
        scope.launch {
            coroutineScope {
                launch {
                    indexAnim.animateTo(targetIdx.toFloat(), NuvioSemanticMotion.liquidSpringElastic(reducedMotion))
                }
                launch {
                    if (releaseStretch > 0f) {
                        stretchAnim.snapTo(releaseStretch)
                        stretchAnim.animateTo(0f, NuvioSemanticMotion.liquidSpringDefault(false))
                    } else {
                        stretchAnim.snapTo(0f)
                    }
                }
            }
        }
        scope.launch {
            pressAnim.animateTo(
                targetValue = 0f,
                animationSpec = NuvioMotion.effectCriticalSpring(reducedMotion),
            )
        }
        return targetIdx
    }
}

@Composable
fun rememberDampedDockDragState(selectedIndex: Int, tabCount: Int): DampedDockDragState {
    val scope = rememberCoroutineScope()
    return remember(scope, tabCount) { DampedDockDragState(scope, selectedIndex, tabCount) }
}

/**
 * Crystalline magnifying glass droplet for `NuvioGlassDock` (`DESIGN-SPEC §5.18.4`).
 * Zero idle overhead (`pressProgress <= 0.01f` returns immediately); on press/drag, expands 1.34x
 * in layout/graphicsLayer, drops blur 8dp -> 0dp at 1.0x resolution, refracts `pageBackdrop`,
 * and optically magnifies `tabsReplicaLayer` (1.18x) inside the lens bubble.
 */
@Composable
fun LiquidDockLensOverlay(
    dragState: DampedDockDragState,
    slotWidthPx: Float,
    dockHeightPx: Float,
    tabsReplicaLayer: GraphicsLayer?,
    modifier: Modifier = Modifier,
) {
    val reducedMotion = LocalReducedMotion.current
    if (reducedMotion) return
    val press = dragState.pressProgress
    if (press <= 0.01f) return
    if (slotWidthPx <= 1f || dockHeightPx <= 1f) return

    val context = LocalContext.current
    val density = LocalDensity.current
    val scheme = LocalNuvioColors.current
    val backdrop = LocalGlassBackdrop.current
    val tier = remember(context) {
        if (GlassPerformanceGuard.isLowRam(context)) GlassApiTier.LEGACY_PRE_31 else resolveGlassApiTier()
    }
    val lensLayer = if (tier != GlassApiTier.LEGACY_PRE_31) rememberGraphicsLayer() else null
    val singleShader = remember(tier) {
        if (tier == GlassApiTier.LENS_33_PLUS && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            NuvioLiquidShader.createSingleShader()
        } else {
            null
        }
    }

    var lensOrigin by remember { mutableStateOf(Offset.Zero) }
    val baseW = slotWidthPx.roundToInt().coerceAtLeast(2)
    val baseH = (dockHeightPx * 0.82f).roundToInt().coerceAtLeast(2)
    val lensScale = 1f + (LENS_GROWTH_SCALE - 1f) * press
    val stretchX = 1f + dragState.velocityStretch * press
    val stretchY = 1f - (dragState.velocityStretch * 0.45f) * press
    val blurDp = 8f * (1f - press)
    val blurPx = with(density) { blurDp.dp.toPx() }
    val bevelPx = with(density) { 20.dp.toPx() }
    val touchRadiusPx = with(density) { 72.dp.toPx() }

    val lensSize = IntSize(baseW, baseH)
    val opticalSpec = LiquidOpticalSpec(
        blurRadiusPx = blurPx,
        refractiveIndex = 1.10f,
        bevelThicknessPx = bevelPx,
        chromaticAberration = 0.40f,
        saturation = 1.55f,
        sheet = false,
        isDark = scheme.isDark,
        touchPosition = Offset(baseW * 0.5f, baseH * 0.5f),
        touchIntensity = press,
        touchRadiusPx = touchRadiusPx,
        cornerRadiusPx = baseH * 0.5f,
    )
    val renderEffect = rememberDockLensRenderEffect(tier, lensSize, opticalSpec, singleShader)

    Box(
        modifier = modifier
            .layout { measurable, _ ->
                val placeable = measurable.measure(
                    androidx.compose.ui.unit.Constraints.fixed(baseW, baseH),
                )
                layout(baseW, baseH) {
                    val yOffset = ((dockHeightPx - baseH) * 0.5f).roundToInt()
                    placeable.place(0, yOffset)
                }
            }
            .graphicsLayer {
                translationX = dragState.currentPosition * slotWidthPx
                scaleX = lensScale * stretchX
                scaleY = lensScale * stretchY
                alpha = press.coerceIn(0f, 1f)
            }
            .onGloballyPositioned { coords ->
                lensOrigin = coords.positionInRoot()
            }
            .clip(CircleShape)
            .drawWithCache {
                onDrawBehind {
                    drawDockLens(
                        lensLayer = lensLayer,
                        backdrop = backdrop,
                        tabsReplicaLayer = tabsReplicaLayer,
                        lensOrigin = lensOrigin,
                        lensSize = lensSize,
                        dragPosition = dragState.currentPosition,
                        slotWidthPx = slotWidthPx,
                        dockHeightPx = dockHeightPx,
                        renderEffect = renderEffect,
                        isDark = scheme.isDark,
                    )
                }
            },
    )
}

@Composable
private fun rememberDockLensRenderEffect(
    tier: GlassApiTier,
    lensSize: IntSize,
    opticalSpec: LiquidOpticalSpec,
    singleShader: android.graphics.RuntimeShader?,
): RenderEffect? = remember(tier, lensSize, opticalSpec, singleShader) {
    NuvioLiquidShader.buildFrostAndLensEffect(tier, lensSize, opticalSpec, singleShader)
}

private fun DrawScope.drawDockLens(
    lensLayer: GraphicsLayer?,
    backdrop: NuvioGlassBackdropState?,
    tabsReplicaLayer: GraphicsLayer?,
    lensOrigin: Offset,
    lensSize: IntSize,
    dragPosition: Float,
    slotWidthPx: Float,
    dockHeightPx: Float,
    renderEffect: RenderEffect?,
    isDark: Boolean,
) {
    val liveBackdrop = backdrop?.takeIf {
        it.layer.size.width > 0 && it.layer.size.height > 0
    }
    if (lensLayer != null && liveBackdrop != null) {
        val relX = liveBackdrop.rootOrigin.x - lensOrigin.x
        val relY = liveBackdrop.rootOrigin.y - lensOrigin.y
        lensLayer.clip = true
        lensLayer.renderEffect = renderEffect
        lensLayer.record(size = lensSize) {
            translate(left = relX, top = relY) { drawLayer(liveBackdrop.layer) }
            if (tabsReplicaLayer != null && tabsReplicaLayer.size.width > 0) {
                val tabRelX = -dragPosition * slotWidthPx
                scale(
                    scaleX = LENS_MAGNIFY_SCALE,
                    scaleY = LENS_MAGNIFY_SCALE,
                    pivot = Offset(size.width * 0.5f, size.height * 0.5f),
                ) {
                    translate(left = tabRelX, top = -(dockHeightPx - size.height) * 0.5f) {
                        drawLayer(tabsReplicaLayer)
                    }
                }
            }
        }
        drawLayer(lensLayer)
    }
    // Crystalline 4% tint + Fresnel rim so lens stays transparent and luminous
    drawRect(color = Color.White.copy(alpha = 0.04f))
    val lensCorner = CornerRadius(size.height * 0.5f)
    drawRoundRect(
        brush = Brush.linearGradient(
            colors = listOf(
                Color.White.copy(alpha = if (isDark) 0.58f else 0.85f),
                Color.White.copy(alpha = 0.14f),
                Color.White.copy(alpha = 0.36f),
            ),
            start = Offset.Zero,
            end = Offset(size.width, size.height),
        ),
        cornerRadius = lensCorner,
        style = Stroke(width = 1.25.dp.toPx()),
    )
}

/**
 * Adds continuous horizontal drag selection to segmented top-bar switches (`DESIGN-SPEC §5.18.4`).
 */
fun Modifier.segmentedHorizontalDrag(itemCount: Int, onSelectIndex: (Int) -> Unit): Modifier =
    this.pointerInput(itemCount, onSelectIndex) {
        awaitPointerEventScope {
            var dragging = false
            var lastIdx = -1
            while (true) {
                val event = awaitPointerEvent()
                val change = event.changes.firstOrNull() ?: continue
                if (change.pressed) {
                    val w = size.width.toFloat().coerceAtLeast(1f)
                    val idx = ((change.position.x / w) * itemCount).toInt().coerceIn(0, itemCount - 1)
                    if (!dragging && abs(change.position.x - change.previousPosition.x) > 4f) {
                        dragging = true
                    }
                    if (dragging && idx != lastIdx) {
                        lastIdx = idx
                        onSelectIndex(idx)
                    }
                } else {
                    dragging = false
                    lastIdx = -1
                }
            }
        }
    }
