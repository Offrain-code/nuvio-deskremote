package com.nuvio.remote.webrtc

import android.content.Context
import android.media.AudioAttributes
import android.os.Handler
import android.os.Looper
import com.nuvio.remote.connection.NuvioConnection
import com.nuvio.remote.connection.ScreenProfile
import kotlinx.coroutines.flow.MutableStateFlow
import org.json.JSONObject
import org.webrtc.AudioTrack
import org.webrtc.DefaultVideoEncoderFactory
import org.webrtc.EglBase
import org.webrtc.IceCandidate
import org.webrtc.LowLatencyWebRtcDecoderFactory
import org.webrtc.MediaConstraints
import org.webrtc.MediaStreamTrack
import org.webrtc.PeerConnection
import org.webrtc.PeerConnectionFactory
import org.webrtc.RtpTransceiver
import org.webrtc.SdpObserver
import org.webrtc.SessionDescription
import org.webrtc.SurfaceViewRenderer
import org.webrtc.VideoFrame
import org.webrtc.VideoSink
import org.webrtc.VideoTrack
import org.webrtc.audio.JavaAudioDeviceModule
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger

/**
 * WebRTC flow for the Screen tab (SPEC section 5):
 * creates a recvonly offer, sends screen_start over WS, consumes webrtc_answer, and
 * renders the Companion H.264 stream onto SurfaceViewRenderer.
 * Lifecycle: starts only when entering the Screen tab; stops in onDispose.
 */
class ScreenStreamController(private val conn: NuvioConnection) {
    private val mainHandler = Handler(Looper.getMainLooper())
    private val rendererLock = Any()
    private val firstFrameNotified = AtomicBoolean(false)
    private val sessionGen = AtomicInteger(0)
    private val iceRestartAttempts = AtomicInteger(0)
    private var pendingIceRestart: Runnable? = null
    private var statsPoller: Runnable? = null
    private var prevPacketsReceived: Long = -1L
    private var prevPacketsLost: Long = -1L
    private var appContext: Context? = null
    private var audioDeviceModule: JavaAudioDeviceModule? = null
    private var factory: PeerConnectionFactory? = null
    private var pc: PeerConnection? = null
    private var egl: EglBase? = null
    private var videoTrack: VideoTrack? = null
    private var audioTrack: AudioTrack? = null
    private var renderer: SurfaceViewRenderer? = null
    private var activeProfile: ScreenProfile? = null
    private var activeMonitor: Int = 1
    private var activeRestartTick: Int = -1
    private var activeIsTunnel: Boolean = false
    private var activeUsedFallbackIce: Boolean = false
    private val initializedRenderers = java.util.Collections.newSetFromMap(
        java.util.WeakHashMap<SurfaceViewRenderer, Boolean>(),
    )

    private val remoteCandidatesLock = Any()
    private val pendingRemoteCandidates = mutableListOf<IceCandidate>()
    private var remoteDescriptionSet = false

    val status = MutableStateFlow("idle") // idle | offering | waiting_answer | live | closed
    val hasFirstFrame = MutableStateFlow(false)

    private val frameForwardingSink = VideoSink { frame: VideoFrame ->
        val target = synchronized(rendererLock) { renderer }
        target?.onFrame(frame)
        if (firstFrameNotified.compareAndSet(false, true)) {
            mainHandler.post {
                hasFirstFrame.value = true
                conn.clearScreenFrame()
                conn.sendWebRtcLive(true)
            }
        }
    }

    fun initialize(context: Context) {
        val appCtx = context.applicationContext
        appContext = appCtx
        if (factory != null) return
        PeerConnectionFactory.initialize(
            PeerConnectionFactory.InitializationOptions
                .builder(appCtx)
                .createInitializationOptions(),
        )
        val eglBase = EglBase.create()
        egl = eglBase
        val adm = buildMediaAudioDeviceModule(appCtx)
        audioDeviceModule = adm
        factory = PeerConnectionFactory.builder()
            .setAudioDeviceModule(adm)
            .setVideoEncoderFactory(DefaultVideoEncoderFactory(eglBase.eglBaseContext, true, true))
            .setVideoDecoderFactory(LowLatencyWebRtcDecoderFactory.create(eglBase.eglBaseContext))
            .createPeerConnectionFactory()
    }

