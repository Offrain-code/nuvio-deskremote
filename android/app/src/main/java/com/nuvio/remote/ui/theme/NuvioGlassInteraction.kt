package com.nuvio.remote.ui.theme

import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.Shader
import android.os.Build
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.runtime.Composable
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.GraphicsLayerScope
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.drawscope.ContentDrawScope
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.PointerEventPass
import androidx.compose.ui.input.pointer.PointerInputScope
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.launch
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.sqrt
import android.graphics.RenderEffect as AndroidRenderEffect

private const val AMBIENT_LIFT_MAX_ALPHA = 0.12f
private const val AMBIENT_LIFT_IN_MS = 140
private const val AMBIENT_LIFT_OUT_MS = 60
private const val DRAG_RESISTANCE_FACTOR = 0.015f
private const val GOOEY_ALPHA_SLOPE = 10f
private const val GOOEY_ALPHA_OFFSET = -1275f
private val FINGER_GLOW_DARK = Color(0x16FFFFFF)
private val FINGER_GLOW_LIGHT = Color(0x1EFFFFFF)

/**
 * Computes physical inflation scale (`1f + growthPx / max(width, height)`) for Liquid Glass v3 press.
 */
fun computePressInflationScale(widthPx: Float, heightPx: Float, growthPx: Float): Float {
    val major = max(widthPx, heightPx)
    if (major <= 1f || growthPx <= 0f) return 1f
    return 1f + (growthPx / major).coerceIn(0f, 0.42f)
}

/**
 * Hyperbolic drag resistance `d / (1 + |d| * 0.015f)` capped to [maxShiftPx].
 */
fun applyHyperbolicDrag(deltaPx: Float, maxShiftPx: Float): Float {
    val damped = deltaPx / (1f + abs(deltaPx) * DRAG_RESISTANCE_FACTOR)
    return damped.coerceIn(-maxShiftPx, maxShiftPx)
}

/**
 * Volume-conserving scale pair `(scaleX, scaleY)` keeping `scaleX * scaleY ~= targetVolume`.
 */
fun computeVolumeConservingScale(
    baseScale: Float,
    dragOffsetX: Float,
    dragOffsetY: Float,
    maxShiftPx: Float,
): Pair<Float, Float> {
    if (maxShiftPx <= 0.1f) return baseScale to baseScale
    val nx = (abs(dragOffsetX) / maxShiftPx).coerceIn(0f, 1f)
    val ny = (abs(dragOffsetY) / maxShiftPx).coerceIn(0f, 1f)
    val rawX = baseScale * (1f + nx * 0.045f - ny * 0.025f)
    val rawY = baseScale * (1f + ny * 0.045f - nx * 0.025f)
    val targetVol = baseScale * baseScale
    val ratio = sqrt((targetVol / max(0.01f, rawX * rawY)))
    return (rawX * ratio) to (rawY * ratio)
}

/**
 * Tactile press state for Liquid Glass v3 (`DESIGN-SPEC §5.18.5`):
 * - Captures raw pointer events on `PointerEventPass.Initial` so scrollable lists never cancel feedback;
 * - Drives physical dp inflation (+14..17dp), volume-conserving drag tilt, AmbientLift (+12%),
 *   additive FingerGlow, and TouchRimGlint uniforms.
 */
