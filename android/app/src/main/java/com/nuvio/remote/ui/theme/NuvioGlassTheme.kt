package com.nuvio.remote.ui.theme

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import android.graphics.Bitmap
import android.os.Build
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.core.view.WindowInsetsControllerCompat
import com.nuvio.remote.connection.NuvioScreenState
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.ResolvedLanguage
import kotlin.math.cos
import kotlin.math.roundToInt
import kotlin.math.sin
import android.graphics.Color as AndroidColor

private const val LIGHT_LUMINANCE_THRESHOLD = 0.56f

internal const val WINDOW_BG_DARK: Int = 0xFF090A0D.toInt()
internal const val WINDOW_BG_LIGHT: Int = 0xFFEEF2F7.toInt()

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

/** Locked corner radius scale for Liquid Glass v3.2 / Wave 2 (DESIGN-SPEC §5.21.2). */
object NuvioRadius {
    val xs: Dp = 8.dp
    val sm: Dp = 12.dp
    val md: Dp = 14.dp
    val lg: Dp = 20.dp
    val xl: Dp = 24.dp
    val pill: Dp = 999.dp
    val button: Dp = md
    val card: Dp = lg
}

/** Shared layout margin and button height tokens across all 5 tabs and Top Bars (Wave 2 P2). */
object NuvioLayout {
    val screenHorizontalMargin: Dp = 16.dp
    val chipHeight: Dp = 36.dp
    val topIconButtonSize: Dp = 44.dp
    val minTouchTarget: Dp = 48.dp
    val primaryCtaHeight: Dp = 52.dp
}

/** Safe chrome insets reserved for floating top bar and bottom dock over live page backdrop. */
@Immutable
data class NuvioChromeInsets(
    val topBarHeight: Dp = 0.dp,
    val bottomDockHeight: Dp = 0.dp,
)

val LocalNuvioChromeInsets = staticCompositionLocalOf { NuvioChromeInsets() }

/** User-selectable appearance mode override (System / Dark / Light). */
enum class AppThemeMode(val wire: String) {
    SYSTEM("system"),
    DARK("dark"),
    LIGHT("light"),
    ;

    companion object {
        fun fromWire(value: String?): AppThemeMode = entries.find { it.wire == value } ?: SYSTEM
    }
}

/** Official Liquid Glass surface variants. */
enum class GlassVariant {
    REGULAR,
    CLEAR,
}

/** Real optical rendering tier supported by the device Android API level. */
enum class GlassApiTier {
    LEGACY_PRE_31,
    BLUR_31_32,
    LENS_33_PLUS,
}

/** Resolves the optical rendering tier safely supported for [sdkInt]. */
fun resolveGlassApiTier(sdkInt: Int = Build.VERSION.SDK_INT): GlassApiTier = when {
    sdkInt >= Build.VERSION_CODES.TIRAMISU -> GlassApiTier.LENS_33_PLUS
    sdkInt >= Build.VERSION_CODES.S -> GlassApiTier.BLUR_31_32
    else -> GlassApiTier.LEGACY_PRE_31
}

/** Estimates average relative luminance in the bottom band of a captured frame. */
fun isBottomFrameRegionLight(bitmap: Bitmap?): Boolean {
    if (bitmap == null || bitmap.isRecycled) return false
    if (bitmap.width <= 0 || bitmap.height <= 0) return false
    val w = bitmap.width
    val h = bitmap.height
    val startY = (h * 0.80f).toInt().coerceIn(0, h - 1)
    val stepX = (w / 10).coerceAtLeast(1)
    val stepY = ((h - startY) / 4).coerceAtLeast(1)
    var sum = 0f
    var count = 0
    var y = startY
    while (y < h) {
        var x = 0
        while (x < w) {
            val px = bitmap.getPixel(x, y)
            val luma = (
                0.2126f * AndroidColor.red(px) +
                    0.7152f * AndroidColor.green(px) +
                    0.0722f * AndroidColor.blue(px)
                ) / 255f
            sum += luma
            count++
            x += stepX
        }
        y += stepY
    }
    return count > 0 && (sum / count) >= LIGHT_LUMINANCE_THRESHOLD
}

/** Decides whether CLEAR controls need the 35% scrim (including live WebRTC streams). */
fun resolveClearBackdropLight(
    hasFallbackBitmap: Boolean,
    fallbackBitmapLight: Boolean,
    streamStatus: String,
    rtcSampledLight: Boolean?,
): Boolean = when {
    hasFallbackBitmap -> fallbackBitmapLight
    streamStatus == "live" -> rtcSampledLight ?: true
    else -> false
}

@Stable
class NuvioGlassBackdropState(
    val layer: GraphicsLayer,
) {
    var rootOrigin by mutableStateOf(Offset.Zero)
}

