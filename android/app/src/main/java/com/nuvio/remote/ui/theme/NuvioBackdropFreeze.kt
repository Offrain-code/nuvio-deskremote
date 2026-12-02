package com.nuvio.remote.ui.theme

import android.app.ActivityManager
import android.content.Context
import android.os.Build
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBars
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.remember
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.input.nestedscroll.NestedScrollConnection
import androidx.compose.ui.input.nestedscroll.NestedScrollSource
import androidx.compose.ui.input.nestedscroll.nestedScroll
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp

private const val ROUTE_FREEZE_NANOS = 330_000_000L
private const val SCROLL_HOLD_NANOS = 280_000_000L
private const val MIN_SHEET_SCALE = 0.32f
private const val BUTTON_SCALE = 0.40f
private const val SCALE_RAMP_MAX_BLUR_DP = 10f

/**
 * Lock-free transition & scroll freeze gate read in DrawScope without touching SnapshotState,
 * preventing Compose invalidation feedback loops during 60-120fps route transitions and scrolling.
 */
@Stable
class BackdropTransitionFreeze {
    @Volatile
    private var freezeUntilNanos: Long = 0L

    fun freezeForTransition(nowNanos: Long = System.nanoTime()) {
        val target = nowNanos + ROUTE_FREEZE_NANOS
        if (target > freezeUntilNanos) freezeUntilNanos = target
    }

    fun holdForScroll(nowNanos: Long = System.nanoTime()) {
        val target = nowNanos + SCROLL_HOLD_NANOS
        if (target > freezeUntilNanos) freezeUntilNanos = target
    }

    fun isFrozen(nowNanos: Long = System.nanoTime()): Boolean = nowNanos < freezeUntilNanos
}

val LocalBackdropFreeze = staticCompositionLocalOf<BackdropTransitionFreeze?> { null }

@Composable
fun rememberBackdropTransitionFreeze(): BackdropTransitionFreeze = remember { BackdropTransitionFreeze() }

/**
 * Computes optimal offscreen backdrop resolution scale to cut up to 84% of RenderEffect pixel work:
 * - Pressed LiquidDockLens (blur -> 0dp): 1.0f for crisp optical magnification;
 * - Compact buttons / satellites / chips: 0.40f;
 * - Bars & sheets: ramps smoothly from 1.0f down to 0.32f as blurRadiusDp increases to 10dp.
 */
fun glassResolutionScale(blurRadiusDp: Float, isButton: Boolean = false, isLensPressed: Boolean = false): Float = when {
    isLensPressed -> 1f
    isButton -> BUTTON_SCALE
    blurRadiusDp <= 0.5f -> 1f
    else -> {
        val t = (blurRadiusDp / SCALE_RAMP_MAX_BLUR_DP).coerceIn(0f, 1f)
        (1f - (1f - MIN_SHEET_SCALE) * t).coerceIn(MIN_SHEET_SCALE, 1f)
    }
}

/**
 * Session-scoped hardware safety guard: detects low-RAM devices and permanently disarms
 * AGSL RuntimeShader / RenderEffect if a GPU driver (e.g. Mali/PowerVR) throws at runtime.
 */
object GlassPerformanceGuard {
    @Volatile
    var shaderDisarmedForSession: Boolean = false
        private set

    fun disarmShaders() {
        shaderDisarmedForSession = true
    }

    internal fun resetForTest() {
        shaderDisarmedForSession = false
    }

    fun isLowRam(context: Context): Boolean = runCatching {
        val am = context.getSystemService(Context.ACTIVITY_SERVICE) as? ActivityManager
        am?.isLowRamDevice == true
    }.getOrDefault(false)
}

/**
 * Pre-compiles NuvioLiquidShader variants in a 1x1px invisible box on first frame post-composition
 * so the GPU does not stall with JIT shader compilation on the user's first touch.
 */
@Composable
fun GlassShaderWarmUp() {
    val context = LocalContext.current
    val canWarmUp = remember(context) {
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            !GlassPerformanceGuard.shaderDisarmedForSession &&
            !GlassPerformanceGuard.isLowRam(context)
    }
    if (!canWarmUp) return

    LaunchedEffect(Unit) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            NuvioLiquidShader.warmUp()
        }
    }
    Box(
        modifier = Modifier
            .size(1.dp)
            .alpha(0f)
            .drawBehind { /* 1x1 warm-up anchor */ },
    )
}

/**
 * Computes safe `contentPadding` for scrollable tabs so posters, album covers, and cards
 * glide physically behind the floating `NuvioGlassTopBar` and `NuvioGlassDock` without clipping.
 */
@Composable
fun nuvioScrollableContentPadding(
    horizontal: Dp = 16.dp,
    extraTop: Dp = 8.dp,
    extraBottom: Dp = 16.dp,
): PaddingValues {
    val chrome = LocalNuvioChromeInsets.current
    val statusTop = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
    val navBottom = WindowInsets.navigationBars.asPaddingValues().calculateBottomPadding()
    return PaddingValues(
        start = horizontal,
        end = horizontal,
        top = statusTop + chrome.topBarHeight + extraTop,
        bottom = navBottom + chrome.bottomDockHeight + extraBottom,
    )
}

/** Triggers the 280ms scroll hold on [LocalBackdropFreeze] while the user actively scrolls a list. */
fun Modifier.nuvioScrollFreeze(): Modifier = composed {
    val freeze = LocalBackdropFreeze.current ?: return@composed this
    val connection = remember(freeze) {
        object : NestedScrollConnection {
            override fun onPreScroll(available: Offset, source: NestedScrollSource): Offset {
                if (available.y != 0f) freeze.holdForScroll()
                return Offset.Zero
            }
        }
    }
    this.nestedScroll(connection)
}
