package com.nuvio.remote.ui.theme

import android.graphics.RuntimeShader
import android.os.Build
import androidx.annotation.RequiresApi
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.SideEffect
import androidx.compose.runtime.Stable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Modifier
import androidx.compose.ui.composed
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.graphics.drawscope.translate
import androidx.compose.ui.graphics.layer.drawLayer
import androidx.compose.ui.graphics.rememberGraphicsLayer
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlin.math.max
import kotlin.math.min
import android.graphics.RenderEffect as AndroidRenderEffect

private const val MAX_BLEND_SHAPES = 4

@Stable
data class BlendShapeEntry(
    val rect: Rect,
    val cornerRadiusPx: Float,
    val isPressed: Boolean,
    val touchInGroup: Offset,
    val touchIntensity: Float,
)

@Stable
class NuvioGlassBlendGroupState {
    internal val shapes = mutableStateMapOf<String, BlendShapeEntry>()
    var groupOrigin by mutableStateOf(Offset.Zero)
    var groupSize by mutableStateOf(IntSize.Zero)

    fun register(id: String, entry: BlendShapeEntry) {
        shapes[id] = entry
    }

    fun unregister(id: String) {
        shapes.remove(id)
    }

    fun hasActivePress(): Boolean = shapes.values.any { it.isPressed || it.touchIntensity > 0.05f }
}

val LocalGlassBlendGroup = staticCompositionLocalOf<NuvioGlassBlendGroupState?> { null }

/**
 * Computes the shape's current bounding [Rect] in group coordinates, expanding proportionally
 * with [pressState] inflation and drag shift so neighboring silhouettes cross `blendRadius`
 * in `SOURCE_BLEND_GROUP` during press.
 */
internal fun computeBlendShapeRect(
    relOrigin: Offset,
    size: IntSize,
    pressProgress: Float,
    growthPx: Float,
    dragShift: Offset,
    reducedMotion: Boolean,
): Rect {
    val w = size.width.toFloat().coerceAtLeast(0f)
    val h = size.height.toFloat().coerceAtLeast(0f)
    val inactive = reducedMotion || pressProgress <= 0.001f
    val invalidSize = w <= 1f || h <= 1f
    if (inactive || invalidSize) {
        return Rect(relOrigin.x, relOrigin.y, relOrigin.x + w, relOrigin.y + h)
    }
    val targetInflate = computePressInflationScale(w, h, growthPx)
    val scale = 1f + (targetInflate - 1f) * pressProgress
    val scaledW = w * scale
    val scaledH = h * scale
    val cx = relOrigin.x + w * 0.5f + dragShift.x * pressProgress
    val cy = relOrigin.y + h * 0.5f + dragShift.y * pressProgress
    return Rect(
        left = cx - scaledW * 0.5f,
        top = cy - scaledH * 0.5f,
        right = cx + scaledW * 0.5f,
        bottom = cy + scaledH * 0.5f,
    )
}

/**
 * Reactively registers a control inside the enclosing [NuvioGlassBlendGroup] so press inflation,
 * touch position, and active state trigger `smin` fusion even without relayout.
 */
fun Modifier.registerInGlassBlendGroup(
    blendShapeId: String?,
    pressed: Boolean = false,
    pressState: NuvioGlassPressState? = null,
): Modifier = composed {
    val group = LocalGlassBlendGroup.current
    if (group == null || blendShapeId == null) return@composed this

    val density = LocalDensity.current
    val reducedMotion = LocalReducedMotion.current
    var origin by remember { mutableStateOf(Offset.Zero) }
    var boundsSize by remember { mutableStateOf(IntSize.Zero) }
    val growthPx = with(density) { (pressState?.growthDp ?: 14.dp).toPx() }
    val isPressed = pressed || pressState?.isPressed == true
    val pressProgress = pressState?.pressProgress ?: if (pressed) 1f else 0f
    val touchPos = pressState?.touchPosition
    val dragShift = pressState?.dragShift ?: Offset.Zero
    val touchIntensity = pressState?.touchIntensity ?: if (pressed) 1f else 0f

    DisposableEffect(group, blendShapeId) {
        onDispose { group.unregister(blendShapeId) }
    }

    SideEffect {
        if (boundsSize.width > 0 && boundsSize.height > 0) {
            val rel = origin - group.groupOrigin
            val rect = computeBlendShapeRect(
                relOrigin = rel,
                size = boundsSize,
                pressProgress = pressProgress,
                growthPx = growthPx,
                dragShift = dragShift,
                reducedMotion = reducedMotion,
            )
            val touchInGroup = touchPos?.let { rel + it } ?: Offset(-1000f, -1000f)
            group.register(
                blendShapeId,
                BlendShapeEntry(
                    rect = rect,
                    cornerRadiusPx = min(rect.width, rect.height) * 0.5f,
                    isPressed = isPressed,
                    touchInGroup = touchInGroup,
                    touchIntensity = touchIntensity,
                ),
            )
        }
    }

    this.onGloballyPositioned { coords ->
        origin = coords.positionInRoot()
        boundsSize = coords.size
    }
}

/**
 * Smooth-union (`smin`) liquid glass container for 2 to 4 adjacent glass controls (API 33+, DESIGN-SPEC §5.18.5).
 * At rest (`blendRadius <= restingGap`), controls remain crisp and separated. When one inflates on press,
 * the silhouettes fuse seamlessly into a single refracting droplet.
 */
