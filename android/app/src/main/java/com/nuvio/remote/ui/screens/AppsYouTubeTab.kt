package com.nuvio.remote.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.PlayArrow
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Slideshow
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.nuvio.remote.connection.NuvioYouTubeFeedResult
import com.nuvio.remote.connection.NuvioYouTubeSearchResult
import com.nuvio.remote.connection.NuvioYouTubeVideo
import com.nuvio.remote.ui.components.Haptics
import com.nuvio.remote.ui.components.NuvioIcon
import com.nuvio.remote.ui.components.NuvioText
import com.nuvio.remote.ui.components.rememberRemoteBitmap
import com.nuvio.remote.ui.i18n.LocalAppLanguage
import com.nuvio.remote.ui.i18n.l10n
import com.nuvio.remote.ui.theme.LocalHapticsEnabled
import com.nuvio.remote.ui.theme.LocalNuvioColors
import com.nuvio.remote.ui.theme.NuvioLayout
import com.nuvio.remote.ui.theme.NuvioRadius
import com.nuvio.remote.ui.theme.NuvioTypography
import com.nuvio.remote.ui.theme.nuvioScrollFreeze
import com.nuvio.remote.ui.theme.nuvioScrollableContentPadding
import com.nuvio.remote.ui.theme.rememberPillActiveBrush
import kotlinx.coroutines.delay

private data class YouTubeFeedSpec(
    val key: String,
    val labelEn: String,
    val labelPt: String,
)

private val YOUTUBE_FEEDS = listOf(
    YouTubeFeedSpec("home", "Home", "Início"),
    YouTubeFeedSpec("subscriptions", "Subscriptions", "Inscrições"),
    YouTubeFeedSpec("history", "History", "Histórico"),
)

private const val YOUTUBE_TIMEOUT_MS = 8_000L

/**
 * YouTube sub-tab inside Apps (DESIGN-SPEC.md section 5.19).
 * 100% opaque content layer (zero glass on search bar, feed chips, or 16:9 video cards).
 */
@Composable
fun AppsYouTubeTab(
    bridgeConnected: Boolean,
    feedResult: NuvioYouTubeFeedResult?,
    searchResult: NuvioYouTubeSearchResult?,
    onRequestFeed: (String) -> Unit,
    onSearch: (String) -> Unit,
    onClearSearch: () -> Unit,
    onPlayVideo: (NuvioYouTubeVideo) -> Unit,
    onOpenYouTubeOnTv: () -> Unit,
    extraBottom: Dp = 0.dp,
) {
    val lang = LocalAppLanguage.current
    val ctx = LocalContext.current
    val hapticsEnabled = LocalHapticsEnabled.current
    var selectedFeed by remember { mutableStateOf("home") }
    var queryInput by remember { mutableStateOf("") }
    var submittedQuery by remember { mutableStateOf("") }
    var requestNonce by remember { mutableIntStateOf(0) }
    var timedOut by remember { mutableStateOf(false) }

    val isSearching = submittedQuery.isNotEmpty()
    val isLoading = isYouTubeLoading(
        bridgeConnected = bridgeConnected,
        timedOut = timedOut,
        isSearching = isSearching,
        selectedFeed = selectedFeed,
        submittedQuery = submittedQuery,
        feedResult = feedResult,
        searchResult = searchResult,
    )

    LaunchedEffect(bridgeConnected, selectedFeed, requestNonce) {
        if (bridgeConnected && !isSearching) {
            timedOut = false
            onRequestFeed(selectedFeed)
        }
    }

    LaunchedEffect(bridgeConnected, isLoading, selectedFeed, submittedQuery, requestNonce) {
        if (bridgeConnected && isLoading) {
            delay(YOUTUBE_TIMEOUT_MS)
            timedOut = true
        }
    }

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .nuvioScrollFreeze(),
        contentPadding = nuvioScrollableContentPadding(
            horizontal = 16.dp,
            extraTop = 8.dp,
            extraBottom = 16.dp + extraBottom,
        ),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item(key = "yt-search") {
            YouTubeSearchBar(
                query = queryInput,
                onQueryChange = { queryInput = it },
                onSubmit = {
                    val trimmed = queryInput.trim()
                    if (trimmed.isNotEmpty()) {
                        submittedQuery = trimmed
                        timedOut = false
                        requestNonce += 1
                        onSearch(trimmed)
                    }
                },
                onClear = {
                    queryInput = ""
                    submittedQuery = ""
                    timedOut = false
                    onClearSearch()
                    if (bridgeConnected) {
                        requestNonce += 1
                        onRequestFeed(selectedFeed)
                    }
                },
            )
        }

        item(key = "yt-feeds") {
            YouTubeFeedChipsRow(
                selectedFeed = if (isSearching) "" else selectedFeed,
                onSelectFeed = { key ->
                    if (hapticsEnabled) Haptics.action(ctx)
                    submittedQuery = ""
                    queryInput = ""
                    onClearSearch()
                    selectedFeed = key
                    timedOut = false
                    requestNonce += 1
                },
            )
        }

        if (isSearching) {
            item(key = "yt-search-banner") {
                YouTubeSearchContextBanner(
                    query = submittedQuery,
                    onClear = {
                        queryInput = ""
                        submittedQuery = ""
                        timedOut = false
                        onClearSearch()
                        requestNonce += 1
                    },
                )
            }
        }

        youtubeBodyItems(
            state = YouTubeBodyState(
                lang = lang,
                bridgeConnected = bridgeConnected,
                timedOut = timedOut,
                isLoading = isLoading,
                isSearching = isSearching,
                selectedFeed = selectedFeed,
                feedResult = feedResult,
                searchResult = searchResult,
            ),
            onPlayVideo = { video ->
                if (hapticsEnabled) Haptics.action(ctx)
                onPlayVideo(video)
            },
            onOpenYouTubeOnTv = onOpenYouTubeOnTv,
            onRetry = {
                timedOut = false
                requestNonce += 1
                if (isSearching) onSearch(submittedQuery) else onRequestFeed(selectedFeed)
            },
            onResetOrRefresh = {
                if (isSearching) {
                    queryInput = ""
                    submittedQuery = ""
                    onClearSearch()
                }
                timedOut = false
                requestNonce += 1
                onRequestFeed(selectedFeed)
            },
        )
    }
}

