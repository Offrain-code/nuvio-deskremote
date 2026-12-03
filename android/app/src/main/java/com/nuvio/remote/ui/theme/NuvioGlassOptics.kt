package com.nuvio.remote.ui.theme

import android.content.Context
import android.os.Build
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Stable
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.RenderEffect
import androidx.compose.ui.graphics.Shadow
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.layer.GraphicsLayer
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import kotlin.math.min

private const val SCRIM_FOR_LIGHT_BACKDROP_ALPHA = 0.35f
private const val SCRIM_FOR_DARK_CLEAR_ALPHA = 0.18f
private const val CLEAR_DARK_RESTING_TOP_ALPHA = 0.22f
private const val CLEAR_DARK_RESTING_BOTTOM_ALPHA = 0.26f
private const val CLEAR_DARK_ACTIVE_TOP_ALPHA = 0.34f
private const val CLEAR_DARK_ACTIVE_BOTTOM_ALPHA = 0.38f
private const val CLEAR_LIGHT_RESTING_TOP_ALPHA = 0.10f
private const val CLEAR_LIGHT_RESTING_BOTTOM_ALPHA = 0.13f
private const val CLEAR_LEGACY_RESTING_TOP_ALPHA = 0.44f
private const val CLEAR_LEGACY_RESTING_BOTTOM_ALPHA = 0.48f
private const val CLEAR_LEGACY_RESTING_LIGHT_TOP_ALPHA = 0.56f
private const val CLEAR_LEGACY_RESTING_LIGHT_BOTTOM_ALPHA = 0.60f
private const val CLEAR_LEGACY_ACTIVE_TOP_ALPHA = 0.66f
private const val CLEAR_LEGACY_ACTIVE_BOTTOM_ALPHA = 0.70f
private const val CLEAR_LEGACY_ACTIVE_LIGHT_TOP_ALPHA = 0.76f
private const val CLEAR_LEGACY_ACTIVE_LIGHT_BOTTOM_ALPHA = 0.80f

val ClearContentShadow = Shadow(
    color = Color(0x94000000),
    offset = Offset(0f, 1.5f),
    blurRadius = 4f,
)

@Stable
data class ClearSurfaceAlphas(
    val topAlpha: Float,
    val bottomAlpha: Float,
    val extraScrimAlpha: Float,
    val rimTopAlpha: Float,
    val rimBaseAlpha: Float,
    val specularAlpha: Float,
) {
    val effectiveBottomAlpha: Float
        get() = 1f - (1f - bottomAlpha) * (1f - extraScrimAlpha)

    fun interpolateTo(target: ClearSurfaceAlphas, weight: Float): ClearSurfaceAlphas {
        val t = weight.coerceIn(0f, 1f)
        return ClearSurfaceAlphas(
            topAlpha = topAlpha + (target.topAlpha - topAlpha) * t,
            bottomAlpha = bottomAlpha + (target.bottomAlpha - bottomAlpha) * t,
            extraScrimAlpha = extraScrimAlpha + (target.extraScrimAlpha - extraScrimAlpha) * t,
            rimTopAlpha = rimTopAlpha + (target.rimTopAlpha - rimTopAlpha) * t,
            rimBaseAlpha = rimBaseAlpha + (target.rimBaseAlpha - rimBaseAlpha) * t,
            specularAlpha = specularAlpha + (target.specularAlpha - specularAlpha) * t,
        )
    }
}

/** Computes whether a 35% dark scrim is required under CLEAR controls over bright content. */
fun computeClearScrimAlpha(isBackdropLight: Boolean, surfaceAlpha: Float = 1f): Float {
    val base = if (isBackdropLight) SCRIM_FOR_LIGHT_BACKDROP_ALPHA else SCRIM_FOR_DARK_CLEAR_ALPHA
    return (base * surfaceAlpha).coerceIn(0f, 1f)
}

