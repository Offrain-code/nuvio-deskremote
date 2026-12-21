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
    fun shouldAnimateLateralSplitStrictlyMatchesOnlyRemoteNavAndTrackpad() {
        assertEquals(
            true,
            shouldAnimateLateralSplit(
                from = NuvioRoute.Remote,
                to = NuvioRoute.Trackpad,
                remoteInNowPlaying = false,
            ),
        )
        assertEquals(
            true,
            shouldAnimateLateralSplit(
                from = NuvioRoute.Trackpad,
                to = NuvioRoute.Remote,
                remoteInNowPlaying = false,
            ),
        )
        assertEquals(
            false,
            shouldAnimateLateralSplit(
                from = NuvioRoute.Remote,
                to = NuvioRoute.Trackpad,
                remoteInNowPlaying = true,
            ),
        )
        listOf(NuvioRoute.Screen, NuvioRoute.Settings, NuvioRoute.Apps).forEach { unrelated ->
            assertEquals(
                "Expected false for $unrelated -> Trackpad",
                false,
                shouldAnimateLateralSplit(
                    from = unrelated,
                    to = NuvioRoute.Trackpad,
                    remoteInNowPlaying = false,
                ),
            )
            assertEquals(
                "Expected false for Trackpad -> $unrelated",
                false,
                shouldAnimateLateralSplit(
                    from = NuvioRoute.Trackpad,
                    to = unrelated,
                    remoteInNowPlaying = false,
                ),
            )
        }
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