private data class YouTubeBodyState(
    val lang: com.nuvio.remote.ui.i18n.ResolvedLanguage,
    val bridgeConnected: Boolean,
    val timedOut: Boolean,
    val isLoading: Boolean,
    val isSearching: Boolean,
    val selectedFeed: String,
    val feedResult: NuvioYouTubeFeedResult?,
    val searchResult: NuvioYouTubeSearchResult?,
)

private fun isYouTubeLoading(
    bridgeConnected: Boolean,
    timedOut: Boolean,
    isSearching: Boolean,
    selectedFeed: String,
    submittedQuery: String,
    feedResult: NuvioYouTubeFeedResult?,
    searchResult: NuvioYouTubeSearchResult?,
): Boolean {
    if (!bridgeConnected || timedOut) return false
    return if (isSearching) {
        searchResult == null || searchResult.query != submittedQuery || searchResult.loading
    } else {
        feedResult == null || feedResult.feed != selectedFeed || !feedResult.ready
    }
}

private fun androidx.compose.foundation.lazy.LazyListScope.youtubeBodyItems(
    state: YouTubeBodyState,
    onPlayVideo: (NuvioYouTubeVideo) -> Unit,
    onOpenYouTubeOnTv: () -> Unit,
    onRetry: () -> Unit,
    onResetOrRefresh: () -> Unit,
) {
    val lang = state.lang
    when {
        !state.bridgeConnected -> item(key = "yt-disconnected") {
            YouTubeStateCard(
                title = l10n(lang, "Nuvio Direct Control offline", "Controle Direto do Nuvio desconectado"),
                body = l10n(
                    lang,
                    "Link Nuvio Direct Control in Settings to browse YouTube feeds and search videos.",
                    "Vincule o Controle Direto do Nuvio em Ajustes para navegar e buscar no YouTube.",
                ),
                primaryLabel = l10n(lang, "Open YouTube on TV", "Abrir YouTube na TV"),
                onPrimary = onOpenYouTubeOnTv,
            )
        }
        state.timedOut -> item(key = "yt-timeout") {
            YouTubeStateCard(
                title = l10n(
                    lang,
                    "Your Nuvio HTPC does not support mobile YouTube feeds yet",
                    "Seu Nuvio HTPC ainda não suporta o feed do YouTube no celular",
                ),
                body = l10n(
                    lang,
                    "Update to the latest Nuvio HTPC build or open YouTube directly on your TV.",
                    "Atualize o Nuvio HTPC ou abra o YouTube direto na TV.",
                ),
                primaryLabel = l10n(lang, "Open YouTube on TV", "Abrir YouTube na TV"),
                onPrimary = onOpenYouTubeOnTv,
                secondaryLabel = l10n(lang, "Try again", "Tentar novamente"),
                onSecondary = onRetry,
            )
        }
        state.isLoading -> items(3, key = { "yt-skeleton-$it" }) { YouTubeSkeletonCard() }
        else -> youtubeLoadedItems(
            lang = lang,
            isSearching = state.isSearching,
            selectedFeed = state.selectedFeed,
            activeError = if (state.isSearching) state.searchResult?.error else state.feedResult?.error,
            videos = if (state.isSearching) {
                state.searchResult?.videos.orEmpty()
            } else {
                state.feedResult?.videos.orEmpty()
            },
            onPlayVideo = onPlayVideo,
            onRetry = onRetry,
            onResetOrRefresh = onResetOrRefresh,
        )
    }
}