@Stable
class NuvioGlassPressState(
    private val scope: CoroutineScope,
    val growthDp: Dp = 14.dp,
) {
    var isPressed by mutableStateOf(false)
        private set
    var touchPosition by mutableStateOf(Offset(-1000f, -1000f))
        private set
    var dragShift by mutableStateOf(Offset.Zero)
        private set
    var boundsSize by mutableStateOf(IntSize.Zero)
        internal set

    private val pressAnim = Animatable(0f)
    private val liftAnim = Animatable(0f)

    val pressProgress: Float get() = pressAnim.value
    val ambientLiftAlpha: Float get() = liftAnim.value * AMBIENT_LIFT_MAX_ALPHA
    val touchIntensity: Float get() = liftAnim.value

    fun onPointerDown(localPos: Offset, reducedMotion: Boolean) {
        isPressed = true
        touchPosition = localPos
        dragShift = Offset.Zero
        scope.launch {
            pressAnim.animateTo(
                targetValue = 1f,
                animationSpec = if (reducedMotion) snap() else spring(dampingRatio = 0.85f, stiffness = 620f),
            )
        }
        scope.launch {
            liftAnim.animateTo(
                targetValue = 1f,
                animationSpec = if (reducedMotion) snap() else tween(AMBIENT_LIFT_IN_MS, easing = LinearEasing),
            )
        }
    }

    fun onPointerMove(localPos: Offset, startPos: Offset, maxShiftPx: Float, reducedMotion: Boolean) {
        touchPosition = localPos
        dragShift = if (reducedMotion) {
            Offset.Zero
        } else {
            Offset(
                x = applyHyperbolicDrag(localPos.x - startPos.x, maxShiftPx),
                y = applyHyperbolicDrag(localPos.y - startPos.y, maxShiftPx),
            )
        }
    }

    fun onPointerUpOrCancel(reducedMotion: Boolean) {
        isPressed = false
        dragShift = Offset.Zero
        scope.launch {
            pressAnim.animateTo(
                targetValue = 0f,
                animationSpec = if (reducedMotion) snap() else spring(dampingRatio = 0.74f, stiffness = 460f),
            )
        }
        scope.launch {
            liftAnim.animateTo(
                targetValue = 0f,
                animationSpec = if (reducedMotion) snap() else tween(AMBIENT_LIFT_OUT_MS, easing = LinearEasing),
            )
        }
    }
}

@Composable
fun rememberNuvioGlassPressState(growthDp: Dp = 14.dp): NuvioGlassPressState {
    val scope = rememberCoroutineScope()
    return remember(scope, growthDp) { NuvioGlassPressState(scope, growthDp) }
}

/**
 * Attaches raw-stream tactile Liquid Glass v3 press physics (`+14..17.dp` inflation,
 * volume-conserving drag tilt, `AmbientLift`, and additive `FingerGlow`).
 */
fun Modifier.nuvioGlassPress(state: NuvioGlassPressState, inflate: Boolean = true): Modifier = composed {
    val density = LocalDensity.current
    val reducedMotion = LocalReducedMotion.current
    val scheme = LocalNuvioColors.current
    val growthPx = with(density) { state.growthDp.toPx() }
    val maxShiftPx = with(density) { 4.dp.toPx() }
    val glowRadiusPx = with(density) { 44.dp.toPx() }
    val glowColor = if (scheme.isDark) FINGER_GLOW_DARK else FINGER_GLOW_LIGHT

    this
        .onSizeChanged { state.boundsSize = it }
        .pointerInput(state, reducedMotion) {
            handleGlassPressPointer(state, reducedMotion, maxShiftPx)
        }
        .graphicsLayer {
            applyGlassPressTransform(state, inflate, reducedMotion, growthPx, maxShiftPx)
        }
        .drawWithContent {
            drawGlassPressFeedback(state, glowColor, glowRadiusPx)
        }
}

private suspend fun PointerInputScope.handleGlassPressPointer(
    state: NuvioGlassPressState,
    reducedMotion: Boolean,
    maxShiftPx: Float,
) {
    awaitPointerEventScope {
        var downPos = Offset.Zero
        while (true) {
            val event = awaitPointerEvent(PointerEventPass.Initial)
            val first = event.changes.firstOrNull() ?: continue
            val anyPressed = event.changes.any { it.pressed }
            if (anyPressed && !state.isPressed) {
                downPos = first.position
                state.onPointerDown(first.position, reducedMotion)
            } else if (anyPressed && state.isPressed) {
                state.onPointerMove(first.position, downPos, maxShiftPx, reducedMotion)
            } else if (!anyPressed && state.isPressed) {
                state.onPointerUpOrCancel(reducedMotion)
            }
        }
    }
}

