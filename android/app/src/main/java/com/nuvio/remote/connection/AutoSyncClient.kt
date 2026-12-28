package com.nuvio.remote.connection

import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.io.InputStream
import java.util.Base64
import java.util.concurrent.TimeUnit
import javax.crypto.Cipher
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec

/**
 * Provisioned E2E Auto-Sync configuration delivered by the PC over the authenticated WebSocket.
 * Never log [syncKey].
 */
data class AutoSyncConfig(
    val endpoint: String,
    val syncId: String,
    val syncKey: String,
)

data class AutoSyncPayload(
    val version: Int,
    val tunnelUrl: String,
    val serverId: String,
    val updatedAt: Long,
)

sealed interface AutoSyncUiState {
    data object Idle : AutoSyncUiState
    data object Fetching : AutoSyncUiState
    data class Updated(val url: String) : AutoSyncUiState
    data class Failed(val reason: String) : AutoSyncUiState
}

sealed interface AutoSyncResult {
    data class Success(val payload: AutoSyncPayload) : AutoSyncResult
    data class Failure(val reason: String) : AutoSyncResult
}

/**
 * HTTPS-only client for fetching and decrypting the PC's E2E-encrypted Quick Tunnel URL
 * from a user-hosted Cloudflare Worker (`GET <endpoint>/v1/sync/<syncId>`).
 */
