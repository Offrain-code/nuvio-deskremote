package com.nuvio.remote

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.content.res.Configuration
import android.media.AudioManager
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.os.Build
import android.os.Bundle
import android.view.KeyEvent
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import com.nuvio.remote.connection.AutoSyncHooks
import com.nuvio.remote.connection.ConnState
import com.nuvio.remote.connection.DEFAULT_WS_PORT
import com.nuvio.remote.connection.EndpointUrlResolver
import com.nuvio.remote.connection.NuvioBridgeStatus
import com.nuvio.remote.connection.NuvioConnection
import com.nuvio.remote.connection.NuvioTab
import com.nuvio.remote.connection.PrivateListeningState
import com.nuvio.remote.connection.QrPairParser
import com.nuvio.remote.connection.QrPairPayload
import com.nuvio.remote.connection.ScreenProfile
import com.nuvio.remote.connection.WifiLatencyLock
import com.nuvio.remote.connection.isCellularOnlyTransport
import com.nuvio.remote.data.AppPrefs
import com.nuvio.remote.discovery.PcService
import com.nuvio.remote.discovery.discoverUdp
import com.nuvio.remote.media.NowPlayingMediaBridge
import com.nuvio.remote.media.NowPlayingMediaService
import com.nuvio.remote.pairing.PairingManager
import com.nuvio.remote.ui.NuvioRemoteRoot
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.i18n.AppLanguage
import com.nuvio.remote.ui.i18n.AppLocaleState
import com.nuvio.remote.ui.i18n.resolveAppLanguage
import com.nuvio.remote.ui.screens.RemoteVolumeHudEvent
import com.nuvio.remote.ui.theme.AppThemeMode
import com.nuvio.remote.ui.theme.WINDOW_BG_DARK
import com.nuvio.remote.ui.theme.WINDOW_BG_LIGHT
import com.nuvio.remote.webrtc.ScreenStreamController
import com.nuvio.remote.widget.NuvioWidgetUpdater
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.cancel
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import android.graphics.Color as AndroidColor

/**
 * Single Activity entry point.
 * Keeps the connection and WebRTC controller scoped to the Activity lifecycle and
 * automatically reconnects on resume.
 */
class MainActivity : ComponentActivity() {
    private val scope = MainScope()
    private lateinit var appPrefs: AppPrefs
    private lateinit var pairing: PairingManager
    private lateinit var conn: NuvioConnection
    private lateinit var controller: ScreenStreamController
    private lateinit var wifiLatencyLock: WifiLatencyLock
    private var wifiNetworkCallback: ConnectivityManager.NetworkCallback? = null
    private var activeTab: NuvioTab = NuvioTab.REMOTE
    private val activeTabFlow = MutableStateFlow(NuvioTab.REMOTE)
    private val shortcutTabFlow = MutableStateFlow<NuvioTab?>(null)
    private val deepLinkPairFlow = MutableStateFlow<QrPairPayload?>(null)
    private val remoteVolumeHudFlow = MutableStateFlow<RemoteVolumeHudEvent?>(null)
    private var lastNonZeroNuvioVolume = 50

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        resolveTabFromShortcutExtra(intent.getStringExtra(EXTRA_INITIAL_TAB))?.let {
            shortcutTabFlow.value = it
        }
        parseDeepLinkPairIntent(intent)?.let { deepLinkPairFlow.value = it }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        val initialDark = applyInitialEdgeToEdge()
        super.onCreate(savedInstanceState)
        window.decorView.setBackgroundColor(if (initialDark) WINDOW_BG_DARK else WINDOW_BG_LIGHT)
        volumeControlStream = AudioManager.STREAM_MUSIC
        initializeServices()
        requestNotificationPermissionIfNeeded()
        parseDeepLinkPairIntent(intent)?.let { deepLinkPairFlow.value = it }

