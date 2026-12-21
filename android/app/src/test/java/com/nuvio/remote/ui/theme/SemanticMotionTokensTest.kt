package com.nuvio.remote.ui.theme

import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.SnapSpec
import androidx.compose.animation.core.SpringSpec
import androidx.compose.ui.unit.Density
import com.nuvio.remote.ui.screens.MINI_PLAYER_MAX_DRAG_UP_DP
import com.nuvio.remote.ui.screens.MINI_PLAYER_SWIPE_EXPAND_DP
import com.nuvio.remote.ui.screens.NOW_PLAYING_MAX_DRAG_DOWN_DP
import com.nuvio.remote.ui.screens.dampedMiniPlayerDragOffsetPx
import com.nuvio.remote.ui.screens.dampedNowPlayingDragDownPx
import com.nuvio.remote.ui.screens.nowPlayingDragDownScale
import com.nuvio.remote.ui.screens.shouldExpandMiniPlayerOnDrag
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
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

    @Test
    fun miniPlayerSwipeThresholdMatchesSpecAndIgnoresDownwardDrag() {
        assertEquals(36, MINI_PLAYER_SWIPE_EXPAND_DP)
        assertEquals(18, MINI_PLAYER_MAX_DRAG_UP_DP)

        assertFalse(shouldExpandMiniPlayerOnDrag(0f, 72f))
        assertFalse(shouldExpandMiniPlayerOnDrag(40f, 72f))
        assertFalse(shouldExpandMiniPlayerOnDrag(-71.5f, 72f))
        assertTrue(shouldExpandMiniPlayerOnDrag(-72f, 72f))
        assertTrue(shouldExpandMiniPlayerOnDrag(-120f, 72f))
        assertFalse(shouldExpandMiniPlayerOnDrag(-100f, 0f))
    }

    @Test
    fun miniPlayerDampedOffsetClampsUpwardAndHonorsReducedMotion() {
        val maxUp = 36f
        assertEquals(0f, dampedMiniPlayerDragOffsetPx(0f, maxUp, reducedMotion = false), 0.0001f)
        assertEquals(0f, dampedMiniPlayerDragOffsetPx(24f, maxUp, reducedMotion = false), 0.0001f)
        assertEquals(-18f, dampedMiniPlayerDragOffsetPx(-36f, maxUp, reducedMotion = false), 0.0001f)

        val farUp = dampedMiniPlayerDragOffsetPx(-10_000f, maxUp, reducedMotion = false)
        assertTrue(farUp < 0f && farUp >= -maxUp)

        assertEquals(0f, dampedMiniPlayerDragOffsetPx(-48f, maxUp, reducedMotion = true), 0.0001f)
    }

    @Test
    fun nowPlayingDragDownOffsetAndScaleAreSymmetricAndHonorReducedMotion() {
        assertEquals(36, NOW_PLAYING_MAX_DRAG_DOWN_DP)
        val maxDown = 72f
        assertEquals(0f, dampedNowPlayingDragDownPx(0f, maxDown, reducedMotion = false), 0.0001f)
        assertEquals(0f, dampedNowPlayingDragDownPx(-24f, maxDown, reducedMotion = false), 0.0001f)
        assertEquals(36f, dampedNowPlayingDragDownPx(72f, maxDown, reducedMotion = false), 0.0001f)

        val farDown = dampedNowPlayingDragDownPx(10_000f, maxDown, reducedMotion = false)
        assertTrue(farDown > 0f && farDown <= maxDown)
        assertEquals(0f, dampedNowPlayingDragDownPx(48f, maxDown, reducedMotion = true), 0.0001f)

        assertEquals(1f, nowPlayingDragDownScale(0f, maxDown, reducedMotion = false), 0.0001f)
        assertEquals(0.985f, nowPlayingDragDownScale(36f, maxDown, reducedMotion = false), 0.0001f)
        assertEquals(0.97f, nowPlayingDragDownScale(72f, maxDown, reducedMotion = false), 0.0001f)
        assertEquals(0.97f, nowPlayingDragDownScale(140f, maxDown, reducedMotion = false), 0.0001f)
        assertEquals(1f, nowPlayingDragDownScale(72f, maxDown, reducedMotion = true), 0.0001f)
    }
}