private fun androidx.compose.foundation.lazy.LazyListScope.youtubeLoadedItems(
    lang: com.nuvio.remote.ui.i18n.ResolvedLanguage,
    isSearching: Boolean,
    selectedFeed: String,
    activeError: String?,
    videos: List<NuvioYouTubeVideo>,
    onPlayVideo: (NuvioYouTubeVideo) -> Unit,
    onRetry: () -> Unit,
    onResetOrRefresh: () -> Unit,
) {
    when {
        !activeError.isNullOrBlank() -> {
            val isAuth = activeError.contains("sign", ignoreCase = true) ||
                activeError.contains("login", ignoreCase = true) ||
                activeError.contains("auth", ignoreCase = true)
            item(key = "yt-error") {
                YouTubeStateCard(
                    title = if (isAuth) {
                        l10n(lang, "YouTube account required", "Login no YouTube necessário")
                    } else {
                        l10n(lang, "Could not load YouTube", "Não foi possível carregar o YouTube")
                    },
                    body = if (isAuth) {
                        l10n(
                            lang,
                            "Sign in to YouTube inside Nuvio HTPC on your PC to view this feed.",
                            "Faça login no YouTube no Nuvio HTPC no computador para ver este feed.",
                        )
                    } else {
                        activeError
                    },
                    isWarning = isAuth,
                    isError = !isAuth,
                    primaryLabel = l10n(lang, "Try again", "Tentar novamente"),
                    onPrimary = onRetry,
                )
            }
        }
        videos.isEmpty() -> item(key = "yt-empty") {
            val emptyTitle = when {
                isSearching -> l10n(lang, "No videos found", "Nenhum vídeo encontrado")
                selectedFeed == "history" -> l10n(lang, "Your history is empty", "Seu histórico está vazio")
                else -> l10n(lang, "No videos found", "Nenhum vídeo encontrado")
            }
            YouTubeStateCard(
                title = emptyTitle,
                body = l10n(
                    lang,
                    "Try refreshing or searching for another topic.",
                    "Tente atualizar ou buscar por outro assunto.",
                ),
                primaryLabel = if (isSearching) {
                    l10n(lang, "Clear search", "Limpar busca")
                } else {
                    l10n(lang, "Refresh", "Atualizar")
                },
                onPrimary = onResetOrRefresh,
            )
        }
        else -> items(videos, key = { it.videoId }) { video ->
            YouTubeVideoCard(video = video, onClick = { onPlayVideo(video) })
        }
    }
}

