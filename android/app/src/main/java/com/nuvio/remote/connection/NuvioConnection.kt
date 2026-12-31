package com.nuvio.remote.connection

import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Build
import android.util.Base64
import com.nuvio.remote.ui.i18n.l10nCurrent
import com.nuvio.remote.ui.theme.isBottomFrameRegionLight
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import okio.ByteString.Companion.toByteString
import org.json.JSONArray
import org.json.JSONObject
import java.net.DatagramPacket
import java.net.InetAddress
import java.net.Socket
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong
import javax.net.SocketFactory

internal const val FRAME_LUMA_SAMPLE_INTERVAL_MS = 800L
internal const val HEARTBEAT_INITIAL_DELAY_MS = 350L
internal const val HEARTBEAT_SCREEN_LAN_MS = 1_500L
internal const val HEARTBEAT_IDLE_LAN_MS = 2_500L
internal const val HEARTBEAT_TUNNEL_MS = 5_000L
internal const val FOREGROUND_PROBE_TIMEOUT_MS = 1_500L
internal const val LAN_RETURN_PROBE_TIMEOUT_MS = 1_200L
internal const val DEFAULT_WS_PORT = 8787
internal const val DEFAULT_TUNNEL_PORT = 443
internal const val AUTO_SYNC_COOLDOWN_MS = 15_000L
internal const val AUTO_SYNC_MANUAL_DEBOUNCE_MS = 2_000L

internal fun isCellularOnlyTransport(hasWifi: Boolean, hasCellular: Boolean): Boolean = hasCellular && !hasWifi

internal fun resolveLanPort(targetHostIsTunnel: Boolean, targetPort: Int, preferredLanPort: Int): Int = when {
    !targetHostIsTunnel && targetPort in 1..65535 -> targetPort
    preferredLanPort in 1..65535 -> preferredLanPort
    else -> DEFAULT_WS_PORT
}

internal fun computeReconnectDelayMs(
    attempt: Int,
    hostToUse: String,
    savedTun: String?,
    cellularOnly: Boolean = false,
): Long {
    val isLan = hostToUse.isNotBlank() && !EndpointUrlResolver.isRemoteTunnelHost(hostToUse)
    if (cellularOnly && savedTun != null) {
        val delays = longArrayOf(300L, 800L, 1500L, 3000L, 5000L)
        return delays[attempt.coerceAtMost(delays.lastIndex)]
    }
    if (attempt == 0 && isLan) return 300L
    if (attempt == 1 && savedTun != null && isLan) return 800L
    val delays = longArrayOf(300L, 800L, 1500L, 3000L, 5000L)
    return delays[attempt.coerceAtMost(delays.lastIndex)]
}

@Suppress("LongParameterList")
internal fun resolveReconnectTarget(
    attempt: Int,
    hostToUse: String,
    lanHost: String,
    lanPort: Int,
    targetPort: Int,
    savedTun: String?,
    cellularOnly: Boolean = false,
): Pair<String, Int>? {
    if (cellularOnly && savedTun != null) {
        return savedTun to DEFAULT_TUNNEL_PORT
    }
    val isTunnel = EndpointUrlResolver.isRemoteTunnelHost(hostToUse)
    val isLan = hostToUse.isNotBlank() && !isTunnel
    val alternateToOtherRoute = savedTun != null && attempt % 2 == 1
    return when {
        alternateToOtherRoute && isTunnel && lanHost.isNotBlank() -> lanHost to lanPort
        alternateToOtherRoute -> savedTun?.let { it to DEFAULT_TUNNEL_PORT }
        lanHost.isNotBlank() && isLan -> lanHost to lanPort
        hostToUse.isNotBlank() -> hostToUse to targetPort
        else -> savedTun?.let { it to DEFAULT_TUNNEL_PORT }
    }
}

internal fun parseIceServersJson(arr: JSONArray?): List<NuvioConnection.IceServerConfig> {
    if (arr == null) return emptyList()
    val out = ArrayList<NuvioConnection.IceServerConfig>(arr.length())
    for (i in 0 until arr.length()) {
        val item = arr.optJSONObject(i) ?: continue
        val urlsArr = item.optJSONArray("urls")
        val urls = buildList {
            if (urlsArr != null) {
                for (j in 0 until urlsArr.length()) {
                    val u = urlsArr.optString(j, "").trim()
                    if (u.isNotEmpty()) add(u)
                }
            } else {
                val single = item.optString("urls", "").trim()
                if (single.isNotEmpty()) add(single)
            }
        }
        if (urls.isNotEmpty()) {
            out.add(
                NuvioConnection.IceServerConfig(
                    urls = urls,
                    username = item.optString("username", "").trim(),
                    credential = item.optString("credential", "").trim(),
                ),
            )
        }
    }
    return out
}

internal fun shouldSampleFrameLuma(prevElapsedMs: Long, nowElapsedMs: Long): Boolean =
    prevElapsedMs <= 0L || nowElapsedMs - prevElapsedMs >= FRAME_LUMA_SAMPLE_INTERVAL_MS

internal fun resolveHeartbeatIntervalMs(inForeground: Boolean, screenStatus: String, isTunnel: Boolean): Long {
    return when {
        isTunnel || !inForeground -> HEARTBEAT_TUNNEL_MS
        screenStatus == "running" || screenStatus == "starting" -> HEARTBEAT_SCREEN_LAN_MS
        else -> HEARTBEAT_IDLE_LAN_MS
    }
}

private class TcpNoDelaySocketFactory : SocketFactory() {
    private val delegate = getDefault()

    private fun tune(socket: Socket): Socket = socket.apply {
        runCatching { tcpNoDelay = true }
    }

    override fun createSocket(): Socket = tune(delegate.createSocket())
    override fun createSocket(host: String?, port: Int): Socket = tune(delegate.createSocket(host, port))
    override fun createSocket(host: String?, port: Int, localHost: InetAddress?, localPort: Int): Socket =
        tune(delegate.createSocket(host, port, localHost, localPort))
    override fun createSocket(host: InetAddress?, port: Int): Socket = tune(delegate.createSocket(host, port))
    override fun createSocket(address: InetAddress?, port: Int, localAddress: InetAddress?, localPort: Int): Socket =
        tune(delegate.createSocket(address, port, localAddress, localPort))
}

/**
 * WebSocket client for the Nuvio DeskRemote Companion (PROTOCOL.md).
 * Includes automatic reconnection with exponential backoff, LAN -> Remote Tunnel fallback,
 * real-time PCM audio playback (AudioTrack), and stale-socket generation guards.
 */
sealed interface ConnState {
    data object Disconnected : ConnState
    data object Connecting : ConnState
    data class Connected(val host: String, val serverVersion: String) : ConnState
    data class Failed(val reason: String) : ConnState
}

data class AutoSyncHooks(
    val configProvider: () -> AutoSyncConfig? = { null },
    val onConfigUpdated: (AutoSyncConfig?) -> Unit = {},
    val client: AutoSyncClient = AutoSyncClient(),
)