internal fun resolveGlassTier(context: Context): GlassApiTier =
    if (GlassPerformanceGuard.isLowRam(context)) GlassApiTier.LEGACY_PRE_31 else resolveGlassApiTier()

internal fun resolveGlassBlurDp(isSheet: Boolean, isButton: Boolean): Float = when {
    isSheet -> 24f
    isButton -> 10f
    else -> 14f
}

internal fun resolveGlassBevelDp(isSheet: Boolean, isButton: Boolean): Float = when {
    isSheet -> 12f
    isButton -> 14f
    else -> 18f
}

/**
 * Extracts the exact scaled corner radius in pixels from [shape]'s real [Outline] (DESIGN-SPEC §5.18.9).
 * Prevents rectangular / rounded-block surfaces from collapsing into an inscribed circle in AGSL.
 */
internal fun resolveScaledCornerRadiusPx(
    shape: Shape,
    boundsSize: IntSize,
    layoutDirection: LayoutDirection,
    density: Density,
    resScale: Float,
): Float {
    if (boundsSize.width <= 0 || boundsSize.height <= 0) return 0f
    val size = Size(boundsSize.width.toFloat(), boundsSize.height.toFloat())
    return when (val outline = shape.createOutline(size, layoutDirection, density)) {
        is Outline.Rounded -> outline.roundRect.topLeftCornerRadius.x * resScale
        is Outline.Rectangle -> 0f
        is Outline.Generic -> {
            if (shape == CircleShape) {
                min(boundsSize.width * resScale, boundsSize.height * resScale) * 0.5f
            } else {
                0f
            }
        }
    }
}

internal fun resolveGlassRefractiveIndex(isSheet: Boolean, isButton: Boolean): Float = when {
    isButton -> 1.14f
    isSheet -> 1.10f
    else -> 1.12f
}

internal fun resolveGlassChromaticAberration(isSheet: Boolean, isButton: Boolean): Float = when {
    isSheet -> 0.20f
    isButton -> 0.28f
    else -> 0.32f
}

internal fun canUseLiquidLens(tier: GlassApiTier, hasBackdrop: Boolean): Boolean {
    if (!hasBackdrop) return false
    if (tier != GlassApiTier.LENS_33_PLUS) return false
    return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
}

@Suppress("LongParameterList")
internal fun DrawScope.drawNuvioGlassLayer(
    scheme: NuvioColorScheme,
    backdrop: NuvioGlassBackdropState?,
    underlayLayer: GraphicsLayer?,
    renderEffect: RenderEffect?,
    tier: GlassApiTier,
    boundsSize: IntSize,
    scaledSize: IntSize,
    resScale: Float,
    globalPosition: Offset,
    clipPath: Path,
    outline: Outline,
    variant: GlassVariant,
    elevated: Boolean,
    pressed: Boolean,
    accentTint: Color,
    isBackdropLight: Boolean,
    surfaceAlpha: Float,
    restingWeight: Float,
) {
    resolveLiveBackdrop(backdrop, tier, boundsSize)?.let { liveBackdrop ->
        underlayLayer?.let { layer ->
            val relX = liveBackdrop.rootOrigin.x - globalPosition.x
            val relY = liveBackdrop.rootOrigin.y - globalPosition.y
            layer.clip = true
            layer.renderEffect = renderEffect
            layer.record(size = scaledSize) {
                scale(scaleX = resScale, scaleY = resScale, pivot = Offset.Zero) {
                    translate(left = relX, top = relY) { drawLayer(liveBackdrop.layer) }
                }
            }
            clipPath(clipPath) {
                scale(scaleX = 1f / resScale, scaleY = 1f / resScale, pivot = Offset.Zero) {
                    drawLayer(layer)
                }
            }
        }
    }
    val alphaScale = surfaceAlpha.coerceIn(0.2f, 1f)
    val useStructuredFallback =
        tier == GlassApiTier.LEGACY_PRE_31 || (variant != GlassVariant.CLEAR && backdrop == null)
    val clearAlphas = if (variant == GlassVariant.CLEAR) {
        val active = resolveClearSurfaceAlphas(tier, isBackdropLight, resting = false, alphaScale)
        val rest = resolveClearSurfaceAlphas(tier, isBackdropLight, resting = true, alphaScale)
        active.interpolateTo(rest, restingWeight)
    } else {
        null
    }
    val config = GlassSurfaceDrawConfig(
        variant,
        useStructuredFallback,
        elevated,
        pressed,
        accentTint,
        alphaScale,
        clearAlphas,
    )
    drawGlassSurfaceLayers(scheme = scheme, config = config, outline = outline)
}

