package com.nuvio.remote.connection

import java.util.Locale

sealed class TunnelUrlValidation {
    data class Valid(val normalizedUrl: String) : TunnelUrlValidation()
    data object LocalAddressNotAllowed : TunnelUrlValidation()
    data object InvalidFormat : TunnelUrlValidation()
}

/**
 * Centralized endpoint validation and URL builder shared across connection, pairing,
 * discovery, and ShareActivity so cleartext traffic stays restricted to private LAN hosts
 * and remote access requires verified HTTPS/WSS tunnel endpoints.
 */
object EndpointUrlResolver {
    private val IPV4_REGEX = Regex("""^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$""")
    private val HOSTNAME_CHARS_REGEX = Regex("""^[a-z0-9.-]+$""")
    private val TLD_ALPHA_REGEX = Regex("""^[a-z]{2,}$""")
    private const val MAX_DNS_LABEL_LENGTH = 63

    fun stripSchemeAndSlash(raw: String): String = raw.trim()
        .removePrefix("wss://")
        .removePrefix("ws://")
        .removePrefix("https://")
        .removePrefix("http://")
        .trimEnd('/')

    fun extractHostOnly(raw: String): String {
        val cleaned = stripSchemeAndSlash(raw).substringBefore('/').substringBefore('?')
        if (cleaned.startsWith("[")) {
            return cleaned.substringAfter('[').substringBefore(']')
        }
        return cleaned.substringBefore(':').trim()
    }

    fun isRemoteTunnelHost(raw: String): Boolean {
        val trimmed = raw.trim().lowercase(Locale.ROOT)
        if (trimmed.isEmpty()) return false
        return trimmed.startsWith("wss://") ||
            trimmed.startsWith("https://") ||
            isKnownTunnelDomain(extractHostOnly(trimmed))
    }

    fun isKnownTunnelDomain(host: String): Boolean {
        val h = host.trim().lowercase(Locale.ROOT)
        return h.endsWith(".trycloudflare.com") ||
            h.endsWith(".ngrok-free.app") ||
            h.endsWith(".ngrok.io") ||
            h.endsWith(".ngrok.app")
    }

    /**
     * Validates a remote tunnel URL (Quick Tunnel or custom FQDN domain) before saving or connecting.
     * Accepts only `https://` or `wss://` with a valid public FQDN and normalizes to `https://<host>`.
     */
    fun validateTunnelUrl(raw: String): TunnelUrlValidation {
        val trimmed = raw.trim()
        if (trimmed.isEmpty() || trimmed.any { it.isWhitespace() } || trimmed.contains('@')) {
            return TunnelUrlValidation.InvalidFormat
        }
        val lower = trimmed.lowercase(Locale.ROOT)
        return when {
            lower.startsWith("https://") || lower.startsWith("wss://") -> validateSecureTunnelUrl(trimmed)
            lower.startsWith("http://") || lower.startsWith("ws://") || !lower.contains("://") -> {
                if (isPrivateLanHost(extractHostOnly(trimmed))) {
                    TunnelUrlValidation.LocalAddressNotAllowed
                } else {
                    TunnelUrlValidation.InvalidFormat
                }
            }
            else -> TunnelUrlValidation.InvalidFormat
        }
    }

    private fun validateSecureTunnelUrl(trimmed: String): TunnelUrlValidation {
        val afterScheme = trimmed.substringAfter("://")
        val hasForbiddenDelimiters = afterScheme.contains('?') ||
            afterScheme.contains('#') ||
            afterScheme.contains(':') ||
            afterScheme.startsWith('[') ||
            afterScheme.endsWith(']')
        if (hasForbiddenDelimiters) return TunnelUrlValidation.InvalidFormat
        val hostCandidate = afterScheme.trimEnd('/')
        if (hostCandidate.isEmpty() || hostCandidate.contains('/')) {
            return TunnelUrlValidation.InvalidFormat
        }
        val host = hostCandidate.lowercase(Locale.ROOT)
        return when {
            isPrivateLanHost(host) -> TunnelUrlValidation.LocalAddressNotAllowed
            isValidPublicFqdn(host) -> TunnelUrlValidation.Valid("https://$host")
            else -> TunnelUrlValidation.InvalidFormat
        }
    }