    private fun initSurfaceOnce(surface: SurfaceViewRenderer) {
        val eglCtx = egl?.eglBaseContext ?: return
        if (initializedRenderers.add(surface)) {
            runCatching {
                surface.init(eglCtx, null)
                surface.setEnableHardwareScaler(true)
                surface.setZOrderMediaOverlay(true)
            }.onFailure {
                initializedRenderers.remove(surface)
            }
        }
    }

    /**
     * Reattaches only the SurfaceView when toggling Portrait <-> Fullscreen without restarting
     * the WebRTC session or PC encoder; restarts only on profile/monitor change or reconnect.
     */
    fun attachOrStart(
        context: Context,
        profile: ScreenProfile,
        surface: SurfaceViewRenderer,
        monitorIndex: Int = 1,
        restartTick: Int = 0,
    ) {
        val currentState = status.value
        val sameStream = pc != null &&
            activeProfile == profile &&
            activeMonitor == monitorIndex &&
            activeRestartTick == restartTick &&
            activeIsTunnel == conn.isTunnelActive.value &&
            currentState != "idle" &&
            currentState != "closed"
        if (sameStream) {
            attachRenderer(surface)
            return
        }
        activeRestartTick = restartTick
        start(context, profile, surface, monitorIndex)
    }

    /** Updates WebRTC Opus playback volume immediately when toggling PC Audio during a tunnel session. */
    fun setAudioEnabled(enabled: Boolean) {
        val vol = if (conn.isTunnelActive.value && enabled) 1.0 else 0.0
        runCatching { audioTrack?.setVolume(vol) }
    }

    /**
     * Rebuilds the PeerConnection if it fell back to STUN-only before handshake `ice_servers` arrived
     * and the first video frame has not rendered yet.
     */
    fun onIceServersUpdated(
        context: Context,
        profile: ScreenProfile,
        surface: SurfaceViewRenderer,
        monitorIndex: Int,
        incomingIceServers: List<NuvioConnection.IceServerConfig>,
    ) {
        val shouldRebuild = shouldRebuildForEarlyIceServers(
            isTunnel = activeIsTunnel && conn.isTunnelActive.value,
            usedFallbackIce = activeUsedFallbackIce,
            hasFirstFrame = hasFirstFrame.value,
            currentStatus = status.value,
            incomingIceServers = incomingIceServers,
        )
        if (shouldRebuild) {
            start(context, profile, surface, monitorIndex, resetRestartAttempts = false)
        }
    }