private fun GraphicsLayerScope.applyGlassPressTransform(
    state: NuvioGlassPressState,
    inflate: Boolean,
    reducedMotion: Boolean,
    growthPx: Float,
    maxShiftPx: Float,
) {
    if (!inflate) return
    if (reducedMotion) return
    if (state.pressProgress <= 0.001f) return
    val targetInflate = computePressInflationScale(size.width, size.height, growthPx)
    val baseScale = 1f + (targetInflate - 1f) * state.pressProgress
    val (sx, sy) = computeVolumeConservingScale(
        baseScale = baseScale,
        dragOffsetX = state.dragShift.x,
        dragOffsetY = state.dragShift.y,
        maxShiftPx = maxShiftPx,
    )
    scaleX = sx
    scaleY = sy
    translationX = state.dragShift.x * state.pressProgress
    translationY = state.dragShift.y * state.pressProgress
}

private fun ContentDrawScope.drawGlassPressFeedback(
    state: NuvioGlassPressState,
    glowColor: Color,
    glowRadiusPx: Float,
) {
    val lift = state.ambientLiftAlpha
    if (lift > 0.002f) {
        drawRect(color = Color.White.copy(alpha = lift))
    }
    drawContent()
    val intensity = state.touchIntensity
    if (intensity <= 0.01f) return
    if (state.touchPosition.x <= -500f) return
    drawCircle(
        brush = Brush.radialGradient(
            colors = listOf(
                glowColor.copy(alpha = glowColor.alpha * intensity * 1.4f),
                Color.Transparent,
            ),
            center = state.touchPosition,
            radius = glowRadiusPx,
        ),
        radius = glowRadiusPx,
        center = state.touchPosition,
        blendMode = BlendMode.Plus,
    )
}

/**
 * Offscreen Gooey / Metaball modifier (API 31+, DESIGN-SPEC §5.18.5).
 * Quantizes blur radius to integer pixels (`>= 1px`) to prevent Mali GPU `nativePtr is null` crashes,
 * and drops back to `CompositingStrategy.Auto` at rest for zero idle overhead.
 */
fun Modifier.nuvioGooey(progress: Float, maxBlurDp: Dp = 8.dp): Modifier = composed {
    val reducedMotion = LocalReducedMotion.current
    val density = LocalDensity.current
    val active = !reducedMotion &&
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
        !GlassPerformanceGuard.shaderDisarmedForSession &&
        progress in 0.02f..0.98f

    if (!active) return@composed this

    val bell = 4f * progress * (1f - progress) // peaks at 1.0 when progress == 0.5
    val blurPxInt = (with(density) { maxBlurDp.toPx() } * bell).roundToInt().coerceAtLeast(1)
    val effect = remember(blurPxInt) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            runCatching {
                val blur = AndroidRenderEffect.createBlurEffect(
                    blurPxInt.toFloat(),
                    blurPxInt.toFloat(),
                    Shader.TileMode.CLAMP,
                )
                val alphaThresh = ColorMatrix(
                    floatArrayOf(
                        1f, 0f, 0f, 0f, 0f,
                        0f, 1f, 0f, 0f, 0f,
                        0f, 0f, 1f, 0f, 0f,
                        0f, 0f, 0f, GOOEY_ALPHA_SLOPE, GOOEY_ALPHA_OFFSET,
                    ),
                )
                val threshEffect = AndroidRenderEffect.createColorFilterEffect(ColorMatrixColorFilter(alphaThresh))
                AndroidRenderEffect.createChainEffect(threshEffect, blur).asComposeRenderEffect()
            }.onFailure {
                GlassPerformanceGuard.disarmShaders()
            }.getOrNull()
        } else {
            null
        }
    }

    if (effect == null) {
        this
    } else {
        this.graphicsLayer {
            compositingStrategy = CompositingStrategy.Offscreen
            renderEffect = effect
        }
    }
}
