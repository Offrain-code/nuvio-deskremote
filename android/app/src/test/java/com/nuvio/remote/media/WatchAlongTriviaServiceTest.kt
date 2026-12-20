package com.nuvio.remote.media

import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class WatchAlongTriviaServiceTest {

    @Test
    fun rejectsDisambiguationSummaryByTypeAndBoilerplate() {
        val byType = JSONObject(mapOf("type" to "disambiguation", "extract" to "Fundação é um termo."))
        val byPtText = JSONObject(
            mapOf("type" to "standard", "extract" to "Fundação pode referir-se a: Fundação (instituição)..."),
        )
        val byEnText = JSONObject(
            mapOf("type" to "standard", "extract" to "Foundation may refer to: Foundation (nonprofit)..."),
        )
        val validSeries = JSONObject(
            mapOf(
                "type" to "standard",
                "extract" to "Foundation é uma série de televisão norte-americana de ficção científica.",
            ),
        )

        assertTrue(WatchAlongTriviaService.isDisambiguationSummary(byType))
        assertTrue(WatchAlongTriviaService.isDisambiguationSummary(byPtText))
        assertTrue(WatchAlongTriviaService.isDisambiguationSummary(byEnText))
        assertFalse(WatchAlongTriviaService.isDisambiguationSummary(validSeries))
    }

    @Test
    fun validatesPreferredMediaEntitiesViaWikidataP31() {
        assertTrue(WatchAlongTriviaService.isPreferredMediaEntity(setOf("Q5398419"))) // TV series
        assertTrue(WatchAlongTriviaService.isPreferredMediaEntity(setOf("Q11424"))) // Film
        assertTrue(WatchAlongTriviaService.isPreferredMediaEntity(setOf("Q1259759"))) // Miniseries
        assertFalse(WatchAlongTriviaService.isPreferredMediaEntity(setOf("Q157031"))) // Foundation institution
    }

    @Test
    fun buildsMediaAwareCandidateQueriesInPriorityOrder() {
        val ptSeries = WatchAlongTriviaService.buildCandidateQueries("Fundação", "pt", isSeries = true)
        assertEquals("Fundação (série de televisão)", ptSeries.first())
        assertEquals("Fundação", ptSeries.last())

        val enFilm = WatchAlongTriviaService.buildCandidateQueries("Dune", "en", isSeries = false)
        assertEquals("Dune (film)", enFilm.first())
    }

    @Test
    fun parsesMultiSectionFactsExcludingPlotAndSpoilers() {
        val article = """
            Introdução da série.

            == Enredo ==
            No final da temporada o protagonista morre em uma grande reviravolta inesperada.

            == Produção ==
            A série foi desenvolvida por David S. Goyer e Josh Friedman com gravações na Irlanda e nas Ilhas Canárias.

            == Trilha sonora ==
            Bear McCreary compôs a trilha orquestral combinando temas eletrônicos e coros clássicos para cada império.

            == Recepção ==
            A produção recebeu elogios pela fotografia e pelos efeitos visuais, além de indicações ao Emmy técnico.

            == Referências ==
            Lista de referências externas da página.
        """.trimIndent()

        val facts = WatchAlongTriviaService.parseWikipediaSections(article, displayLang = "pt")
        assertEquals(3, facts.size)
        assertEquals("PRODUÇÃO", facts[0].tag)
        assertEquals("TRILHA SONORA", facts[1].tag)
        assertEquals("PRÊMIOS E RECEPÇÃO", facts[2].tag)
        assertTrue(facts.all { it.unlockProgressFrac == 0f })
        assertTrue(facts.none { it.text.contains("morre", ignoreCase = true) })
    }

    @Test
    fun infersSeriesContextFromSubtitleOrTitle() {
        val ctx = WatchAlongTriviaService.inferMediaContext("Fundação", "S03E06 • O Som da História")
        assertTrue(ctx.isSeries)
        assertEquals("S03E06 • O Som da História", ctx.episodeInfo)
    }
}