    /** Called when entering the Screen tab or switching streaming quality profile. */
    fun start(
        context: Context,
        profile: ScreenProfile,
        surface: SurfaceViewRenderer,
        monitorIndex: Int = 1,
        resetRestartAttempts: Boolean = true,
    ) {
        initialize(context)
        val myGen = sessionGen.incrementAndGet()
        activeProfile = profile
        activeMonitor = monitorIndex
        firstFrameNotified.set(false)
        hasFirstFrame.value = false
        if (resetRestartAttempts) {
            iceRestartAttempts.set(0)
        }
        cancelPendingIceRestart()
        stopStatsPolling()

        videoTrack?.let { t -> runCatching { t.removeSink(frameForwardingSink) } }
        videoTrack = null
        audioTrack = null
        val oldPc = pc
        pc = null
        disposePeerConnection(oldPc)
        conn.clearAnswerSdp()
        synchronized(remoteCandidatesLock) {
            pendingRemoteCandidates.clear()
            remoteDescriptionSet = false
        }
        conn.setRemoteIceCandidateListener { candidate, mid ->
            addRemoteIceCandidate(candidate, mid, myGen)
        }

        synchronized(rendererLock) {
            renderer = surface
        }
        initSurfaceOnce(surface)

        val isTunnel = conn.isTunnelActive.value
        activeIsTunnel = isTunnel
        val (effectiveIce, usedFallback) = if (isTunnel) {
            resolveEffectiveIceServers(conn.iceServers.value, DEFAULT_TUNNEL_ICE_SERVERS)
        } else {
            emptyList<NuvioConnection.IceServerConfig>() to false
        }
        activeUsedFallbackIce = usedFallback
        val rtcIceServers = if (isTunnel) buildRtcIceServers(effectiveIce) else emptyList()
        val rtcConfig = PeerConnection.RTCConfiguration(rtcIceServers).apply {
            sdpSemantics = PeerConnection.SdpSemantics.UNIFIED_PLAN
            if (isTunnel) {
                continualGatheringPolicy = PeerConnection.ContinualGatheringPolicy.GATHER_CONTINUALLY
            }
        }
        val createdPc = factory?.createPeerConnection(rtcConfig, PeerObserver(myGen)) ?: run {
            status.value = "closed"
            return
        }
        pc = createdPc
        val init = RtpTransceiver.RtpTransceiverInit(
            RtpTransceiver.RtpTransceiverDirection.RECV_ONLY,
        )
        createdPc.addTransceiver(MediaStreamTrack.MediaType.MEDIA_TYPE_VIDEO, init)
        if (isTunnel) {
            createdPc.addTransceiver(
                MediaStreamTrack.MediaType.MEDIA_TYPE_AUDIO,
                RtpTransceiver.RtpTransceiverInit(RtpTransceiver.RtpTransceiverDirection.RECV_ONLY),
            )
        }

        status.value = "offering"
        createdPc.createOffer(
            object : SdpObserver {
                override fun onCreateSuccess(desc: SessionDescription) {
                    if (sessionGen.get() != myGen) return
                    createdPc.setLocalDescription(NoopSdp, desc)
                    conn.screenStart(profile, monitorIndex, desc.description, reqId = myGen)
                    status.value = "waiting_answer"
                }
                override fun onCreateFailure(error: String) {
                    if (sessionGen.get() == myGen) status.value = "closed"
                }
                override fun onSetSuccess() = Unit
                override fun onSetFailure(error: String) = Unit
            },
            MediaConstraints(),
        )
    }

    fun applyAnswer(sdp: String, reqId: Int? = null) {
        if (sdp.isBlank()) return
        val expectedGen = sessionGen.get()
        if (reqId != null && reqId != expectedGen) return
        val currentPc = this.pc ?: return
        currentPc.setRemoteDescription(
            object : SdpObserver {
                override fun onCreateSuccess(desc: SessionDescription) = Unit
                override fun onCreateFailure(error: String) = Unit
                override fun onSetFailure(error: String) {
                    if (sessionGen.get() == expectedGen) {
                        markConnectionClosed()
                    }
                }
                override fun onSetSuccess() {
                    if (sessionGen.get() != expectedGen) return
                    val toFlush = synchronized(remoteCandidatesLock) {
                        remoteDescriptionSet = true
                        val copy = pendingRemoteCandidates.toList()
                        pendingRemoteCandidates.clear()
                        copy
                    }
                    toFlush.forEach { cand ->
                        runCatching { currentPc.addIceCandidate(cand) }
                    }
                    status.value = "live"
                }
            },
            SessionDescription(SessionDescription.Type.ANSWER, sdp),
        )
    }

    fun stop(releaseRenderer: Boolean = true) {
        sessionGen.incrementAndGet()
        cancelPendingIceRestart()
        stopStatsPolling()
        conn.setRemoteIceCandidateListener(null)
        synchronized(remoteCandidatesLock) {
            pendingRemoteCandidates.clear()
            remoteDescriptionSet = false
        }
        val wasFirstFrame = firstFrameNotified.getAndSet(false)
        hasFirstFrame.value = false
        activeProfile = null
        activeRestartTick = -1
        activeUsedFallbackIce = false
        videoTrack?.let { t -> runCatching { t.removeSink(frameForwardingSink) } }
        videoTrack = null
        audioTrack = null
        if (releaseRenderer) {
            val currentRenderer = synchronized(rendererLock) {
                val prev = renderer
                renderer = null
                prev
            }
            currentRenderer?.let { r ->
                initializedRenderers.remove(r)
                runCatching { r.release() }
            }
        }
        val oldPc = pc
        pc = null
        disposePeerConnection(oldPc)
        conn.clearAnswerSdp()
        if (wasFirstFrame) {
            conn.sendWebRtcLive(false)
        }
        status.value = "closed"
    }

