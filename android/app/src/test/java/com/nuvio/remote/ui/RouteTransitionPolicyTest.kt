package com.nuvio.remote.ui

import com.nuvio.remote.connection.NuvioRoute
import org.junit.Assert.assertEquals
import org.junit.Test

class RouteTransitionPolicyTest {

    @Test
    fun remoteNavAndTrackpadUseLateralPadSplit() {
        assertEquals(
            RouteTransitionKind.LATERAL_PAD_SPLIT,
            resolveRouteTransitionKind(
                from = NuvioRoute.Remote,
                to = NuvioRoute.Trackpad,
                remoteInNowPlaying = false,
            ),
        )
        assertEquals(
            RouteTransitionKind.LATERAL_PAD_SPLIT,
            resolveRouteTransitionKind(
                from = NuvioRoute.Trackpad,
                to = NuvioRoute.Remote,
                remoteInNowPlaying = false,
            ),
        )
    }

    @Test
    fun remoteNowPlayingAndTrackpadFallbackToSpatialCrossfade() {
        assertEquals(
            RouteTransitionKind.SPATIAL_CROSSFADE,
            resolveRouteTransitionKind(
                from = NuvioRoute.Remote,
                to = NuvioRoute.Trackpad,
                remoteInNowPlaying = true,
            ),
        )
        assertEquals(
            RouteTransitionKind.SPATIAL_CROSSFADE,
            resolveRouteTransitionKind(
                from = NuvioRoute.Trackpad,
                to = NuvioRoute.Remote,
                remoteInNowPlaying = true,
            ),
        )
    }

    @Test
    fun allUnrelatedRoutePairsUseSpatialCrossfade() {
        val routes = listOf(
            NuvioRoute.Remote,
            NuvioRoute.Trackpad,
            NuvioRoute.Screen,
            NuvioRoute.Apps,
            NuvioRoute.Settings,
        )
        for (from in routes) {
            for (to in routes) {
                val isSplitPair = (from is NuvioRoute.Remote && to is NuvioRoute.Trackpad) ||
                    (from is NuvioRoute.Trackpad && to is NuvioRoute.Remote)
                if (!isSplitPair) {
                    assertEquals(
                        "Expected SPATIAL_CROSSFADE for $from -> $to",
                        RouteTransitionKind.SPATIAL_CROSSFADE,
                        resolveRouteTransitionKind(from, to, remoteInNowPlaying = false),
                    )
                }
            }
        }
    }
}
