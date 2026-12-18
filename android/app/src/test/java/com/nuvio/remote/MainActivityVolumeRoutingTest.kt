package com.nuvio.remote

import com.nuvio.remote.connection.NuvioTab
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class MainActivityVolumeRoutingTest {
    @Test
    fun `hardware volume keys control phone locally when screen phone audio is enabled`() {
        assertFalse(
            MainActivity.shouldRouteHardwareVolumeToPc(
                activeTab = NuvioTab.SCREEN,
                screenAudioEnabled = true,
                privateListeningActive = false,
            ),
        )
    }

    @Test
    fun `hardware volume keys control PC when on screen tab with phone audio muted`() {
        assertTrue(
            MainActivity.shouldRouteHardwareVolumeToPc(
                activeTab = NuvioTab.SCREEN,
                screenAudioEnabled = false,
                privateListeningActive = false,
            ),
        )
    }

    @Test
    fun `hardware volume keys control phone locally whenever private listening is active`() {
        assertFalse(
            MainActivity.shouldRouteHardwareVolumeToPc(
                activeTab = NuvioTab.REMOTE,
                screenAudioEnabled = false,
                privateListeningActive = true,
            ),
        )
        assertFalse(
            MainActivity.shouldRouteHardwareVolumeToPc(
                activeTab = NuvioTab.SCREEN,
                screenAudioEnabled = false,
                privateListeningActive = true,
            ),
        )
    }

    @Test
    fun `hardware volume keys control PC on remote tab without private listening`() {
        assertTrue(
            MainActivity.shouldRouteHardwareVolumeToPc(
                activeTab = NuvioTab.REMOTE,
                screenAudioEnabled = true,
                privateListeningActive = false,
            ),
        )
        assertFalse(
            MainActivity.shouldRouteHardwareVolumeToPc(
                activeTab = NuvioTab.TRACKPAD,
                screenAudioEnabled = false,
                privateListeningActive = false,
            ),
        )
    }

    @Test
    fun `private listening notification extra matches MainActivity initial tab key`() {
        assertEquals("initial_tab", MainActivity.EXTRA_INITIAL_TAB)
        assertEquals(NuvioTab.SCREEN, MainActivity.resolveTabFromShortcutExtra("screen"))
    }
}
