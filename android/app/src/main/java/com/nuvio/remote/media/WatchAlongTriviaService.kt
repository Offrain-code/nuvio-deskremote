package com.nuvio.remote.media

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.ConcurrentHashMap

private const val WIKI_TIMEOUT_MS = 6_500
private const val MAX_CAST_ITEMS = 12
private const val MAX_TRIVIA_ITEMS = 18
private const val MIN_PARAGRAPH_LEN = 45
private const val CAST_PHOTO_WIDTH_PX = 240

private val SERIES_HINT_REGEX = Regex(
    """(?i)\b(S\d{1,2}\s*E\d{1,2}|T\d{1,2}\s*E\d{1,2}|temporada|season|ep\.?\s*\d+)\b""",
)
private val YEAR_REGEX = Regex("""\b(19\d{2}|20\d{2})\b""")
private val SECTION_HEADING_REGEX = Regex("""(?m)^==\s*([^=\n]+?)\s*==\s*$""")

private val PREFERRED_MEDIA_QIDS = setOf(
    "Q11424",
    "Q5398419",
    "Q1259759",
    "Q21191270",
    "Q581714",
    "Q1107",
    "Q24869",
    "Q506240",
    "Q3464665",
    "Q196600",
)

private val DISAMBIGUATION_PREFIXES = listOf(
    "pode referir-se a",
    "pode se referir a",
    "may refer to",
    "can refer to",
    "refers to:",
)

private val EXCLUDED_SECTION_TOKENS = listOf(
    "enredo", "sinopse", "trama", "história", "historia", "episódio", "episodio",
    "resumo", "referência", "referencia", "ver também", "ver tambem", "ligações",
    "ligacoes", "notas", "bibliografia", "plot", "synopsis", "story", "episode",
    "reference", "see also", "external link", "notes", "further reading", "bibliography",
)

private val SPOILER_KEYWORDS = listOf(
    "morre", "mata", "final do filme", "no final", "reviravolta", "trai",
    "assassinado", "morte de", "dies", "killed", "at the end", "plot twist", "betrays",
)

private val RECEPTION_TOKENS = listOf(
    "recep", "crític", "critic", "prêmio", "premio", "indicaç",
    "bilheteria", "audiência", "reception", "award", "accolade", "box office",
)

data class WatchAlongMediaContext(
    val isSeries: Boolean = false,
    val episodeInfo: String? = null,
    val year: Int? = null,
)

data class WatchAlongCastMember(
    val actorName: String,
    val characterName: String,
    val photoUrl: String?,
    val unlockProgressFrac: Float,
)

data class WatchAlongTriviaFact(
    val id: String,
    val tag: String,
    val text: String,
    val unlockProgressFrac: Float,
)

data class WatchAlongTriviaBundle(
    val title: String,
    val sourceLabel: String,
    val cast: List<WatchAlongCastMember>,
    val facts: List<WatchAlongTriviaFact>,
)

private data class ResolvedWikiPage(
    val pageTitle: String,
    val summaryJson: JSONObject,
    val wikibaseId: String?,
    val wikiLang: String,
)

/**
 * Fetches spoiler-safe watch-along trivia and cast/character portraits from Wikipedia & Wikidata
 * in the active app language (PT-BR or EN), rejecting disambiguation pages and plot spoilers.
 */
object WatchAlongTriviaService {
    private val cache = ConcurrentHashMap<String, WatchAlongTriviaBundle>()

    fun inferMediaContext(rawTitle: String, subtitle: String?): WatchAlongMediaContext {
        val combined = listOfNotNull(rawTitle, subtitle).joinToString(" ")
        val epMatch = SERIES_HINT_REGEX.find(combined)
        val yearMatch = YEAR_REGEX.find(combined)
        return WatchAlongMediaContext(
            isSeries = epMatch != null,
            episodeInfo = subtitle?.takeIf { it.isNotBlank() } ?: epMatch?.value,
            year = yearMatch?.value?.toIntOrNull(),
        )
    }

    suspend fun loadForTitle(
        rawTitle: String,
        languageCode: String,
        context: WatchAlongMediaContext = inferMediaContext(rawTitle, null),
    ): WatchAlongTriviaBundle? = withContext(Dispatchers.IO) {
        val cleanTitle = sanitizeTitle(rawTitle)
        if (cleanTitle.isBlank()) return@withContext null
        val displayLang = if (languageCode.startsWith("pt", ignoreCase = true)) "pt" else "en"
        val cacheKey = "$displayLang:${context.isSeries}:${cleanTitle.lowercase()}"
        cache[cacheKey]?.let { return@withContext it }

        val primary = fetchBundle(cleanTitle, wikiLang = displayLang, displayLang = displayLang, context = context)
        val needsEnFallback = primary == null || primary.cast.isEmpty() || primary.facts.size < 3
        val enriched = if (displayLang == "pt" && needsEnFallback) {
            val fallbackEn = fetchBundle(cleanTitle, wikiLang = "en", displayLang = displayLang, context = context)
            mergeBundles(primary, fallbackEn)
        } else {
            primary
        }

        if (enriched != null) {
            cache[cacheKey] = enriched
        }
        enriched
    }

