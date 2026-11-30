package com.nuvio.remote.ui.theme

import androidx.compose.animation.core.SnapSpec
import androidx.compose.animation.core.SpringSpec
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.max
import kotlin.math.min

class AppColorThemeAndMotionTest {

    @Test
    fun colorThemeWireRoundTripsAndFallsBackToObsidian() {
        AppColorTheme.entries.forEach { theme ->
            assertEquals(theme, AppColorTheme.fromWire(theme.wire))
        }
        assertEquals(AppColorTheme.OBSIDIAN, AppColorTheme.fromWire(null))
        assertEquals(AppColorTheme.OBSIDIAN, AppColorTheme.fromWire("unknown"))
    }

    @Test
    fun allTwelveSchemesPreserveNeutralLiquidGlassAndWcagContrast() {
        AppColorTheme.entries.forEach { theme ->
            val dark = resolveNuvioColorScheme(theme, isDark = true)
            assertEquals(DarkNuvioColors.glassRegularTop, dark.glassRegularTop)
            assertEquals(DarkNuvioColors.glassRegularBottom, dark.glassRegularBottom)
            assertEquals(DarkNuvioColors.glassRim, dark.glassRim)
            assertTrue(
                "${theme.wire} dark textPrimary contrast",
                contrastRatio(dark.textPrimary, dark.contentCellSurface) >= 11.5f,
            )
            assertTrue(
                "${theme.wire} dark textMuted contrast",
                contrastRatio(dark.textMuted, dark.contentCellSurface) >= 4.5f,
            )

            val light = resolveNuvioColorScheme(theme, isDark = false)
            assertEquals(LightNuvioColors.glassRegularTop, light.glassRegularTop)
            assertEquals(LightNuvioColors.glassRegularBottom, light.glassRegularBottom)
            assertEquals(LightNuvioColors.glassRim, light.glassRim)
            assertEquals(Color(0xFF047857), light.statusOnline)
            assertTrue(
                "${theme.wire} light textPrimary contrast",
                contrastRatio(light.textPrimary, light.contentCellSurface) >= 11.5f,
            )
            assertTrue(
                "${theme.wire} light textMuted contrast",
                contrastRatio(light.textMuted, light.contentCellSurface) >= 4.5f,
            )
        }
    }

    @Test
    fun nuvioMotionRespectsReducedMotion() {
        assertTrue(NuvioMotion.spatialStandard<Float>(reducedMotion = true) is SnapSpec)
        assertTrue(NuvioMotion.spatialPress<Float>(reducedMotion = true) is SnapSpec)
        assertTrue(NuvioMotion.effectFast<Float>(reducedMotion = true) is SnapSpec)
        assertTrue(NuvioMotion.themeCrossfade<Float>(reducedMotion = true) is SnapSpec)

        assertTrue(NuvioMotion.spatialStandard<Float>(reducedMotion = false) is SpringSpec)
        assertTrue(NuvioMotion.spatialPress<Float>(reducedMotion = false) is SpringSpec)
        assertTrue(NuvioMotion.effectFast<Float>(reducedMotion = false) is SpringSpec)
        assertTrue(NuvioMotion.themeCrossfade<Float>(reducedMotion = false) is SpringSpec)
    }

    private fun contrastRatio(fg: Color, bg: Color): Float {
        val l1 = fg.luminance()
        val l2 = bg.luminance()
        val hi = max(l1, l2)
        val lo = min(l1, l2)
        return (hi + 0.05f) / (lo + 0.05f)
    }
}
