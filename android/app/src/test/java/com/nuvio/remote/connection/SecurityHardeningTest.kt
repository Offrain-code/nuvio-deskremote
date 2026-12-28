package com.nuvio.remote.connection

import com.nuvio.remote.MainActivity
import com.nuvio.remote.discovery.PcService
import com.nuvio.remote.discovery.parseDiscoveryPacket
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class SecurityHardeningTest {
    @Test
    fun `buildWsUrl enforces LAN or WSS tunnel and never embeds auth token in URL`() {
        assertEquals("ws://192.168.1.25:8787", EndpointUrlResolver.buildWsUrl("192.168.1.25", 8787))
        assertEquals("ws://10.0.0.5:8787", EndpointUrlResolver.buildWsUrl("http://10.0.0.5:8765/", 8787))
        assertEquals(
            "wss://demo-host.trycloudflare.com",
            EndpointUrlResolver.buildWsUrl("https://demo-host.trycloudflare.com/", 8787),
        )
        assertNull(EndpointUrlResolver.buildWsUrl("", 8787))
        assertNull(EndpointUrlResolver.buildWsUrl("Remote • abcdef", 8787))
        assertNull(EndpointUrlResolver.buildWsUrl("8.8.8.8", 8787))
        assertNull(EndpointUrlResolver.buildWsUrl("evil.example.com", 8787))
        assertNull(EndpointUrlResolver.buildWsUrl("192.168.1.999", 8787))
    }

    @Test
    fun `buildLanHttpUrl restricts pairing strictly to private LAN hosts`() {
        assertEquals(
            "http://192.168.1.25:8765/api/v1/pair",
            EndpointUrlResolver.buildLanHttpUrl("192.168.1.25", 8765, "/api/v1/pair"),
        )
        assertNull(EndpointUrlResolver.buildLanHttpUrl("", 8765, "/api/v1/pair"))
        assertNull(EndpointUrlResolver.buildLanHttpUrl("https://demo.trycloudflare.com", 8765, "/api/v1/pair"))
        assertNull(EndpointUrlResolver.buildLanHttpUrl("https://nuvio-sala.example.com", 8765, "/api/v1/pair"))
        assertNull(EndpointUrlResolver.buildLanHttpUrl("203.0.113.5", 8765, "/api/v1/pair"))
    }

    @Test
    fun `validateTunnelUrl accepts Quick Tunnel, Tailscale and custom FQDNs and rejects invalid or LAN inputs`() {
        assertEquals(
            TunnelUrlValidation.Valid("https://abc-123.trycloudflare.com"),
            EndpointUrlResolver.validateTunnelUrl("https://abc-123.trycloudflare.com/"),
        )
        assertEquals(
            TunnelUrlValidation.Valid("https://abc-123.trycloudflare.com"),
            EndpointUrlResolver.validateTunnelUrl("wss://ABC-123.TryCloudflare.com"),
        )
        assertEquals(
            TunnelUrlValidation.Valid("https://home-pc.tailnet.ts.net"),
            EndpointUrlResolver.validateTunnelUrl("https://home-pc.tailnet.ts.net/"),
        )
        assertEquals(
            TunnelUrlValidation.Valid("https://nuvio-sala.example.com"),
            EndpointUrlResolver.validateTunnelUrl("https://nuvio-sala.example.com/"),
        )
        assertTrue(EndpointUrlResolver.isAllowedTunnelUrl("https://nuvio-sala.example.com"))
        assertTrue(EndpointUrlResolver.isAllowedTunnelUrl("wss://nuvio-sala.example.com"))

        // Local addresses must return LocalAddressNotAllowed
        assertEquals(
            TunnelUrlValidation.LocalAddressNotAllowed,
            EndpointUrlResolver.validateTunnelUrl("192.168.1.25"),
        )
        assertEquals(
            TunnelUrlValidation.LocalAddressNotAllowed,
            EndpointUrlResolver.validateTunnelUrl("http://10.0.0.5:8787"),
        )
        assertEquals(
            TunnelUrlValidation.LocalAddressNotAllowed,
            EndpointUrlResolver.validateTunnelUrl("https://localhost"),
        )
        assertEquals(
            TunnelUrlValidation.LocalAddressNotAllowed,
            EndpointUrlResolver.validateTunnelUrl("http://pc-sala.local:8787"),
        )

        // Malformed / insecure / disallowed formats must return InvalidFormat
        assertEquals(
            TunnelUrlValidation.InvalidFormat,
            EndpointUrlResolver.validateTunnelUrl("http://abc-123.trycloudflare.com"),
        )
        assertEquals(
            TunnelUrlValidation.InvalidFormat,
            EndpointUrlResolver.validateTunnelUrl("ws://nuvio-sala.example.com"),
        )
        assertEquals(
            TunnelUrlValidation.InvalidFormat,
            EndpointUrlResolver.validateTunnelUrl("https://user@abc-123.trycloudflare.com"),
        )
        assertEquals(
            TunnelUrlValidation.InvalidFormat,
            EndpointUrlResolver.validateTunnelUrl("https://nuvio-sala.example.com:8787"),
        )
        assertEquals(
            TunnelUrlValidation.InvalidFormat,
            EndpointUrlResolver.validateTunnelUrl("https://nuvio-sala.example.com/path"),
        )
        assertEquals(
            TunnelUrlValidation.InvalidFormat,
            EndpointUrlResolver.validateTunnelUrl("https://nuvio-sala.example.com?a=1"),
        )
        assertEquals(
            TunnelUrlValidation.InvalidFormat,
            EndpointUrlResolver.validateTunnelUrl("https://192.0.2.10"),
        )
        assertEquals(
            TunnelUrlValidation.InvalidFormat,
            EndpointUrlResolver.validateTunnelUrl("https://singlelabel"),
        )
        assertEquals(
            TunnelUrlValidation.InvalidFormat,
            EndpointUrlResolver.validateTunnelUrl("https://-bad.example.com"),
        )
        assertEquals(
            TunnelUrlValidation.InvalidFormat,
            EndpointUrlResolver.validateTunnelUrl("https://bad-.example.com"),
        )
        assertEquals(
            TunnelUrlValidation.InvalidFormat,
            EndpointUrlResolver.validateTunnelUrl("https://nuvio.example.1"),
        )
        assertEquals(
            TunnelUrlValidation.InvalidFormat,
            EndpointUrlResolver.validateTunnelUrl(""),
        )
        assertFalse(EndpointUrlResolver.isAllowedTunnelUrl("http://abc-123.trycloudflare.com"))
        assertFalse(EndpointUrlResolver.isAllowedTunnelUrl("https://user@abc-123.trycloudflare.com"))
        assertFalse(EndpointUrlResolver.isAllowedTunnelUrl("https://192.0.2.10"))
    }

    @Test
    fun `buildHealthUrl uses custom port on LAN, HTTPS on tunnels and custom FQDNs, and rejects public IP`() {
        assertEquals(
            "http://192.168.1.25:9999/health",
            EndpointUrlResolver.buildHealthUrl("192.168.1.25", 9999),
        )
        assertEquals(
            "http://10.0.0.5:8787/health",
            EndpointUrlResolver.buildHealthUrl("10.0.0.5", 8787),
        )
        assertEquals(
            "https://demo-host.trycloudflare.com/health",
            EndpointUrlResolver.buildHealthUrl("https://demo-host.trycloudflare.com", 8787),
        )
        assertEquals(
            "https://demo-host.trycloudflare.com/health",
            EndpointUrlResolver.buildHealthUrl("demo-host.trycloudflare.com", 8787),
        )
        assertEquals(
            "https://nuvio-sala.example.com/health",
            EndpointUrlResolver.buildHealthUrl("https://nuvio-sala.example.com", 8787),
        )
        assertNull(EndpointUrlResolver.buildHealthUrl("8.8.8.8", 8787))
        assertNull(EndpointUrlResolver.buildHealthUrl("192.0.2.10", 8787))
        assertNull(EndpointUrlResolver.buildHealthUrl("https://user@demo-host.trycloudflare.com", 8787))
        assertNull(EndpointUrlResolver.buildHealthUrl("", 8787))
    }

    @Test
    fun `parseDiscoveryPacket ignores spoofed JSON ip and rejects non-LAN senders`() {
        val spoofedJson =
            """{"status":"FOUND","server_id":"srv-pc","server_name":"HTPC","ip":"10.0.0.99","port":8787}"""
        val parsed = parseDiscoveryPacket(spoofedJson, senderIp = "192.168.1.40")
        assertNotNull(parsed)
        assertEquals("192.168.1.40", parsed!!.ip)
        assertEquals("srv-pc", parsed.serverId)
        assertEquals("HTPC", parsed.hostname)
        assertEquals(8787, parsed.port)

        assertNull(parseDiscoveryPacket(spoofedJson, senderIp = "203.0.113.9"))
        assertNull(parseDiscoveryPacket("""{"status":"FOUND","port":99999}""", senderIp = "192.168.1.40"))
    }

    @Test
    fun `shouldAutoConnectDiscovered blocks zero-click hijacking on untrusted Wi-Fi`() {
        val roguePc = PcService(hostname = "Rogue", ip = "192.168.1.88", port = 8787, serverId = "srv-rogue")
        val samePcNewIp = PcService(hostname = "Home", ip = "192.168.1.77", port = 8787, serverId = "srv-home")
        val sameIpNoId = PcService(hostname = "Home", ip = "192.168.1.50", port = 8787, serverId = "")

        assertFalse(MainActivity.shouldAutoConnectDiscovered(false, "", null, samePcNewIp))
        assertFalse(MainActivity.shouldAutoConnectDiscovered(true, "192.168.1.50", "srv-home", roguePc))
        assertTrue(MainActivity.shouldAutoConnectDiscovered(true, "192.168.1.50", "srv-home", samePcNewIp))
        assertTrue(MainActivity.shouldAutoConnectDiscovered(true, "192.168.1.50", "srv-home", sameIpNoId))
    }
}