private fun resolveLiveBackdrop(
    backdrop: NuvioGlassBackdropState?,
    tier: GlassApiTier,
    boundsSize: IntSize,
): NuvioGlassBackdropState? {
    if (backdrop == null || tier == GlassApiTier.LEGACY_PRE_31) return null
    if (boundsSize.width <= 1 || boundsSize.height <= 1) return null
    return backdrop.takeIf { it.layer.size.width > 0 && it.layer.size.height > 0 }
}

internal fun outlineToPath(outline: Outline): Path = when (outline) {
    is Outline.Rectangle -> Path().apply { addRect(outline.rect) }
    is Outline.Rounded -> Path().apply { addRoundRect(outline.roundRect) }
    is Outline.Generic -> outline.path
}

fun resolveClearSurfaceAlphas(
    tier: GlassApiTier,
    isBackdropLight: Boolean,
    resting: Boolean,
    surfaceAlpha: Float = 1f,
): ClearSurfaceAlphas {
    val scale = surfaceAlpha.coerceIn(0.2f, 1f)
    val base = when {
        tier == GlassApiTier.LEGACY_PRE_31 && resting && isBackdropLight -> ClearSurfaceAlphas(
            topAlpha = CLEAR_LEGACY_RESTING_LIGHT_TOP_ALPHA,
            bottomAlpha = CLEAR_LEGACY_RESTING_LIGHT_BOTTOM_ALPHA,
            extraScrimAlpha = 0f,
            rimTopAlpha = 0.28f,
            rimBaseAlpha = 0.18f,
            specularAlpha = 0.10f,
        )
        tier == GlassApiTier.LEGACY_PRE_31 && resting -> ClearSurfaceAlphas(
            topAlpha = CLEAR_LEGACY_RESTING_TOP_ALPHA,
            bottomAlpha = CLEAR_LEGACY_RESTING_BOTTOM_ALPHA,
            extraScrimAlpha = 0f,
            rimTopAlpha = 0.28f,
            rimBaseAlpha = 0.18f,
            specularAlpha = 0.10f,
        )
        tier == GlassApiTier.LEGACY_PRE_31 && isBackdropLight -> ClearSurfaceAlphas(
            topAlpha = CLEAR_LEGACY_ACTIVE_LIGHT_TOP_ALPHA,
            bottomAlpha = CLEAR_LEGACY_ACTIVE_LIGHT_BOTTOM_ALPHA,
            extraScrimAlpha = 0f,
            rimTopAlpha = 0.34f,
            rimBaseAlpha = 0.22f,
            specularAlpha = 0.14f,
        )
        tier == GlassApiTier.LEGACY_PRE_31 -> ClearSurfaceAlphas(
            topAlpha = CLEAR_LEGACY_ACTIVE_TOP_ALPHA,
            bottomAlpha = CLEAR_LEGACY_ACTIVE_BOTTOM_ALPHA,
            extraScrimAlpha = 0f,
            rimTopAlpha = 0.34f,
            rimBaseAlpha = 0.22f,
            specularAlpha = 0.14f,
        )
        resting && isBackdropLight -> ClearSurfaceAlphas(
            topAlpha = CLEAR_LIGHT_RESTING_TOP_ALPHA,
            bottomAlpha = CLEAR_LIGHT_RESTING_BOTTOM_ALPHA,
            extraScrimAlpha = computeClearScrimAlpha(isBackdropLight = true, surfaceAlpha = 1f),
            rimTopAlpha = 0.26f,
            rimBaseAlpha = 0.18f,
            specularAlpha = 0.09f,
        )
        resting -> ClearSurfaceAlphas(
            topAlpha = CLEAR_DARK_RESTING_TOP_ALPHA,
            bottomAlpha = CLEAR_DARK_RESTING_BOTTOM_ALPHA,
            extraScrimAlpha = 0f,
            rimTopAlpha = 0.26f,
            rimBaseAlpha = 0.18f,
            specularAlpha = 0.09f,
        )
        isBackdropLight -> ClearSurfaceAlphas(
            topAlpha = CLEAR_DARK_ACTIVE_TOP_ALPHA,
            bottomAlpha = CLEAR_DARK_ACTIVE_BOTTOM_ALPHA,
            extraScrimAlpha = computeClearScrimAlpha(isBackdropLight = true, surfaceAlpha = 1f),
            rimTopAlpha = 0.34f,
            rimBaseAlpha = 0.22f,
            specularAlpha = 0.14f,
        )
        else -> ClearSurfaceAlphas(
            topAlpha = CLEAR_DARK_ACTIVE_TOP_ALPHA,
            bottomAlpha = CLEAR_DARK_ACTIVE_BOTTOM_ALPHA,
            extraScrimAlpha = 0f,
            rimTopAlpha = 0.34f,
            rimBaseAlpha = 0.22f,
            specularAlpha = 0.14f,
        )
    }
    return ClearSurfaceAlphas(
        topAlpha = base.topAlpha * scale,
        bottomAlpha = base.bottomAlpha * scale,
        extraScrimAlpha = base.extraScrimAlpha * scale,
        rimTopAlpha = base.rimTopAlpha * scale,
        rimBaseAlpha = base.rimBaseAlpha * scale,
        specularAlpha = base.specularAlpha * scale,
    )
}