    internal fun sanitizeTitle(raw: String): String = raw
        .replace(Regex("""\s*[\(\[]\d{4}[\)\]]"""), "")
        .replace(Regex("""\s*S\d{1,2}E\d{1,2}.*$""", RegexOption.IGNORE_CASE), "")
        .trim()

    internal fun buildCandidateQueries(title: String, wikiLang: String, isSeries: Boolean): List<String> =
        if (wikiLang == "pt") {
            if (isSeries) {
                listOf("$title (série de televisão)", "$title série de televisão", "$title (série)", title)
            } else {
                listOf("$title (filme)", "$title filme", "$title (série de televisão)", title)
            }
        } else {
            if (isSeries) {
                listOf("$title (TV series)", "$title television series", title)
            } else {
                listOf("$title (film)", "$title film", "$title (TV series)", title)
            }
        }

    internal fun isDisambiguationSummary(summaryJson: JSONObject): Boolean {
        if (summaryJson.optString("type").equals("disambiguation", ignoreCase = true)) return true
        val extractLower = summaryJson.optString("extract").trim().lowercase()
        return DISAMBIGUATION_PREFIXES.any { extractLower.contains(it) }
    }

    internal fun isPreferredMediaEntity(p31Ids: Set<String>): Boolean = p31Ids.any { it in PREFERRED_MEDIA_QIDS }

    internal fun isExcludedSectionHeading(heading: String): Boolean {
        val lower = heading.trim().lowercase()
        return EXCLUDED_SECTION_TOKENS.any { lower.contains(it) }
    }

    internal fun mapSectionCategory(heading: String, displayLang: String): String? {
        if (isExcludedSectionHeading(heading)) return null
        val lower = heading.trim().lowercase()
        val isPt = displayLang == "pt"
        return when {
            listOf("filmag", "gravaç", "bastidor", "desenvolv", "filming", "development", "behind")
                .any { lower.contains(it) } -> if (isPt) "BASTIDORES" else "BEHIND THE SCENES"
            listOf("produç", "produc", "efeit", "fotograf", "production", "cinematography", "effect")
                .any { lower.contains(it) } -> if (isPt) "PRODUÇÃO" else "PRODUCTION"
            listOf("elenco", "personag", "cast", "character")
                .any { lower.contains(it) } -> if (isPt) "ELENCO" else "CAST"
            listOf("trilha", "música", "musica", "soundtrack", "music")
                .any { lower.contains(it) } -> if (isPt) "TRILHA SONORA" else "SOUNDTRACK"
            RECEPTION_TOKENS.any { lower.contains(it) } ->
                if (isPt) "PRÊMIOS E RECEPÇÃO" else "RECEPTION & AWARDS"
            listOf("curiosidad", "legado", "impacto", "tema", "trivia", "legacy", "theme")
                .any { lower.contains(it) } -> if (isPt) "CURIOSIDADES" else "TRIVIA"
            else -> null
        }
    }

    internal fun looksLikeSpoiler(text: String): Boolean {
        val lower = text.lowercase()
        return SPOILER_KEYWORDS.any { lower.contains(it) }
    }

    internal fun parseWikipediaSections(plainText: String, displayLang: String): List<WatchAlongTriviaFact> {
        if (plainText.isBlank()) return emptyList()
        val matches = SECTION_HEADING_REGEX.findAll(plainText).toList()
        val facts = mutableListOf<WatchAlongTriviaFact>()

        matches.forEachIndexed { idx, match ->
            val heading = match.groupValues[1].trim()
            val category = mapSectionCategory(heading, displayLang) ?: return@forEachIndexed
            val start = match.range.last + 1
            val end = if (idx + 1 < matches.size) matches[idx + 1].range.first else plainText.length
            val body = plainText.substring(start, end)
            val paragraphs = body
                .split(Regex("""\n{2,}"""))
                .map { it.replace(Regex("""\s+"""), " ").trim() }
                .filter { it.length >= MIN_PARAGRAPH_LEN && !it.startsWith("===") && !looksLikeSpoiler(it) }
                .take(3)

            paragraphs.forEachIndexed { pIdx, paragraph ->
                if (facts.size < MAX_TRIVIA_ITEMS) {
                    facts.add(
                        WatchAlongTriviaFact(
                            id = "sec-$idx-$pIdx",
                            tag = category,
                            text = paragraph,
                            unlockProgressFrac = 0f,
                        ),
                    )
                }
            }
        }
        return facts
    }

