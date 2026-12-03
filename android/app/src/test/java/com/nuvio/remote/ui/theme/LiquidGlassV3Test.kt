package com.nuvio.remote.ui.theme

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class LiquidGlassV3Test {

    @Test
    fun glassResolutionScaleFollowsPerformanceBudget() {
        assertEquals(1f, glassResolutionScale(blurRadiusDp = 14f, isButton = false, isLensPressed = true), 0.001f)
        assertEquals(0.40f, glassResolutionScale(blurRadiusDp = 10f, isButton = true, isLensPressed = false), 0.001f)
        assertEquals(1f, glassResolutionScale(blurRadiusDp = 0f, isButton = false, isLensPressed = false), 0.001f)
        assertEquals(0.32f, glassResolutionScale(blurRadiusDp = 14f, isButton = false, isLensPressed = false), 0.001f)
        val mid = glassResolutionScale(blurRadiusDp = 5f, isButton = false, isLensPressed = false)
        assertTrue("mid blur should ramp between 0.32 and 1.0, got $mid", mid in 0.60f..0.72f)
    }

    @Test
    fun backdropTransitionFreezeHonorsRouteAndScrollWindows() {
        val freeze = BackdropTransitionFreeze()
        val t0 = 1_000_000_000L
        assertFalse(freeze.isFrozen(t0))

        freeze.freezeForTransition(t0)
        assertTrue(freeze.isFrozen(t0 + 100_000_000L))
        assertTrue(freeze.isFrozen(t0 + 329_000_000L))
        assertFalse(freeze.isFrozen(t0 + 331_000_000L))

        val t1 = t0 + 500_000_000L
        freeze.holdForScroll(t1)
        assertTrue(freeze.isFrozen(t1 + 200_000_000L))
        assertFalse(freeze.isFrozen(t1 + 281_000_000L))
    }

    @Test
    fun pressInflationAndVolumeConservationMathIsStable() {
        val inflate = computePressInflationScale(widthPx = 100f, heightPx = 100f, growthPx = 14f)
        assertEquals(1.14f, inflate, 0.001f)

        val capped = computePressInflationScale(widthPx = 10f, heightPx = 10f, growthPx = 50f)
        assertEquals(1.42f, capped, 0.001f)

        val dragged = applyHyperbolicDrag(deltaPx = 40f, maxShiftPx = 12f)
        assertTrue("hyperbolic drag should stay within maxShiftPx", dragged in 0f..12f)
        assertTrue("negative drag should mirror sign", applyHyperbolicDrag(-40f, 12f) < 0f)

        val (sx, sy) = computeVolumeConservingScale(
            baseScale = 1.15f,
            dragOffsetX = 10f,
            dragOffsetY = 0f,
            maxShiftPx = 12f,
        )
        assertTrue("horizontal drag stretches X > Y", sx > sy)
        assertEquals(1.15f * 1.15f, sx * sy, 0.005f)
    }

    @Test
    fun shaderSourcesAndPerformanceGuardAreWellFormed() {
        assertTrue(NuvioLiquidShader.SOURCE_SINGLE_ONE.contains("sdfRoundedBox"))
        assertTrue(NuvioLiquidShader.SOURCE_SINGLE_ONE.contains("uTouchPos"))
        assertTrue(NuvioLiquidShader.SOURCE_SINGLE_ONE.contains("uChromatic"))
        assertTrue(NuvioLiquidShader.SOURCE_BLEND_GROUP.contains("smin"))
        assertTrue(NuvioLiquidShader.SOURCE_BLEND_GROUP.contains("uShapeCount"))

        GlassPerformanceGuard.resetForTest()
        assertFalse(GlassPerformanceGuard.shaderDisarmedForSession)
        GlassPerformanceGuard.disarmShaders()
        assertTrue(GlassPerformanceGuard.shaderDisarmedForSession)
        GlassPerformanceGuard.resetForTest()
        assertFalse(GlassPerformanceGuard.shaderDisarmedForSession)
    }

    @Test
    fun blendShapeRectExpandsOnPressAndFreezesInReducedMotion() {
        val base = computeBlendShapeRect(
            relOrigin = androidx.compose.ui.geometry.Offset(10f, 20f),
            size = androidx.compose.ui.unit.IntSize(100, 40),
            pressProgress = 0f,
            growthPx = 14f,
            dragShift = androidx.compose.ui.geometry.Offset(4f, 0f),
            reducedMotion = false,
        )
        assertEquals(100f, base.width, 0.01f)
        assertEquals(40f, base.height, 0.01f)

        val inflated = computeBlendShapeRect(
            relOrigin = androidx.compose.ui.geometry.Offset(10f, 20f),
            size = androidx.compose.ui.unit.IntSize(100, 40),
            pressProgress = 1f,
            growthPx = 14f,
            dragShift = androidx.compose.ui.geometry.Offset(4f, 0f),
            reducedMotion = false,
        )
        assertTrue("inflated width should exceed base width", inflated.width > base.width + 10f)
        assertEquals(base.center.x + 4f, inflated.center.x, 0.01f)

        val reduced = computeBlendShapeRect(
            relOrigin = androidx.compose.ui.geometry.Offset(10f, 20f),
            size = androidx.compose.ui.unit.IntSize(100, 40),
            pressProgress = 1f,
            growthPx = 14f,
            dragShift = androidx.compose.ui.geometry.Offset(4f, 0f),
            reducedMotion = true,
        )
        assertEquals(base, reduced)
    }

    @Test
    fun dockFractionAndQuickTapResolveTargetTabSynchronously() {
        val slotWidth = 100f
        assertEquals(0f, computeDockFraction(xPx = 50f, slotWidthPx = slotWidth, tabCount = 5), 0.001f)
        assertEquals(4f, computeDockFraction(xPx = 450f, slotWidthPx = slotWidth, tabCount = 5), 0.001f)

        val scope = kotlinx.coroutines.CoroutineScope(kotlinx.coroutines.Dispatchers.Unconfined)
        val dragState = DampedDockDragState(scope = scope, initialIndex = 0, tabCount = 5)
        dragState.startDrag(xPx = 455f, yPx = 24f, slotWidthPx = slotWidth, reducedMotion = false)
        val resolved = dragState.endDrag(reducedMotion = false)
        assertEquals(4, resolved)
    }

    @Test
    fun scaledCornerRadiusMatchesRealShapeOutline() {
        val density = androidx.compose.ui.unit.Density(1f)
        val layoutDir = androidx.compose.ui.unit.LayoutDirection.Ltr
        val blockSize = androidx.compose.ui.unit.IntSize(320, 180)
        val scale = 0.5f

        val rounded = resolveScaledCornerRadiusPx(
            shape = androidx.compose.foundation.shape.RoundedCornerShape(24f),
            boundsSize = blockSize,
            layoutDirection = layoutDir,
            density = density,
            resScale = scale,
        )
        assertEquals(12f, rounded, 0.01f)

        val rect = resolveScaledCornerRadiusPx(
            shape = androidx.compose.ui.graphics.RectangleShape,
            boundsSize = blockSize,
            layoutDirection = layoutDir,
            density = density,
            resScale = scale,
        )
        assertEquals(0f, rect, 0.01f)

        val circle = resolveScaledCornerRadiusPx(
            shape = androidx.compose.foundation.shape.CircleShape,
            boundsSize = androidx.compose.ui.unit.IntSize(100, 100),
            layoutDirection = layoutDir,
            density = density,
            resScale = scale,
        )
        assertEquals(25f, circle, 0.01f)
        assertEquals(12f, resolveGlassBevelDp(isSheet = true, isButton = false), 0.01f)
    }

    @Test
    fun translucentSelectionTokensAvoidSolidWhite() {
        assertTrue(DarkNuvioColors.pillActiveBgTop.alpha < 0.25f)
        assertTrue(DarkNuvioColors.pillActiveBorder.alpha in 0.20f..0.30f)
        assertTrue(LightNuvioColors.pillActiveBgTop.alpha < 0.15f)
        assertTrue(LightNuvioColors.pillActiveBorder.alpha in 0.10f..0.20f)
    }
}