        setContent {
            val initialTab = remember {
                val fromShortcut = resolveTabFromShortcutExtra(intent?.getStringExtra(EXTRA_INITIAL_TAB))
                when {
                    fromShortcut != null -> fromShortcut
                    !pairing.isPaired() && resolveInitialHost().isBlank() -> NuvioTab.SETTINGS
                    else -> NuvioTab.REMOTE
                }
            }
            var tab by remember { mutableStateOf(initialTab) }
            var pendingDeepLinkPair by remember { mutableStateOf<QrPairPayload?>(deepLinkPairFlow.value) }
            activeTab = tab
            LaunchedEffect(tab) { activeTabFlow.value = tab }
            LaunchedEffect(Unit) {
                shortcutTabFlow.collect { req ->
                    if (req != null) {
                        tab = req
                        shortcutTabFlow.value = null
                    }
                }
            }
            LaunchedEffect(Unit) { deepLinkPairFlow.collect { it?.let { p -> pendingDeepLinkPair = p } } }
            var hapticsEnabled by remember { mutableStateOf(appPrefs.hapticsEnabled) }
            var appLanguage by remember { mutableStateOf(AppLanguage.fromWire(appPrefs.appLanguage)) }
            val resolvedLanguage = resolveAppLanguage(appLanguage)
            AppLocaleState.current = resolvedLanguage
            var defaultProfile by remember {
                mutableStateOf(
                    ScreenProfile.entries.find { it.wire == appPrefs.screenProfile } ?: ScreenProfile.P720_60,
                )
            }
            var discovered by remember { mutableStateOf<PcService?>(null) }

            LaunchedEffect(Unit) {
                conn.ensureConnected(resolveInitialHost())
                discoverInBackground { found ->
                    discovered = found
                    applyDiscoveredService(found)
                }
            }

            val remoteVolumeHudEvent by remoteVolumeHudFlow.collectAsState()

            NuvioRemoteRoot(
                conn = conn,
                pairing = pairing,
                controller = controller,
                tab = tab,
                onTabChange = { tab = it },
                appLanguage = appLanguage,
                resolvedLanguage = resolvedLanguage,
                onAppLanguageChange = { next ->
                    appLanguage = next
                    appPrefs.appLanguage = next.wire
                    AppLocaleState.current = resolveAppLanguage(next)
                },
                hapticsEnabled = hapticsEnabled,
                onHapticsChange = {
                    hapticsEnabled = it
                    appPrefs.hapticsEnabled = it
                },
                defaultProfile = defaultProfile,
                onDefaultProfileChange = {
                    defaultProfile = it
                    appPrefs.screenProfile = it.wire
                },
                discovered = discovered,
                onRefreshDiscovery = { refreshDiscovery { discovered = it } },
                onConnect = ::connectToTarget,
                pendingDeepLinkPair = pendingDeepLinkPair,
                onConsumeDeepLinkPair = {
                    pendingDeepLinkPair = null
                    deepLinkPairFlow.value = null
                },
                remoteVolumeHudEvent = remoteVolumeHudEvent,
                onSetRemoteVolume = { pct ->
                    applyRemoteVolumePercent(conn, remoteVolumeHudFlow, pct) { lastNonZeroNuvioVolume = it }
                },
                onToggleRemoteMute = ::toggleRemoteMute,
            )
        }
    }

    private fun initializeServices() {
        appPrefs = AppPrefs(this)
        AppLocaleState.current = resolveAppLanguage(AppLanguage.fromWire(appPrefs.appLanguage))
        pairing = PairingManager(this)
        conn = NuvioConnection(
            authProvider = { pairing.savedToken },
            onTunnelUrlDiscovered = { tun -> appPrefs.savedTunnelUrl = tun },
            initialTunnelUrl = appPrefs.savedTunnelUrl,
            initialScreenAudioEnabled = appPrefs.screenAudioEnabled,
            expectedServerIdProvider = { pairing.savedServerId },
            onServerHostnameDiscovered = { name -> pairing.updateActiveProfileMeta(hostname = name) },
            onSwitchedToLan = { lanHost -> pairing.savedHost = lanHost },
            autoSyncHooks = AutoSyncHooks(
                configProvider = { pairing.activeAutoSync },
                onConfigUpdated = { config -> pairing.activeAutoSync = config },
            ),
            isCellularOnlyProvider = { isActiveNetworkCellularOnly(this) },
        )
        val savedLanPort = pairing.activeProfile()
            ?.takeIf { !EndpointUrlResolver.isRemoteTunnelHost(it.host) }
            ?.port
            ?: DEFAULT_WS_PORT
        conn.setPreferredLanHost(appPrefs.savedLanHost, savedLanPort)
        controller = ScreenStreamController(conn)
        wifiLatencyLock = WifiLatencyLock(this)
        scope.launch {
            combine(
                conn.appInForegroundState,
                conn.connState,
                conn.isTunnelActive,
                activeTabFlow,
            ) { foreground, state, tunnel, currentTab ->
                val needsLowLatency = currentTab == NuvioTab.TRACKPAD || currentTab == NuvioTab.SCREEN
                foreground && state is ConnState.Connected && !tunnel && needsLowLatency
            }.collect { active ->
                wifiLatencyLock.setActive(active)
            }
        }
        NowPlayingMediaBridge.onPlayPause = { conn.sendKey("Space") }
        NowPlayingMediaBridge.onSeekTo = { pos -> conn.bridge.seekTo(pos) }
        NowPlayingMediaBridge.onSeekDelta = { delta ->
            val current = conn.bridge.nowPlaying.value
            if (current != null && current.durationMs > 0L) {
                val target = (current.positionAt(System.currentTimeMillis()) + delta)
                    .coerceIn(0L, current.durationMs)
                conn.bridge.seekTo(target)
            } else {
                conn.sendKey(if (delta < 0L) "Left" else "Right")
            }
        }
        NowPlayingMediaBridge.onNext = { conn.sendKey("PageDown") }
        NowPlayingMediaBridge.onPrevious = { conn.sendKey("PageUp") }
        NowPlayingMediaBridge.onSetVolume = { vol -> conn.bridge.setVolume(vol) }
        scope.launch {
            conn.bridge.nowPlaying.collect { state ->
                NowPlayingMediaService.sync(this@MainActivity, state)
                NuvioWidgetUpdater.syncFromApp(
                    context = this@MainActivity,
                    online = conn.connState.value is ConnState.Connected,
                    nowPlaying = state,
                )
            }
        }
        scope.launch {
            conn.connState.collect { state ->
                NuvioWidgetUpdater.syncFromApp(
                    context = this@MainActivity,
                    online = state is ConnState.Connected,
                    nowPlaying = conn.bridge.nowPlaying.value,
                )
            }
        }
    }

    private fun applyInitialEdgeToEdge(): Boolean {
        val systemDark = (resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES
        val initialDark = when (AppThemeMode.fromWire(AppPrefs(this).appThemeMode)) {
            AppThemeMode.DARK -> true
            AppThemeMode.LIGHT -> false
            AppThemeMode.SYSTEM -> systemDark
        }
        val statusStyle = if (initialDark) {
            SystemBarStyle.dark(AndroidColor.TRANSPARENT)
        } else {
            SystemBarStyle.light(AndroidColor.TRANSPARENT, AndroidColor.TRANSPARENT)
        }
        val navScrimDark = 0xFF090A0D.toInt()
        val navScrimLight = 0xFFEEF2F7.toInt()
        val navStyle = if (initialDark) {
            SystemBarStyle.dark(navScrimDark)
        } else {
            SystemBarStyle.light(navScrimLight, navScrimDark)
        }
        enableEdgeToEdge(statusBarStyle = statusStyle, navigationBarStyle = navStyle)
        return initialDark
    }

    private fun resolveInitialHost(): String = pairing.savedHost?.trim().orEmpty()
        .ifEmpty { appPrefs.savedLanHost.ifBlank { DEFAULT_HOST } }

    private fun discoverInBackground(onFound: (PcService) -> Unit) {
        scope.launch(Dispatchers.IO) {
            val found = discoverUdp().firstOrNull() ?: return@launch
            withContext(Dispatchers.Main) { onFound(found) }
        }
    }

    private fun applyDiscoveredService(found: PcService) {
        if (!shouldAutoConnectDiscovered(pairing.isPaired(), pairing.savedHost, pairing.savedServerId, found)) {
            return
        }
        appPrefs.savedLanHost = found.ip
        conn.setPreferredLanHost(found.ip, found.port)
        if (pairing.savedHost != found.ip) {
            pairing.savedHost = found.ip
            conn.connect(found.ip, found.port)
        }
    }

    private fun refreshDiscovery(onUpdated: (PcService?) -> Unit) {
        scope.launch {
            onUpdated(null)
            val found = withContext(Dispatchers.IO) { discoverUdp().firstOrNull() }
            onUpdated(found)
            if (found != null) {
                if (shouldAutoConnectDiscovered(pairing.isPaired(), pairing.savedHost, pairing.savedServerId, found)) {
                    appPrefs.savedLanHost = found.ip
                    conn.setPreferredLanHost(found.ip, found.port)
                    pairing.savedHost = found.ip
                    conn.connect(found.ip, found.port)
                }
            } else {
                val fallback = appPrefs.savedLanHost.ifBlank { DEFAULT_HOST }
                if (fallback.isNotBlank()) {
                    conn.connect(fallback, DEFAULT_PORT)
                }
            }
        }
    }

    private fun connectToTarget(host: String, port: Int) {
        val clean = host.trim()
        if (clean.isEmpty()) return
        val isRemoteUrl = EndpointUrlResolver.isRemoteTunnelHost(clean)
        if (!isRemoteUrl && EndpointUrlResolver.isPrivateLanHost(clean)) {
            appPrefs.savedLanHost = EndpointUrlResolver.extractHostOnly(clean)
            conn.setPreferredLanHost(appPrefs.savedLanHost, port)
        }
        pairing.savedHost = clean
        conn.connect(clean, port)
    }

    override fun onKeyDown(keyCode: Int, event: KeyEvent?): Boolean {
        val routeToPc = ::conn.isInitialized && shouldRouteHardwareVolumeToPc(
            activeTab = activeTab,
            screenAudioEnabled = conn.screenAudioEnabled.value,
            privateListeningActive = conn.privateListeningState.value != PrivateListeningState.IDLE,
        )
        if (routeToPc) {
            when (keyCode) {
                KeyEvent.KEYCODE_VOLUME_UP -> {
                    if (appPrefs.hapticsEnabled) Haptics.volume(this)
                    if (activeTab == NuvioTab.REMOTE) {
                        adjustRemoteVolume(delta = 5)
                    } else {
                        conn.sendKey("VolumeUp")
                    }
                    return true
                }
                KeyEvent.KEYCODE_VOLUME_DOWN -> {
                    if (appPrefs.hapticsEnabled) Haptics.volume(this)
                    if (activeTab == NuvioTab.REMOTE) {
                        adjustRemoteVolume(delta = -5)
                    } else {
                        conn.sendKey("VolumeDown")
                    }
                    return true
                }
            }
        }
        return super.onKeyDown(keyCode, event)
    }

    private fun adjustRemoteVolume(delta: Int) {
        val bridgeConnected = conn.bridge.status.value == NuvioBridgeStatus.CONNECTED
        val np = conn.bridge.nowPlaying.value
        val curVol = np?.volume
        if (bridgeConnected && curVol != null) {
            val next = (curVol + delta).coerceIn(0, np.volumeMax)
            if (next > 0) lastNonZeroNuvioVolume = next
            conn.bridge.setVolume(next)
            remoteVolumeHudFlow.value = RemoteVolumeHudEvent(
                volume = next,
                volumeMax = np.volumeMax,
                muted = next == 0,
                bridgeBacked = true,
            )
        } else {
            conn.sendKey(if (delta >= 0) "VolumeUp" else "VolumeDown")
            remoteVolumeHudFlow.value = RemoteVolumeHudEvent(
                volume = null,
                volumeMax = 100,
                muted = false,
                bridgeBacked = false,
            )
        }
    }

    private fun toggleRemoteMute() {
        val bridgeConnected = conn.bridge.status.value == NuvioBridgeStatus.CONNECTED
        val np = conn.bridge.nowPlaying.value
        val curVol = np?.volume
        if (bridgeConnected && curVol != null) {
            val next = if (curVol > 0) {
                lastNonZeroNuvioVolume = curVol
                0
            } else {
                lastNonZeroNuvioVolume.coerceIn(5, np.volumeMax)
            }
            conn.bridge.setVolume(next)
            remoteVolumeHudFlow.value = RemoteVolumeHudEvent(
                volume = next,
                volumeMax = np.volumeMax,
                muted = next == 0,
                bridgeBacked = true,
            )
        } else {
            conn.sendKey("VolumeMute")
            val prevMuted = remoteVolumeHudFlow.value?.muted ?: false
            remoteVolumeHudFlow.value = RemoteVolumeHudEvent(
                volume = null,
                volumeMax = 100,
                muted = !prevMuted,
                bridgeBacked = false,
            )
        }
    }

    override fun onStart() {
        super.onStart()
        if (::conn.isInitialized) {
            conn.setAppForeground(true)
            registerWifiReturnCallback()
        }
    }

    override fun onResume() {
        super.onResume()
        if (::conn.isInitialized) {
            conn.ensureConnected(resolveInitialHost())
        }
    }

    override fun onStop() {
        unregisterWifiReturnCallback()
        if (::wifiLatencyLock.isInitialized) {
            wifiLatencyLock.setActive(false)
        }
        if (::conn.isInitialized) {
            conn.setAppForeground(false)
        }
        super.onStop()
    }

    private fun registerWifiReturnCallback() {
        if (wifiNetworkCallback != null) return
        val cm = getSystemService(ConnectivityManager::class.java) ?: return
        val callback = object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) {
                if (::conn.isInitialized) {
                    conn.probeAndSwitchToLanIfAvailable()
                }
            }
        }
        val req = NetworkRequest.Builder()
            .addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
            .build()
        runCatching {
            cm.registerNetworkCallback(req, callback)
            wifiNetworkCallback = callback
        }
    }

    private fun unregisterWifiReturnCallback() {
        val cb = wifiNetworkCallback ?: return
        wifiNetworkCallback = null
        runCatching {
            getSystemService(ConnectivityManager::class.java)?.unregisterNetworkCallback(cb)
        }
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU) return
        val granted = checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED
        if (!granted) {
            runCatching {
                requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), REQ_POST_NOTIFICATIONS)
            }
        }
    }

    override fun onDestroy() {
        NowPlayingMediaBridge.onPlayPause = null
        NowPlayingMediaBridge.onSeekTo = null
        NowPlayingMediaBridge.onSeekDelta = null
        NowPlayingMediaBridge.onNext = null
        NowPlayingMediaBridge.onPrevious = null
        NowPlayingMediaBridge.onSetVolume = null
        NowPlayingMediaService.sync(this, null)
        scope.cancel()
        if (::wifiLatencyLock.isInitialized) wifiLatencyLock.release()
        if (::controller.isInitialized) controller.release()
        if (::conn.isInitialized) conn.shutdown()
        super.onDestroy()
    }

    companion object {
        private const val DEFAULT_HOST = ""
        private const val DEFAULT_PORT = 8787
        private const val REQ_POST_NOTIFICATIONS = 1001
        internal const val EXTRA_INITIAL_TAB = "initial_tab"

        private fun isActiveNetworkCellularOnly(context: android.content.Context): Boolean {
            val cm = context.getSystemService(ConnectivityManager::class.java) ?: return false
            val activeNet = cm.activeNetwork ?: return false
            val caps = cm.getNetworkCapabilities(activeNet) ?: return false
            val hasWifi = caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
                caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
            val hasCellular = caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)
            return isCellularOnlyTransport(hasWifi = hasWifi, hasCellular = hasCellular)
        }

        /**
         * Routes hardware volume keys to the PC only when audio is NOT playing locally on the phone.
         * When Private Listening or Screen Share phone audio is active, Android handles STREAM_MUSIC
         * locally so lowering phone volume never alters or unmutes Windows speakers.
         */
        internal fun shouldRouteHardwareVolumeToPc(
            activeTab: NuvioTab,
            screenAudioEnabled: Boolean,
            privateListeningActive: Boolean,
        ): Boolean {
            if (privateListeningActive) return false
            return when (activeTab) {
                NuvioTab.REMOTE -> true
                NuvioTab.SCREEN -> !screenAudioEnabled
                else -> false
            }
        }

        internal fun resolveTabFromShortcutExtra(extra: String?): NuvioTab? = when (extra?.lowercase()) {
            "remote" -> NuvioTab.REMOTE
            "trackpad" -> NuvioTab.TRACKPAD
            "screen" -> NuvioTab.SCREEN
            "apps" -> NuvioTab.APPS
            "settings" -> NuvioTab.SETTINGS
            else -> null
        }

        internal fun parseDeepLinkPairIntent(intent: Intent?): QrPairPayload? {
            if (intent?.action != Intent.ACTION_VIEW) return null
            val uri = intent.data ?: return null
            if (!uri.scheme.equals("nuviodesk", ignoreCase = true) ||
                !uri.host.equals("pair", ignoreCase = true)
            ) {
                return null
            }
            return QrPairParser.parse(uri.toString())
        }

        /**
         * Prevents zero-click session token theft via spoofed UDP discovery replies on foreign Wi-Fi.
         * Auto-connects only when already paired AND either the IP matches the saved PC or the
         * discovered `server_id` matches the paired PC's `savedServerId`.
         */
        internal fun shouldAutoConnectDiscovered(
            isPaired: Boolean,
            savedHost: String?,
            savedServerId: String?,
            discovered: PcService,
        ): Boolean {
            if (!isPaired || !EndpointUrlResolver.isPrivateLanHost(discovered.ip)) return false
            val currentHost = savedHost?.trim().orEmpty()
            if (currentHost.isNotEmpty() && EndpointUrlResolver.extractHostOnly(currentHost) == discovered.ip) {
                return true
            }
            val expectedServerId = savedServerId?.trim().orEmpty()
            return expectedServerId.isNotEmpty() &&
                discovered.serverId.isNotBlank() &&
                discovered.serverId == expectedServerId
        }
    }
}

private fun applyRemoteVolumePercent(
    conn: NuvioConnection,
    hudFlow: MutableStateFlow<RemoteVolumeHudEvent?>,
    percent: Int,
    onNonZero: (Int) -> Unit,
) {
    val clampedPct = percent.coerceIn(0, 100)
    val bridgeConnected = conn.bridge.status.value == NuvioBridgeStatus.CONNECTED
    val np = conn.bridge.nowPlaying.value
    if (bridgeConnected && np != null) {
        val target = ((clampedPct * np.volumeMax) / 100).coerceIn(0, np.volumeMax)
        if (target > 0) onNonZero(target)
        conn.bridge.setVolume(target)
        hudFlow.value = RemoteVolumeHudEvent(
            volume = target,
            volumeMax = np.volumeMax,
            muted = target == 0,
            bridgeBacked = true,
        )
    } else {
        conn.bridge.setVolume(clampedPct)
        hudFlow.value = RemoteVolumeHudEvent(
            volume = clampedPct,
            volumeMax = 100,
            muted = clampedPct == 0,
            bridgeBacked = false,
        )
    }
}
