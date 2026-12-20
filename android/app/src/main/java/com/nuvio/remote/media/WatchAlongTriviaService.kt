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
private const val MAX_CAST_ITEMS = 8
private const val MAX_TRIVIA_ITEMS = 14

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

/**
 * Fetches spoiler-safe watch-along trivia and cast portraits from Wikipedia & Wikidata
 * in the active app language (PT-BR or EN), with in-memory caching per title.
 */
object WatchAlongTriviaService {
    private val cache = ConcurrentHashMap<String, WatchAlongTriviaBundle>()

    suspend fun loadForTitle(rawTitle: String, languageCode: String): WatchAlongTriviaBundle? =
        withContext(Dispatchers.IO) {
            val cleanTitle = sanitizeTitle(rawTitle)
            if (cleanTitle.isBlank()) return@withContext null
            val wikiLang = if (languageCode.startsWith("pt", ignoreCase = true)) "pt" else "en"
            val cacheKey = "$wikiLang:${cleanTitle.lowercase()}"
            cache[cacheKey]?.let { return@withContext it }

            val result = fetchFromWikipediaAndWikidata(cleanTitle, wikiLang)
                ?: if (wikiLang == "pt") fetchFromWikipediaAndWikidata(cleanTitle, "en") else null
            if (result != null) {
                cache[cacheKey] = result
            }
            result
        }

    private fun sanitizeTitle(raw: String): String = raw
        .replace(Regex("""\s*[\(\[]\d{4}[\)\]]"""), "")
        .replace(Regex("""\s*S\d{1,2}E\d{1,2}.*$""", RegexOption.IGNORE_CASE), "")
        .trim()

    private fun fetchFromWikipediaAndWikidata(title: String, wikiLang: String): WatchAlongTriviaBundle? {
        val pageTitle = searchWikipediaPageTitle(title, wikiLang) ?: return null
        val summaryJson = fetchWikipediaSummary(pageTitle, wikiLang) ?: return null
        val wikibaseId = summaryJson.optString("wikibase_item").takeIf { it.isNotBlank() }
        val extract = summaryJson.optString("extract").trim()

        val rawFacts = buildFactsFromExtract(extract, wikiLang)
        val castMembers = if (wikibaseId != null) {
            fetchWikidataCast(wikibaseId, wikiLang)
        } else {
            emptyList()
        }

        if (rawFacts.isEmpty() && castMembers.isEmpty()) return null
        val sourceLabel = if (wikiLang == "pt") {
            "Wikipedia / Wikidata PT-BR"
        } else {
            "Wikipedia / Wikidata EN"
        }
        return WatchAlongTriviaBundle(
            title = summaryJson.optString("title").ifBlank { title },
            sourceLabel = sourceLabel,
            cast = castMembers,
            facts = rawFacts,
        )
    }

    private fun searchWikipediaPageTitle(query: String, wikiLang: String): String? {
        val encoded = URLEncoder.encode(query, "UTF-8")
        val url = "https://$wikiLang.wikipedia.org/w/api.php" +
            "?action=opensearch&search=$encoded&limit=3&namespace=0&format=json"
        val body = httpGet(url) ?: return null
        val root = runCatching { JSONArray(body) }.getOrNull() ?: return null
        val titles = root.optJSONArray(1) ?: return null
        return (0 until titles.length())
            .mapNotNull { titles.optString(it).takeIf { s -> s.isNotBlank() } }
            .firstOrNull()
    }

    private fun fetchWikipediaSummary(pageTitle: String, wikiLang: String): JSONObject? {
        val encoded = URLEncoder.encode(pageTitle.replace(' ', '_'), "UTF-8")
        val url = "https://$wikiLang.wikipedia.org/api/rest_v1/page/summary/$encoded"
        val body = httpGet(url) ?: return null
        return runCatching { JSONObject(body) }.getOrNull()
    }