class AutoSyncClient(
    private val http: OkHttpClient = defaultHttpClient(),
) {
    fun fetchLatestTunnel(config: AutoSyncConfig, expectedServerId: String?): AutoSyncResult {
        val validation = EndpointUrlResolver.validateTunnelUrl(config.endpoint)
        if (validation !is TunnelUrlValidation.Valid) {
            return AutoSyncResult.Failure("invalid_endpoint")
        }
        val syncId = config.syncId.trim().lowercase()
        if (!SYNC_ID_REGEX.matches(syncId)) {
            return AutoSyncResult.Failure("invalid_sync_id")
        }
        val url = "${validation.normalizedUrl}/v1/sync/$syncId"
        val request = runCatching {
            Request.Builder().url(url).get().build()
        }.getOrElse {
            return AutoSyncResult.Failure("invalid_endpoint")
        }
        return runCatching {
            http.newCall(request).execute().use { resp ->
                if (!resp.isSuccessful) {
                    return@use AutoSyncResult.Failure("http_${resp.code}")
                }
                val stream = resp.body?.byteStream() ?: return@use AutoSyncResult.Failure("empty_body")
                val bodyBytes = readLimitedBytes(stream, MAX_RESPONSE_BYTES)
                    ?: return@use AutoSyncResult.Failure("body_too_large")
                val envelope = runCatching { JSONObject(String(bodyBytes, Charsets.UTF_8)) }.getOrNull()
                    ?: return@use AutoSyncResult.Failure("invalid_json")
                val version = envelope.optInt("v", -1)
                if (version != PAYLOAD_VERSION) {
                    return@use AutoSyncResult.Failure("unsupported_version")
                }
                val iv = envelope.optString("iv", "").trim()
                val ciphertext = envelope.optString("ciphertext", "").trim()
                decryptAutoSyncPayload(
                    syncId = syncId,
                    syncKeyBase64 = config.syncKey,
                    ivBase64 = iv,
                    ciphertextBase64 = ciphertext,
                    expectedServerId = expectedServerId,
                )
            }
        }.getOrElse {
            AutoSyncResult.Failure("network_error")
        }
    }

    companion object {
        const val PAYLOAD_VERSION = 1
        const val KEY_LENGTH_BYTES = 32
        const val IV_LENGTH_BYTES = 12
        const val GCM_TAG_BITS = 128
        const val GCM_TAG_BYTES = 16
        const val MAX_RESPONSE_BYTES = 8 * 1024
        private const val TIMEOUT_SECONDS = 8L
        private val SYNC_ID_REGEX = Regex("^[0-9a-f]{32}$")

        fun defaultHttpClient(): OkHttpClient = OkHttpClient.Builder()
            .connectTimeout(TIMEOUT_SECONDS, TimeUnit.SECONDS)
            .readTimeout(TIMEOUT_SECONDS, TimeUnit.SECONDS)
            .callTimeout(TIMEOUT_SECONDS, TimeUnit.SECONDS)
            .followRedirects(false)
            .followSslRedirects(false)
            .build()

        fun buildAad(syncId: String): ByteArray = "nuvio-autosync-v1:${syncId.trim()}".toByteArray(Charsets.UTF_8)

        fun parseAutoSyncConfig(obj: JSONObject?): AutoSyncConfig? {
            if (obj == null || !obj.optBoolean("enabled", false)) return null
            val endpointValidation = EndpointUrlResolver.validateTunnelUrl(obj.optString("endpoint", "").trim())
            val syncId = obj.optString("syncId", "").trim().lowercase()
            val syncKey = obj.optString("syncKey", "").trim()
            val keyBytes = decodeBase64(syncKey)?.takeIf { it.size == KEY_LENGTH_BYTES }
            val hasValidEndpoint = endpointValidation is TunnelUrlValidation.Valid
            val hasValidSyncId = SYNC_ID_REGEX.matches(syncId)
            return if (hasValidEndpoint && hasValidSyncId && keyBytes != null) {
                AutoSyncConfig(
                    endpoint = (endpointValidation as TunnelUrlValidation.Valid).normalizedUrl,
                    syncId = syncId,
                    syncKey = syncKey,
                )
            } else {
                null
            }
        }

        fun decryptAutoSyncPayload(
            syncId: String,
            syncKeyBase64: String,
            ivBase64: String,
            ciphertextBase64: String,
            expectedServerId: String?,
        ): AutoSyncResult {
            val cleanSyncId = syncId.trim()
            val keyBytes = decodeBase64(syncKeyBase64.trim())?.takeIf { it.size == KEY_LENGTH_BYTES }
            val ivBytes = decodeBase64(ivBase64.trim())?.takeIf { it.size == IV_LENGTH_BYTES }
            val cipherBytes = decodeBase64(ciphertextBase64.trim())?.takeIf { it.size >= GCM_TAG_BYTES }
            return when {
                keyBytes == null -> AutoSyncResult.Failure("invalid_key")
                ivBytes == null -> AutoSyncResult.Failure("invalid_iv")
                cipherBytes == null -> AutoSyncResult.Failure("invalid_ciphertext")
                else -> decryptAndValidatePayload(cleanSyncId, keyBytes, ivBytes, cipherBytes, expectedServerId)
            }
        }

        private fun decryptAndValidatePayload(
            cleanSyncId: String,
            keyBytes: ByteArray,
            ivBytes: ByteArray,
            cipherBytes: ByteArray,
            expectedServerId: String?,
        ): AutoSyncResult {
            val plaintext = runCatching {
                val cipher = Cipher.getInstance("AES/GCM/NoPadding")
                cipher.init(
                    Cipher.DECRYPT_MODE,
                    SecretKeySpec(keyBytes, "AES"),
                    GCMParameterSpec(GCM_TAG_BITS, ivBytes),
                )
                cipher.updateAAD(buildAad(cleanSyncId))
                cipher.doFinal(cipherBytes)
            }.getOrNull() ?: return AutoSyncResult.Failure("decrypt_failed")

            val obj = runCatching { JSONObject(String(plaintext, Charsets.UTF_8)) }.getOrNull()
                ?: return AutoSyncResult.Failure("invalid_plaintext")
            return validatePlaintextObject(obj, expectedServerId)
        }

        private fun validatePlaintextObject(obj: JSONObject, expectedServerId: String?): AutoSyncResult {
            val version = obj.optInt("v", -1)
            val urlValidation = EndpointUrlResolver.validateTunnelUrl(obj.optString("tunnelUrl", "").trim())
            val payloadServerId = obj.optString("serverId", "").trim()
            val expected = expectedServerId?.trim().orEmpty()
            val serverMismatch = expected.isNotEmpty() && payloadServerId.isNotEmpty() && expected != payloadServerId
            return when {
                version != PAYLOAD_VERSION -> AutoSyncResult.Failure("unsupported_version")
                urlValidation !is TunnelUrlValidation.Valid -> AutoSyncResult.Failure("invalid_tunnel_url")
                serverMismatch -> AutoSyncResult.Failure("server_id_mismatch")
                else -> AutoSyncResult.Success(
                    AutoSyncPayload(
                        version = version,
                        tunnelUrl = urlValidation.normalizedUrl,
                        serverId = payloadServerId,
                        updatedAt = obj.optLong("updatedAt", 0L),
                    ),
                )
            }
        }

        private fun decodeBase64(raw: String): ByteArray? {
            if (raw.isEmpty()) return null
            val normalized = raw.replace("\n", "").replace("\r", "")
            return runCatching { Base64.getDecoder().decode(normalized) }.getOrNull()
        }

        private fun readLimitedBytes(input: InputStream, maxBytes: Int): ByteArray? {
            val buffer = ByteArray(1024)
            val out = ByteArrayOutputStream()
            while (true) {
                val read = input.read(buffer)
                if (read <= 0) break
                if (out.size() + read > maxBytes) return null
                out.write(buffer, 0, read)
            }
            return out.toByteArray()
        }
    }
}
