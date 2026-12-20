package com.nuvio.remote.connection

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class QrPairParserTest {
    @Test
    fun parsesUniversalNuvioDeskDeepLinkWithEncodedName() {
        val parsed = QrPairParser.parse(
            "nuviodesk://pair?host=192.168.1.42&port=8787&pin=482915&name=PC%20da%20Sala",
        )
        assertNotNull(parsed)
        assertEquals("192.168.1.42", parsed?.host)
        assertEquals(8787, parsed?.port)
        assertEquals("482915", parsed?.pin)
        assertEquals("PC da Sala", parsed?.name)
        assertEquals(QrPairKind.COMPANION_PC, parsed?.kind)
        assertTrue(QrPairParser.isSafeLanPairTarget(parsed!!))
    }

    @Test
    fun parsesOfficialNuvioHtpcBridgeQrAsBridgeKind() {
        val parsed = QrPairParser.parse(
            "nuvioremote://pair?n=Nuvio-HTPC&p=47321&c=654321&a=192.168.1.42,10.0.0.5",
        )
        assertNotNull(parsed)
        assertEquals("192.168.1.42", parsed?.host)
        assertEquals(47321, parsed?.port)
        assertEquals("654321", parsed?.pin)
        assertEquals("Nuvio-HTPC", parsed?.name)
        assertEquals(QrPairKind.NUVIO_BRIDGE, parsed?.kind)
    }

    @Test
    fun parsesLegacyNuvioUriAndJsonAsCompanionPc() {
        val fromUri = QrPairParser.parse("nuvio://pair?host=10.0.0.15&port=8787&pin=112233")
        assertEquals(QrPairKind.COMPANION_PC, fromUri?.kind)
        assertEquals("10.0.0.15", fromUri?.host)

        val fromJson = QrPairParser.parse("""{"host":"192.168.0.8","port":8787,"pin":"998877","name":"Desk"}""")
        assertEquals(QrPairKind.COMPANION_PC, fromJson?.kind)
        assertEquals("Desk", fromJson?.name)
        assertEquals("998877", fromJson?.pin)
    }

    @Test
    fun rejectsPublicAndTunnelHostsInLanOnlyCheck() {
        val publicHost = QrPairParser.parse("nuviodesk://pair?host=8.8.8.8&port=8787&pin=482915")!!
        val tunnelHost = QrPairParser.parse(
            "nuviodesk://pair?host=demo.trycloudflare.com&port=443&pin=482915",
        )!!
        val lanHost = QrPairParser.parse("nuviodesk://pair?host=172.16.10.2&port=8787&pin=482915")!!

        assertFalse(QrPairParser.isSafeLanPairTarget(publicHost))
        assertFalse(QrPairParser.isSafeLanPairTarget(tunnelHost))
        assertTrue(QrPairParser.isSafeLanPairTarget(lanHost))
    }
}