    private fun buildFactsFromExtract(extract: String, wikiLang: String): List<WatchAlongTriviaFact> {
        if (extract.isBlank()) return emptyList()
        val sentences = extract
            .split(Regex("""(?<=[.!?])\s+"""))
            .map { it.trim() }
            .filter { it.length >= 28 && !looksLikeSpoiler(it) }
            .take(MAX_TRIVIA_ITEMS)

        if (sentences.isEmpty()) return emptyList()
        val tagsPt = listOf("PRODUÇÃO", "BASTIDORES", "ELENCO", "TRILHA SONORA", "CURIOSIDADE")
        val tagsEn = listOf("PRODUCTION", "BEHIND THE SCENES", "CAST", "SOUNDTRACK", "TRIVIA")
        val tags = if (wikiLang == "pt") tagsPt else tagsEn

        return sentences.mapIndexed { idx, sentence ->
            val frac = ((idx + 1).toFloat() / (sentences.size + 2).toFloat()).coerceIn(0.05f, 0.88f)
            WatchAlongTriviaFact(
                id = "fact-$idx",
                tag = tags[idx % tags.size],
                text = sentence,
                unlockProgressFrac = frac,
            )
        }
    }

    private fun looksLikeSpoiler(sentence: String): Boolean {
        val lower = sentence.lowercase()
        val spoilerKeywords = listOf(
            "morre", "mata", "final do filme", "no final", "reviravolta", "trai",
            "dies", "killed", "at the end", "plot twist", "betrays",
        )
        return spoilerKeywords.any { lower.contains(it) }
    }

    private fun fetchWikidataCast(wikibaseId: String, wikiLang: String): List<WatchAlongCastMember> {
        val url = "https://www.wikidata.org/wiki/Special:EntityData/$wikibaseId.json"
        val castClaims = httpGet(url)
            ?.let { body -> runCatching { JSONObject(body) }.getOrNull() }
            ?.optJSONObject("entities")
            ?.optJSONObject(wikibaseId)
            ?.optJSONObject("claims")
            ?.optJSONArray("P161")
            ?: return emptyList()

        val actorIds = (0 until minOf(castClaims.length(), MAX_CAST_ITEMS)).mapNotNull { i ->
            castClaims.optJSONObject(i)
                ?.optJSONObject("mainsnak")
                ?.optJSONObject("datavalue")
                ?.optJSONObject("value")
                ?.optString("id")
                ?.takeIf { it.isNotBlank() }
        }
        return if (actorIds.isEmpty()) emptyList() else fetchActorDetails(actorIds, wikiLang)
    }

    private fun fetchActorDetails(actorIds: List<String>, wikiLang: String): List<WatchAlongCastMember> {
        val idsParam = actorIds.joinToString("|")
        val url = "https://www.wikidata.org/w/api.php?action=wbgetentities&ids=$idsParam" +
            "&props=labels|claims&languages=$wikiLang|en&format=json"
        val body = httpGet(url) ?: return emptyList()
        val entities = runCatching { JSONObject(body).optJSONObject("entities") }.getOrNull()
            ?: return emptyList()

        val roleFallback = if (wikiLang == "pt") "Elenco" else "Cast"
        return actorIds.mapIndexedNotNull { index, id ->
            val entity = entities.optJSONObject(id) ?: return@mapIndexedNotNull null
            val labels = entity.optJSONObject("labels")
            val name = labels?.optJSONObject(wikiLang)?.optString("value")
                ?: labels?.optJSONObject("en")?.optString("value")
                ?: return@mapIndexedNotNull null
            val imageFile = entity.optJSONObject("claims")
                ?.optJSONArray("P18")
                ?.optJSONObject(0)
                ?.optJSONObject("mainsnak")
                ?.optJSONObject("datavalue")
                ?.optString("value")
                ?.takeIf { it.isNotBlank() }
            val photoUrl = imageFile?.let { file ->
                val encoded = URLEncoder.encode(file.replace(' ', '_'), "UTF-8")
                "https://commons.wikimedia.org/wiki/Special:FilePath/$encoded?width=180"
            }
            val unlockFrac = (index * 0.08f).coerceAtMost(0.60f)
            WatchAlongCastMember(
                actorName = name,
                characterName = roleFallback,
                photoUrl = photoUrl,
                unlockProgressFrac = unlockFrac,
            )
        }
    }

    private fun httpGet(urlString: String): String? = runCatching {
        val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = WIKI_TIMEOUT_MS
            readTimeout = WIKI_TIMEOUT_MS
            setRequestProperty("User-Agent", "NuvioDeskRemote/1.0 (WatchAlong)")
        }
        try {
            if (conn.responseCode in 200..299) {
                conn.inputStream.bufferedReader().use { it.readText() }
            } else {
                null
            }
        } finally {
            conn.disconnect()
        }
    }.getOrNull()
}
