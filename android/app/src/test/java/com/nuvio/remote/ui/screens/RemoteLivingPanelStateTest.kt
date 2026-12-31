package com.nuvio.remote.ui.screens

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import com.nuvio.remote.connection.NuvioNowPlaying
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class RemoteLivingPanelStateTest {
    private fun sampleNowPlaying(
        kind: String = "video",
        isPlaying: Boolean = true,
        title: String = "Fundação",
        subtitle: String? = "S03E08",
        genre: String? = null,
        rating: String? = null,
        badge: String? = null,
    ) = NuvioNowPlaying(
        kind = kind,
        isPlaying = isPlaying,
        positionMs = 60_000L,
        durationMs = 2_400_000L,
        volume = 70,
        volumeMax = 100,
        canSkip = false,
        title = title,
        subtitle = subtitle,
        imageUrl = null,
        receivedAtMs = 1_000L,
        genre = genre,
        rating = rating,
        badge = badge,
    )

    @Test
    fun `shouldAutoShowNowPlaying stays closed when null or paused on open`() {
        assertFalse(
            shouldAutoShowNowPlaying(
                nowPlaying = null,
                wasPlaying = false,
                isCurrentlyShown = false,
                minimizedMediaKey = null,
            ),
        )
        assertFalse(
            shouldAutoShowNowPlaying(
                nowPlaying = null,
                wasPlaying = true,
                isCurrentlyShown = true,
                minimizedMediaKey = null,
            ),
        )
        assertFalse(
            shouldAutoShowNowPlaying(
                nowPlaying = sampleNowPlaying(isPlaying = false),
                wasPlaying = false,
                isCurrentlyShown = false,
                minimizedMediaKey = null,
            ),
        )
    }

    @Test
    fun `shouldAutoShowNowPlaying opens on false to true transition and stays open if already shown`() {
        val paused = sampleNowPlaying(isPlaying = false)
        val playing = paused.copy(isPlaying = true)
        val key = nowPlayingMediaKey(playing)

        assertTrue(
            shouldAutoShowNowPlaying(
                nowPlaying = playing,
                wasPlaying = false,
                isCurrentlyShown = false,
                minimizedMediaKey = null,
                previousMediaKey = key,
            ),
        )
        assertFalse(
            shouldAutoShowNowPlaying(
                nowPlaying = playing,
                wasPlaying = true,
                isCurrentlyShown = false,
                minimizedMediaKey = null,
                previousMediaKey = key,
            ),
        )
        assertTrue(
            shouldAutoShowNowPlaying(
                nowPlaying = paused,
                wasPlaying = true,
                isCurrentlyShown = true,
                minimizedMediaKey = null,
                previousMediaKey = key,
            ),
        )
    }

    @Test
    fun `shouldAutoShowNowPlaying respects manual minimize, manual expand, and new title`() {
        val np = sampleNowPlaying(isPlaying = true)
        val key = nowPlayingMediaKey(np)

        assertFalse(
            shouldAutoShowNowPlaying(
                nowPlaying = np,
                wasPlaying = false,
                isCurrentlyShown = false,
                minimizedMediaKey = key,
                previousMediaKey = key,
            ),
        )
        assertTrue(
            shouldAutoShowNowPlaying(
                nowPlaying = sampleNowPlaying(isPlaying = false),
                wasPlaying = false,
                isCurrentlyShown = false,
                minimizedMediaKey = key,
                manuallyExpanded = true,
            ),
        )
        assertTrue(
            shouldAutoShowNowPlaying(
                nowPlaying = sampleNowPlaying(title = "Silo", subtitle = "S02E01", isPlaying = true),
                wasPlaying = true,
                isCurrentlyShown = false,
                minimizedMediaKey = key,
                previousMediaKey = key,
            ),
        )
    }

    @Test
    fun `formatMediaBadgesLine joins available metadata cleanly`() {
        assertEquals("", formatMediaBadgesLine(null))
        assertEquals("", formatMediaBadgesLine(sampleNowPlaying()))
        assertEquals(
            "Fantasia • ★ 76 • #1 Hoje",
            formatMediaBadgesLine(sampleNowPlaying(genre = "Fantasia", rating = "76", badge = "#1 Hoje")),
        )
        assertEquals(
            "Drama • ★ 8.4",
            formatMediaBadgesLine(sampleNowPlaying(genre = "Drama", rating = "★ 8.4")),
        )
    }

    @Test
    fun `resolveNowPlayingSurfaceColor keeps high contrast bounds in Light and Dark themes`() {
        val darkFallback = Color(0xFF090A0D)
        val lightFallback = Color(0xFFEEF2F7)
        val vividGold = Color(0xFFFFD54F)
        val deepNavy = Color(0xFF1E3A8A)

        val darkSurface = resolveNowPlayingSurfaceColor(vividGold, darkTheme = true, fallbackSurface = darkFallback)
        assertTrue(
            "Dark tinted surface luminance (${darkSurface.luminance()}) must stay <= 0.035",
            darkSurface.luminance() <= 0.035f,
        )

        val lightSurface = resolveNowPlayingSurfaceColor(deepNavy, darkTheme = false, fallbackSurface = lightFallback)
        assertTrue(
            "Light tinted surface luminance (${lightSurface.luminance()}) must stay >= 0.78",
            lightSurface.luminance() >= 0.78f,
        )

        assertEquals(
            darkFallback,
            resolveNowPlayingSurfaceColor(null, darkTheme = true, fallbackSurface = darkFallback),
        )
        assertEquals(
            lightFallback,
            resolveNowPlayingSurfaceColor(null, darkTheme = false, fallbackSurface = lightFallback),
        )
    }

    @Test
    fun `isLiveTvSession detects Live TV by kind or overlay state`() {
        assertTrue(isLiveTvSession(sampleNowPlaying(kind = "livetv"), liveTvOpen = false))
        assertTrue(isLiveTvSession(sampleNowPlaying(kind = "video"), liveTvOpen = true))
        assertFalse(isLiveTvSession(sampleNowPlaying(kind = "video"), liveTvOpen = false))
    }

    @Test
    fun `clampAmbientProgressColor keeps WCAG luminance bounds in Light and Dark themes`() {
        val fallback = Color(0xFF7C3AED)
        val brightYellow = Color(0xFFFFF59D)
        val darkBlue = Color(0xFF0F172A)

        val lightClamped = clampAmbientProgressColor(brightYellow, darkTheme = false, fallback = fallback)
        assertTrue(
            "Light theme accent luminance (${lightClamped.luminance()}) must stay <= 0.45",
            lightClamped.luminance() <= 0.45f,
        )

        val darkClamped = clampAmbientProgressColor(darkBlue, darkTheme = true, fallback = fallback)
        assertTrue(
            "Dark theme accent luminance (${darkClamped.luminance()}) must be >= 0.40",
            darkClamped.luminance() >= 0.40f,
        )

        assertEquals(fallback, clampAmbientProgressColor(null, darkTheme = true, fallback = fallback))
    }
}