    fun release() {
        stop(releaseRenderer = true)
        runCatching { factory?.dispose() }
        factory = null
        runCatching { audioDeviceModule?.release() }
        audioDeviceModule = null
        runCatching { egl?.release() }
        egl = null
    }

    fun attachRenderer(surface: SurfaceViewRenderer) {
        initSurfaceOnce(surface)
        synchronized(rendererLock) {
            renderer = surface
        }
    }

    fun detachRenderer(surface: SurfaceViewRenderer) {
        synchronized(rendererLock) {
            if (renderer === surface) renderer = null
        }
        if (initializedRenderers.remove(surface)) {
            runCatching { surface.release() }
        }
    }

    private inner class PeerObserver(private val myGen: Int) : PeerConnection.Observer {
        override fun onIceCandidate(candidate: IceCandidate) {
            if (sessionGen.get() != myGen) return
            conn.sendIceCandidate(candidate.sdp, candidate.sdpMid ?: "0")
        }
        override fun onIceCandidatesRemoved(candidates: Array<out IceCandidate>) = Unit
        override fun onConnectionChange(newState: PeerConnection.PeerConnectionState) {
            if (sessionGen.get() != myGen) return
            when (newState) {
                PeerConnection.PeerConnectionState.CONNECTED -> {
                    cancelPendingIceRestart()
                    iceRestartAttempts.set(0)
                    status.value = "live"
                    if (conn.isTunnelActive.value) {
                        startStatsPolling(myGen)
                    }
                }
                PeerConnection.PeerConnectionState.DISCONNECTED,
                PeerConnection.PeerConnectionState.FAILED,
                -> {
                    if (conn.isTunnelActive.value && iceRestartAttempts.get() < MAX_ICE_RESTART_ATTEMPTS) {
                        scheduleIceRestart(myGen)
                    } else {
                        markConnectionClosed()
                    }
                }
                PeerConnection.PeerConnectionState.CLOSED -> markConnectionClosed()
                else -> Unit
            }
        }
        override fun onTrack(transceiver: RtpTransceiver) {
            if (sessionGen.get() != myGen) return
            val track = transceiver.receiver.track()
            if (track is VideoTrack) {
                videoTrack = track
                mainHandler.post {
                    if (sessionGen.get() != myGen) return@post
                    synchronized(rendererLock) { renderer }?.let { surf ->
                        initSurfaceOnce(surf)
                    }
                    runCatching { track.addSink(frameForwardingSink) }
                }
            } else if (track is AudioTrack) {
                audioTrack = track
                val vol = if (conn.isTunnelActive.value && conn.screenAudioEnabled.value) 1.0 else 0.0
                track.setVolume(vol)
            }
        }
        override fun onSignalingChange(state: PeerConnection.SignalingState) = Unit
        override fun onIceConnectionChange(state: PeerConnection.IceConnectionState) = Unit
        override fun onIceConnectionReceivingChange(receiving: Boolean) = Unit
        override fun onIceGatheringChange(state: PeerConnection.IceGatheringState) = Unit
        override fun onAddStream(stream: org.webrtc.MediaStream) = Unit
        override fun onRemoveStream(stream: org.webrtc.MediaStream) = Unit
        override fun onDataChannel(channel: org.webrtc.DataChannel) = Unit
        override fun onRenegotiationNeeded() = Unit
    }

    private object NoopSdp : SdpObserver {
        override fun onCreateSuccess(desc: SessionDescription) = Unit
        override fun onSetSuccess() = Unit
        override fun onCreateFailure(error: String) = Unit
        override fun onSetFailure(error: String) = Unit
    }

