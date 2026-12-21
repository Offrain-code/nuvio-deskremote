package com.nuvio.remote.ui.theme

import android.os.Build
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.min

class LiquidSplitSdfTest {

    @Test
    fun bellCurveAndSmoothRadiusPeakAtMidpoint() {
        assertEquals(0f, liquidSplitBell(0f), 0.0001f)
        assertEquals(1f, liquidSplitBell(0.5f), 0.0001f)
        assertEquals(0f, liquidSplitBell(1f), 0.0001f)

        assertEquals(0f, liquidSplitAlphaEnvelope(0f), 0.0001f)
        assertEquals(1f, liquidSplitAlphaEnvelope(0.5f), 0.0001f)
        assertEquals(0f, liquidSplitAlphaEnvelope(1f), 0.0001f)
        assertTrue(liquidSplitAlphaEnvelope(0.25f) > liquidSplitBell(0.25f))
        assertTrue(liquidSplitAlphaEnvelope(0.75f) in 0f..1f)

        assertEquals(0f, liquidSplitSmoothRadiusPx(0f), 0.0001f)
        assertEquals(38f, liquidSplitSmoothRadiusPx(0.5f), 0.0001f)
        assertEquals(0f, liquidSplitSmoothRadiusPx(1f), 0.0001f)
    }

    @Test
    fun polynomialSminMatchesMinAtZeroAndSmoothlyBlendsAtPeak() {
        assertEquals(min(10f, 14f), polynomialSmin(10f, 14f, 0f), 0.0001f)
        val blended = polynomialSmin(10f, 10f, 38f)
        assertTrue("Expected smooth blend below hard min", blended < 10f)
        assertEquals(10f - 38f * 0.25f, blended, 0.001f)
    }

    @Test
    fun shaderGuardOnlyAllowsHealthyApi33PlusWithAnimationsEnabled() {
        assertTrue(
            canUseLiquidSplitShader(
                sdkInt = Build.VERSION_CODES.TIRAMISU,
                reducedMotion = false,
                shaderDisarmed = false,
                isLowRam = false,
            ),
        )
        assertFalse(
            canUseLiquidSplitShader(
                sdkInt = Build.VERSION_CODES.S_V2,
                reducedMotion = false,
                shaderDisarmed = false,
                isLowRam = false,
            ),
        )
        assertFalse(
            canUseLiquidSplitShader(
                sdkInt = Build.VERSION_CODES.TIRAMISU,
                reducedMotion = true,
                shaderDisarmed = false,
                isLowRam = false,
            ),
        )
        assertFalse(
            canUseLiquidSplitShader(
                sdkInt = Build.VERSION_CODES.TIRAMISU,
                reducedMotion = false,
                shaderDisarmed = true,
                isLowRam = false,
            ),
        )
        assertFalse(
            canUseLiquidSplitShader(
                sdkInt = Build.VERSION_CODES.TIRAMISU,
                reducedMotion = false,
                shaderDisarmed = false,
                isLowRam = true,
            ),
        )
    }

    @Test
    fun splitGeometryMirrorsForLeftHandedMode() {
        val right = computeSplitGeometry(
            totalWidthPx = 400f,
            railWidthPx = 48f,
            gapPx = 8f,
            progress = 1f,
            leftHanded = false,
        )
        assertEquals(0f, right.mainLeft, 0.001f)
        assertEquals(344f, right.mainWidth, 0.001f)
        assertEquals(352f, right.railLeft, 0.001f)
        assertEquals(48f, right.railWidth, 0.001f)
        assertEquals(0f, right.bridgeK, 0.001f)

        val left = computeSplitGeometry(
            totalWidthPx = 400f,
            railWidthPx = 48f,
            gapPx = 8f,
            progress = 1f,
            leftHanded = true,
        )
        assertEquals(56f, left.mainLeft, 0.001f)
        assertEquals(344f, left.mainWidth, 0.001f)
        assertEquals(0f, left.railLeft, 0.001f)
        assertEquals(48f, left.railWidth, 0.001f)
    }
}