@Composable
private fun YouTubeSearchBar(
    query: String,
    onQueryChange: (String) -> Unit,
    onSubmit: () -> Unit,
    onClear: () -> Unit,
) {
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .defaultMinSize(minHeight = 48.dp)
            .clip(RoundedCornerShape(14.dp))
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(14.dp))
            .padding(start = 14.dp, end = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        NuvioIcon(
            imageVector = Icons.Rounded.Search,
            contentDescription = null,
            tint = scheme.textMuted,
            modifier = Modifier.size(18.dp),
        )
        Box(modifier = Modifier.weight(1f)) {
            if (query.isEmpty()) {
                NuvioText(
                    text = l10n(lang, "Search YouTube...", "Buscar no YouTube..."),
                    style = NuvioTypography.BodyRegular.copy(fontSize = 14.sp),
                    color = scheme.textMuted,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            BasicTextField(
                value = query,
                onValueChange = onQueryChange,
                singleLine = true,
                textStyle = NuvioTypography.BodyRegular.copy(fontSize = 14.sp, color = scheme.textPrimary),
                cursorBrush = SolidColor(scheme.textPrimary),
                keyboardOptions = KeyboardOptions(imeAction = ImeAction.Search),
                keyboardActions = KeyboardActions(onSearch = { onSubmit() }),
                modifier = Modifier.fillMaxWidth(),
            )
        }
        if (query.isNotEmpty()) {
            Box(
                modifier = Modifier
                    .size(48.dp)
                    .clickable(onClick = onClear),
                contentAlignment = Alignment.Center,
            ) {
                NuvioIcon(
                    imageVector = Icons.Rounded.Close,
                    contentDescription = l10n(lang, "Clear", "Limpar"),
                    tint = scheme.textSecondary,
                    modifier = Modifier.size(18.dp),
                )
            }
        }
    }
}

@Composable
private fun YouTubeFeedChipsRow(selectedFeed: String, onSelectFeed: (String) -> Unit) {
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    val activeBrush = rememberPillActiveBrush(scheme)
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        YOUTUBE_FEEDS.forEach { spec ->
            val selected = spec.key == selectedFeed
            Box(
                modifier = Modifier
                    .weight(1f)
                    .defaultMinSize(minHeight = NuvioLayout.minTouchTarget)
                    .clickable { onSelectFeed(spec.key) },
                contentAlignment = Alignment.Center,
            ) {
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(NuvioLayout.chipHeight)
                        .clip(CircleShape)
                        .then(
                            if (selected) {
                                Modifier
                                    .background(activeBrush)
                                    .border(1.dp, scheme.pillActiveBorder, CircleShape)
                            } else {
                                Modifier
                                    .background(scheme.contentCellSurface)
                                    .border(1.dp, scheme.contentBorder, CircleShape)
                            },
                        ),
                    contentAlignment = Alignment.Center,
                ) {
                    NuvioText(
                        text = l10n(lang, spec.labelEn, spec.labelPt),
                        style = NuvioTypography.KeyLabelCompact.copy(
                            fontSize = 12.sp,
                            fontWeight = if (selected) FontWeight.SemiBold else FontWeight.Medium,
                        ),
                        color = if (selected) scheme.pillActiveFg else scheme.textSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}

@Composable
private fun YouTubeSearchContextBanner(query: String, onClear: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val lang = LocalAppLanguage.current
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(12.dp))
            .background(scheme.contentCellSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(12.dp))
            .padding(start = 12.dp, end = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        NuvioText(
            text = l10n(lang, "Results for \"$query\"", "Resultados para \"$query\""),
            style = NuvioTypography.KeyLabelCompact,
            color = scheme.textSecondary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        Box(
            modifier = Modifier
                .defaultMinSize(minHeight = 48.dp)
                .clickable(onClick = onClear)
                .padding(horizontal = 10.dp),
            contentAlignment = Alignment.Center,
        ) {
            NuvioText(
                text = l10n(lang, "Clear search", "Limpar busca"),
                style = NuvioTypography.KeyLabelCompact.copy(fontWeight = FontWeight.SemiBold),
                color = scheme.textPrimary,
            )
        }
    }
}

@Composable
private fun YouTubeVideoCard(video: NuvioYouTubeVideo, onClick: () -> Unit) {
    val scheme = LocalNuvioColors.current
    val bmp = rememberRemoteBitmap(video.thumbnailUrl)
    val metaLine = listOfNotNull(
        video.channel.takeIf { it.isNotBlank() },
        video.details?.takeIf { it.isNotBlank() },
    ).joinToString(" • ")

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(NuvioRadius.card))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.card))
            .clickable(onClick = onClick),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 9f)
                .clip(RoundedCornerShape(topStart = NuvioRadius.card, topEnd = NuvioRadius.card))
                .background(scheme.contentCellSurface),
        ) {
            if (bmp != null) {
                Image(
                    bitmap = bmp.asImageBitmap(),
                    contentDescription = video.title,
                    contentScale = ContentScale.Crop,
                    modifier = Modifier.fillMaxSize(),
                )
            } else {
                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.Center,
                ) {
                    NuvioIcon(
                        imageVector = Icons.Rounded.Slideshow,
                        contentDescription = null,
                        tint = scheme.textMuted,
                        modifier = Modifier.size(36.dp),
                    )
                }
            }

            if (!video.duration.isNullOrBlank()) {
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomEnd)
                        .padding(8.dp)
                        .clip(RoundedCornerShape(6.dp))
                        .background(scheme.mediaDurationBadgeBg)
                        .padding(horizontal = 6.dp, vertical = 2.dp),
                ) {
                    NuvioText(
                        text = video.duration,
                        style = NuvioTypography.KeyShortcutBadge.copy(
                            fontSize = 11.sp,
                            fontWeight = FontWeight.SemiBold,
                        ),
                        color = Color.White,
                    )
                }
            }

            val watched = video.watchedPercent ?: 0
            if (watched > 0) {
                Box(
                    modifier = Modifier
                        .align(Alignment.BottomStart)
                        .fillMaxWidth()
                        .height(3.dp)
                        .background(Color.White.copy(alpha = 0.28f)),
                ) {
                    Box(
                        modifier = Modifier
                            .fillMaxHeight()
                            .fillMaxWidth((watched / 100f).coerceIn(0f, 1f))
                            .background(scheme.mediaProgressRed),
                    )
                }
            }
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            NuvioText(
                text = video.title,
                style = NuvioTypography.BodyRegular.copy(
                    fontSize = 14.sp,
                    fontWeight = FontWeight.SemiBold,
                ),
                color = scheme.textPrimary,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            if (metaLine.isNotEmpty()) {
                NuvioText(
                    text = metaLine,
                    style = NuvioTypography.KeyLabelCompact.copy(fontSize = 12.sp),
                    color = scheme.textSecondary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
private fun YouTubeSkeletonCard() {
    val scheme = LocalNuvioColors.current
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(NuvioRadius.card))
            .background(scheme.contentCardSurface)
            .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.card)),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(16f / 9f)
                .background(scheme.contentCellSurface),
        )
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(12.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth(0.85f)
                    .height(14.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(scheme.contentCellSurface),
            )
            Box(
                modifier = Modifier
                    .fillMaxWidth(0.55f)
                    .height(12.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(scheme.contentCellSurface),
            )
        }
    }
}