    private fun addRemoteIceCandidate(candidate: String, mid: String, expectedGen: Int) {
        if (sessionGen.get() != expectedGen) return
        val normalized = candidate.trim().removePrefix("a=")
        if (normalized.isEmpty()) return
        val ice = IceCandidate(mid.ifBlank { "0" }, 0, normalized)
        val currentPc = this.pc ?: return
        val canAddNow = synchronized(remoteCandidatesLock) {
            if (remoteDescriptionSet) {
                true
            } else {
                if (pendingRemoteCandidates.size < MAX_PENDING_REMOTE_CANDIDATES) {
                    pendingRemoteCandidates.add(ice)
                }
                false
            }
        }
        if (canAddNow) {
            runCatching { currentPc.addIceCandidate(ice) }
        }
    }

    private fun cancelPendingIceRestart() {
        pendingIceRestart?.let { mainHandler.removeCallbacks(it) }
        pendingIceRestart = null
    }

    private fun scheduleIceRestart(expectedGen: Int) {
        if (pendingIceRestart != null) return
        val task = Runnable {
            pendingIceRestart = null
            if (sessionGen.get() != expectedGen) return@Runnable
            val ctx = appContext ?: return@Runnable
            val targetSurface = synchronized(rendererLock) { renderer } ?: return@Runnable
            val profile = activeProfile ?: return@Runnable
            if (iceRestartAttempts.incrementAndGet() > MAX_ICE_RESTART_ATTEMPTS) {
                markConnectionClosed()
                return@Runnable
            }
            // Server creates a fresh PeerConnection on screen_start (new DTLS fingerprint),
            // so recover cleanly with a fresh PeerConnection instead of in-place IceRestart.
            start(ctx, profile, targetSurface, activeMonitor, resetRestartAttempts = false)
        }
        pendingIceRestart = task
        mainHandler.postDelayed(task, ICE_RESTART_DEBOUNCE_MS)
    }

    private fun markConnectionClosed() {
        stopStatsPolling()
        if (firstFrameNotified.getAndSet(false)) {
            conn.sendWebRtcLive(false)
        }
        hasFirstFrame.value = false
        status.value = "closed"
    }

    private fun startStatsPolling(expectedGen: Int) {
        stopStatsPolling()
        val task = object : Runnable {
            override fun run() {
                if (sessionGen.get() != expectedGen) return
                val currentPc = pc ?: return
                currentPc.getStats { report ->
                    if (sessionGen.get() != expectedGen) return@getStats
                    processWebRtcStatsReport(report)
                }
                mainHandler.postDelayed(this, STATS_POLL_INTERVAL_MS)
            }
        }
        statsPoller = task
        mainHandler.postDelayed(task, STATS_POLL_INTERVAL_MS)
    }

    private fun stopStatsPolling() {
        statsPoller?.let { mainHandler.removeCallbacks(it) }
        statsPoller = null
        prevPacketsReceived = -1L
        prevPacketsLost = -1L
    }

    private fun processWebRtcStatsReport(report: org.webrtc.RTCStatsReport) {
        val videoStat = report.statsMap.values.firstOrNull { isVideoInboundStat(it) } ?: return
        val rxPackets = (videoStat.members["packetsReceived"] as? Number)?.toLong() ?: return
        val lostPackets = (videoStat.members["packetsLost"] as? Number)?.toLong() ?: return
        val jitterMs = ((videoStat.members["jitter"] as? Number)?.toDouble() ?: 0.0) * MS_PER_SECOND
        val fps = (videoStat.members["framesPerSecond"] as? Number)?.toInt() ?: 0
        val rttMs = extractCandidateRttMs(report)

        val prevRx = prevPacketsReceived
        val prevLost = prevPacketsLost
        prevPacketsReceived = rxPackets
        prevPacketsLost = lostPackets
        if (prevRx < 0L || prevLost < 0L) return

        val dRx = (rxPackets - prevRx).coerceAtLeast(0L)
        val dLost = (lostPackets - prevLost).coerceAtLeast(0L)
        val total = dRx + dLost
        if (total <= 0L) return

        val lossPct = (dLost.toDouble() / total.toDouble()) * PERCENT_SCALE
        conn.sendWebRtcStats(lossPct, rttMs, jitterMs, fps)
    }

