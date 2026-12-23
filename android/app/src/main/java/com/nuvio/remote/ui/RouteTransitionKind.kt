package com.nuvio.remote.ui

import androidx.annotation.VisibleForTesting
import androidx.compose.animation.AnimatedContentTransitionScope
import androidx.compose.animation.AnimatedVisibilityScope
import androidx.compose.animation.BoundsTransform
import androidx.compose.animation.ContentTransform
import androidx.compose.animation.EnterTransition
import androidx.compose.animation.ExitTransition
import androidx.compose.animation.ExperimentalSharedTransitionApi
import androidx.compose.animation.SharedTransitionScope
import androidx.compose.animation.SizeTransform
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.Density
import com.nuvio.remote.connection.NuvioRoute
import com.nuvio.remote.ui.theme.LATERAL_PAD_SHARED_KEY
import com.nuvio.remote.ui.theme.NuvioSemanticMotion

/** Semantic route transition classification for v1.2.0. */
enum class RouteTransitionKind {
    /** Isolated AGSL `smin` + sharedBounds lateral split ONLY for Remote (nav) <-> Trackpad. */
    LATERAL_PAD_SPLIT,

    /** Clean 220ms spatial crossfade for all unrelated tab switches. */
    SPATIAL_CROSSFADE,
}

internal fun isLateralSplitEligible(route: NuvioRoute, remoteInNowPlaying: Boolean): Boolean =
    !remoteInNowPlaying && (route is NuvioRoute.Remote || route is NuvioRoute.Trackpad)

internal fun lateralSplitTarget(route: NuvioRoute): Float = if (route is NuvioRoute.Trackpad) 1f else 0f

/**
 * Returns true ONLY when the route change itself is an isolated lateral split
 * (`Remote(nav) <-> Trackpad`). All unrelated transitions return false.
 */
@VisibleForTesting
internal fun shouldAnimateLateralSplit(from: NuvioRoute, to: NuvioRoute, remoteInNowPlaying: Boolean): Boolean =
    resolveRouteTransitionKind(from, to, remoteInNowPlaying) == RouteTransitionKind.LATERAL_PAD_SPLIT

internal data class LateralSplitState(
    val transitionKind: RouteTransitionKind,
    val progress: Float,
) {
    fun canSplit(route: NuvioRoute, remoteInNowPlaying: Boolean): Boolean =
        transitionKind == RouteTransitionKind.LATERAL_PAD_SPLIT &&
            isLateralSplitEligible(route, remoteInNowPlaying)
}

/**
 * Tracks the active `(previousRoute -> currentRoute)` transition kind and animates
 * `progress` with `LiquidSpringDefault` ONLY on `LATERAL_PAD_SPLIT`.
 * On any `SPATIAL_CROSSFADE` transition, snaps immediately to avoid SDF bridge flashes.
 */
@Composable
internal fun rememberLateralSplitState(
    currentRoute: NuvioRoute,
    remoteInNowPlaying: Boolean,
    reducedMotion: Boolean,
): LateralSplitState {
    var previousRoute by remember { mutableStateOf(currentRoute) }
    var activeKind by remember { mutableStateOf(RouteTransitionKind.SPATIAL_CROSSFADE) }
    val anim = remember { Animatable(lateralSplitTarget(currentRoute)) }

    if (previousRoute != currentRoute) {
        activeKind = resolveRouteTransitionKind(previousRoute, currentRoute, remoteInNowPlaying)
        previousRoute = currentRoute
    }

    LaunchedEffect(currentRoute, remoteInNowPlaying, reducedMotion) {
        val target = lateralSplitTarget(currentRoute)
        if (activeKind == RouteTransitionKind.LATERAL_PAD_SPLIT) {
            anim.animateTo(target, NuvioSemanticMotion.liquidSpringDefault(reducedMotion))
        } else {
            anim.snapTo(target)
        }
    }

    return LateralSplitState(
        transitionKind = activeKind,
        progress = anim.value,
    )
}

/**
 * Classifies transitions strictly: returns [RouteTransitionKind.LATERAL_PAD_SPLIT] ONLY
 * for `Remote <-> Trackpad` when Remote is in Navigation state (not Now Playing).
 */
fun resolveRouteTransitionKind(from: NuvioRoute, to: NuvioRoute, remoteInNowPlaying: Boolean): RouteTransitionKind {
    if (remoteInNowPlaying) return RouteTransitionKind.SPATIAL_CROSSFADE
    val isRemoteToTrackpad = from is NuvioRoute.Remote && to is NuvioRoute.Trackpad
    val isTrackpadToRemote = from is NuvioRoute.Trackpad && to is NuvioRoute.Remote
    return if (isRemoteToTrackpad || isTrackpadToRemote) {
        RouteTransitionKind.LATERAL_PAD_SPLIT
    } else {
        RouteTransitionKind.SPATIAL_CROSSFADE
    }
}

internal fun AnimatedContentTransitionScope<NuvioRoute>.buildRouteContentTransform(
    remoteInNowPlaying: Boolean,
    reducedMotion: Boolean,
    density: Density,
): ContentTransform {
    val kind = resolveRouteTransitionKind(
        from = initialState,
        to = targetState,
        remoteInNowPlaying = remoteInNowPlaying,
    )
    val pair = if (kind == RouteTransitionKind.LATERAL_PAD_SPLIT) {
        if (reducedMotion) {
            EnterTransition.None togetherWith ExitTransition.None
        } else {
            val enterFade = fadeIn(tween(NuvioSemanticMotion.SPATIAL_CROSSFADE_DURATION_MS))
            val exitFade = fadeOut(tween(NuvioSemanticMotion.PAD_RECEDE_DURATION_MS))
            enterFade togetherWith exitFade
        }
    } else {
        NuvioSemanticMotion.spatialCrossfadeEnter(
            reducedMotion = reducedMotion,
            density = density,
        ) togetherWith NuvioSemanticMotion.spatialCrossfadeExit(
            reducedMotion = reducedMotion,
            density = density,
        )
    }
    return pair.using(SizeTransform(clip = false))
}

@OptIn(ExperimentalSharedTransitionApi::class)
@Composable
internal fun rememberLateralPadModifier(
    enabled: Boolean,
    sharedTransitionScope: SharedTransitionScope,
    animatedVisibilityScope: AnimatedVisibilityScope,
    boundsTransform: BoundsTransform,
): Modifier {
    if (!enabled) return Modifier
    return with(sharedTransitionScope) {
        Modifier.sharedBounds(
            sharedContentState = rememberSharedContentState(key = LATERAL_PAD_SHARED_KEY),
            animatedVisibilityScope = animatedVisibilityScope,
            boundsTransform = boundsTransform,
        )
    }
}

internal fun buildLateralBottomRowModifier(
    enabled: Boolean,
    reducedMotion: Boolean,
    route: NuvioRoute,
    animatedVisibilityScope: AnimatedVisibilityScope,
): Modifier {
    if (!enabled || reducedMotion) return Modifier
    val dir = if (route is NuvioRoute.Trackpad) 1 else -1
    return with(animatedVisibilityScope) {
        Modifier.animateEnterExit(
            enter = fadeIn(tween(180)) +
                slideInHorizontally(NuvioSemanticMotion.liquidSpringDefault(false)) { it / 8 * dir },
            exit = fadeOut(tween(120)) +
                slideOutHorizontally(NuvioSemanticMotion.liquidSpringDefault(false)) { -it / 8 * dir },
        )
    }
}
