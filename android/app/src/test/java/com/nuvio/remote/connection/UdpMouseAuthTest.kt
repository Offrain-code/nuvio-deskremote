package com.nuvio.remote.connection

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class UdpMouseAuthTest {
    @Test
    fun `golden vector matches server udpAuth contract byte-for-byte`() {
        val token = "nuvio_sec_0123456789abcdef0123456789abcdef"
        val creds = UdpMouseAuth.deriveCredentials(token)
        assertNotNull(creds)
        assertEquals(
            "288d1d9154f7a0383f842330b70010eb0135690c4a8eea15b414aa6c2527c170",
            creds!!.tokenHash,
        )
        assertEquals("2789f7cc", UdpMouseAuth.toHexLower(intToBytesBe(creds.sessionId)))
        assertEquals(
            "098fc8d0a3a8122e30db01df1237e51f80591a59132455d1d1e08b95ea836587",
            UdpMouseAuth.toHexLower(creds.key),
        )

        val signer = UdpMouseAuth.Signer()
        val relBuf = ByteArray(UdpMouseAuth.UDP_MOUSE_REL_LENGTH)
        assertTrue(signer.writeRelativePacket(token, dx = -12, dy = 34, out = relBuf))
        assertEquals("12fff400222789f7cc1734c3bee7b848f8", UdpMouseAuth.toHexLower(relBuf))

        val absBuf = ByteArray(UdpMouseAuth.UDP_MOUSE_ABS_LENGTH)
        assertTrue(signer.writeAbsolutePacket(token, monitor = 2, ix = 16384, iy = 49151, out = absBuf))
        assertEquals("13024000bfff2789f7cc22d64ec656f71c8d", UdpMouseAuth.toHexLower(absBuf))
    }

    @Test
    fun `blank token refuses UDP signing`() {
        assertNull(UdpMouseAuth.deriveCredentials("   "))
        val signer = UdpMouseAuth.Signer()
        val relBuf = ByteArray(UdpMouseAuth.UDP_MOUSE_REL_LENGTH)
        val absBuf = ByteArray(UdpMouseAuth.UDP_MOUSE_ABS_LENGTH)
        assertFalse(signer.writeRelativePacket("", 10, 10, relBuf))
        assertFalse(signer.writeAbsolutePacket("  ", 1, 0, 0, absBuf))
    }

    private fun intToBytesBe(value: Int): ByteArray = ByteArray(4).apply {
        UdpMouseAuth.writeInt32Be(this, 0, value)
    }
}