val LocalGlassBackdrop = staticCompositionLocalOf<NuvioGlassBackdropState?> { null }

@Composable
fun rememberGlassBackdropState(): NuvioGlassBackdropState {
    val graphicsLayer = rememberGraphicsLayer()
    return remember(graphicsLayer) { NuvioGlassBackdropState(graphicsLayer) }
}

/**
 * Single centralized Liquid Glass theme (zero Material 3).
 * Provides light/dark + organic palette tokens, reduced-motion state, display language, and shared backdrop layer.
 */
@Composable
fun NuvioGlassTheme(
    hapticsEnabled: Boolean = true,
    darkTheme: Boolean = isSystemInDarkTheme(),
    colorTheme: AppColorTheme = AppColorTheme.OBSIDIAN,
    backdropState: NuvioGlassBackdropState? = null,
    resolvedLanguage: ResolvedLanguage = ResolvedLanguage.EN,
    content: @Composable () -> Unit,
) {
    val reducedMotion = rememberSystemReducedMotion()
    val targetScheme = resolveNuvioColorScheme(colorTheme = colorTheme, isDark = darkTheme)
    val animatedScheme = animateNuvioColorSchemeAsState(target = targetScheme, reducedMotion = reducedMotion)
    val freeze = rememberBackdropTransitionFreeze()
    val view = LocalView.current

    if (!view.isInEditMode) {
        val navBarArgb = animatedScheme.canvasBackground.toArgb()
        SideEffect {
            val window = view.context.findActivity()?.window ?: return@SideEffect
            WindowInsetsControllerCompat(window, view).apply {
                isAppearanceLightStatusBars = !darkTheme
                isAppearanceLightNavigationBars = !darkTheme
            }
            window.decorView.setBackgroundColor(navBarArgb)
            @Suppress("DEPRECATION")
            window.navigationBarColor = navBarArgb
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                window.isNavigationBarContrastEnforced = false
            }
        }
    }

    CompositionLocalProvider(
        LocalNuvioColors provides animatedScheme,
        LocalNuvioIsDark provides darkTheme,
        LocalNuvioColorTheme provides colorTheme,
        LocalHapticsEnabled provides hapticsEnabled,
        LocalReducedMotion provides reducedMotion,
        LocalGlassBackdrop provides backdropState,
        LocalBackdropFreeze provides freeze,
        LocalAppLanguage provides resolvedLanguage,
    ) {
        GlassShaderWarmUp()
        content()
    }
}

/**
 * Records the live page (ambient stage + route content) into [backdropState] so floating Liquid Glass
 * chrome refracts real posters, cards, and media underneath while honoring [BackdropTransitionFreeze].
 */
fun Modifier.recordNuvioBackdrop(
    backdropState: NuvioGlassBackdropState,
    freeze: BackdropTransitionFreeze? = null,
): Modifier = this
    .onGloballyPositioned { coords ->
        backdropState.rootOrigin = coords.positionInRoot()
    }
    .drawWithContent {
        val w = size.width.roundToInt().coerceAtLeast(1)
        val h = size.height.roundToInt().coerceAtLeast(1)
        val hasSnapshot = backdropState.layer.size.width > 0 && backdropState.layer.size.height > 0
        if (!hasSnapshot || freeze?.isFrozen() != true) {
            backdropState.layer.record(size = IntSize(w, h)) {
                this@drawWithContent.drawContent()
            }
        }
        drawLayer(backdropState.layer)
    }

/**
 * Ambient backdrop stage drawing the chromatic silk backdrop underneath the page.
 * When wrapped in [recordNuvioBackdrop], both the stage and route content are captured live.
 */
@Composable
fun NuvioAmbientBackdropStage(
    backdropState: NuvioGlassBackdropState,
    activeContext: NuvioScreenState,
    modifier: Modifier = Modifier,
    enableAmbientDrift: Boolean = true,
    recordStageOnly: Boolean = true,
    content: @Composable BoxScope.() -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val accent = accentForScreen(activeContext)
    val reducedMotion = LocalReducedMotion.current
    val isResumed = rememberIsLifecycleResumed()
    val shouldDrift = enableAmbientDrift && !reducedMotion && isResumed
    val driftPhase = rememberSilkAmbientPhase(active = shouldDrift)

    Box(
        modifier = modifier.then(
            if (recordStageOnly) {
                Modifier.onGloballyPositioned { coords ->
                    backdropState.rootOrigin = coords.positionInRoot()
                }
            } else {
                Modifier
            },
        ),
    ) {
        Box(
            modifier = Modifier
                .fillMaxSize()
                .drawAmbientBackdropLayer(
                    backdropState = backdropState,
                    scheme = scheme,
                    accent = accent,
                    recordStageOnly = recordStageOnly,
                    driftPhaseProvider = { driftPhase },
                ),
        )
        content()
    }
}

