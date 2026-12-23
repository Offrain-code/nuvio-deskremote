package com.nuvio.remote.connection

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class UdpMouseAuthTest {
    @Test
    fun `golden vector matches server udpAuth contract byte-for-byte`() {
        val token = "golden-vector-udp-auth-v1"
        val resolvedCreds = requireNotNull(UdpMouseAuth.deriveCredentials(token))
        assertEquals(
            "25fcf9730bb87e3f80841ce0d8a571d57e2ad689d16ce76f591eccfef84d6344",
            resolvedCreds.tokenHash,
        )
        assertEquals("747d4d6a", UdpMouseAuth.toHexLower(intToBytesBe(resolvedCreds.sessionId)))
        assertEquals(
            "6e8404eec0791a925b886ddee445d79508f0c3af36af694d6842fa45de34c4f8",
            UdpMouseAuth.toHexLower(resolvedCreds.key),
        )

        val signer = UdpMouseAuth.Signer()
        val relBuf = ByteArray(UdpMouseAuth.UDP_MOUSE_REL_LENGTH)
        assertTrue(signer.writeRelativePacket(token, dx = -12, dy = 34, out = relBuf))
        assertEquals("12fff40022747d4d6a94108aef1b953288", UdpMouseAuth.toHexLower(relBuf))

        val absBuf = ByteArray(UdpMouseAuth.UDP_MOUSE_ABS_LENGTH)
        assertTrue(signer.writeAbsolutePacket(token, monitor = 2, ix = 16384, iy = 49151, out = absBuf))
        assertEquals("13024000bfff747d4d6a9677da2061bcfaaa", UdpMouseAuth.toHexLower(absBuf))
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