    private fun fetchBundle(
        title: String,
        wikiLang: String,
        displayLang: String,
        context: WatchAlongMediaContext,
    ): WatchAlongTriviaBundle? {
        val resolved = resolveMediaPage(title, wikiLang, context.isSeries) ?: return null
        val fullText = fetchWikipediaPlainExtract(resolved.pageTitle, wikiLang).orEmpty()
        var facts = parseWikipediaSections(fullText, displayLang)
        if (facts.isEmpty()) {
            val lead = resolved.summaryJson.optString("extract").trim()
            if (lead.length >= MIN_PARAGRAPH_LEN && !looksLikeSpoiler(lead)) {
                val leadTag = if (displayLang == "pt") "CURIOSIDADES" else "TRIVIA"
                facts = listOf(WatchAlongTriviaFact("lead-0", leadTag, lead, 0f))
            }
        }

        val cast = resolved.wikibaseId?.let { fetchWikidataCast(it, displayLang) }.orEmpty()
        if (facts.isEmpty() && cast.isEmpty()) return null
        val sourceLabel = if (wikiLang == "pt") "Wikipedia / Wikidata PT-BR" else "Wikipedia / Wikidata EN"
        return WatchAlongTriviaBundle(
            title = resolved.summaryJson.optString("title").ifBlank { title },
            sourceLabel = sourceLabel,
            cast = cast,
            facts = facts,
        )
    }

    private fun mergeBundles(
        primary: WatchAlongTriviaBundle?,
        fallback: WatchAlongTriviaBundle?,
    ): WatchAlongTriviaBundle? {
        if (primary == null) return fallback
        if (fallback == null) return primary
        val mergedFacts = if (primary.facts.size >= 3) {
            primary.facts
        } else {
            (primary.facts + fallback.facts).take(MAX_TRIVIA_ITEMS)
        }
        return primary.copy(
            cast = primary.cast.ifEmpty { fallback.cast },
            facts = mergedFacts,
        )
    }

    private fun resolveMediaPage(title: String, wikiLang: String, isSeries: Boolean): ResolvedWikiPage? {
        val candidateTitles = linkedSetOf<String>()
        buildCandidateQueries(title, wikiLang, isSeries).forEach { query ->
            searchWikipediaTitles(query, wikiLang).forEach { candidateTitles.add(it) }
        }
        val validPages = candidateTitles.take(6).mapNotNull { pageTitle ->
            val summary = fetchWikipediaSummary(pageTitle, wikiLang) ?: return@mapNotNull null
            if (isDisambiguationSummary(summary)) return@mapNotNull null
            val wikibaseId = summary.optString("wikibase_item").takeIf { it.isNotBlank() }
            ResolvedWikiPage(pageTitle, summary, wikibaseId, wikiLang)
        }
        return validPages.firstOrNull { page ->
            page.wikibaseId != null && isPreferredMediaEntity(fetchWikidataP31(page.wikibaseId))
        } ?: validPages.firstOrNull()
    }
}

private fun searchWikipediaTitles(query: String, wikiLang: String): List<String> {
    val encoded = URLEncoder.encode(query, "UTF-8")
    val url = "https://$wikiLang.wikipedia.org/w/api.php" +
        "?action=opensearch&search=$encoded&limit=3&namespace=0&format=json"
    val body = wikiHttpGet(url) ?: return emptyList()
    val titles = runCatching { JSONArray(body).optJSONArray(1) }.getOrNull() ?: return emptyList()
    return (0 until titles.length()).mapNotNull { titles.optString(it).takeIf { s -> s.isNotBlank() } }
}

private fun fetchWikipediaSummary(pageTitle: String, wikiLang: String): JSONObject? {
    val encoded = URLEncoder.encode(pageTitle.replace(' ', '_'), "UTF-8")
    val body = wikiHttpGet("https://$wikiLang.wikipedia.org/api/rest_v1/page/summary/$encoded") ?: return null
    return runCatching { JSONObject(body) }.getOrNull()
}

private fun fetchWikipediaPlainExtract(pageTitle: String, wikiLang: String): String? {
    val encoded = URLEncoder.encode(pageTitle, "UTF-8")
    val url = "https://$wikiLang.wikipedia.org/w/api.php" +
        "?action=query&prop=extracts&explaintext=1&redirects=1&titles=$encoded&format=json"
    val body = wikiHttpGet(url) ?: return null
    val pages = runCatching { JSONObject(body).optJSONObject("query")?.optJSONObject("pages") }.getOrNull()
        ?: return null
    val firstKey = pages.keys().asSequence().firstOrNull() ?: return null
    return pages.optJSONObject(firstKey)?.optString("extract")?.takeIf { it.isNotBlank() }
}

