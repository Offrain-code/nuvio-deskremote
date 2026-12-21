package com.nuvio.remote.ui.theme

import android.graphics.BlendMode
import android.graphics.ColorMatrix
import android.graphics.ColorMatrixColorFilter
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.os.Build
import androidx.annotation.RequiresApi
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.RenderEffect
import androidx.compose.ui.graphics.asComposeRenderEffect
import androidx.compose.ui.unit.IntSize
import kotlin.math.max
import kotlin.math.min
import android.graphics.RenderEffect as AndroidRenderEffect

private const val GHOST_BLUR_RATIO = 0.30f
private const val DEFAULT_SATURATION = 1.50f
private const val TOUCH_GLINT_RADIUS_PX_DEFAULT = 180f

/**
 * Optical parameters for Liquid Glass v3 (DESIGN-SPEC §5.18.3).
 */
data class LiquidOpticalSpec(
    val blurRadiusPx: Float,
    val refractiveIndex: Float = 1.12f,
    val bevelThicknessPx: Float = 42f,
    val chromaticAberration: Float = 0.32f,
    val saturation: Float = DEFAULT_SATURATION,
    val sheet: Boolean = false,
    val isDark: Boolean = true,
    val touchPosition: Offset = Offset(-1000f, -1000f),
    val touchIntensity: Float = 0f,
    val touchRadiusPx: Float = TOUCH_GLINT_RADIUS_PX_DEFAULT,
    val cornerRadiusPx: Float = 0f,
)

/**
 * 3D AGSL optical shaders (API 33+) and dual-layer Frost RenderEffect (API 31+).
 * 100% Material 3 free; centralized in `com.nuvio.remote.ui.theme`.
 */
object NuvioLiquidShader {
    /**
     * Single-shape 3D Liquid Glass AGSL shader (DESIGN-SPEC §5.18.3):
     * - Exact rounded-box / capsule SDF;
     * - Curved 3D bevel normals & physical refraction;
     * - Peripheral R/G/B chromatic dispersion only along curved bevels (center stays 100% neutral);
     * - Anisotropic 135° specular + 0.80x counter-light + Fresnel + luminance-adaptive hairline;
     * - Interactive TouchRimGlint highlighting the glass rim closest to the user's finger.
     */
    const val SOURCE_SINGLE_ONE: String = """
uniform shader content;
uniform float2 iResolution;
uniform float uCornerRadius;
uniform float uThickness;
uniform float uRefractiveIndex;
uniform float uChromatic;
uniform float uIsDark;
uniform float uSpecStrength;
uniform float2 uTouchPos;
uniform float uTouchIntensity;
uniform float uTouchRadius;

float sdfRoundedBox(float2 p, float2 b, float r) {
    float2 q = abs(p) - b + r;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - r;
}

float2 calcGrad(float2 p, float2 b, float r) {
    float e = 1.0;
    float gx = sdfRoundedBox(p + float2(e, 0.0), b, r) - sdfRoundedBox(p - float2(e, 0.0), b, r);
    float gy = sdfRoundedBox(p + float2(0.0, e), b, r) - sdfRoundedBox(p - float2(0.0, e), b, r);
    float2 g = float2(gx, gy);
    float len = length(g);
    return len > 0.0001 ? g / len : float2(0.0, 0.0);
}

half4 main(float2 fragCoord) {
    float2 safeRes = max(iResolution, float2(2.0));
    float2 halfSize = safeRes * 0.5;
    float r = clamp(uCornerRadius, 0.0, min(halfSize.x, halfSize.y));
    float2 p = fragCoord - halfSize;
    float d = sdfRoundedBox(p, halfSize, r);
    if (d > 1.0) {
        return content.eval(clamp(fragCoord, float2(0.5), safeRes - float2(0.5)));
    }

    float thick = max(uThickness, 2.0);
    float edgeFactor = clamp(1.0 + d / thick, 0.0, 1.0);
    float rimCurve = edgeFactor * edgeFactor;
    float2 nXY = calcGrad(p, halfSize, r);
    float nZ = sqrt(max(0.05, 1.0 - rimCurve * 0.88));

    float iorDelta = max(0.0, uRefractiveIndex - 1.0);
    float2 refractOffset = nXY * (rimCurve * thick * iorDelta * 1.45);

    half4 col;
    if (edgeFactor > 0.01 && uChromatic > 0.001) {
        float disp = uChromatic * rimCurve * 0.35;
        float2 cR = clamp(fragCoord - refractOffset * (1.0 + disp), float2(0.5), safeRes - float2(0.5));
        float2 cG = clamp(fragCoord - refractOffset, float2(0.5), safeRes - float2(0.5));
        float2 cB = clamp(fragCoord - refractOffset * (1.0 - disp), float2(0.5), safeRes - float2(0.5));
        half rCh = content.eval(cR).r;
        half4 gSample = content.eval(cG);
        half bCh = content.eval(cB).b;
        col = half4(rCh, gSample.g, bCh, gSample.a);
    } else {
        float2 c = clamp(fragCoord - refractOffset, float2(0.5), safeRes - float2(0.5));
        col = content.eval(c);
    }

    float underLuma = dot(col.rgb, half3(0.2126, 0.7152, 0.0722));
    float2 lightDir1 = normalize(float2(-0.7071, -0.7071));
    float2 lightDir2 = -lightDir1;
    float spec1 = pow(max(0.0, dot(nXY, lightDir1)), 4.0);
    float spec2 = pow(max(0.0, dot(nXY, lightDir2)), 4.0) * 0.80;
    float fresnel = pow(1.0 - nZ, 2.2) * smoothstep(-2.2, 0.0, d);
    float rimMask = smoothstep(-1.8, 0.0, d);

    float specTotal = (spec1 + spec2) * rimMask * uSpecStrength + fresnel * 0.24;

    float hairlineShadow = (uIsDark > 0.5) ? 0.0 : (underLuma > 0.45 ? 0.03 : 0.09);
    float hairlineMask = smoothstep(-1.5, 0.0, d) * (1.0 - smoothstep(-0.3, 0.5, d));

    float glint = 0.0;
    if (uTouchIntensity > 0.005) {
        float2 toTouch = uTouchPos - fragCoord;
        float dist = length(toTouch);
        float distFactor = clamp(1.0 - dist / max(uTouchRadius, 12.0), 0.0, 1.0);
        float2 touchDir = dist > 0.001 ? toTouch / dist : float2(0.0, 0.0);
        float aligned = pow(max(0.0, dot(nXY, touchDir)), 6.0);
        glint = aligned * distFactor * distFactor * rimMask * uTouchIntensity * 0.65;
    }

    half3 lit = col.rgb + half3(specTotal + glint) - half3(hairlineShadow * hairlineMask);
    return half4(clamp(lit, half3(0.0), half3(1.0)), col.a);
}
"""