    /** Stream HUD telemetry (status and ICE state). */
    fun hud(): JSONObject {
        val currentPc = this.pc ?: return JSONObject().put("status", "closed")
        return JSONObject()
            .put("status", status.value)
            .put("ice", currentPc.iceConnectionState().name)
    }

    companion object {
        private const val MAX_ICE_RESTART_ATTEMPTS = 2
        private const val MAX_PENDING_REMOTE_CANDIDATES = 64
        private const val ICE_RESTART_DEBOUNCE_MS = 600L
        private const val STATS_POLL_INTERVAL_MS = 2000L
        private const val MS_PER_SECOND = 1000.0
        private const val PERCENT_SCALE = 100.0
        private val DEFAULT_TUNNEL_ICE_SERVERS = listOf(
            NuvioConnection.IceServerConfig(
                urls = listOf("stun:stun.cloudflare.com:3478", "stun:stun.l.google.com:19302"),
            ),
        )
    }
}

private fun disposePeerConnection(target: PeerConnection?) {
    if (target == null) return
    runCatching { target.close() }
    runCatching { target.dispose() }
}

internal fun resolveEffectiveIceServers(
    configured: List<NuvioConnection.IceServerConfig>,
    fallback: List<NuvioConnection.IceServerConfig>,
): Pair<List<NuvioConnection.IceServerConfig>, Boolean> =
    if (configured.isNotEmpty()) configured to false else fallback to true

internal fun shouldRebuildForEarlyIceServers(
    isTunnel: Boolean,
    usedFallbackIce: Boolean,
    hasFirstFrame: Boolean,
    currentStatus: String,
    incomingIceServers: List<NuvioConnection.IceServerConfig>,
): Boolean = isTunnel &&
    usedFallbackIce &&
    !hasFirstFrame &&
    incomingIceServers.isNotEmpty() &&
    currentStatus != "idle" &&
    currentStatus != "closed"

private fun buildRtcIceServers(source: List<NuvioConnection.IceServerConfig>): List<PeerConnection.IceServer> =
    source.mapNotNull { entry ->
        if (entry.urls.isEmpty()) return@mapNotNull null
        val builder = PeerConnection.IceServer.builder(entry.urls)
        if (entry.username.isNotEmpty()) builder.setUsername(entry.username)
        if (entry.credential.isNotEmpty()) builder.setPassword(entry.credential)
        builder.createIceServer()
    }

private fun buildMediaAudioDeviceModule(appContext: Context): JavaAudioDeviceModule {
    val mediaAttrs = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_MOVIE)
        .build()
    return JavaAudioDeviceModule.builder(appContext)
        .setAudioAttributes(mediaAttrs)
        .setUseStereoOutput(true)
        .setUseLowLatency(true)
        .setUseHardwareAcousticEchoCanceler(false)
        .setUseHardwareNoiseSuppressor(false)
        .setEnableVolumeLogger(false)
        .createAudioDeviceModule()
}

private fun isVideoInboundStat(stat: org.webrtc.RTCStats): Boolean {
    if (stat.type != "inbound-rtp") return false
    val kind = stat.members["kind"]?.toString() ?: stat.members["mediaType"]?.toString()
    return kind == "video"
}

private fun extractCandidateRttMs(report: org.webrtc.RTCStatsReport): Int {
    val pairs = report.statsMap.values.filter { it.type == "candidate-pair" }
    val preferred = pairs.firstOrNull { stat ->
        val nominated = stat.members["nominated"] as? Boolean ?: false
        val succeeded = stat.members["state"]?.toString() == "succeeded"
        (nominated || succeeded) && stat.members["currentRoundTripTime"] is Number
    } ?: pairs.firstOrNull { it.members["currentRoundTripTime"] is Number }
    val rttSec = (preferred?.members?.get("currentRoundTripTime") as? Number)?.toDouble() ?: return 0
    return (rttSec * 1000.0).toInt()
}
