package com.nuvio.remote.ui.theme

import android.os.Build
import androidx.annotation.VisibleForTesting
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.platform.LocalContext
import kotlin.math.min
import kotlin.math.sqrt

/** Peak polynomial `smin` smoothing radius in pixels at `progress == 0.5f`. */
const val LIQUID_SPLIT_MAX_K_PX = 38f

/** SharedTransitionLayout key linking Remote Navigation Pad and Trackpad Touch Surface. */
const val LATERAL_PAD_SHARED_KEY = "lateral_pad_surface"

/** SharedTransitionLayout key keeping bottom row independent from the pad. */
const val LATERAL_BOTTOM_ROW_KEY = "lateral_bottom_row"

/** Smooth bell curve peaking at `1f` for `progress == 0.5f` and `0f` at endpoints. */
fun liquidSplitBell(progress: Float): Float {
    val p = progress.coerceIn(0f, 1f)
    return 4f * p * (1f - p)
}

/** Continuous alpha envelope (`0..1`) preventing 1-frame pop at bridge entry/exit. */
fun liquidSplitAlphaEnvelope(progress: Float): Float = sqrt(liquidSplitBell(progress).coerceIn(0f, 1f))

/** Dynamic polynomial `smin` radius `k` in pixels (`0..38px`). */
fun liquidSplitSmoothRadiusPx(progress: Float, maxK: Float = LIQUID_SPLIT_MAX_K_PX): Float =
    maxK.coerceAtLeast(0f) * liquidSplitBell(progress)

/** Polynomial smooth-minimum (`smin`) identical to the AGSL shader. */
@VisibleForTesting
internal fun polynomialSmin(a: Float, b: Float, k: Float): Float {
    if (k <= 0.001f) return min(a, b)
    val h = (0.5f + 0.5f * (b - a) / k).coerceIn(0f, 1f)
    return b * (1f - h) + a * h - k * h * (1f - h)
}

/**
 * Guard determining whether the AGSL `RuntimeShader` liquid split bridge may run.
 * Strictly isolated to Android 13+ (API 33+) with animations enabled, healthy GPU,
 * and non-low-RAM hardware.
 */
fun canUseLiquidSplitShader(sdkInt: Int, reducedMotion: Boolean, shaderDisarmed: Boolean, isLowRam: Boolean): Boolean {
    if (sdkInt < Build.VERSION_CODES.TIRAMISU) return false
    if (reducedMotion || shaderDisarmed || isLowRam) return false
    return true
}

/** Computed container-only geometry for the split between pad and scroll rail. */
data class SplitRectGeometry(
    val mainLeft: Float,
    val mainWidth: Float,
    val railLeft: Float,
    val railWidth: Float,
    val railAlpha: Float,
    val bridgeK: Float,
)

/**
 * Computes container geometry for the lateral split between the main pad and the vertical
 * scroll rail, mirroring placement when [leftHanded] is true.
 */
fun computeSplitGeometry(
    totalWidthPx: Float,
    railWidthPx: Float,
    gapPx: Float,
    progress: Float,
    leftHanded: Boolean,
): SplitRectGeometry {
    val p = progress.coerceIn(0f, 1f)
    val safeTotal = totalWidthPx.coerceAtLeast(0f)
    val safeRail = railWidthPx.coerceIn(0f, safeTotal)
    val safeGap = gapPx.coerceAtLeast(0f)
    val reserved = (safeRail + safeGap) * p
    val mainWidth = (safeTotal - reserved).coerceAtLeast(0f)
    val activeRailWidth = safeRail * p

    val (mainLeft, railLeft) = if (leftHanded) {
        val ml = reserved
        ml to 0f
    } else {
        0f to (mainWidth + safeGap * p)
    }

    return SplitRectGeometry(
        mainLeft = mainLeft,
        mainWidth = mainWidth,
        railLeft = railLeft,
        railWidth = activeRailWidth,
        railAlpha = NuvioSemanticMotion.incomingContentAlpha(p, reducedMotion = false),
        bridgeK = liquidSplitSmoothRadiusPx(p),
    )
}

/**
 * Container-only AGSL `smin` liquid bridge drawn behind the splitting pad and scroll rail.
 * Never wraps or distorts text, icons, arrows, or dot grids.
 * No-ops gracefully on API <= 32, low-RAM devices, reduced motion, or disarmed shaders.
 */
@Composable
fun LiquidSplitSdfBridge(
    progress: Float,
    railWidthPx: Float,
    gapPx: Float,
    leftHanded: Boolean,
    cornerRadiusPx: Float,
    modifier: Modifier = Modifier,
) {
    val context = LocalContext.current
    val reducedMotion = LocalReducedMotion.current
    val scheme = LocalNuvioColors.current
    val isLowRam = remember(context) { GlassPerformanceGuard.isLowRam(context) }
    val shaderAllowed = canUseLiquidSplitShader(
        sdkInt = Build.VERSION.SDK_INT,
        reducedMotion = reducedMotion,
        shaderDisarmed = GlassPerformanceGuard.shaderDisarmedForSession,
        isLowRam = isLowRam,
    )
    if (!shaderAllowed || progress <= 0.01f || progress >= 0.99f) return

    val shader = remember {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            NuvioLiquidShader.createSplitSdfShader()
        } else {
            null
        }
    } ?: return

    val bridgeColor = if (scheme.isDark) scheme.contentCellSurface else scheme.trackpadSurfaceTop
    val borderColor = scheme.glassBorder

    Canvas(modifier = modifier) {
        if (size.width <= 2f || size.height <= 2f) return@Canvas
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return@Canvas

        val geom = computeSplitGeometry(
            totalWidthPx = size.width,
            railWidthPx = railWidthPx,
            gapPx = gapPx,
            progress = progress,
            leftHanded = leftHanded,
        )
        runCatching {
            val hh = size.height * 0.5f
            val mainHw = (geom.mainWidth * 0.5f).coerceAtLeast(1f)
            val railHw = (geom.railWidth * 0.5f).coerceAtLeast(1f)
            shader.setFloatUniform("iResolution", size.width, size.height)
            shader.setFloatUniform("uMainRect", geom.mainLeft + mainHw, hh, mainHw, hh)
            shader.setFloatUniform("uRailRect", geom.railLeft + railHw, hh, railHw, hh)
            shader.setFloatUniform("uCornerRadius", cornerRadiusPx)
            shader.setFloatUniform("uBlendK", geom.bridgeK)
            val alphaEnvelope = liquidSplitAlphaEnvelope(progress)
            shader.setFloatUniform(
                "uFillColor",
                bridgeColor.red,
                bridgeColor.green,
                bridgeColor.blue,
                bridgeColor.alpha * alphaEnvelope,
            )
            shader.setFloatUniform(
                "uBorderColor",
                borderColor.red,
                borderColor.green,
                borderColor.blue,
                borderColor.alpha * alphaEnvelope,
            )
            drawRect(brush = ShaderBrush(shader))
        }.onFailure {
            GlassPerformanceGuard.disarmShaders()
        }
    }
}