private const val SILK_DRIFT_AMPLITUDE = 0.06f

private fun Modifier.drawAmbientBackdropLayer(
    backdropState: NuvioGlassBackdropState,
    scheme: NuvioColorScheme,
    accent: StateAccent,
    recordStageOnly: Boolean,
    driftPhaseProvider: () -> Float,
): Modifier = drawWithCache {
    val baseGradient = Brush.verticalGradient(
        colors = listOf(
            scheme.canvasGradientTop,
            scheme.canvasBackground,
            scheme.canvasGradientBottom,
        ),
    )
    val bottomGlowColor = if (accent.surfaceTint.alpha > 0.01f) {
        accent.primary.copy(alpha = if (scheme.isDark) 0.10f else 0.12f)
    } else {
        scheme.ambientGlowTertiary
    }
    val topRadius = size.maxDimension * 0.58f
    val bottomRadius = size.maxDimension * 0.50f
    val topColor1 = scheme.ambientGlowPrimary
    val topColor2 = scheme.ambientGlowSecondary.copy(alpha = scheme.ambientGlowSecondary.alpha * 0.65f)
    val topColor3 = scheme.ambientGlowSecondary.copy(alpha = scheme.ambientGlowSecondary.alpha * 0.14f)
    val bottomMid = bottomGlowColor.copy(alpha = bottomGlowColor.alpha * 0.30f)

    onDrawWithContent {
        val phase = driftPhaseProvider()
        val dx = sin(phase) * SILK_DRIFT_AMPLITUDE
        val dy = cos(phase) * (SILK_DRIFT_AMPLITUDE * 0.65f)
        val topGlow = Brush.radialGradient(
            0.0f to topColor1,
            0.46f to topColor2,
            0.82f to topColor3,
            1.0f to Color.Transparent,
            center = Offset(size.width * (0.50f + dx), size.height * (0.36f + dy)),
            radius = topRadius,
        )
        val bottomGlow = Brush.radialGradient(
            0.0f to bottomGlowColor,
            0.50f to bottomMid,
            1.0f to Color.Transparent,
            center = Offset(size.width * (0.50f - dx), size.height * (0.80f - dy)),
            radius = bottomRadius,
        )
        if (recordStageOnly) {
            backdropState.layer.record(
                size = IntSize(size.width.toInt().coerceAtLeast(1), size.height.toInt().coerceAtLeast(1)),
            ) {
                drawRect(brush = baseGradient)
                drawRect(brush = topGlow)
                drawRect(brush = bottomGlow)
            }
            drawLayer(backdropState.layer)
        } else {
            drawRect(brush = baseGradient)
            drawRect(brush = topGlow)
            drawRect(brush = bottomGlow)
        }
    }
}

/** Optional tactile/optical behavior for a [nuvioGlass] surface. */
@Immutable
data class NuvioGlassInteractionSpec(
    val sheet: Boolean? = null,
    val isButton: Boolean = false,
    val pressState: NuvioGlassPressState? = null,
    val blendShapeId: String? = null,
)

/**
 * Single centralized Liquid Glass v3 modifier (zero Material 3):
 * - API 33+: dual-layer frost + 3D AGSL bevel refraction, chromatic dispersion,
 *   Fresnel and TouchRimGlint;
 * - API 31-32: live page backdrop + dual-layer frost + saturation without AGSL lens;
 * - API 26-30: high-contrast translucent fallback surface (no live blur).
 */