    private fun isValidPublicFqdn(host: String): Boolean {
        if (!host.contains('.') || !HOSTNAME_CHARS_REGEX.matches(host) || IPV4_REGEX.matches(host)) {
            return false
        }
        val labels = host.split('.')
        val allLabelsValid = labels.all { label ->
            label.isNotEmpty() &&
                label.length <= MAX_DNS_LABEL_LENGTH &&
                !label.startsWith('-') &&
                !label.endsWith('-')
        }
        return allLabelsValid && TLD_ALPHA_REGEX.matches(labels.last())
    }

    /** Validates a tunnel URL sent by the Companion server or entered manually before saving or connecting. */
    fun isAllowedTunnelUrl(raw: String): Boolean = validateTunnelUrl(raw) is TunnelUrlValidation.Valid

    /** Returns true only for RFC 1918 IPv4, link-local, loopback, or `.local` LAN hosts. */
    fun isPrivateLanHost(raw: String): Boolean {
        val host = extractHostOnly(raw).lowercase(Locale.ROOT)
        val hasInvalidChars = host.isEmpty() || host.contains('@') || host.any { it.isWhitespace() }
        if (hasInvalidChars) return false
        val isLocalName = host == "localhost" || host == "127.0.0.1" || host == "::1" || isMdnsLocalHost(host)
        return isLocalName || isPrivateIpv4(host)
    }

    private fun isMdnsLocalHost(host: String): Boolean =
        host.endsWith(".local") && HOSTNAME_CHARS_REGEX.matches(host) && host.length > ".local".length

    private fun isPrivateIpv4(host: String): Boolean {
        val octets = parseIpv4Octets(host) ?: return false
        val a = octets[0]
        val b = octets[1]
        return a == 10 || a == 127 || (a == 192 && b == 168) || (a == 172 && b in 16..31) || (a == 169 && b == 254)
    }

    private fun parseIpv4Octets(host: String): IntArray? {
        val match = IPV4_REGEX.matchEntire(host) ?: return null
        val values = IntArray(4)
        for (i in 0 until 4) {
            val octet = match.groupValues[i + 1].toIntOrNull() ?: return null
            if (octet !in 0..255) return null
            values[i] = octet
        }
        return values
    }

    /**
     * Builds a safe WebSocket URL without putting credentials in the query string.
     * Returns `null` when the target is empty, malformed, or a non-LAN cleartext host.
     */
    fun buildWsUrl(rawHost: String, port: Int): String? {
        val trimmed = rawHost.trim()
        val hasInvalidChars = trimmed.isEmpty() || trimmed.any { it.isWhitespace() } || trimmed.contains('@')
        if (hasInvalidChars) return null
        val hostOnly = extractHostOnly(trimmed)
        return if (isRemoteTunnelHost(trimmed)) {
            if (hostOnly.isNotEmpty() && HOSTNAME_CHARS_REGEX.matches(hostOnly)) "wss://$hostOnly" else null
        } else if (isPrivateLanHost(hostOnly) && port in 1..65535) {
            "ws://$hostOnly:$port"
        } else {
            null
        }
    }

    /**
     * Builds a strictly LAN-only HTTP URL for pairing endpoints.
     * Returns `null` for empty, malformed, remote, or public hosts.
     */
    fun buildLanHttpUrl(rawHost: String, port: Int, path: String): String? {
        val trimmed = rawHost.trim()
        if (trimmed.isEmpty() || isRemoteTunnelHost(trimmed)) return null
        val lanHost = extractHostOnly(trimmed)
        if (!isPrivateLanHost(lanHost) || port !in 1..65535) return null
        val cleanPath = if (path.startsWith("/")) path else "/$path"
        return "http://$lanHost:$port$cleanPath"
    }

    /**
     * Builds a safe `/health` probe URL:
     * - Known remote tunnel hosts must use HTTPS only (`https://<host>/health`).
     * - Private LAN hosts use HTTP with the configured port via [buildLanHttpUrl].
     * - Public or malformed hosts return `null`.
     */
    fun buildHealthUrl(rawHost: String, port: Int): String? {
        val trimmed = rawHost.trim()
        if (trimmed.isEmpty() || trimmed.any { it.isWhitespace() } || trimmed.contains('@')) return null
        return if (isRemoteTunnelHost(trimmed)) {
            val hostOnly = extractHostOnly(trimmed).lowercase(Locale.ROOT)
            if (hostOnly.isNotEmpty() && isAllowedTunnelUrl("https://$hostOnly")) {
                "https://$hostOnly/health"
            } else {
                null
            }
        } else {
            buildLanHttpUrl(trimmed, port, "/health")
        }
    }
}