private data class GlassSurfaceDrawConfig(
    val variant: GlassVariant,
    val useStructuredFallback: Boolean,
    val elevated: Boolean,
    val pressed: Boolean,
    val accentTint: Color,
    val alphaScale: Float,
    val clearAlphas: ClearSurfaceAlphas?,
)

private fun DrawScope.drawGlassSurfaceLayers(
    scheme: NuvioColorScheme,
    config: GlassSurfaceDrawConfig,
    outline: Outline,
) {
    val path = outlineToPath(outline)
    val baseColors = resolveGlassBaseColors(scheme, config)
    drawPath(path = path, brush = Brush.verticalGradient(baseColors))
    drawGlassOverlays(path, scheme, config)
    drawGlassSpecularAndRim(path, scheme, config)
}

private fun resolveGlassBaseColors(scheme: NuvioColorScheme, config: GlassSurfaceDrawConfig): List<Color> = when {
    config.variant == GlassVariant.CLEAR -> {
        val clear = config.clearAlphas ?: ClearSurfaceAlphas(
            topAlpha = CLEAR_DARK_ACTIVE_TOP_ALPHA * config.alphaScale,
            bottomAlpha = CLEAR_DARK_ACTIVE_BOTTOM_ALPHA * config.alphaScale,
            extraScrimAlpha = 0f,
            rimTopAlpha = 0.34f * config.alphaScale,
            rimBaseAlpha = 0.22f * config.alphaScale,
            specularAlpha = 0.14f * config.alphaScale,
        )
        listOf(
            Color(0xFF141822).copy(alpha = clear.topAlpha),
            Color(0xFF0A0D12).copy(alpha = clear.bottomAlpha),
        )
    }
    config.useStructuredFallback -> listOf(
        scheme.glassFallbackTop.copy(alpha = scheme.glassFallbackTop.alpha * config.alphaScale),
        scheme.glassFallbackBottom.copy(alpha = scheme.glassFallbackBottom.alpha * config.alphaScale),
    )
    config.elevated -> listOf(
        scheme.glassRegularElevatedTop.copy(alpha = scheme.glassRegularElevatedTop.alpha * config.alphaScale),
        scheme.glassRegularElevatedBottom.copy(alpha = scheme.glassRegularElevatedBottom.alpha * config.alphaScale),
    )
    else -> listOf(
        scheme.glassRegularTop.copy(alpha = scheme.glassRegularTop.alpha * config.alphaScale),
        scheme.glassRegularBottom.copy(alpha = scheme.glassRegularBottom.alpha * config.alphaScale),
    )
}