    /**
     * Multi-shape smooth-union (`smin`) 3D AGSL shader for NuvioGlassBlendGroup (up to 4 shapes).
     */
    const val SOURCE_BLEND_GROUP: String = """
uniform shader content;
uniform float2 iResolution;
uniform int uShapeCount;
uniform float4 uRect0;
uniform float4 uRect1;
uniform float4 uRect2;
uniform float4 uRect3;
uniform float4 uRadii;
uniform float uBlendRadius;
uniform float uThickness;
uniform float uRefractiveIndex;
uniform float uChromatic;
uniform float uIsDark;
uniform float uSpecStrength;
uniform float2 uTouchPos;
uniform float uTouchIntensity;
uniform float uTouchRadius;

float sdfBox(float2 p, float4 rect, float r) {
    float2 center = rect.xy;
    float2 halfSize = max(rect.zw, float2(1.0));
    float cr = clamp(r, 1.0, min(halfSize.x, halfSize.y));
    float2 q = abs(p - center) - halfSize + cr;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - cr;
}

float smin(float a, float b, float k) {
    if (k <= 0.001) return min(a, b);
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

float sceneSdf(float2 p) {
    float d = sdfBox(p, uRect0, uRadii.x);
    if (uShapeCount > 1) d = smin(d, sdfBox(p, uRect1, uRadii.y), uBlendRadius);
    if (uShapeCount > 2) d = smin(d, sdfBox(p, uRect2, uRadii.z), uBlendRadius);
    if (uShapeCount > 3) d = smin(d, sdfBox(p, uRect3, uRadii.w), uBlendRadius);
    return d;
}

float2 sceneGrad(float2 p) {
    float e = 1.0;
    float gx = sceneSdf(p + float2(e, 0.0)) - sceneSdf(p - float2(e, 0.0));
    float gy = sceneSdf(p + float2(0.0, e)) - sceneSdf(p - float2(0.0, e));
    float2 g = float2(gx, gy);
    float len = length(g);
    return len > 0.0001 ? g / len : float2(0.0, 0.0);
}

half4 main(float2 fragCoord) {
    float2 safeRes = max(iResolution, float2(2.0));
    float d = sceneSdf(fragCoord);
    if (d > 1.0) {
        return half4(0.0);
    }

    float thick = max(uThickness, 2.0);
    float edgeFactor = clamp(1.0 + d / thick, 0.0, 1.0);
    float rimCurve = edgeFactor * edgeFactor;
    float2 nXY = sceneGrad(fragCoord);
    float nZ = sqrt(max(0.05, 1.0 - rimCurve * 0.88));
    float iorDelta = max(0.0, uRefractiveIndex - 1.0);
    float2 refractOffset = nXY * (rimCurve * thick * iorDelta * 1.45);

    half4 col;
    if (edgeFactor > 0.01 && uChromatic > 0.001) {
        float disp = uChromatic * rimCurve * 0.35;
        float2 cR = clamp(fragCoord - refractOffset * (1.0 + disp), float2(0.5), safeRes - float2(0.5));
        float2 cG = clamp(fragCoord - refractOffset, float2(0.5), safeRes - float2(0.5));
        float2 cB = clamp(fragCoord - refractOffset * (1.0 - disp), float2(0.5), safeRes - float2(0.5));
        col = half4(content.eval(cR).r, content.eval(cG).g, content.eval(cB).b, 1.0);
    } else {
        col = content.eval(clamp(fragCoord - refractOffset, float2(0.5), safeRes - float2(0.5)));
    }

    float rimMask = smoothstep(-2.2, 0.0, d);
    float2 lightDir = normalize(float2(-0.7071, -0.7071));
    float spec = (pow(max(0.0, dot(nXY, lightDir)), 4.0) + pow(max(0.0, dot(nXY, -lightDir)), 4.0) * 0.80) * rimMask * 0.34;
    float fresnel = pow(1.0 - nZ, 2.2) * rimMask * 0.24;

    float glint = 0.0;
    if (uTouchIntensity > 0.005) {
        float2 toTouch = uTouchPos - fragCoord;
        float dist = length(toTouch);
        float distFactor = clamp(1.0 - dist / max(uTouchRadius, 12.0), 0.0, 1.0);
        float2 touchDir = dist > 0.001 ? toTouch / dist : float2(0.0, 0.0);
        glint = pow(max(0.0, dot(nXY, touchDir)), 6.0) * distFactor * distFactor * rimMask * uTouchIntensity * 0.65;
    }

    float aa = 1.0 - smoothstep(-0.5, 0.8, d);
    half3 lit = clamp(col.rgb + half3(spec + fresnel + glint), half3(0.0), half3(1.0));
    return half4(lit * aa, aa);
}
"""

