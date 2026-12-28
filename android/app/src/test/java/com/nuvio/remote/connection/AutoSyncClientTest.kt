package com.nuvio.remote.connection

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Base64
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

class AutoSyncClientTest {
    private val syncId = "0123456789abcdef0123456789abcdef"
    private val keyBytes = ByteArray(32) { idx -> (idx * 7 + 3).toByte() }
    private val ivBytes = ByteArray(12) { idx -> (idx * 5 + 11).toByte() }
    private val syncKeyB64: String = Base64.getEncoder().encodeToString(keyBytes)
    private val ivB64: String = Base64.getEncoder().encodeToString(ivBytes)

    private fun encrypt(plaintextJson: String, aadSyncId: String = syncId): String {
        val cipher = Cipher.getInstance("AES/GCM/NoPadding")
        cipher.init(
            Cipher.ENCRYPT_MODE,
            SecretKeySpec(keyBytes, "AES"),
            GCMParameterSpec(128, ivBytes),
        )
        cipher.updateAAD(AutoSyncClient.buildAad(aadSyncId))
        val encrypted = cipher.doFinal(plaintextJson.toByteArray(Charsets.UTF_8))
        return Base64.getEncoder().encodeToString(encrypted)
    }

    @Test
    fun `decryptAutoSyncPayload succeeds for valid AES-256-GCM payload with matching AAD and serverId`() {
        val json = JSONObject()
            .put("v", 1)
            .put("tunnelUrl", "https://demo-pc.trycloudflare.com/")
            .put("serverId", "srv-abc123")
            .put("updatedAt", 1735400000000L)
            .toString()
        val ciphertext = encrypt(json)

        val result = AutoSyncClient.decryptAutoSyncPayload(
            syncId = syncId,
            syncKeyBase64 = syncKeyB64,
            ivBase64 = ivB64,
            ciphertextBase64 = ciphertext,
            expectedServerId = "srv-abc123",
        )

        assertTrue(result is AutoSyncResult.Success)
        val payload = (result as AutoSyncResult.Success).payload
        assertEquals(1, payload.version)
        assertEquals("https://demo-pc.trycloudflare.com", payload.tunnelUrl)
        assertEquals("srv-abc123", payload.serverId)
        assertEquals(1735400000000L, payload.updatedAt)
    }

    @Test
    fun `decryptAutoSyncPayload rejects tampered AAD`() {
        val json = JSONObject()
            .put("v", 1)
            .put("tunnelUrl", "https://demo-pc.trycloudflare.com")
            .put("serverId", "srv-abc123")
            .put("updatedAt", 100L)
            .toString()
        val ciphertext = encrypt(json, aadSyncId = syncId)

        val result = AutoSyncClient.decryptAutoSyncPayload(
            syncId = "fedcba9876543210fedcba9876543210",
            syncKeyBase64 = syncKeyB64,
            ivBase64 = ivB64,
            ciphertextBase64 = ciphertext,
            expectedServerId = "srv-abc123",
        )

        assertEquals(AutoSyncResult.Failure("decrypt_failed"), result)
    }

    @Test
    fun `decryptAutoSyncPayload rejects tampered ciphertext tag`() {
        val json = JSONObject()
            .put("v", 1)
            .put("tunnelUrl", "https://demo-pc.trycloudflare.com")
            .put("serverId", "srv-abc123")
            .put("updatedAt", 100L)
            .toString()
        val ciphertextBytes = Base64.getDecoder().decode(encrypt(json))
        ciphertextBytes[ciphertextBytes.lastIndex] = (ciphertextBytes.last().toInt() xor 0xFF).toByte()
        val tamperedB64 = Base64.getEncoder().encodeToString(ciphertextBytes)

        val result = AutoSyncClient.decryptAutoSyncPayload(
            syncId = syncId,
            syncKeyBase64 = syncKeyB64,
            ivBase64 = ivB64,
            ciphertextBase64 = tamperedB64,
            expectedServerId = "srv-abc123",
        )

        assertEquals(AutoSyncResult.Failure("decrypt_failed"), result)
    }

    @Test
    fun `decryptAutoSyncPayload rejects local and invalid tunnel URLs`() {
        listOf(
            "http://192.168.0.10:8787",
            "https://192.168.0.10",
            "http://demo-pc.trycloudflare.com",
            "not-a-url",
        ).forEach { badUrl ->
            val json = JSONObject()
                .put("v", 1)
                .put("tunnelUrl", badUrl)
                .put("serverId", "srv-abc123")
                .put("updatedAt", 100L)
                .toString()
            val result = AutoSyncClient.decryptAutoSyncPayload(
                syncId = syncId,
                syncKeyBase64 = syncKeyB64,
                ivBase64 = ivB64,
                ciphertextBase64 = encrypt(json),
                expectedServerId = "srv-abc123",
            )
            assertEquals("Expected failure for $badUrl", AutoSyncResult.Failure("invalid_tunnel_url"), result)
        }
    }

    @Test
    fun `decryptAutoSyncPayload rejects mismatched serverId`() {
        val json = JSONObject()
            .put("v", 1)
            .put("tunnelUrl", "https://demo-pc.trycloudflare.com")
            .put("serverId", "srv-other")
            .put("updatedAt", 100L)
            .toString()

        val result = AutoSyncClient.decryptAutoSyncPayload(
            syncId = syncId,
            syncKeyBase64 = syncKeyB64,
            ivBase64 = ivB64,
            ciphertextBase64 = encrypt(json),
            expectedServerId = "srv-expected",
        )

        assertEquals(AutoSyncResult.Failure("server_id_mismatch"), result)
    }

    @Test
    fun `parseAutoSyncConfig validates enabled flag endpoint syncId and key length`() {
        val disabled = JSONObject().put("enabled", false)
        assertNull(AutoSyncClient.parseAutoSyncConfig(disabled))

        val validObj = JSONObject()
            .put("enabled", true)
            .put("endpoint", "https://nuvio-sync.example.workers.dev/")
            .put("syncId", syncId.uppercase())
            .put("syncKey", syncKeyB64)
        val parsed = AutoSyncClient.parseAutoSyncConfig(validObj)
        assertNotNull(parsed)
        assertEquals("https://nuvio-sync.example.workers.dev", parsed!!.endpoint)
        assertEquals(syncId, parsed.syncId)

        val badKey = JSONObject()
            .put("enabled", true)
            .put("endpoint", "https://nuvio-sync.example.workers.dev")
            .put("syncId", syncId)
            .put("syncKey", Base64.getEncoder().encodeToString(ByteArray(16)))
        assertNull(AutoSyncClient.parseAutoSyncConfig(badKey))
    }
}