@Composable
private fun YouTubeStateCard(
    title: String,
    body: String,
    primaryLabel: String,
    onPrimary: () -> Unit,
    secondaryLabel: String? = null,
    onSecondary: (() -> Unit)? = null,
    isWarning: Boolean = false,
    isError: Boolean = false,
) {
    val scheme = LocalNuvioColors.current
    val borderColor = when {
        isError -> scheme.statusError
        isWarning -> scheme.statusWarning
        else -> scheme.contentBorder
    }
    val borderWidth = if (isError || isWarning) 1.5.dp else 1.dp
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(NuvioRadius.card))
            .background(scheme.contentCardSurface)
            .border(borderWidth, borderColor, RoundedCornerShape(NuvioRadius.card))
            .padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        NuvioText(
            text = title,
            style = NuvioTypography.BodyRegular.copy(fontSize = 15.sp, fontWeight = FontWeight.SemiBold),
            color = scheme.textPrimary,
        )
        NuvioText(
            text = body,
            style = NuvioTypography.KeyLabelCompact.copy(fontSize = 13.sp),
            color = scheme.textSecondary,
        )
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .weight(1f)
                    .defaultMinSize(minHeight = NuvioLayout.primaryCtaHeight)
                    .clip(RoundedCornerShape(NuvioRadius.button))
                    .background(scheme.contentCellSurface)
                    .border(1.dp, scheme.pillActiveBorder, RoundedCornerShape(NuvioRadius.button))
                    .clickable(onClick = onPrimary)
                    .padding(horizontal = 12.dp),
                contentAlignment = Alignment.Center,
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    NuvioIcon(
                        imageVector = if (secondaryLabel != null) Icons.Rounded.PlayArrow else Icons.Rounded.Refresh,
                        contentDescription = null,
                        tint = scheme.textPrimary,
                        modifier = Modifier.size(16.dp),
                    )
                    NuvioText(
                        text = primaryLabel,
                        style = NuvioTypography.KeyLabelCompact.copy(fontWeight = FontWeight.SemiBold),
                        color = scheme.textPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
            if (secondaryLabel != null && onSecondary != null) {
                Box(
                    modifier = Modifier
                        .weight(1f)
                        .defaultMinSize(minHeight = NuvioLayout.primaryCtaHeight)
                        .clip(RoundedCornerShape(NuvioRadius.button))
                        .background(scheme.contentCellSurface)
                        .border(1.dp, scheme.contentBorder, RoundedCornerShape(NuvioRadius.button))
                        .clickable(onClick = onSecondary)
                        .padding(horizontal = 12.dp),
                    contentAlignment = Alignment.Center,
                ) {
                    NuvioText(
                        text = secondaryLabel,
                        style = NuvioTypography.KeyLabelCompact,
                        color = scheme.textSecondary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
            }
        }
    }
}