@Composable
fun NuvioGlassBlendGroup(
    modifier: Modifier = Modifier,
    blendRadius: Dp = 14.dp,
    content: @Composable BoxScope.() -> Unit,
) {
    val reducedMotion = LocalReducedMotion.current
    val backdrop = LocalGlassBackdrop.current
    val scheme = LocalNuvioColors.current
    val density = LocalDensity.current
    val groupState = remember { NuvioGlassBlendGroupState() }
    val tier = remember { resolveGlassApiTier() }
    val blendShader = remember(tier) {
        if (tier == GlassApiTier.LENS_33_PLUS && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            NuvioLiquidShader.createBlendGroupShader()
        } else {
            null
        }
    }
    val blendLayer = if (blendShader != null && backdrop != null) rememberGraphicsLayer() else null
    val blendRadiusPx = with(density) { blendRadius.toPx() }
    val thicknessPx = with(density) { 14.dp.toPx() }
    val touchRadiusPx = with(density) { 72.dp.toPx() }

    CompositionLocalProvider(LocalGlassBlendGroup provides groupState) {
        Box(
            modifier = modifier
                .onGloballyPositioned { coords ->
                    groupState.groupOrigin = coords.positionInRoot()
                    groupState.groupSize = coords.size
                }
                .drawBehind {
                    val activeEntries = groupState.shapes.values.take(MAX_BLEND_SHAPES)
                    val activeShader = blendShader
                    val activeLayer = blendLayer
                    val activeBackdrop = backdrop
                    val shouldDrawUnion = canDrawBlendUnion(
                        reducedMotion = reducedMotion,
                        hasShader = activeShader != null,
                        hasLayer = activeLayer != null,
                        backdrop = activeBackdrop,
                        entries = activeEntries,
                        groupState = groupState,
                    )
                    if (!shouldDrawUnion || activeShader == null) return@drawBehind
                    if (activeLayer == null || activeBackdrop == null) return@drawBehind
                    val effect = buildBlendGroupEffect(
                        shader = activeShader,
                        size = groupState.groupSize,
                        entries = activeEntries,
                        blendRadiusPx = blendRadiusPx,
                        thicknessPx = thicknessPx,
                        isDark = scheme.isDark,
                        touchRadiusPx = touchRadiusPx,
                    )
                    if (effect != null) {
                        val relX = activeBackdrop.rootOrigin.x - groupState.groupOrigin.x
                        val relY = activeBackdrop.rootOrigin.y - groupState.groupOrigin.y
                        activeLayer.renderEffect = effect
                        activeLayer.record(size = groupState.groupSize) {
                            translate(left = relX, top = relY) { drawLayer(activeBackdrop.layer) }
                        }
                        drawLayer(activeLayer)
                    }
                },
            content = content,
        )
    }
}

@Suppress("LongParameterList")
private fun canDrawBlendUnion(
    reducedMotion: Boolean,
    hasShader: Boolean,
    hasLayer: Boolean,
    backdrop: NuvioGlassBackdropState?,
    entries: List<BlendShapeEntry>,
    groupState: NuvioGlassBlendGroupState,
): Boolean {
    if (reducedMotion) return false
    if (!hasShader || !hasLayer) return false
    if (backdrop == null) return false
    if (entries.size < 2) return false
    if (!groupState.hasActivePress()) return false
    if (groupState.groupSize.width <= 2 || groupState.groupSize.height <= 2) return false
    if (backdrop.layer.size.width <= 0 || backdrop.layer.size.height <= 0) return false
    return Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
}

@RequiresApi(Build.VERSION_CODES.TIRAMISU)
private fun buildBlendGroupEffect(
    shader: RuntimeShader,
    size: IntSize,
    entries: List<BlendShapeEntry>,
    blendRadiusPx: Float,
    thicknessPx: Float,
    isDark: Boolean,
    touchRadiusPx: Float,
) = runCatching {
    val w = max(size.width.toFloat(), 2f)
    val h = max(size.height.toFloat(), 2f)
    shader.setFloatUniform("iResolution", w, h)
    shader.setIntUniform("uShapeCount", min(entries.size, MAX_BLEND_SHAPES))
    val radii = FloatArray(MAX_BLEND_SHAPES) { idx -> entries.getOrNull(idx)?.cornerRadiusPx ?: 1f }
    for (i in 0 until MAX_BLEND_SHAPES) {
        val r = entries.getOrNull(i)?.rect
        val cx = r?.center?.x ?: -1000f
        val cy = r?.center?.y ?: -1000f
        val hw = ((r?.width ?: 2f) * 0.5f).coerceAtLeast(1f)
        val hh = ((r?.height ?: 2f) * 0.5f).coerceAtLeast(1f)
        shader.setFloatUniform("uRect$i", cx, cy, hw, hh)
    }
    shader.setFloatUniform("uRadii", radii[0], radii[1], radii[2], radii[3])
    shader.setFloatUniform("uBlendRadius", blendRadiusPx)
    shader.setFloatUniform("uThickness", thicknessPx)
    shader.setFloatUniform("uRefractiveIndex", 1.12f)
    shader.setFloatUniform("uChromatic", 0.28f)
    shader.setFloatUniform("uIsDark", if (isDark) 1f else 0f)
    val pressedEntry = entries.firstOrNull { it.isPressed || it.touchIntensity > 0.05f }
    shader.setFloatUniform(
        "uTouchPos",
        pressedEntry?.touchInGroup?.x ?: -1000f,
        pressedEntry?.touchInGroup?.y ?: -1000f,
    )
    shader.setFloatUniform("uTouchIntensity", pressedEntry?.touchIntensity ?: 0f)
    shader.setFloatUniform("uTouchRadius", touchRadiusPx)
    AndroidRenderEffect.createRuntimeShaderEffect(shader, "content").asComposeRenderEffect()
}.onFailure {
    GlassPerformanceGuard.disarmShaders()
}.getOrNull()