    /**
     * Isolated lateral split SDF shader (v1.2.0): polynomial smooth-union (`smin`)
     * used exclusively for the background container bridge during Remote Pad <-> Trackpad split.
     */
    const val SOURCE_SPLIT_SDF: String = """
uniform float2 iResolution;
uniform float4 uMainRect;
uniform float4 uRailRect;
uniform float uCornerRadius;
uniform float uBlendK;
uniform float4 uFillColor;
uniform float4 uBorderColor;

float sdfBox(float2 p, float4 rect, float r) {
    float2 halfSize = max(rect.zw, float2(1.0));
    float cr = clamp(r, 1.0, min(halfSize.x, halfSize.y));
    float2 q = abs(p - rect.xy) - halfSize + cr;
    return min(max(q.x, q.y), 0.0) + length(max(q, 0.0)) - cr;
}

float smin(float a, float b, float k) {
    if (k <= 0.001) return min(a, b);
    float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
}

half4 main(float2 fragCoord) {
    float dMain = sdfBox(fragCoord, uMainRect, uCornerRadius);
    float dRail = sdfBox(fragCoord, uRailRect, min(uCornerRadius, uRailRect.z));
    float d = smin(dMain, dRail, uBlendK);
    float aa = 1.0 - smoothstep(-0.75, 0.75, d);
    if (aa <= 0.001) {
        return half4(0.0);
    }
    float borderMask = smoothstep(-2.0, -0.5, d) * (1.0 - smoothstep(-0.2, 0.8, d));
    half3 col = mix(half3(uFillColor.rgb), half3(uBorderColor.rgb), half(borderMask * uBorderColor.a));
    half alpha = half(max(uFillColor.a, borderMask * uBorderColor.a) * aa);
    return half4(col * alpha, alpha);
}
"""

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    fun warmUp() {
        runCatching {
            RuntimeShader(SOURCE_SINGLE_ONE)
            RuntimeShader(SOURCE_BLEND_GROUP)
            RuntimeShader(SOURCE_SPLIT_SDF)
        }.onFailure {
            GlassPerformanceGuard.disarmShaders()
        }
    }

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    fun createSplitSdfShader(): RuntimeShader? {
        if (GlassPerformanceGuard.shaderDisarmedForSession) return null
        return runCatching { RuntimeShader(SOURCE_SPLIT_SDF) }
            .onFailure { GlassPerformanceGuard.disarmShaders() }
            .getOrNull()
    }

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    fun createSingleShader(): RuntimeShader? {
        if (GlassPerformanceGuard.shaderDisarmedForSession) return null
        return runCatching { RuntimeShader(SOURCE_SINGLE_ONE) }
            .onFailure { GlassPerformanceGuard.disarmShaders() }
            .getOrNull()
    }

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    fun createBlendGroupShader(): RuntimeShader? {
        if (GlassPerformanceGuard.shaderDisarmedForSession) return null
        return runCatching { RuntimeShader(SOURCE_BLEND_GROUP) }
            .onFailure { GlassPerformanceGuard.disarmShaders() }
            .getOrNull()
    }

