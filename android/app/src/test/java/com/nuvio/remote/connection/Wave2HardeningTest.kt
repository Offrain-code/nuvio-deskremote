package com.nuvio.remote.connection

import com.nuvio.remote.share.ShareToPcClient
import com.nuvio.remote.webrtc.resolveEffectiveIceServers
import com.nuvio.remote.webrtc.shouldRebuildForEarlyIceServers
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class Wave2HardeningTest {
    @Test
    fun `resolveLanPort uses saved custom port on LAN and during tunnel fallback`() {
        assertEquals(9000, resolveLanPort(targetHostIsTunnel = false, targetPort = 9000, preferredLanPort = 8787))
        assertEquals(9000, resolveLanPort(targetHostIsTunnel = true, targetPort = 443, preferredLanPort = 9000))
        assertEquals(8787, resolveLanPort(targetHostIsTunnel = true, targetPort = 443, preferredLanPort = 0))
    }

    @Test
    fun `isCellularOnlyTransport returns true only when cellular is active without wifi`() {
        assertTrue(isCellularOnlyTransport(hasWifi = false, hasCellular = true))
        assertFalse(isCellularOnlyTransport(hasWifi = true, hasCellular = true))
        assertFalse(isCellularOnlyTransport(hasWifi = true, hasCellular = false))
        assertFalse(isCellularOnlyTransport(hasWifi = false, hasCellular = false))
    }

    @Test
    fun `resolveReconnectTarget goes straight to tunnel on cellular only`() {
        val tunnel = "https://pc-home.example.com"
        val lan = "192.0.2.10"
        for (attempt in 0..5) {
            assertEquals(
                tunnel to DEFAULT_TUNNEL_PORT,
                resolveReconnectTarget(
                    attempt = attempt,
                    hostToUse = lan,
                    lanHost = lan,
                    lanPort = 9123,
                    targetPort = 9123,
                    savedTun = tunnel,
                    cellularOnly = true,
                ),
            )
        }
        assertEquals(300L, computeReconnectDelayMs(0, lan, tunnel, cellularOnly = true))
        assertEquals(800L, computeReconnectDelayMs(1, lan, tunnel, cellularOnly = true))
    }

    @Test
    fun `resolveReconnectTarget alternates using saved custom LAN port on wifi`() {
        val tunnel = "https://pc-home.example.com"
        val lan = "192.0.2.10"
        assertEquals(
            lan to 9123,
            resolveReconnectTarget(
                attempt = 0,
                hostToUse = lan,
                lanHost = lan,
                lanPort = 9123,
                targetPort = 9123,
                savedTun = tunnel,
                cellularOnly = false,
            ),
        )
        assertEquals(
            tunnel to DEFAULT_TUNNEL_PORT,
            resolveReconnectTarget(
                attempt = 1,
                hostToUse = lan,
                lanHost = lan,
                lanPort = 9123,
                targetPort = 9123,
                savedTun = tunnel,
                cellularOnly = false,
            ),
        )
        assertEquals(
            lan to 9123,
            resolveReconnectTarget(
                attempt = 1,
                hostToUse = tunnel,
                lanHost = lan,
                lanPort = 9123,
                targetPort = DEFAULT_TUNNEL_PORT,
                savedTun = tunnel,
                cellularOnly = false,
            ),
        )
    }

    @Test
    fun `resolveReconnectTarget falls back to LAN when cellular only has no saved tunnel`() {
        val lan = "192.0.2.10"
        assertEquals(
            lan to 9123,
            resolveReconnectTarget(
                attempt = 0,
                hostToUse = lan,
                lanHost = lan,
                lanPort = 9123,
                targetPort = 9123,
                savedTun = null,
                cellularOnly = true,
            ),
        )
    }

    @Test
    fun `parseIceServersJson parses array and single urls with turn credentials`() {
        val arr = JSONArray()
            .put(
                JSONObject()
                    .put("urls", JSONArray().put("stun:stun.example.com:3478")),
            )
            .put(
                JSONObject()
                    .put("urls", "turns:turn.example.com:443?transport=tcp")
                    .put("username", "demo-user")
                    .put("credential", "demo-pass"),
            )
            .put(JSONObject().put("urls", ""))
        val parsed = parseIceServersJson(arr)
        assertEquals(2, parsed.size)
        assertEquals(listOf("stun:stun.example.com:3478"), parsed[0].urls)
        assertEquals(listOf("turns:turn.example.com:443?transport=tcp"), parsed[1].urls)
        assertEquals("demo-user", parsed[1].username)
        assertEquals("demo-pass", parsed[1].credential)
        assertTrue(parseIceServersJson(null).isEmpty())
    }

    @Test
    fun `resolveEffectiveIceServers prefers handshake servers over STUN fallback`() {
        val handshake = listOf(
            NuvioConnection.IceServerConfig(
                urls = listOf("turn:turn.example.com:3478"),
                username = "u",
                credential = "p",
            ),
        )
        val fallback = listOf(
            NuvioConnection.IceServerConfig(urls = listOf("stun:stun.example.com:3478")),
        )
        val (selected, usedFallback) = resolveEffectiveIceServers(handshake, fallback)
        assertEquals(handshake, selected)
        assertFalse(usedFallback)

        val (selectedFb, usedFb) = resolveEffectiveIceServers(emptyList(), fallback)
        assertEquals(fallback, selectedFb)
        assertTrue(usedFb)
    }

    @Test
    fun `shouldRebuildForEarlyIceServers triggers only for tunnel fallback before first frame`() {
        val turnList = listOf(
            NuvioConnection.IceServerConfig(urls = listOf("turn:turn.example.com:3478")),
        )
        assertTrue(
            shouldRebuildForEarlyIceServers(
                isTunnel = true,
                usedFallbackIce = true,
                hasFirstFrame = false,
                currentStatus = "waiting_answer",
                incomingIceServers = turnList,
            ),
        )
        assertFalse(
            shouldRebuildForEarlyIceServers(
                isTunnel = true,
                usedFallbackIce = false,
                hasFirstFrame = false,
                currentStatus = "waiting_answer",
                incomingIceServers = turnList,
            ),
        )
        assertFalse(
            shouldRebuildForEarlyIceServers(
                isTunnel = true,
                usedFallbackIce = true,
                hasFirstFrame = true,
                currentStatus = "live",
                incomingIceServers = turnList,
            ),
        )
        assertFalse(
            shouldRebuildForEarlyIceServers(
                isTunnel = false,
                usedFallbackIce = true,
                hasFirstFrame = false,
                currentStatus = "offering",
                incomingIceServers = turnList,
            ),
        )
        assertFalse(
            shouldRebuildForEarlyIceServers(
                isTunnel = true,
                usedFallbackIce = true,
                hasFirstFrame = false,
                currentStatus = "closed",
                incomingIceServers = turnList,
            ),
        )
    }

    @Test
    fun `ShareToPcClient allows file upload only on non-tunnel LAN hosts`() {
        assertTrue(ShareToPcClient.isFileUploadAllowed("192.0.2.25"))
        assertFalse(ShareToPcClient.isFileUploadAllowed("https://pc-home.example.com"))
        assertFalse(ShareToPcClient.isFileUploadAllowed("https://demo.trycloudflare.com"))
        assertFalse(ShareToPcClient.isFileUploadAllowed(""))
    }
}