private fun fetchWikidataP31(wikibaseId: String): Set<String> {
    val url = "https://www.wikidata.org/w/api.php?action=wbgetentities&ids=$wikibaseId&props=claims&format=json"
    val claims = wikiHttpGet(url)
        ?.let { runCatching { JSONObject(it) }.getOrNull() }
        ?.optJSONObject("entities")?.optJSONObject(wikibaseId)
        ?.optJSONObject("claims")?.optJSONArray("P31")
        ?: return emptySet()
    return (0 until claims.length()).mapNotNull { i ->
        claims.optJSONObject(i)?.optJSONObject("mainsnak")?.optJSONObject("datavalue")
            ?.optJSONObject("value")?.optString("id")?.takeIf { it.isNotBlank() }
    }.toSet()
}

private fun fetchWikidataCast(wikibaseId: String, displayLang: String): List<WatchAlongCastMember> {
    val url = "https://www.wikidata.org/wiki/Special:EntityData/$wikibaseId.json"
    val castClaims = wikiHttpGet(url)
        ?.let { runCatching { JSONObject(it) }.getOrNull() }
        ?.optJSONObject("entities")?.optJSONObject(wikibaseId)
        ?.optJSONObject("claims")?.optJSONArray("P161")
        ?: return emptyList()

    val actorToChar = (0 until minOf(castClaims.length(), MAX_CAST_ITEMS)).mapNotNull { i ->
        val claim = castClaims.optJSONObject(i) ?: return@mapNotNull null
        val actorId = claim.optJSONObject("mainsnak")?.optJSONObject("datavalue")
            ?.optJSONObject("value")?.optString("id")?.takeIf { it.isNotBlank() }
            ?: return@mapNotNull null
        val charId = claim.optJSONObject("qualifiers")?.optJSONArray("P453")
            ?.optJSONObject(0)?.optJSONObject("datavalue")
            ?.optJSONObject("value")?.optString("id")?.takeIf { it.isNotBlank() }
        actorId to charId
    }
    return if (actorToChar.isEmpty()) emptyList() else fetchActorAndRoleDetails(actorToChar, displayLang)
}

private fun fetchActorAndRoleDetails(
    actorToChar: List<Pair<String, String?>>,
    displayLang: String,
): List<WatchAlongCastMember> {
    val allIds = (actorToChar.map { it.first } + actorToChar.mapNotNull { it.second }).distinct()
    val idsParam = allIds.joinToString("|")
    val url = "https://www.wikidata.org/w/api.php?action=wbgetentities&ids=$idsParam" +
        "&props=labels|claims&languages=$displayLang|en&format=json"
    val entities = wikiHttpGet(url)
        ?.let { runCatching { JSONObject(it).optJSONObject("entities") }.getOrNull() }
        ?: return emptyList()

    val roleFallback = if (displayLang == "pt") "Elenco" else "Cast"
    return actorToChar.mapNotNull { (actorId, charId) ->
        val entity = entities.optJSONObject(actorId) ?: return@mapNotNull null
        val name = extractWikidataLabel(entity, displayLang) ?: return@mapNotNull null
        val charName = charId?.let { entities.optJSONObject(it) }?.let { extractWikidataLabel(it, displayLang) }
            ?: roleFallback
        val imageFile = entity.optJSONObject("claims")?.optJSONArray("P18")
            ?.optJSONObject(0)?.optJSONObject("mainsnak")?.optJSONObject("datavalue")
            ?.optString("value")?.takeIf { it.isNotBlank() }
        val photoUrl = imageFile?.let { file ->
            val encoded = URLEncoder.encode(file.replace(' ', '_'), "UTF-8")
            "https://commons.wikimedia.org/wiki/Special:FilePath/$encoded?width=$CAST_PHOTO_WIDTH_PX"
        }
        WatchAlongCastMember(
            actorName = name,
            characterName = charName,
            photoUrl = photoUrl,
            unlockProgressFrac = 0f,
        )
    }
}

private fun extractWikidataLabel(entity: JSONObject, displayLang: String): String? {
    val labels = entity.optJSONObject("labels") ?: return null
    return labels.optJSONObject(displayLang)?.optString("value")?.takeIf { it.isNotBlank() }
        ?: labels.optJSONObject("en")?.optString("value")?.takeIf { it.isNotBlank() }
}

private fun wikiHttpGet(urlString: String): String? = runCatching {
    if (!urlString.startsWith("https://")) return@runCatching null
    val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
        requestMethod = "GET"
        connectTimeout = WIKI_TIMEOUT_MS
        readTimeout = WIKI_TIMEOUT_MS
        setRequestProperty("User-Agent", "NuvioDeskRemote/1.0 (WatchAlong)")
    }
    try {
        if (conn.responseCode in 200..299) conn.inputStream.bufferedReader().use { it.readText() } else null
    } finally {
        conn.disconnect()
    }
}.getOrNull()
