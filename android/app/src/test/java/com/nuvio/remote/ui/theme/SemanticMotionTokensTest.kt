package com.nuvio.remote.ui.theme

import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.SnapSpec
import androidx.compose.animation.core.SpringSpec
import androidx.compose.ui.unit.Density
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class SemanticMotionTokensTest {

    @Test
    fun semanticSpringsMatchV120SpecAndRespectReducedMotion() {
        val defaultSpring = NuvioSemanticMotion.liquidSpringDefault<Float>(reducedMotion = false)
        assertTrue(defaultSpring is SpringSpec)
        defaultSpring as SpringSpec<Float>
        assertEquals(0.78f, defaultSpring.dampingRatio, 0.0001f)
        assertEquals(360f, defaultSpring.stiffness, 0.0001f)

        val elasticSpring = NuvioSemanticMotion.liquidSpringElastic<Float>(reducedMotion = false)
        assertTrue(elasticSpring is SpringSpec)
        elasticSpring as SpringSpec<Float>
        assertEquals(0.64f, elasticSpring.dampingRatio, 0.0001f)
        assertEquals(260f, elasticSpring.stiffness, 0.0001f)

        assertTrue(NuvioSemanticMotion.liquidSpringDefault<Float>(reducedMotion = true) is SnapSpec)
        assertTrue(NuvioSemanticMotion.liquidSpringElastic<Float>(reducedMotion = true) is SnapSpec)
    }

    @Test
    fun spatialCrossfadeReturnsNoneWhenReducedMotionEnabled() {
        val density = Density(2f)
        assertEquals(
            EnterTransition.None,
            NuvioSemanticMotion.spatialCrossfadeEnter(reducedMotion = true, density = density),
        )
        assertEquals(
            ExitTransition.None,
            NuvioSemanticMotion.spatialCrossfadeExit(reducedMotion = true, density = density),
        )
        assertEquals(220, NuvioMotion.SPATIAL_CROSSFADE_DURATION_MS)
    }

    @Test
    fun outgoingContentExitsCleanlyInFirst30Percent() {
        assertEquals(1f, NuvioSemanticMotion.outgoingContentAlpha(0f), 0.0001f)
        assertEquals(1f, NuvioSemanticMotion.outgoingContentScale(0f), 0.0001f)

        assertEquals(0.5f, NuvioSemanticMotion.outgoingContentAlpha(0.15f), 0.001f)
        assertEquals(0.98f, NuvioSemanticMotion.outgoingContentScale(0.15f), 0.001f)

        assertEquals(0f, NuvioSemanticMotion.outgoingContentAlpha(0.30f), 0.0001f)
        assertEquals(0.96f, NuvioSemanticMotion.outgoingContentScale(0.30f), 0.0001f)

        assertEquals(0f, NuvioSemanticMotion.outgoingContentAlpha(0.75f), 0.0001f)
        assertEquals(0.96f, NuvioSemanticMotion.outgoingContentScale(0.75f), 0.0001f)
    }

    @Test
    fun incomingContentEntersCleanlyInLast45Percent() {
        assertEquals(0f, NuvioSemanticMotion.incomingContentAlpha(0f), 0.0001f)
        assertEquals(0.96f, NuvioSemanticMotion.incomingContentScale(0f), 0.0001f)

        assertEquals(0f, NuvioSemanticMotion.incomingContentAlpha(0.55f), 0.0001f)
        assertEquals(0.96f, NuvioSemanticMotion.incomingContentScale(0.55f), 0.0001f)

        assertEquals(0.5f, NuvioSemanticMotion.incomingContentAlpha(0.775f), 0.001f)
        assertEquals(0.98f, NuvioSemanticMotion.incomingContentScale(0.775f), 0.001f)

        assertEquals(1f, NuvioSemanticMotion.incomingContentAlpha(1f), 0.0001f)
        assertEquals(1f, NuvioSemanticMotion.incomingContentScale(1f), 0.0001f)
    }

    @Test
    fun contentChoreographyCutsImmediatelyWithReducedMotion() {
        assertEquals(1f, NuvioSemanticMotion.outgoingContentAlpha(0.25f, reducedMotion = true), 0.0001f)
        assertEquals(0f, NuvioSemanticMotion.outgoingContentAlpha(0.55f, reducedMotion = true), 0.0001f)
        assertEquals(1f, NuvioSemanticMotion.outgoingContentScale(0.25f, reducedMotion = true), 0.0001f)

        assertEquals(0f, NuvioSemanticMotion.incomingContentAlpha(0.25f, reducedMotion = true), 0.0001f)
        assertEquals(1f, NuvioSemanticMotion.incomingContentAlpha(0.55f, reducedMotion = true), 0.0001f)
        assertEquals(1f, NuvioSemanticMotion.incomingContentScale(0.55f, reducedMotion = true), 0.0001f)
    }

    @Test
    fun contentChoreographyLeavesCleanDeadZoneBetween30And55Percent() {
        val mid = 0.42f
        assertEquals(0f, NuvioSemanticMotion.outgoingContentAlpha(mid), 0.0001f)
        assertEquals(0f, NuvioSemanticMotion.incomingContentAlpha(mid), 0.0001f)
    }
}
