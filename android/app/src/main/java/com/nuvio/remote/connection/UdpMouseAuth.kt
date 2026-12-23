package com.nuvio.remote.connection

import java.security.MessageDigest
import javax.crypto.Mac
import javax.crypto.spec.SecretKeySpec

/**
 * Deterministic HMAC-SHA256 authentication for the UDP mouse fast-path (port 8768).
 * Mirrors `server/src/udpAuth.ts` byte-for-byte:
 * - tokenHash = SHA-256(token.trim()) lowercase hex
 * - sessionId (uint32 BE) = SHA-256("nuvio-udp-sid-v1:" + tokenHash)[0..4]
 * - udpKey (32B) = SHA-256("nuvio-udp-key-v1:" + tokenHash)
 */
object UdpMouseAuth {
    const val UDP_MOUSE_REL_OPCODE: Byte = 0x12
    const val UDP_MOUSE_ABS_OPCODE: Byte = 0x13
    const val UDP_MOUSE_REL_LENGTH: Int = 17
    const val UDP_MOUSE_ABS_LENGTH: Int = 18
    const val UDP_HMAC_TAG_LENGTH: Int = 8

    private const val HMAC_ALGO = "HmacSHA256"
    private const val SID_PREFIX = "nuvio-udp-sid-v1:"
    private const val KEY_PREFIX = "nuvio-udp-key-v1:"
    private val HEX_DIGITS = "0123456789abcdef".toCharArray()

    data class Credentials(
        val tokenHash: String,
        val sessionId: Int,
        val key: ByteArray,
    ) {
        override fun equals(other: Any?): Boolean {
            if (this === other) return true
            if (other !is Credentials) return false
            return tokenHash == other.tokenHash && sessionId == other.sessionId && key.contentEquals(other.key)
        }

        override fun hashCode(): Int {
            var result = tokenHash.hashCode()
            result = 31 * result + sessionId
            result = 31 * result + key.contentHashCode()
            return result
        }
    }

    fun deriveCredentials(rawToken: String): Credentials? {
        val normalized = rawToken.trim()
        if (normalized.isEmpty()) return null
        val tokenHash = toHexLower(sha256(normalized.toByteArray(Charsets.UTF_8)))
        val sidDigest = sha256((SID_PREFIX + tokenHash).toByteArray(Charsets.UTF_8))
        val sessionId = readInt32Be(sidDigest, 0)
        val key = sha256((KEY_PREFIX + tokenHash).toByteArray(Charsets.UTF_8))
        return Credentials(tokenHash = tokenHash, sessionId = sessionId, key = key)
    }

    internal fun sha256(input: ByteArray): ByteArray = MessageDigest.getInstance("SHA-256").digest(input)

    internal fun toHexLower(bytes: ByteArray): String {
        val chars = CharArray(bytes.size * 2)
        for (i in bytes.indices) {
            val v = bytes[i].toInt() and 0xFF
            chars[i * 2] = HEX_DIGITS[v ushr 4]
            chars[i * 2 + 1] = HEX_DIGITS[v and 0x0F]
        }
        return String(chars)
    }

    private fun readInt32Be(bytes: ByteArray, offset: Int): Int = ((bytes[offset].toInt() and 0xFF) shl 24) or
        ((bytes[offset + 1].toInt() and 0xFF) shl 16) or
        ((bytes[offset + 2].toInt() and 0xFF) shl 8) or
        (bytes[offset + 3].toInt() and 0xFF)

    internal fun writeInt16Be(out: ByteArray, offset: Int, value: Int) {
        val clamped = value.coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
        out[offset] = ((clamped ushr 8) and 0xFF).toByte()
        out[offset + 1] = (clamped and 0xFF).toByte()
    }

    internal fun writeUInt16Be(out: ByteArray, offset: Int, value: Int) {
        val clamped = value.coerceIn(0, 65535)
        out[offset] = ((clamped ushr 8) and 0xFF).toByte()
        out[offset + 1] = (clamped and 0xFF).toByte()
    }

    internal fun writeInt32Be(out: ByteArray, offset: Int, value: Int) {
        out[offset] = ((value ushr 24) and 0xFF).toByte()
        out[offset + 1] = ((value ushr 16) and 0xFF).toByte()
        out[offset + 2] = ((value ushr 8) and 0xFF).toByte()
        out[offset + 3] = (value and 0xFF).toByte()
    }

    /**
     * Single-writer cached signer used on the pointer coroutine to avoid reallocating
     * SHA-256 credentials or HMAC engines on every pointer frame.
     */
    class Signer {
        private var cachedToken: String = ""
        private var cachedCreds: Credentials? = null
        private var cachedMac: Mac? = null

        private fun resolve(rawToken: String): Pair<Credentials, Mac>? {
            val trimmed = rawToken.trim()
            if (trimmed.isEmpty()) {
                cachedToken = ""
                cachedCreds = null
                cachedMac = null
                return null
            }
            val currentCreds = cachedCreds
            val currentMac = cachedMac
            if (trimmed == cachedToken && currentCreds != null && currentMac != null) {
                return currentCreds to currentMac
            }
            val creds = deriveCredentials(trimmed) ?: return null
            val mac = Mac.getInstance(HMAC_ALGO).apply {
                init(SecretKeySpec(creds.key, HMAC_ALGO))
            }
            cachedToken = trimmed
            cachedCreds = creds
            cachedMac = mac
            return creds to mac
        }

        /**
         * Writes an authenticated relative packet (`0x12`, 17 bytes) into [out].
         * Returns `false` when no valid token is available or [out] is too small.
         */
        fun writeRelativePacket(rawToken: String, dx: Int, dy: Int, out: ByteArray): Boolean {
            if (out.size < UDP_MOUSE_REL_LENGTH) return false
            val (creds, mac) = resolve(rawToken) ?: return false
            out[0] = UDP_MOUSE_REL_OPCODE
            writeInt16Be(out, 1, dx)
            writeInt16Be(out, 3, dy)
            writeInt32Be(out, 5, creds.sessionId)
            mac.reset()
            mac.update(out, 0, 9)
            val tag = mac.doFinal()
            System.arraycopy(tag, 0, out, 9, UDP_HMAC_TAG_LENGTH)
            return true
        }

        /**
         * Writes an authenticated absolute packet (`0x13`, 18 bytes) into [out].
         * Returns `false` when no valid token is available or [out] is too small.
         */
        fun writeAbsolutePacket(rawToken: String, monitor: Int, ix: Int, iy: Int, out: ByteArray): Boolean {
            if (out.size < UDP_MOUSE_ABS_LENGTH) return false
            val (creds, mac) = resolve(rawToken) ?: return false
            out[0] = UDP_MOUSE_ABS_OPCODE
            out[1] = monitor.coerceIn(0, 255).toByte()
            writeUInt16Be(out, 2, ix)
            writeUInt16Be(out, 4, iy)
            writeInt32Be(out, 6, creds.sessionId)
            mac.reset()
            mac.update(out, 0, 10)
            val tag = mac.doFinal()
            System.arraycopy(tag, 0, out, 10, UDP_HMAC_TAG_LENGTH)
            return true
        }
    }
}