    fun buildFrostAndLensEffect(
        tier: GlassApiTier,
        size: IntSize,
        spec: LiquidOpticalSpec,
        singleShader: RuntimeShader?,
    ): RenderEffect? {
        if (tier == GlassApiTier.LEGACY_PRE_31 || Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return null
        if (size.width <= 1 || size.height <= 1) return null
        if (GlassPerformanceGuard.shaderDisarmedForSession) return null

        return runCatching {
            buildApi31FrostEffect(tier, size, spec, singleShader).asComposeRenderEffect()
        }.onFailure {
            GlassPerformanceGuard.disarmShaders()
        }.getOrNull()
    }

    @RequiresApi(Build.VERSION_CODES.S)
    private fun buildApi31FrostEffect(
        tier: GlassApiTier,
        size: IntSize,
        spec: LiquidOpticalSpec,
        singleShader: RuntimeShader?,
    ): AndroidRenderEffect {
        val satMatrix = ColorMatrix().apply { setSaturation(spec.saturation) }
        val satEffect = AndroidRenderEffect.createColorFilterEffect(ColorMatrixColorFilter(satMatrix))

        val frostEffect: AndroidRenderEffect = if (spec.blurRadiusPx > 0.5f) {
            val cloud = AndroidRenderEffect.createBlurEffect(
                spec.blurRadiusPx,
                spec.blurRadiusPx,
                Shader.TileMode.MIRROR,
            )
            val cloudAndSat = AndroidRenderEffect.createChainEffect(cloud, satEffect)
            if (!spec.sheet) {
                val ghostSigma = max(1f, spec.blurRadiusPx * GHOST_BLUR_RATIO)
                val ghost = AndroidRenderEffect.createBlurEffect(ghostSigma, ghostSigma, Shader.TileMode.MIRROR)
                val ghostDimMatrix = ColorMatrix(
                    floatArrayOf(
                        0.18f, 0f, 0f, 0f, 0f,
                        0f, 0.18f, 0f, 0f, 0f,
                        0f, 0f, 0.18f, 0f, 0f,
                        0f, 0f, 0f, 0.18f, 0f,
                    ),
                )
                val ghostWeighted = AndroidRenderEffect.createChainEffect(
                    AndroidRenderEffect.createColorFilterEffect(ColorMatrixColorFilter(ghostDimMatrix)),
                    ghost,
                )
                AndroidRenderEffect.createBlendModeEffect(cloudAndSat, ghostWeighted, BlendMode.PLUS)
            } else {
                cloudAndSat
            }
        } else {
            satEffect
        }

        if (
            tier == GlassApiTier.LENS_33_PLUS &&
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            singleShader != null
        ) {
            return chainApi33SingleLens(size, spec, singleShader, frostEffect)
        }
        return frostEffect
    }

    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    private fun chainApi33SingleLens(
        size: IntSize,
        spec: LiquidOpticalSpec,
        shader: RuntimeShader,
        frostEffect: AndroidRenderEffect,
    ): AndroidRenderEffect {
        val w = max(size.width.toFloat(), 2f)
        val h = max(size.height.toFloat(), 2f)
        val corner = spec.cornerRadiusPx.coerceIn(0f, min(w, h) * 0.5f)
        val specStrength = when {
            spec.sheet && spec.isDark -> 0.22f
            spec.sheet -> 0.28f
            spec.isDark -> 0.34f
            else -> 0.42f
        }
        shader.setFloatUniform("iResolution", w, h)
        shader.setFloatUniform("uCornerRadius", corner)
        shader.setFloatUniform("uThickness", spec.bevelThicknessPx)
        shader.setFloatUniform("uRefractiveIndex", spec.refractiveIndex)
        shader.setFloatUniform("uChromatic", spec.chromaticAberration)
        shader.setFloatUniform("uIsDark", if (spec.isDark) 1f else 0f)
        shader.setFloatUniform("uSpecStrength", specStrength)
        shader.setFloatUniform("uTouchPos", spec.touchPosition.x, spec.touchPosition.y)
        shader.setFloatUniform("uTouchIntensity", spec.touchIntensity.coerceIn(0f, 1f))
        shader.setFloatUniform("uTouchRadius", spec.touchRadiusPx)
        val lens = AndroidRenderEffect.createRuntimeShaderEffect(shader, "content")
        return AndroidRenderEffect.createChainEffect(lens, frostEffect)
    }
}