@Suppress("LongMethod")
fun Modifier.nuvioGlass(
    shape: Shape = RoundedCornerShape(20.dp),
    variant: GlassVariant = GlassVariant.REGULAR,
    elevated: Boolean = false,
    pressed: Boolean = false,
    accentTint: Color = Color.Unspecified,
    isBackdropLight: Boolean = false,
    surfaceAlpha: Float = 1f,
    captureStageBackdrop: Boolean = variant != GlassVariant.CLEAR,
    resting: Boolean = false,
    interaction: NuvioGlassInteractionSpec = NuvioGlassInteractionSpec(),
): Modifier = composed {
    val isSheet = interaction.sheet ?: elevated
    val isButton = interaction.isButton
    val pressState = interaction.pressState
    val blendShapeId = interaction.blendShapeId
    val context = LocalContext.current
    val scheme = LocalNuvioColors.current
    val density = LocalDensity.current
    val layoutDirection = androidx.compose.ui.platform.LocalLayoutDirection.current
    val backdrop = rememberGlassBackdrop(captureStageBackdrop, variant)
    val tier = remember(context) { resolveGlassTier(context) }
    val underlayLayer = if (canCaptureUnderlay(backdrop, tier)) rememberGraphicsLayer() else null
    val reducedMotion = LocalReducedMotion.current
    val restingWeight by animateFloatAsState(
        targetValue = if (resting) 1f else 0f,
        animationSpec = tween(durationMillis = if (reducedMotion) 0 else NuvioMotion.EXIT_DURATION_MS),
        label = "glassRestingWeight",
    )
    var globalPosition by remember { mutableStateOf(Offset.Zero) }
    var boundsSize by remember { mutableStateOf(IntSize.Zero) }

    val blurDp = resolveGlassBlurDp(isSheet = isSheet, isButton = isButton)
    val resScale = glassResolutionScale(blurRadiusDp = blurDp, isButton = isButton, isLensPressed = false)
    val scaledSize = IntSize(
        width = (boundsSize.width * resScale).roundToInt().coerceAtLeast(1),
        height = (boundsSize.height * resScale).roundToInt().coerceAtLeast(1),
    )
    val blurRadiusPx = with(density) { (blurDp * resScale).dp.toPx() }
    val bevelPx = with(density) { (resolveGlassBevelDp(isSheet, isButton) * resScale).dp.toPx() }
    val touchRadiusPx = with(density) { (72f * resScale).dp.toPx() }
    val touchPosScaled = pressState.scaledTouchPosition(resScale)
    val touchIntensity = pressState.touchIntensityOrZero()

    val singleShader = remember(tier, backdrop != null) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && canUseLiquidLens(tier, backdrop != null)) {
            NuvioLiquidShader.createSingleShader()
        } else {
            null
        }
    }
    val exactCornerRadiusPx = remember(shape, boundsSize, layoutDirection, density, resScale) {
        resolveScaledCornerRadiusPx(
            shape = shape,
            boundsSize = boundsSize,
            layoutDirection = layoutDirection,
            density = density,
            resScale = resScale,
        )
    }
    val opticalSpec = LiquidOpticalSpec(
        blurRadiusPx = blurRadiusPx,
        refractiveIndex = resolveGlassRefractiveIndex(isSheet, isButton),
        bevelThicknessPx = bevelPx,
        chromaticAberration = resolveGlassChromaticAberration(isSheet, isButton),
        saturation = if (variant == GlassVariant.CLEAR) 1.65f else 1.50f,
        sheet = isSheet,
        isDark = scheme.isDark,
        touchPosition = touchPosScaled,
        touchIntensity = touchIntensity,
        touchRadiusPx = touchRadiusPx,
        cornerRadiusPx = exactCornerRadiusPx,
    )
    val opticalRenderEffect = remember(tier, scaledSize, opticalSpec, singleShader, backdrop != null) {
        backdrop?.let {
            NuvioLiquidShader.buildFrostAndLensEffect(tier, scaledSize, opticalSpec, singleShader)
        }
    }

    this
        .registerInGlassBlendGroup(
            blendShapeId = blendShapeId,
            pressed = pressed,
            pressState = pressState,
        )
        .clip(shape)
        .onGloballyPositioned { coords ->
            globalPosition = coords.positionInRoot()
            boundsSize = coords.size
        }
        .drawWithCache {
            val outline = shape.createOutline(size, layoutDirection, this)
            val clipPath = outlineToPath(outline)
            onDrawBehind {
                drawNuvioGlassLayer(
                    scheme = scheme,
                    backdrop = backdrop,
                    underlayLayer = underlayLayer,
                    renderEffect = opticalRenderEffect,
                    tier = tier,
                    boundsSize = boundsSize,
                    scaledSize = scaledSize,
                    resScale = resScale,
                    globalPosition = globalPosition,
                    clipPath = clipPath,
                    outline = outline,
                    variant = variant,
                    elevated = elevated,
                    pressed = resolveGlassPressed(pressed, pressState),
                    accentTint = accentTint,
                    isBackdropLight = isBackdropLight,
                    surfaceAlpha = surfaceAlpha,
                    restingWeight = restingWeight,
                )
            }
        }
}

@Composable
private fun rememberGlassBackdrop(captureStageBackdrop: Boolean, variant: GlassVariant): NuvioGlassBackdropState? {
    if (!captureStageBackdrop) return null
    if (variant == GlassVariant.CLEAR) return null
    return LocalGlassBackdrop.current
}

private fun canCaptureUnderlay(backdrop: NuvioGlassBackdropState?, tier: GlassApiTier): Boolean {
    if (backdrop == null) return false
    return tier != GlassApiTier.LEGACY_PRE_31
}

private fun NuvioGlassPressState?.scaledTouchPosition(scale: Float): Offset = this?.let {
    Offset(it.touchPosition.x * scale, it.touchPosition.y * scale)
} ?: Offset(-1000f, -1000f)

private fun NuvioGlassPressState?.touchIntensityOrZero(): Float = this?.touchIntensity ?: 0f

private fun resolveGlassPressed(pressed: Boolean, pressState: NuvioGlassPressState?): Boolean =
    pressed || pressState?.isPressed == true