class NuvioConnection(
    private val authProvider: () -> String = { "" },
    private val onTunnelUrlDiscovered: (String) -> Unit = {},
    initialTunnelUrl: String = "",
    initialScreenAudioEnabled: Boolean = true,
    private val expectedServerIdProvider: () -> String? = { null },
    private val onServerHostnameDiscovered: (String) -> Unit = {},
    private val onSwitchedToLan: (String) -> Unit = {},
    private val autoSyncHooks: AutoSyncHooks = AutoSyncHooks(),
    private val isCellularOnlyProvider: () -> Boolean = { false },
) {
    private val client = OkHttpClient.Builder()
        .socketFactory(TcpNoDelaySocketFactory())
        .pingInterval(15, TimeUnit.SECONDS)
        .connectTimeout(3, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .retryOnConnectionFailure(true)
        .build()

    // Cloudflare Quick Tunnel over 4G/5G needs a wider DNS + TLS + Upgrade window than LAN
    private val tunnelClient = client.newBuilder()
        .connectTimeout(10, TimeUnit.SECONDS)
        .build()

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val socketGen = AtomicInteger(0)

    @Volatile
    private var ws: WebSocket? = null

    @Volatile
    private var targetHost = ""

    @Volatile
    private var targetPort = DEFAULT_WS_PORT

    @Volatile
    private var preferredLanHost = ""

    @Volatile
    private var preferredLanPort = DEFAULT_WS_PORT

    @Volatile
    private var autoReconnect = false
    private var reconnectAttempt = 0

    @Volatile
    private var lastScreenStartKey = ""

    @Volatile
    private var lastScreenStartAt = 0L

    @Volatile
    private var lastPingSentAt = 0L

    @Volatile
    private var lastPongReceivedAt = 0L

    private var reconnectJob: Job? = null
    private var heartbeatJob: Job? = null
    private var foregroundProbeJob: Job? = null
    private var lanReturnProbeJob: Job? = null
    private var autoSyncJob: Job? = null
    private val lastAutoSyncAttemptAtMs = AtomicLong(0L)

    @Volatile
    private var udpSocket: java.net.DatagramSocket? = null

    @Volatile
    private var udpAddress: java.net.InetAddress? = null
    private val udpPort = 8768

    private val _isTunnelActive = MutableStateFlow(false)
    val isTunnelActive: StateFlow<Boolean> = _isTunnelActive

    @Volatile
    private var appInForeground = true
    private val _appInForeground = MutableStateFlow(true)
    val appInForegroundState: StateFlow<Boolean> = _appInForeground

    // Conflated frame decoder using a 3-bitmap ring buffer and inBitmap reuse
    @Volatile
    private var latestFramePacket: ByteString? = null
    private val frameDecoderRunning = AtomicBoolean(false)
    private val frameRing = arrayOfNulls<Bitmap>(3)
    private var frameRingIdx = 0

    // Real monitor dimensions reported by the server in welcome (used for local cursor prediction)
    private val monitorResolutions = java.util.concurrent.ConcurrentHashMap<Int, Pair<Float, Float>>()

    @Volatile
    private var activeMonitorIndex = 1

    // Timestamp of the last local pointer event to suppress stale server cursor echoes on high-latency links
    @Volatile
    private var lastLocalPointerMs: Long = 0L

    // Low-latency audio player (24,000 Hz, 16-bit PCM Stereo) + DSP LoudnessEnhancer gain
    @Volatile
    private var audioTrack: AudioTrack? = null

    @Volatile
    private var audioTrackIsTunnel = false

    @Volatile
    private var loudnessEnhancer: android.media.audiofx.LoudnessEnhancer? = null
    private val audioLock = Any()

    private val _connState = MutableStateFlow<ConnState>(ConnState.Disconnected)
    val connState: StateFlow<ConnState> = _connState

    private val _serverState = MutableStateFlow(NuvioScreenState.HOME)
    val serverState: StateFlow<NuvioScreenState> = _serverState

    private val _playerActive = MutableStateFlow(false)
    val playerActive: StateFlow<Boolean> = _playerActive

    /** Log-backed confirmation (PROTOCOL section 2): true when PlaybackStartTrace is confirmed on PC. */
    private val _stateConfirmed = MutableStateFlow(false)
    val stateConfirmed: StateFlow<Boolean> = _stateConfirmed

    private val _screenStatus = MutableStateFlow("stopped")
    val screenStatus: StateFlow<String> = _screenStatus

    private val _privateListeningState = MutableStateFlow(PrivateListeningState.IDLE)
    val privateListeningState: StateFlow<PrivateListeningState> = _privateListeningState

    private val _audioMixerState = MutableStateFlow(AudioMixerState())
    val audioMixerState: StateFlow<AudioMixerState> = _audioMixerState

    private val _castState = MutableStateFlow(CastState())
    val castState: StateFlow<CastState> = _castState

    private val _castDiscovery = MutableStateFlow(CastDiscoveryState())
    val castDiscovery: StateFlow<CastDiscoveryState> = _castDiscovery

    /** Real-time decoded MJPEG fallback frame for the Screen tab. */
    private val _screenFrame = MutableStateFlow<Bitmap?>(null)
    val screenFrame: StateFlow<Bitmap?> = _screenFrame

    /** Indicates whether a fallback frame is active without recomposing on every 60fps bitmap emission. */
    private val _hasScreenFrame = MutableStateFlow(false)
    val hasScreenFrame: StateFlow<Boolean> = _hasScreenFrame

    /** Bottom-region luminance computed off the UI thread with an 800 ms throttle. */
    private val _isFrameBottomLight = MutableStateFlow(false)
    val isFrameBottomLight: StateFlow<Boolean> = _isFrameBottomLight

    private val lastFrameLumaCheckMs = AtomicLong(0L)

    /** Actual aspect ratio of the streamed display (updated when monitor/resolution changes). */
    private val _videoAspect = MutableStateFlow(16f / 9f)
    val videoAspect: StateFlow<Float> = _videoAspect

    data class IceServerConfig(
        val urls: List<String>,
        val username: String = "",
        val credential: String = "",
    )

    data class WebRtcAnswer(
        val sdp: String,
        val reqId: Int? = null,
    )

    /** WebRTC SDP answer received from the Companion server (Screen tab). */
    private val _answerSdp = MutableStateFlow<WebRtcAnswer?>(null)
    val answerSdp: StateFlow<WebRtcAnswer?> = _answerSdp

    private val _iceServers = MutableStateFlow<List<IceServerConfig>>(emptyList())
    val iceServers: StateFlow<List<IceServerConfig>> = _iceServers

    private val remoteIceCandidateListener =
        java.util.concurrent.atomic.AtomicReference<((String, String) -> Unit)?>(null)

    fun setRemoteIceCandidateListener(listener: ((candidate: String, mid: String) -> Unit)?) {
        remoteIceCandidateListener.set(listener)
    }

    /** Normalized cursor coordinates (0..1) rendered locally at 120Hz and synced with the PC. */
    private val _remoteCursor = MutableStateFlow<Triple<Float, Float, Boolean>>(Triple(0.5f, 0.5f, true))
    val remoteCursor: StateFlow<Triple<Float, Float, Boolean>> = _remoteCursor

    /** Keeps the zero-latency local cursor overlay enabled (`draw_mouse=0` on the server). */
    private val _needFallbackCursor = MutableStateFlow(true)
    val needFallbackCursor: StateFlow<Boolean> = _needFallbackCursor

    /** Counter incremented whenever the user clicks a text input field (I-Beam cursor) on the PC. */
    private val _textInputFocusTick = MutableStateFlow(0L)
    val textInputFocusTick: StateFlow<Long> = _textInputFocusTick

    /** Optional Cloudflare Quick Tunnel URL for remote access outside home Wi-Fi. */
    private val _tunnelUrl = MutableStateFlow<String?>(initialTunnelUrl.takeIf { it.isNotBlank() })
    val tunnelUrl: StateFlow<String?> = _tunnelUrl

    /** Live tunnel lifecycle reported by the Companion: off, downloading, starting, active, error. */
    private val _tunnelStatus = MutableStateFlow(if (initialTunnelUrl.isNotBlank()) "active" else "off")
    val tunnelStatus: StateFlow<String> = _tunnelStatus

    /** Optional error code reported by the Companion tunnel manager (e.g. download_failed). */
    private val _tunnelError = MutableStateFlow<String?>(null)
    val tunnelError: StateFlow<String?> = _tunnelError

    /** E2E Auto-Sync fetch lifecycle exposed to Settings/RemoteAccessSection. */
    private val _autoSyncState = MutableStateFlow<AutoSyncUiState>(AutoSyncUiState.Idle)
    val autoSyncState: StateFlow<AutoSyncUiState> = _autoSyncState

    /** Whether the active PC profile has E2E Auto-Sync provisioned. */
    private val _autoSyncEnabled = MutableStateFlow(autoSyncHooks.configProvider() != null)
    val autoSyncEnabled: StateFlow<Boolean> = _autoSyncEnabled

    /** Whether live PC audio playback is enabled during Screen Share. */
    private val _screenAudioEnabled = MutableStateFlow(initialScreenAudioEnabled)
    val screenAudioEnabled: StateFlow<Boolean> = _screenAudioEnabled

    /** Measured WebSocket RTT latency in milliseconds via ping/pong. */
    private val _pingMs = MutableStateFlow(0)
    val pingMs: StateFlow<Int> = _pingMs

    /** Latest text retrieved from the PC clipboard. */
    private val _remoteClipboard = MutableStateFlow("")
    val remoteClipboard: StateFlow<String> = _remoteClipboard

    /** Counter signalling arrival of a new PC clipboard payload. */
    private val _clipboardUpdatedTick = MutableStateFlow(0L)
    val clipboardUpdatedTick: StateFlow<Long> = _clipboardUpdatedTick

    private val _lastError = MutableStateFlow<String?>(null)
    val lastError: StateFlow<String?> = _lastError

    /** Native bridge to Nuvio HTPC (Now Playing, subtitles, audio, sources, queue, catalog). */
    val bridge: NuvioBridgeStateHolder = NuvioBridgeStateHolder(::send)

    fun setPreferredLanHost(host: String, port: Int = DEFAULT_WS_PORT) {
        val clean = host.trim()
        if (clean.isNotEmpty() && !isRemoteTunnelHost(clean)) {
            preferredLanHost = clean
            if (port in 1..65535) {
                preferredLanPort = port
            }
        }
    }

    fun clearError() {
        _lastError.value = null
    }

    fun clearAnswerSdp() {
        _answerSdp.value = null
    }

    fun setScreenAudioEnabled(enabled: Boolean) {
        _screenAudioEnabled.value = enabled
        if (!enabled) {
            stopAudioTrack()
        }
        send("screen_audio") {
            put("enabled", enabled)
        }
    }

    private fun ensureAudioTrack(): AudioTrack? {
        val isTunnel = _isTunnelActive.value
        val existing = audioTrack
        if (existing != null && existing.state == AudioTrack.STATE_INITIALIZED && audioTrackIsTunnel == isTunnel) {
            if (existing.playState != AudioTrack.PLAYSTATE_PLAYING) {
                runCatching { existing.play() }
            }
            return existing
        }
        synchronized(audioLock) {
            val again = audioTrack
            if (again != null && again.state == AudioTrack.STATE_INITIALIZED && audioTrackIsTunnel == isTunnel) {
                return again
            }
            if (again != null) {
                runCatching {
                    loudnessEnhancer?.enabled = false
                    loudnessEnhancer?.release()
                }
                loudnessEnhancer = null
                audioTrack = null
                runCatching {
                    again.pause()
                    again.flush()
                    again.release()
                }
            }
            return runCatching {
                val sampleRate = 24000
                val minBuf = AudioTrack.getMinBufferSize(
                    sampleRate,
                    AudioFormat.CHANNEL_OUT_STEREO,
                    AudioFormat.ENCODING_PCM_16BIT,
                ).coerceAtLeast(3840)
                // LAN: 4x (~160ms) low latency; 4G/5G tunnel: 6x (~240ms) to absorb jitter without crackles
                val bufSize = if (isTunnel) {
                    (minBuf * 6).coerceAtLeast(24576)
                } else {
                    (minBuf * 4).coerceAtLeast(15360)
                }
                val builder = AudioTrack.Builder()
                    .setAudioAttributes(
                        AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_MOVIE)
                            .build(),
                    )
                    .setAudioFormat(
                        AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(sampleRate)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO)
                            .build(),
                    )
                    .setBufferSizeInBytes(bufSize)
                    .setTransferMode(AudioTrack.MODE_STREAM)
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !isTunnel) {
                    builder.setPerformanceMode(AudioTrack.PERFORMANCE_MODE_LOW_LATENCY)
                }
                val track = builder.build()
                runCatching { track.setVolume(AudioTrack.getMaxVolume()) }
                runCatching {
                    loudnessEnhancer?.release()
                    loudnessEnhancer = android.media.audiofx.LoudnessEnhancer(track.audioSessionId).apply {
                        setTargetGain(1200) // +12 dB DSP loudness boost on Android
                        enabled = true
                    }
                }
                track.play()
                audioTrackIsTunnel = isTunnel
                audioTrack = track
                track
            }.getOrNull()
        }
    }

    private fun handlePcmAudioPacket(bytes: ByteString) {
        val inPrivateAudio = _privateListeningState.value != PrivateListeningState.IDLE
        if (!_screenAudioEnabled.value && !inPrivateAudio) return
        if (inPrivateAudio && _privateListeningState.value != PrivateListeningState.ACTIVE) {
            _privateListeningState.value = PrivateListeningState.ACTIVE
        }
        val pcm = bytes.toByteArray()
        val track = ensureAudioTrack() ?: return
        val written = synchronized(audioLock) {
            if (audioTrack === track) {
                runCatching {
                    track.write(pcm, 4, pcm.size - 4, AudioTrack.WRITE_NON_BLOCKING)
                }.getOrDefault(AudioTrack.ERROR_DEAD_OBJECT)
            } else {
                0
            }
        }
        if (written == AudioTrack.ERROR_DEAD_OBJECT) {
            stopAudioTrack()
        }
    }

    private fun stopAudioTrack() {
        synchronized(audioLock) {
            runCatching {
                loudnessEnhancer?.enabled = false
                loudnessEnhancer?.release()
            }
            loudnessEnhancer = null
            val t = audioTrack
            audioTrack = null
            if (t != null) {
                runCatching {
                    t.pause()
                    t.flush()
                    t.release()
                }
            }
        }
    }

    private fun isRemoteTunnelHost(host: String): Boolean = EndpointUrlResolver.isRemoteTunnelHost(host)

    private fun buildWsUrl(host: String, port: Int): String? = EndpointUrlResolver.buildWsUrl(host, port)

    private fun displayHost(host: String): String {
        val clean = EndpointUrlResolver.stripSchemeAndSlash(host)
        return if (clean.endsWith(".trycloudflare.com")) {
            "${l10nCurrent("Remote", "Remoto")} • " + clean.removeSuffix(".trycloudflare.com").take(12)
        } else {
            clean
        }
    }

    fun connect(host: String, port: Int = DEFAULT_WS_PORT) {
        val cleanHost = host.trim()
        if (cleanHost.isEmpty()) return
        if (!cleanHost.equals(targetHost, ignoreCase = true)) {
            _iceServers.value = emptyList()
        }
        if (!isRemoteTunnelHost(cleanHost)) {
            preferredLanHost = cleanHost
            if (port in 1..65535) {
                preferredLanPort = port
            }
        }
        targetHost = cleanHost
        targetPort = port
        autoReconnect = true
        reconnectAttempt = 0
        reconnectJob?.cancel()
        openSocket(cleanHost, port)
    }

    fun ensureConnected(fallbackHost: String = "") {
        if (!appInForeground) return
        val cur = _connState.value
        if (cur is ConnState.Connected || cur is ConnState.Connecting) return
        val host = if (targetHost.isNotBlank()) targetHost else fallbackHost
        if (host.isNotBlank()) {
            if (!isRemoteTunnelHost(host)) {
                preferredLanHost = host
            }
            targetHost = host
            autoReconnect = true
            reconnectAttempt = 0
            reconnectJob?.cancel()
            openSocket(targetHost, targetPort)
        }
    }

    fun setAppForeground(inForeground: Boolean) {
        appInForeground = inForeground
        _appInForeground.value = inForeground
        if (!inForeground) {
            reconnectJob?.cancel()
            reconnectJob = null
            foregroundProbeJob?.cancel()
            foregroundProbeJob = null
            lanReturnProbeJob?.cancel()
            lanReturnProbeJob = null
            if (_screenStatus.value != "stopped") {
                screenStop()
            }
        } else if (autoReconnect && (targetHost.isNotBlank() || preferredLanHost.isNotBlank())) {
            val preferred = if (isRemoteTunnelHost(targetHost)) {
                targetHost
            } else {
                preferredLanHost.ifBlank { targetHost }
            }
            if (_connState.value is ConnState.Connected) {
                probeForegroundSocket(preferred)
            } else {
                ensureConnected(preferred)
            }
            if (isRemoteTunnelHost(targetHost) && preferredLanHost.isNotBlank()) {
                probeAndSwitchToLanIfAvailable()
            }
        }
    }

    private fun canReturnToLan(): Boolean {
        val activeForeground = appInForeground && autoReconnect
        return activeForeground && preferredLanHost.trim().isNotEmpty() && isRemoteTunnelHost(targetHost)
    }

    /**
     * When connected through a remote tunnel and a local Wi-Fi host is known, probes LAN `/health`
     * (verifying `server_id` against foreign Wi-Fi spoofing) and switches back to LAN automatically.
     */
    fun probeAndSwitchToLanIfAvailable() {
        if (!canReturnToLan()) return
        if (runCatching { isCellularOnlyProvider() }.getOrDefault(false)) return
        val lanHost = preferredLanHost.trim()
        val lanPort = resolveLanPort(
            targetHostIsTunnel = isRemoteTunnelHost(targetHost),
            targetPort = targetPort,
            preferredLanPort = preferredLanPort,
        )
        val healthUrl = EndpointUrlResolver.buildLanHttpUrl(lanHost, lanPort, "/health") ?: return
        lanReturnProbeJob?.cancel()
        lanReturnProbeJob = scope.launch {
            val probeClient = client.newBuilder()
                .connectTimeout(LAN_RETURN_PROBE_TIMEOUT_MS, TimeUnit.MILLISECONDS)
                .readTimeout(LAN_RETURN_PROBE_TIMEOUT_MS, TimeUnit.MILLISECONDS)
                .build()
            val matchesSavedPc = runCatching {
                val req = Request.Builder().url(healthUrl).get().build()
                probeClient.newCall(req).execute().use { resp ->
                    if (!resp.isSuccessful) return@use false
                    val obj = JSONObject(resp.body?.string().orEmpty())
                    if (obj.optString("status") != "ok") return@use false
                    val expectedId = expectedServerIdProvider()?.trim().orEmpty()
                    val remoteId = obj.optString("server_id", "").trim()
                    expectedId.isEmpty() || remoteId == expectedId
                }
            }.getOrDefault(false)
            if (matchesSavedPc && canReturnToLan()) {
                connect(lanHost, lanPort)
                onSwitchedToLan(lanHost)
            }
        }
    }

    private fun probeForegroundSocket(fallbackHost: String) {
        foregroundProbeJob?.cancel()
        val socket = ws
        val expectedGen = socketGen.get()
        if (socket == null) {
            ensureConnected(fallbackHost)
            return
        }
        val probeTs = System.currentTimeMillis()
        lastPingSentAt = probeTs
        val sent = runCatching {
            socket.send(JSONObject().put("type", "ping").put("clientTs", probeTs).toString())
        }.getOrDefault(false)
        if (!sent) {
            openSocket(fallbackHost, targetPort)
            return
        }
        foregroundProbeJob = scope.launch {
            delay(FOREGROUND_PROBE_TIMEOUT_MS)
            if (!appInForeground || !autoReconnect || socketGen.get() != expectedGen) return@launch
            if (lastPongReceivedAt < probeTs) {
                reconnectAttempt = 0
                openSocket(fallbackHost, targetPort)
            }
        }
    }

    private fun openSocket(host: String, port: Int) {
        val myGen = socketGen.incrementAndGet()
        heartbeatJob?.cancel()
        foregroundProbeJob?.cancel()
        ws?.let { old ->
            runCatching { old.close(1000, "reconnecting") }
        }
        ws = null
        _connState.value = ConnState.Connecting
        _lastError.value = null

        val token = runCatching { authProvider() }.getOrDefault("")
        val wsUrl = buildWsUrl(host, port)
        if (wsUrl == null) {
            _connState.value = ConnState.Failed(
                l10nCurrent("Invalid PC address", "Endereço do PC inválido"),
            )
            return
        }
        val request = runCatching {
            val builder = Request.Builder().url(wsUrl)
            if (token.isNotBlank()) builder.header("Authorization", "Bearer $token")
            builder.build()
        }.getOrElse {
            _connState.value = ConnState.Failed(
                l10nCurrent("Invalid PC address", "Endereço do PC inválido"),
            )
            return
        }

        val isTunnel = isRemoteTunnelHost(host)
        _isTunnelActive.value = isTunnel

        val listener = object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                if (socketGen.get() != myGen) {
                    runCatching { webSocket.close(1000, "superseded") }
                    return
                }
                reconnectAttempt = 0
                lastPongReceivedAt = System.currentTimeMillis()
                val tok = runCatching { authProvider() }.getOrDefault("")
                webSocket.send(
                    JSONObject()
                        .put("type", "hello")
                        .put("name", "Nuvio DeskRemote Android")
                        .put("auth", tok)
                        .toString(),
                )
                webSocket.send(JSONObject().put("type", "get_state").toString())
                startHeartbeat(webSocket, myGen)
                scope.launch(Dispatchers.IO) {
                    if (isTunnel) {
                        // Over remote tunnel (4G/5G), always use binary WebSocket packets for mouse input
                        runCatching { udpSocket?.close() }
                        udpSocket = null
                        udpAddress = null
                    } else {
                        runCatching {
                            val clean = host.trim()
                                .removePrefix("ws://")
                                .removePrefix("http://")
                                .substringBefore(':')
                            udpAddress = java.net.InetAddress.getByName(clean)
                            runCatching { udpSocket?.close() }
                            udpSocket = java.net.DatagramSocket().apply {
                                trafficClass = 0x10 // IPTOS_LOWDELAY
                                sendBufferSize = 8192
                            }
                        }
                    }
                }
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                if (socketGen.get() != myGen) return
                handleServerMessage(displayHost(host), text)
            }

            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                if (socketGen.get() != myGen) return
                val size = bytes.size
                if (size < 6) return
                val type = bytes[0].toInt() and 0xFF
                // Packet 0x06: Windows PCM audio (24kHz Stereo s16le): [0]=6, [1]=1, [2..3]=samples, [4..]=PCM
                if (type == 6 && size > 4) {
                    handlePcmAudioPacket(bytes)
                    return
                }
                // Packet 0x05: server detected a click inside a text input (I-Beam cursor) -> open soft keyboard
                if (type == 5) {
                    if ((bytes[1].toInt() and 0xFF) == 1) {
                        _textInputFocusTick.value = System.currentTimeMillis()
                    }
                    return
                }
                // Packet 0x04: fast Windows cursor update [0]=4 [1..2]=cx [3..4]=cy [5]=vis
                if (type == 4) {
                    val antiEchoMs = if (_isTunnelActive.value) 180L else 70L
                    if (android.os.SystemClock.elapsedRealtime() - lastLocalPointerMs > antiEchoMs) {
                        val cxRaw = ((bytes[1].toInt() and 0xFF) shl 8) or (bytes[2].toInt() and 0xFF)
                        val cyRaw = ((bytes[3].toInt() and 0xFF) shl 8) or (bytes[4].toInt() and 0xFF)
                        val curVis = (bytes[5].toInt() and 0xFF) == 1
                        _remoteCursor.value = Triple(cxRaw / 65535f, cyRaw / 65535f, curVis)
                    }
                    return
                }
                // MJPEG frame: [0]=1 [1]=mon [2..3]=w [4..5]=h [6..7]=cx [8..9]=cy [10]=vis [11]=flags [12..]=JPEG
                if (type == 1 && size > 12) {
                    val mon = bytes[1].toInt() and 0xFF
                    if (mon in 0..4) activeMonitorIndex = mon
                    val antiEchoMs = if (_isTunnelActive.value) 200L else 85L
                    if (android.os.SystemClock.elapsedRealtime() - lastLocalPointerMs > antiEchoMs) {
                        val cxRaw = ((bytes[6].toInt() and 0xFF) shl 8) or (bytes[7].toInt() and 0xFF)
                        val cyRaw = ((bytes[8].toInt() and 0xFF) shl 8) or (bytes[9].toInt() and 0xFF)
                        val curVis = (bytes[10].toInt() and 0xFF) == 1
                        _remoteCursor.value = Triple(cxRaw / 65535f, cyRaw / 65535f, curVis)
                    }
                    _needFallbackCursor.value = true

                    latestFramePacket = bytes
                    startFrameDecoderLoop()
                }
            }

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                runCatching { webSocket.close(code, reason) }
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (socketGen.get() != myGen) return
                heartbeatJob?.cancel()
                stopAudioTrack()
                _privateListeningState.value = PrivateListeningState.IDLE
                latestFramePacket = null
                publishScreenFrame(null)
                bridge.resetOnDisconnect()
                lastScreenStartKey = ""
                _connState.value = ConnState.Disconnected
                if (code == 1008) {
                    autoReconnect = false
                    _lastError.value = l10nCurrent(
                        "Pairing required or revoked. Pair this phone again in Settings.",
                        "Pareamento revogado ou necessário. Pareie este celular novamente em Ajustes.",
                    )
                    return
                }
                if (autoReconnect && code != 1000) {
                    scheduleReconnect()
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (socketGen.get() != myGen) return
                heartbeatJob?.cancel()
                stopAudioTrack()
                _privateListeningState.value = PrivateListeningState.IDLE
                latestFramePacket = null
                publishScreenFrame(null)
                bridge.resetOnDisconnect()
                lastScreenStartKey = ""
                _connState.value = ConnState.Failed(
                    t.message ?: l10nCurrent("connection failed", "falha de conexão"),
                )
                if (isTunnel) {
                    _lastError.value = l10nCurrent(
                        "The PC's temporary link may have expired or changed after a restart. " +
                            "Open Companion on your PC and paste the new address in Settings.",
                        "O link temporário do computador pode ter expirado ou mudado após reiniciar. " +
                            "Abra o Companion no PC e cole o novo endereço em Ajustes.",
                    )
                    if (autoSyncHooks.configProvider() != null) {
                        triggerAutoSyncFetch(manual = false)
                    }
                }
                if (autoReconnect) {
                    scheduleReconnect()
                }
            }
        }

        val activeClient = if (isTunnel) tunnelClient else client
        ws = activeClient.newWebSocket(request, listener)
    }

    private fun startFrameDecoderLoop() {
        if (!frameDecoderRunning.compareAndSet(false, true)) return
        scope.launch(Dispatchers.Default) {
            try {
                while (true) {
                    val pkt = latestFramePacket ?: break
                    latestFramePacket = null
                    val raw = pkt.toByteArray()
                    if (raw.size > 12) {
                        val slot = frameRingIdx
                        val targetBuf = frameRing[slot]
                        val decodeOpts = BitmapFactory.Options().apply {
                            inPreferredConfig = Bitmap.Config.RGB_565
                            inMutable = true
                            if (targetBuf != null && !targetBuf.isRecycled) {
                                inBitmap = targetBuf
                            }
                        }
                        val bmp = runCatching {
                            BitmapFactory.decodeByteArray(raw, 12, raw.size - 12, decodeOpts)
                        }.getOrNull() ?: runCatching {
                            // If dimensions changed (e.g., monitor switch), allocate a fresh buffer for this ring slot
                            val fallbackOpts = BitmapFactory.Options().apply {
                                inPreferredConfig = Bitmap.Config.RGB_565
                                inMutable = true
                            }
                            BitmapFactory.decodeByteArray(raw, 12, raw.size - 12, fallbackOpts)
                        }.getOrNull()

                        if (bmp != null) {
                            frameRing[slot] = bmp
                            frameRingIdx = (slot + 1) % 3
                            if (bmp.width > 0 && bmp.height > 0) {
                                val nextAspect = bmp.width.toFloat() / bmp.height.toFloat()
                                if (kotlin.math.abs(_videoAspect.value - nextAspect) > 0.005f) {
                                    _videoAspect.value = nextAspect
                                }
                            }
                            publishScreenFrame(bmp)
                        }
                    }
                    if (latestFramePacket == null) break
                }
            } finally {
                frameDecoderRunning.set(false)
                if (latestFramePacket != null) {
                    startFrameDecoderLoop()
                }
            }
        }
    }

    private fun startHeartbeat(webSocket: WebSocket, gen: Int) {
        heartbeatJob?.cancel()
        heartbeatJob = scope.launch {
            delay(HEARTBEAT_INITIAL_DELAY_MS)
            while (isActive && socketGen.get() == gen) {
                if (socketGen.get() == gen) {
                    val ts = System.currentTimeMillis()
                    lastPingSentAt = ts
                    val sent = webSocket.send(
                        JSONObject().put("type", "ping").put("clientTs", ts).toString(),
                    )
                    if (!sent) break
                }
                delay(
                    resolveHeartbeatIntervalMs(
                        inForeground = appInForeground,
                        screenStatus = _screenStatus.value,
                        isTunnel = _isTunnelActive.value,
                    ),
                )
            }
        }
    }

    private fun scheduleReconnect() {
        if (!autoReconnect || !appInForeground) return
        reconnectJob?.cancel()
        reconnectJob = scope.launch {
            val savedTun = _tunnelUrl.value?.trim()?.takeIf { it.isNotBlank() }
            val lanHost = preferredLanHost.trim()
            val hostToUse = targetHost.ifBlank { lanHost }
            if (hostToUse.isBlank() && savedTun == null) return@launch
            val cellularOnly = runCatching { isCellularOnlyProvider() }.getOrDefault(false)
            val lanPort = resolveLanPort(
                targetHostIsTunnel = isRemoteTunnelHost(targetHost),
                targetPort = targetPort,
                preferredLanPort = preferredLanPort,
            )
            val nextAttempt = reconnectAttempt++
            delay(computeReconnectDelayMs(nextAttempt, hostToUse, savedTun, cellularOnly))
            if (!autoReconnect || !appInForeground) return@launch
            val st = _connState.value
            if (st is ConnState.Connected || st is ConnState.Connecting) return@launch
            val (nextHost, nextPort) = resolveReconnectTarget(
                attempt = nextAttempt,
                hostToUse = hostToUse,
                lanHost = lanHost,
                lanPort = lanPort,
                targetPort = targetPort,
                savedTun = savedTun,
                cellularOnly = cellularOnly,
            ) ?: return@launch
            openSocket(nextHost, nextPort)
        }
    }

    fun disconnect() {
        autoReconnect = false
        reconnectJob?.cancel()
        heartbeatJob?.cancel()
        foregroundProbeJob?.cancel()
        autoSyncJob?.cancel()
        socketGen.incrementAndGet()
        stopAudioTrack()
        _privateListeningState.value = PrivateListeningState.IDLE
        ws?.close(1000, "app closing")
        ws = null
        runCatching { udpSocket?.close() }
        udpSocket = null
        udpAddress = null
        latestFramePacket = null
        frameRing.fill(null)
        lastScreenStartKey = ""
        publishScreenFrame(null)
        bridge.resetOnDisconnect()
        _connState.value = ConnState.Disconnected
    }

    /** Releases all background threads, coroutines, and OkHttp pools when MainActivity is destroyed. */
    fun shutdown() {
        disconnect()
        pointerWorkerJob?.cancel()
        pointerWorkerJob = null
        pointerWorkerStarted.set(false)
        pointerSignal.close()
        scope.cancel()
        runCatching { client.dispatcher.executorService.shutdown() }
        runCatching { client.connectionPool.evictAll() }
    }

    private fun publishScreenFrame(bmp: Bitmap?) {
        if (bmp == null) {
            _screenFrame.value = null
            _hasScreenFrame.value = false
            _isFrameBottomLight.value = false
            lastFrameLumaCheckMs.set(0L)
            return
        }
        val now = android.os.SystemClock.elapsedRealtime()
        val prev = lastFrameLumaCheckMs.get()
        if (shouldSampleFrameLuma(prev, now) && lastFrameLumaCheckMs.compareAndSet(prev, now)) {
            _isFrameBottomLight.value = isBottomFrameRegionLight(bmp)
        }
        _screenFrame.value = bmp
        if (!_hasScreenFrame.value) {
            _hasScreenFrame.value = true
        }
    }

    // ---------- Outbound commands (PROTOCOL.md §3) ----------

    fun sendNav(action: String) = send("nav") { put("action", action) }
    fun sendKey(name: String, repeat: Int = 1) = send("key") {
        put("name", name)
        if (repeat > 1) put("repeat", repeat)
    }
    fun sendType(text: String) = send("type") { put("text", text) }

    private val pendingUdpDx = AtomicInteger(0)
    private val pendingUdpDy = AtomicInteger(0)

    // Packs (monitor shl 32) or (ix shl 16) or iy, or -1L when no absolute move is pending
    private val pendingAbsPacked = AtomicLong(-1L)
    private val pointerSignal = Channel<Unit>(Channel.CONFLATED)
    private val pointerWorkerStarted = AtomicBoolean(false)
    private val udpMouseSigner = UdpMouseAuth.Signer()

    @Volatile
    private var pointerWorkerJob: Job? = null

    private fun ensurePointerWorkerStarted() {
        if (!pointerWorkerStarted.compareAndSet(false, true)) return
        pointerWorkerJob = scope.launch {
            val wsRelBuf = ByteArray(5).apply { this[0] = 0x02 }
            val wsAbsBuf = ByteArray(6).apply { this[0] = 0x03 }
            val udpRelBuf = ByteArray(UdpMouseAuth.UDP_MOUSE_REL_LENGTH)
            val udpAbsBuf = ByteArray(UdpMouseAuth.UDP_MOUSE_ABS_LENGTH)
            val relPacket = DatagramPacket(udpRelBuf, UdpMouseAuth.UDP_MOUSE_REL_LENGTH)
            val absPacket = DatagramPacket(udpAbsBuf, UdpMouseAuth.UDP_MOUSE_ABS_LENGTH)
            for (ignored in pointerSignal) {
                drainPendingPointers(wsRelBuf, wsAbsBuf, udpRelBuf, udpAbsBuf, relPacket, absPacket)
            }
        }
    }

    @Suppress("LongParameterList")
    private suspend fun drainPendingPointers(
        wsRelBuf: ByteArray,
        wsAbsBuf: ByteArray,
        udpRelBuf: ByteArray,
        udpAbsBuf: ByteArray,
        relPacket: DatagramPacket,
        absPacket: DatagramPacket,
    ) {
        while (true) {
            var didWork = false
            val token = authProvider()
            val sx = pendingUdpDx.getAndSet(0).coerceIn(-4000, 4000)
            val sy = pendingUdpDy.getAndSet(0).coerceIn(-4000, 4000)
            if (sx != 0 || sy != 0) {
                didWork = true
                dispatchRelativePointer(token, sx, sy, wsRelBuf, udpRelBuf, relPacket)
            }

            val absVal = pendingAbsPacked.getAndSet(-1L)
            if (absVal != -1L) {
                didWork = true
                val mon = ((absVal ushr 32) and 0xFF).toInt()
                val ix = ((absVal ushr 16) and 0xFFFF).toInt()
                val iy = (absVal and 0xFFFF).toInt()
                dispatchAbsolutePointer(token, mon, ix, iy, wsAbsBuf, udpAbsBuf, absPacket)
            }

            if (!didWork) break
            // In tunnel/TCP mode, batch micro-deltas in 6ms windows (~160Hz) for smooth motion without TCP congestion
            if (_isTunnelActive.value || udpSocket == null || udpAddress == null) {
                delay(6L)
            }
        }
    }

    @Suppress("LongParameterList")
    private fun dispatchRelativePointer(
        token: String,
        dx: Int,
        dy: Int,
        wsRelBuf: ByteArray,
        udpRelBuf: ByteArray,
        relPacket: DatagramPacket,
    ) {
        val sock = udpSocket
        val addr = udpAddress
        val canTryUdp = sock != null && addr != null && !sock.isClosed && !_isTunnelActive.value
        if (canTryUdp && udpMouseSigner.writeRelativePacket(token, dx, dy, udpRelBuf)) {
            relPacket.setAddress(addr)
            relPacket.setPort(udpPort)
            relPacket.setLength(UdpMouseAuth.UDP_MOUSE_REL_LENGTH)
            runCatching { sock.send(relPacket) }
            return
        }
        UdpMouseAuth.writeInt16Be(wsRelBuf, 1, dx)
        UdpMouseAuth.writeInt16Be(wsRelBuf, 3, dy)
        ws?.send(wsRelBuf.toByteString(0, wsRelBuf.size))
    }

    @Suppress("LongParameterList")
    private fun dispatchAbsolutePointer(
        token: String,
        monitor: Int,
        ix: Int,
        iy: Int,
        wsAbsBuf: ByteArray,
        udpAbsBuf: ByteArray,
        absPacket: DatagramPacket,
    ) {
        val sock = udpSocket
        val addr = udpAddress
        val canTryUdp = sock != null && addr != null && !sock.isClosed && !_isTunnelActive.value
        if (canTryUdp && udpMouseSigner.writeAbsolutePacket(token, monitor, ix, iy, udpAbsBuf)) {
            absPacket.setAddress(addr)
            absPacket.setPort(udpPort)
            absPacket.setLength(UdpMouseAuth.UDP_MOUSE_ABS_LENGTH)
            runCatching { sock.send(absPacket) }
            return
        }
        wsAbsBuf[1] = monitor.toByte()
        UdpMouseAuth.writeUInt16Be(wsAbsBuf, 2, ix)
        UdpMouseAuth.writeUInt16Be(wsAbsBuf, 4, iy)
        ws?.send(wsAbsBuf.toByteString(0, wsAbsBuf.size))
    }

    private fun triggerPointerFlush() {
        ensurePointerWorkerStarted()
        pointerSignal.trySend(Unit)
    }

    /**
     * Sends zero-delay relative mouse motion with local prediction using real monitor dimensions:
     * - On LAN (Wi-Fi): dispatches immediately via UDP (port 8768, 120 Hz);
     * - Over Tunnel (4G/5G): coalesces deltas in short windows to keep TCP uncongested.
     */
    fun sendMouseMove(dx: Int, dy: Int): Boolean {
        if (dx == 0 && dy == 0) return true
        lastLocalPointerMs = android.os.SystemClock.elapsedRealtime()
        if (_screenStatus.value == "running") {
            val cur = _remoteCursor.value
            val dims = monitorResolutions[activeMonitorIndex]
                ?: monitorResolutions[1]
                ?: Pair(1920f, 1080f)
            val nx = (cur.first + dx / dims.first).coerceIn(0f, 1f)
            val ny = (cur.second + dy / dims.second).coerceIn(0f, 1f)
            _remoteCursor.value = Triple(nx, ny, true)
        }
        pendingUdpDx.addAndGet(dx)
        pendingUdpDy.addAndGet(dy)
        triggerPointerFlush()
        return true
    }

    fun sendMouseAbs(
        nx: Float,
        ny: Float,
        monitor: Int = 1,
        click: MouseButtons? = null,
        doubleClick: MouseButtons? = null,
        down: MouseButtons? = null,
        up: MouseButtons? = null,
    ): Boolean {
        val cnx = nx.coerceIn(0f, 1f)
        val cny = ny.coerceIn(0f, 1f)
        lastLocalPointerMs = android.os.SystemClock.elapsedRealtime()
        // Immediately update the local cursor overlay in the app for instant 120 FPS visual feedback
        _remoteCursor.value = Triple(cnx, cny, true)
        // For pure pointer movement (finger drag without clicks), coalesce and dispatch via UDP (LAN) or binary WS (4G)
        if (click == null && doubleClick == null && down == null && up == null) {
            val ix = (cnx * 65535f).toInt().coerceIn(0, 65535)
            val iy = (cny * 65535f).toInt().coerceIn(0, 65535)
            val mon = monitor.coerceIn(1, 4).toLong()
            val packed = (mon shl 32) or (ix.toLong() shl 16) or iy.toLong()
            pendingAbsPacked.set(packed)
            triggerPointerFlush()
            return true
        }
        pendingAbsPacked.set(-1L)
        pendingUdpDx.set(0)
        pendingUdpDy.set(0)
        val currentWs = ws ?: return false
        val sb = java.lang.StringBuilder(128)
        sb.append("""{"type":"mouse","abs":{"nx":$cnx,"ny":$cny,"monitor":$monitor}""")
        click?.let { sb.append(""","click":"${it.name.lowercase()}"""") }
        doubleClick?.let { sb.append(""","doubleClick":"${it.name.lowercase()}"""") }
        down?.let { sb.append(""","down":"${it.name.lowercase()}"""") }
        up?.let { sb.append(""","up":"${it.name.lowercase()}"""") }
        sb.append("}")
        return currentWs.send(sb.toString())
    }

    private fun drainPendingRelativeDelta(): Pair<Int, Int> {
        val dx = pendingUdpDx.getAndSet(0).coerceIn(-4000, 4000)
        val dy = pendingUdpDy.getAndSet(0).coerceIn(-4000, 4000)
        return dx to dy
    }

    private fun sendOrderedMouseAction(configure: JSONObject.() -> Unit): Boolean {
        val (dx, dy) = drainPendingRelativeDelta()
        return send("mouse") {
            if (dx != 0 || dy != 0) {
                put("move", JSONObject().put("dx", dx).put("dy", dy))
            }
            configure()
        }
    }

    fun sendMouseDoubleClick(button: MouseButtons) =
        sendOrderedMouseAction { put("doubleClick", button.name.lowercase()) }

    fun sendMouseClick(button: MouseButtons) = sendOrderedMouseAction { put("click", button.name.lowercase()) }

    fun sendMouseHold(button: MouseButtons, down: Boolean) =
        sendOrderedMouseAction { put(if (down) "down" else "up", button.name.lowercase()) }

    fun sendMouseScroll(delta: Int) = sendOrderedMouseAction { put("scroll", delta) }

    fun sendMouseZoom(delta: Int) = sendOrderedMouseAction { put("zoom", delta) }
    fun sendSetState(screen: NuvioScreenState) = send("state") { put("screen", screen.name.lowercase()) }
    fun ping() {
        val ts = System.currentTimeMillis()
        lastPingSentAt = ts
        send("ping") { put("clientTs", ts) }
    }

    fun sendClipboardSet(text: String) = send("clipboard_set") { put("text", text) }
    fun requestClipboardGet() = send("clipboard_get")

    fun screenStart(profile: ScreenProfile, monitor: Int = 1, offerSdp: String? = null, reqId: Int? = null): Boolean {
        val now = android.os.SystemClock.elapsedRealtime()
        val key = "${profile.wire}|$monitor"
        val curStatus = _screenStatus.value
        if (offerSdp.isNullOrBlank() &&
            key == lastScreenStartKey &&
            (curStatus == "starting" || curStatus == "running") &&
            now - lastScreenStartAt < 300L
        ) {
            return true
        }
        lastScreenStartKey = key
        lastScreenStartAt = now
        activeMonitorIndex = monitor
        _needFallbackCursor.value = true
        val cur = _remoteCursor.value
        if (!cur.third) {
            _remoteCursor.value = Triple(cur.first, cur.second, true)
        }
        monitorResolutions[monitor]?.let { (mw, mh) ->
            if (mw > 0f && mh > 0f) {
                _videoAspect.value = mw / mh
            }
        }
        return send("screen_start") {
            put("profile", profile.wire)
            put("monitor", monitor)
            put("audio", _screenAudioEnabled.value)
            if (!offerSdp.isNullOrBlank()) {
                put("offer", offerSdp)
            }
            if (reqId != null) {
                put("reqId", reqId)
            }
        }
    }
    fun clearScreenFrame() {
        latestFramePacket = null
        publishScreenFrame(null)
    }

    fun sendWebRtcLive(live: Boolean): Boolean = send("screen_webrtc_state") {
        put("live", live)
    }

    fun screenStop(): Boolean {
        lastScreenStartKey = ""
        latestFramePacket = null
        publishScreenFrame(null)
        _needFallbackCursor.value = false
        _screenStatus.value = "stopped"
        if (_privateListeningState.value == PrivateListeningState.IDLE) {
            stopAudioTrack()
        }
        val currentWs = ws
        if (currentWs == null || _connState.value !is ConnState.Connected) return false
        return currentWs.send(JSONObject().put("type", "screen_stop").toString())
    }

    /** Starts audio-only WASAPI loopback streaming (PC Mode Private Listening, DESIGN-SPEC §5.14.1). */
    fun startPrivateListening(): Boolean {
        _privateListeningState.value = PrivateListeningState.CONNECTING
        val ok = send("private_audio_start")
        if (!ok) {
            _privateListeningState.value = PrivateListeningState.IDLE
        }
        return ok
    }

    /** Stops audio-only Private Listening and releases AudioTrack if Screen Share is not running. */
    fun stopPrivateListening(): Boolean {
        _privateListeningState.value = PrivateListeningState.IDLE
        if (_screenStatus.value == "stopped") {
            stopAudioTrack()
        }
        val currentWs = ws
        if (currentWs == null || _connState.value !is ConnState.Connected) return false
        return currentWs.send(JSONObject().put("type", "private_audio_stop").toString())
    }

    fun requestAudioMixer(): Boolean = send("audio_mixer_get")

    fun setAudioMixerApp(pid: Int, volume: Int? = null, muted: Boolean? = null): Boolean = send("audio_mixer_set_app") {
        put("pid", pid)
        if (volume != null) put("volume", volume.coerceIn(0, 100))
        if (muted != null) put("muted", muted)
    }

    fun setAudioMixerOutput(deviceId: String): Boolean = send("audio_mixer_set_output") {
        put("deviceId", deviceId)
    }

    fun discoverCastDevices(): Boolean {
        _castDiscovery.value = _castDiscovery.value.copy(loading = true)
        val sent = send("cast_discover")
        if (!sent) {
            _castDiscovery.value = _castDiscovery.value.copy(loading = false)
        }
        return sent
    }

    fun startCast(
        deviceId: String,
        profile: CastProfile = CastProfile.P720_30,
        monitor: Int = 1,
        audio: Boolean = true,
    ): Boolean = send("cast_start") {
        put("deviceId", deviceId)
        put("profile", profile.wire)
        put("monitor", monitor)
        put("audio", audio)
    }

    fun stopCast(): Boolean = send("cast_stop")

    fun requestCastStatus(): Boolean = send("cast_status")

    /** Sends a trickle ICE candidate from the app to the server. */
    fun sendIceCandidate(candidate: String, mid: String) = send("webrtc_candidate") {
        put("candidate", candidate)
        put("mid", mid)
    }

    /** Reports periodic off-LAN WebRTC video quality stats for server-side adaptive bitrate. */
    fun sendWebRtcStats(lossPct: Double, rttMs: Int, jitterMs: Double, fps: Int) = send("webrtc_stats") {
        put("lossPct", lossPct)
        put("rttMs", rttMs)
        put("jitterMs", jitterMs)
        put("fps", fps)
    }

    /** Win32 window control actions (Apps / Screen tabs). */
    fun sendWindow(action: String) = send("window") { put("action", action) }
    fun sendWindowAction(action: String) = sendWindow(action)

    private fun send(type: String, body: JSONObject.() -> Unit = {}): Boolean {
        val currentWs = ws
        if (currentWs == null || _connState.value !is ConnState.Connected) {
            if (autoReconnect && targetHost.isNotBlank()) {
                ensureConnected()
            }
            return false
        }
        val obj = JSONObject()
        obj.put("type", type)
        body(obj)
        return currentWs.send(obj.toString())
    }

    /**
     * Validates a manually entered tunnel URL, persists it when valid, and connects immediately.
     */
    fun applyManualTunnelUrlAndConnect(rawUrl: String): TunnelUrlValidation {
        val validation = EndpointUrlResolver.validateTunnelUrl(rawUrl)
        if (validation is TunnelUrlValidation.Valid) {
            val normalized = validation.normalizedUrl
            _tunnelUrl.value = normalized
            _tunnelError.value = null
            if (_tunnelStatus.value == "off" || _tunnelStatus.value == "error") {
                _tunnelStatus.value = "active"
            }
            onTunnelUrlDiscovered(normalized)
            connect(normalized, 443)
        }
        return validation
    }

    private fun applyTunnelUpdate(rawUrl: String, rawStatus: String, rawError: String, clearWhenEmpty: Boolean) {
        val tun = rawUrl.trim()
        val status = rawStatus.trim()
        val err = rawError.trim().takeIf { it.isNotEmpty() && it != "null" }
        val shouldClear = clearWhenEmpty && (status.isEmpty() || status == "off")
        if (tun.isEmpty() || tun == "null") {
            if (shouldClear) {
                _tunnelUrl.value = null
                _tunnelStatus.value = status.ifEmpty { "off" }
                _tunnelError.value = err
                onTunnelUrlDiscovered("")
            } else if (status.isNotEmpty()) {
                _tunnelStatus.value = status
                _tunnelError.value = err
            }
        } else {
            val validation = EndpointUrlResolver.validateTunnelUrl(tun)
            if (validation is TunnelUrlValidation.Valid) {
                val normalized = validation.normalizedUrl
                _tunnelUrl.value = normalized
                _tunnelStatus.value = status.ifEmpty { "active" }
                _tunnelError.value = null
                onTunnelUrlDiscovered(normalized)
            }
        }
    }

    /** Manually fetches the latest encrypted Quick Tunnel URL from the provisioned Worker and reconnects. */
    fun fetchAutoSyncAndConnect() {
        triggerAutoSyncFetch(manual = true)
    }

    private fun triggerAutoSyncFetch(manual: Boolean) {
        val config = autoSyncHooks.configProvider() ?: run {
            _autoSyncEnabled.value = false
            return
        }
        _autoSyncEnabled.value = true
        if (autoSyncJob?.isActive == true) return
        val now = System.currentTimeMillis()
        val prev = lastAutoSyncAttemptAtMs.get()
        val minInterval = if (manual) AUTO_SYNC_MANUAL_DEBOUNCE_MS else AUTO_SYNC_COOLDOWN_MS
        if (prev > 0L && now - prev < minInterval) return
        lastAutoSyncAttemptAtMs.set(now)
        _autoSyncState.value = AutoSyncUiState.Fetching
        autoSyncJob = scope.launch {
            when (val result = autoSyncHooks.client.fetchLatestTunnel(config, expectedServerIdProvider())) {
                is AutoSyncResult.Success -> {
                    val newUrl = result.payload.tunnelUrl
                    _tunnelUrl.value = newUrl
                    _tunnelError.value = null
                    _tunnelStatus.value = "active"
                    _autoSyncState.value = AutoSyncUiState.Updated(newUrl)
                    onTunnelUrlDiscovered(newUrl)
                    connect(newUrl, 443)
                }
                is AutoSyncResult.Failure -> {
                    _autoSyncState.value = AutoSyncUiState.Failed(result.reason)
                }
            }
        }
    }

    private fun handleAutoSyncUpdate(autoSyncObj: JSONObject?) {
        if (autoSyncObj == null) return
        if (!autoSyncObj.has("enabled")) return
        val enabled = autoSyncObj.optBoolean("enabled", false)
        if (!enabled) {
            _autoSyncEnabled.value = false
            _autoSyncState.value = AutoSyncUiState.Idle
            autoSyncHooks.onConfigUpdated(null)
            return
        }
        val parsed = AutoSyncClient.parseAutoSyncConfig(autoSyncObj) ?: return
        _autoSyncEnabled.value = true
        autoSyncHooks.onConfigUpdated(parsed)
    }

    private fun handleWelcomeMessage(host: String, obj: JSONObject) {
        _lastError.value = null
        // Populate handshake metadata (ICE/TURN, tunnel, monitors) BEFORE emitting Connected
        // so ScreenStreamController sees server iceServers immediately upon connection.
        obj.optString("hostname", "").trim().takeIf { it.isNotEmpty() }?.let {
            onServerHostnameDiscovered(it)
        }
        applyTunnelUpdate(
            rawUrl = obj.optString("tunnelUrl", ""),
            rawStatus = obj.optString("tunnelStatus", ""),
            rawError = obj.optString("tunnelError", ""),
            clearWhenEmpty = false,
        )
        handleAutoSyncUpdate(obj.optJSONObject("autoSync"))
        obj.optJSONArray("iceServers")?.let { arr ->
            _iceServers.value = parseIceServersJson(arr)
        }
        obj.optJSONArray("monitors")?.let { arr ->
            for (i in 0 until arr.length()) {
                val m = arr.optJSONObject(i) ?: continue
                val idx = m.optInt("index", -1)
                val mw = m.optDouble("width", 0.0).toFloat()
                val mh = m.optDouble("height", 0.0).toFloat()
                if (idx >= 0 && mw > 0f && mh > 0f) {
                    monitorResolutions[idx] = Pair(mw, mh)
                }
            }
            monitorResolutions[activeMonitorIndex]?.let { (mw, mh) ->
                if (mw > 0f && mh > 0f) _videoAspect.value = mw / mh
            }
        }
        obj.optJSONObject("state")?.let { st ->
            applyScreen(st.optString("screen", "home"), st.optBoolean("confirmed", false))
        }
        if (_autoSyncState.value is AutoSyncUiState.Failed) {
            _autoSyncState.value = AutoSyncUiState.Idle
        }
        _connState.value = ConnState.Connected(host, obj.optString("version", "?"))
    }

    private fun handleServerMessage(host: String, text: String) {
        val obj = runCatching { JSONObject(text) }.getOrNull() ?: return
        val type = obj.optString("type")
        if (bridge.handleServerMessage(type, obj)) return
        when (type) {
            "welcome" -> handleWelcomeMessage(host, obj)
            "tunnel" -> {
                applyTunnelUpdate(
                    rawUrl = obj.optString("url", ""),
                    rawStatus = obj.optString("status", ""),
                    rawError = obj.optString("error", ""),
                    clearWhenEmpty = true,
                )
            }
            "auto_sync" -> handleAutoSyncUpdate(obj.optJSONObject("autoSync") ?: obj)
            "pong" -> {
                lastPongReceivedAt = System.currentTimeMillis()
                val echoedTs = obj.optLong("clientTs", 0L)
                val refTs = if (echoedTs > 0L) echoedTs else lastPingSentAt
                if (refTs > 0L) {
                    val rtt = (System.currentTimeMillis() - refTs).toInt().coerceIn(1, 9999)
                    _pingMs.value = rtt
                }
            }
            "clipboard_data" -> {
                _remoteClipboard.value = obj.optString("text", "")
                _clipboardUpdatedTick.value = System.currentTimeMillis()
            }
            "state" -> {
                _lastError.value = null
                applyScreen(
                    obj.optString("screen", "home"),
                    obj.optBoolean("confirmed", false),
                )
            }
            "screen_status" -> handleScreenStatus(obj)
            "private_audio_status" -> handlePrivateAudioStatus(obj)
            "audio_mixer_state" -> _audioMixerState.value = parseAudioMixerState(obj)
            "cast_devices" -> handleCastDevices(obj)
            "cast_status" -> handleCastStatus(obj)
            "screen_frame" -> {
                val b64 = obj.optString("data", "")
                if (b64.isNotEmpty()) {
                    runCatching {
                        val bytes = Base64.decode(b64, Base64.DEFAULT)
                        val bmp = BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                        if (bmp != null) {
                            publishScreenFrame(bmp)
                            _screenStatus.value = "running"
                        }
                    }
                }
            }
            "webrtc_answer" -> parseWebRtcAnswer(obj)?.let { _answerSdp.value = it }
            "webrtc_candidate" -> handleWebRtcCandidate(obj)
            "ice_servers" -> obj.optJSONArray("iceServers")?.let { _iceServers.value = parseIceServersJson(it) }
            "error" -> handleErrorMessage(obj)
        }
    }

    private fun handleErrorMessage(obj: JSONObject) {
        val code = obj.optString("code", "ERROR")
        val message = obj.optString("message")
        if (code == "SCREEN_START_FAILED" && message.contains("superseded", ignoreCase = true)) {
            return
        }
        _lastError.value = "$code — $message"
        if (code == "CAST_START_FAILED" || code == "CAST_UNAVAILABLE") {
            _castDiscovery.value = _castDiscovery.value.copy(loading = false)
            _castState.value = _castState.value.copy(
                status = CastStreamStatus.ERROR,
                detail = message.ifBlank { code },
            )
        }
    }

    private fun applyScreen(screen: String, confirmed: Boolean) {
        _serverState.value = when (screen.lowercase()) {
            "home" -> NuvioScreenState.HOME
            "detail" -> NuvioScreenState.DETAIL
            "player" -> NuvioScreenState.PLAYER
            "search" -> NuvioScreenState.SEARCH
            else -> NuvioScreenState.UNKNOWN
        }
        _playerActive.value = _serverState.value == NuvioScreenState.PLAYER
        _stateConfirmed.value = confirmed
    }

    private fun handlePrivateAudioStatus(obj: JSONObject) {
        val active = obj.optBoolean("active", false)
        _privateListeningState.value = if (active) {
            PrivateListeningState.ACTIVE
        } else {
            if (_screenStatus.value == "stopped") stopAudioTrack()
            PrivateListeningState.IDLE
        }
    }

    private fun handleScreenStatus(obj: JSONObject) {
        val st = obj.optString("status", "stopped")
        _screenStatus.value = st
        if (st == "running" || st == "starting") {
            _needFallbackCursor.value = true
        }
        if (st == "stopped") {
            latestFramePacket = null
            publishScreenFrame(null)
            _needFallbackCursor.value = false
            if (_privateListeningState.value == PrivateListeningState.IDLE) {
                stopAudioTrack()
            }
        }
    }

    private fun parseAudioMixerState(obj: JSONObject): AudioMixerState {
        val outputsArr = obj.optJSONArray("outputs")
        val outputs = buildList {
            if (outputsArr != null) {
                for (i in 0 until outputsArr.length()) {
                    val item = outputsArr.optJSONObject(i) ?: continue
                    val id = item.optString("id", "").trim()
                    val name = item.optString("name", "").trim()
                    if (id.isNotEmpty() && name.isNotEmpty()) {
                        add(AudioOutputDevice(id = id, name = name, isDefault = item.optBoolean("isDefault", false)))
                    }
                }
            }
        }
        val sessionsArr = obj.optJSONArray("sessions")
        val sessions = buildList {
            if (sessionsArr != null) {
                for (i in 0 until sessionsArr.length()) {
                    val item = sessionsArr.optJSONObject(i) ?: continue
                    val pid = item.optInt("pid", 0)
                    val name = item.optString("name", "").trim()
                    if (pid > 0 && name.isNotEmpty()) {
                        add(
                            AudioAppSession(
                                pid = pid,
                                name = name,
                                volume = item.optInt("volume", 100).coerceIn(0, 100),
                                muted = item.optBoolean("muted", false),
                            ),
                        )
                    }
                }
            }
        }
        return AudioMixerState(outputs = outputs, sessions = sessions)
    }

    private fun handleCastDevices(obj: JSONObject) {
        val arr = obj.optJSONArray("devices")
        val devices = buildList {
            if (arr != null) {
                for (i in 0 until arr.length()) {
                    parseCastDevice(arr.optJSONObject(i))?.let(::add)
                }
            }
        }
        val webUrl = obj.optString("webReceiverUrl", "").trim()
        _castDiscovery.value = CastDiscoveryState(
            loading = false,
            devices = devices,
            webReceiverUrl = webUrl,
            hasCompletedOnce = true,
        )
        if (webUrl.isNotEmpty() && _castState.value.webReceiverUrl.isEmpty()) {
            _castState.value = _castState.value.copy(webReceiverUrl = webUrl)
        }
    }

    private fun handleCastStatus(obj: JSONObject) {
        val status = CastStreamStatus.fromWire(obj.optString("status", "idle"))
        val device = parseCastDevice(obj.optJSONObject("device"))
        val profile = CastProfile.fromWire(obj.optString("profile", "720p30"))
        val monitor = obj.optInt("monitor", 1).coerceAtLeast(1)
        val audioEnabled = obj.optBoolean("audioEnabled", true)
        val webUrl = obj.optString("webReceiverUrl", _castState.value.webReceiverUrl).trim()
        val detail = obj.optString("detail", "").trim().ifEmpty { null }
        _castState.value = CastState(
            status = status,
            device = device,
            profile = profile,
            monitor = monitor,
            audioEnabled = audioEnabled,
            webReceiverUrl = webUrl,
            detail = detail,
        )
    }

    private fun parseCastDevice(obj: JSONObject?): CastDevice? {
        if (obj == null) return null
        val id = obj.optString("id", "").trim()
        if (id.isEmpty()) return null
        return CastDevice(
            id = id,
            name = obj.optString("name", id).trim().ifEmpty { id },
            protocol = CastDeviceProtocol.fromWire(obj.optString("protocol", "dlna")),
            host = obj.optString("host", "").trim(),
            port = obj.optInt("port", 0),
            manufacturer = obj.optString("manufacturer", "").trim().ifEmpty { null },
            model = obj.optString("model", "").trim().ifEmpty { null },
        )
    }

    private fun handleWebRtcCandidate(obj: JSONObject) {
        val cand = obj.optString("candidate", "")
        val mid = obj.optString("mid", "0").ifBlank { "0" }
        if (cand.isNotBlank()) {
            remoteIceCandidateListener.get()?.invoke(cand, mid)
        }
    }
}

private fun parseWebRtcAnswer(obj: JSONObject): NuvioConnection.WebRtcAnswer? {
    val sdp = obj.optString("sdp", "")
    if (sdp.isBlank()) return null
    val reqId = if (obj.has("reqId") && !obj.isNull("reqId")) obj.optInt("reqId") else null
    return NuvioConnection.WebRtcAnswer(sdp = sdp, reqId = reqId)
}
