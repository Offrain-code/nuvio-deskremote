package com.nuvio.remote.ui.theme

import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.FiniteAnimationSpec
import androidx.compose.animation.core.snap
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.scaleIn
import androidx.compose.animation.scaleOut
import androidx.compose.animation.slideInVertically
import androidx.compose.animation.slideOutVertically
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.dp

/**
 * Semantic motion tokens for v1.2.0 ("Coreografia Semântica Liquid Glass").
 *
 * Rules:
 * - Only morph containers with direct parent-child continuity.
 * - Never apply liquid shader/distortion over text or icons: outgoing content exits cleanly
 *   in the first 30% of progress, incoming content enters cleanly in the last 45%.
 * - Respect `LocalReducedMotion` (`ANIMATOR_DURATION_SCALE == 0f`) with immediate cuts/snaps.
 */
object NuvioSemanticMotion {
    const val LIQUID_SPRING_DEFAULT_DAMPING = 0.78f
    const val LIQUID_SPRING_DEFAULT_STIFFNESS = 360f

    const val LIQUID_SPRING_ELASTIC_DAMPING = 0.64f
    const val LIQUID_SPRING_ELASTIC_STIFFNESS = 260f

    const val SPATIAL_CROSSFADE_DURATION_MS = 220
    const val SPATIAL_CROSSFADE_TRANSLATE_DP = 8
    const val SPATIAL_CROSSFADE_SCALE = 0.985f

    const val OUTGOING_END_PROGRESS = 0.30f
    const val INCOMING_START_PROGRESS = 0.55f
    const val CONTENT_MIN_SCALE = 0.96f

    const val PAD_RECEDE_DURATION_MS = 200
    const val PAD_RECEDE_SCALE = 0.94f

    /** Primary semantic spring for Hero 1:1, Dynamic Island, drawers, and accordions. */
    fun <T> liquidSpringDefault(reducedMotion: Boolean): FiniteAnimationSpec<T> =
        if (reducedMotion) {
            snap()
        } else {
            spring(
                dampingRatio = LIQUID_SPRING_DEFAULT_DAMPING,
                stiffness = LIQUID_SPRING_DEFAULT_STIFFNESS,
            )
        }

    /** Elastic semantic spring for the active dock capsule slide & settle. */
    fun <T> liquidSpringElastic(reducedMotion: Boolean): FiniteAnimationSpec<T> =
        if (reducedMotion) {
            snap()
        } else {
            spring(
                dampingRatio = LIQUID_SPRING_ELASTIC_DAMPING,
                stiffness = LIQUID_SPRING_ELASTIC_STIFFNESS,
            )
        }

    /** Clean spatial crossfade enter transition for unrelated route switches. */
    fun spatialCrossfadeEnter(reducedMotion: Boolean, density: Density): EnterTransition =
        if (reducedMotion) {
            EnterTransition.None
        } else {
            val offsetPx = with(density) { SPATIAL_CROSSFADE_TRANSLATE_DP.dp.roundToPx() }
            val spec = tween<Float>(SPATIAL_CROSSFADE_DURATION_MS, easing = FastOutSlowInEasing)
            val intSpec = tween<androidx.compose.ui.unit.IntOffset>(
                SPATIAL_CROSSFADE_DURATION_MS,
                easing = FastOutSlowInEasing,
            )
            fadeIn(spec) +
                slideInVertically(animationSpec = intSpec, initialOffsetY = { offsetPx }) +
                scaleIn(animationSpec = spec, initialScale = SPATIAL_CROSSFADE_SCALE)
        }

    /** Clean spatial crossfade exit transition for unrelated route switches. */
    fun spatialCrossfadeExit(reducedMotion: Boolean, density: Density): ExitTransition =
        if (reducedMotion) {
            ExitTransition.None
        } else {
            val offsetPx = with(density) { SPATIAL_CROSSFADE_TRANSLATE_DP.dp.roundToPx() }
            val spec = tween<Float>(SPATIAL_CROSSFADE_DURATION_MS, easing = FastOutSlowInEasing)
            val intSpec = tween<androidx.compose.ui.unit.IntOffset>(
                SPATIAL_CROSSFADE_DURATION_MS,
                easing = FastOutSlowInEasing,
            )
            fadeOut(spec) +
                slideOutVertically(animationSpec = intSpec, targetOffsetY = { -offsetPx }) +
                scaleOut(animationSpec = spec, targetScale = SPATIAL_CROSSFADE_SCALE)
        }

    /**
     * Outgoing content alpha choreography: exits cleanly across `0f..0.30f` (`1f -> 0f`).
     * When [reducedMotion] is enabled, swaps immediately at `0.5f`.
     */
    fun outgoingContentAlpha(progress: Float, reducedMotion: Boolean = false): Float {
        val p = progress.coerceIn(0f, 1f)
        if (reducedMotion) return if (p < 0.5f) 1f else 0f
        if (p >= OUTGOING_END_PROGRESS) return 0f
        return (1f - (p / OUTGOING_END_PROGRESS)).coerceIn(0f, 1f)
    }

    /**
     * Outgoing content scale choreography: shrinks cleanly across `0f..0.30f` (`1f -> 0.96f`).
     * When [reducedMotion] is enabled, never scales (`1f`).
     */
    fun outgoingContentScale(progress: Float, reducedMotion: Boolean = false): Float {
        if (reducedMotion) return 1f
        val p = progress.coerceIn(0f, 1f)
        if (p >= OUTGOING_END_PROGRESS) return CONTENT_MIN_SCALE
        val t = (p / OUTGOING_END_PROGRESS).coerceIn(0f, 1f)
        return 1f - (1f - CONTENT_MIN_SCALE) * t
    }

    /**
     * Incoming content alpha choreography: enters cleanly across `0.55f..1f` (`0f -> 1f`).
     * When [reducedMotion] is enabled, swaps immediately at `0.5f`.
     */
    fun incomingContentAlpha(progress: Float, reducedMotion: Boolean = false): Float {
        val p = progress.coerceIn(0f, 1f)
        if (reducedMotion) return if (p >= 0.5f) 1f else 0f
        if (p <= INCOMING_START_PROGRESS) return 0f
        val span = 1f - INCOMING_START_PROGRESS
        return ((p - INCOMING_START_PROGRESS) / span).coerceIn(0f, 1f)
    }

    /**
     * Incoming content scale choreography: settles cleanly across `0.55f..1f` (`0.96f -> 1f`).
     * When [reducedMotion] is enabled, never scales (`1f`).
     */
    fun incomingContentScale(progress: Float, reducedMotion: Boolean = false): Float {
        if (reducedMotion) return 1f
        val p = progress.coerceIn(0f, 1f)
        if (p <= INCOMING_START_PROGRESS) return CONTENT_MIN_SCALE
        val span = 1f - INCOMING_START_PROGRESS
        val t = ((p - INCOMING_START_PROGRESS) / span).coerceIn(0f, 1f)
        return CONTENT_MIN_SCALE + (1f - CONTENT_MIN_SCALE) * t
    }
}
