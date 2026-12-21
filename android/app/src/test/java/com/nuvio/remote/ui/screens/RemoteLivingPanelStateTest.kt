package com.nuvio.remote.ui.screens

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import com.nuvio.remote.connection.NuvioNowPlaying
import com.nuvio.remote.connection.NuvioScreenState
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
    )

    @Test
    fun `shouldAutoShowNowPlaying opens on active playback and respects manual minimize`() {
        val np = sampleNowPlaying()
        val key = nowPlayingMediaKey(np)
        assertTrue(shouldAutoShowNowPlaying(np, NuvioScreenState.HOME, minimizedMediaKey = null))
        assertFalse(shouldAutoShowNowPlaying(np, NuvioScreenState.PLAYER, minimizedMediaKey = key))
        assertTrue(
            shouldAutoShowNowPlaying(
                sampleNowPlaying(title = "Silo", subtitle = "S02E01"),
                NuvioScreenState.PLAYER,
                minimizedMediaKey = key,
            ),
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