private fun DrawScope.drawGlassOverlays(path: Path, scheme: NuvioColorScheme, config: GlassSurfaceDrawConfig) {
    val extraScrim = config.clearAlphas?.extraScrimAlpha ?: 0f
    if (config.variant == GlassVariant.CLEAR && extraScrim > 0f) {
        drawPath(path = path, color = Color.Black.copy(alpha = extraScrim))
    }
    if (config.pressed) {
        val pressColor = if (scheme.isDark || config.variant == GlassVariant.CLEAR) Color.White else Color.Black
        drawPath(path = path, color = pressColor.copy(alpha = 0.08f * config.alphaScale))
    }
    if (config.accentTint != Color.Unspecified) {
        drawPath(
            path = path,
            brush = Brush.linearGradient(
                colors = listOf(config.accentTint.copy(alpha = 0.14f * config.alphaScale), Color.Transparent),
                start = Offset.Zero,
                end = Offset(size.width * 0.7f, size.height * 0.7f),
            ),
        )
    }
}

private fun DrawScope.drawGlassSpecularAndRim(path: Path, scheme: NuvioColorScheme, config: GlassSurfaceDrawConfig) {
    val clear = config.clearAlphas
    val specularTop = if (config.variant == GlassVariant.CLEAR) {
        Color.White.copy(alpha = clear?.specularAlpha ?: (0.14f * config.alphaScale))
    } else {
        scheme.glassSpecularTop.copy(alpha = scheme.glassSpecularTop.alpha * config.alphaScale)
    }
    val specularMid = if (config.variant == GlassVariant.CLEAR) {
        Color.White.copy(alpha = (clear?.specularAlpha ?: (0.14f * config.alphaScale)) * 0.25f)
    } else {
        scheme.glassSpecularMid.copy(alpha = scheme.glassSpecularMid.alpha * config.alphaScale)
    }
    drawPath(
        path = path,
        brush = Brush.linearGradient(
            colors = listOf(specularTop, specularMid, Color.Transparent),
            start = Offset.Zero,
            end = Offset(size.width * 0.85f, size.height * 0.85f),
        ),
    )

    val rimTop = if (config.variant == GlassVariant.CLEAR) {
        Color.White.copy(alpha = clear?.rimTopAlpha ?: (0.34f * config.alphaScale))
    } else {
        scheme.glassRim.copy(alpha = scheme.glassRim.alpha * config.alphaScale)
    }
    val rimBase = if (config.variant == GlassVariant.CLEAR) {
        Color.White.copy(alpha = clear?.rimBaseAlpha ?: (0.20f * config.alphaScale))
    } else {
        scheme.glassBorder.copy(alpha = scheme.glassBorder.alpha * config.alphaScale)
    }
    val rimAccent = if (config.accentTint != Color.Unspecified) {
        config.accentTint.copy(alpha = 0.32f * config.alphaScale)
    } else {
        rimBase
    }
    drawPath(
        path = path,
        brush = Brush.linearGradient(
            colors = listOf(rimTop, rimBase, rimAccent),
            start = Offset.Zero,
            end = Offset(size.width, size.height),
        ),
        style = Stroke(width = 1.dp.toPx()),
    )
}
