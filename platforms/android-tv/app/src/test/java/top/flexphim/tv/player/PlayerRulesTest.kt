package top.flexphim.tv.player

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class PlayerRulesTest {
    private val episode = 45 * 60_000L

    @Test
    fun skipIntroOnlyForSeriesDuringTheOpening() {
        assertTrue(PlayerRules.offerSkipIntro(12, 30_000, episode))
        assertFalse(PlayerRules.offerSkipIntro(1, 30_000, episode))
        assertFalse(PlayerRules.offerSkipIntro(12, 2_000, episode))
        assertFalse(PlayerRules.offerSkipIntro(12, 95_000, episode))
        assertFalse(PlayerRules.offerSkipIntro(12, 30_000, 3 * 60_000L))
    }

    @Test
    fun nextEpisodeCardNearTheEndOnly() {
        assertTrue(PlayerRules.offerNextEpisode(true, episode - 20_000, episode))
        assertFalse(PlayerRules.offerNextEpisode(false, episode - 20_000, episode))
        assertFalse(PlayerRules.offerNextEpisode(true, episode - 60_000, episode))
        assertFalse(PlayerRules.offerNextEpisode(true, 10_000, 40_000))
    }

    @Test
    fun countdownRoundsUpAndStopsAtZero() {
        assertEquals(10, PlayerRules.countdownSeconds(0))
        assertEquals(10, PlayerRules.countdownSeconds(500))
        assertEquals(1, PlayerRules.countdownSeconds(9_500))
        assertEquals(0, PlayerRules.countdownSeconds(12_000))
    }

    @Test
    fun holdingTheKeySeeksFurther() {
        assertEquals(10_000, PlayerRules.seekStep(0))
        assertEquals(30_000, PlayerRules.seekStep(3))
        assertEquals(0, PlayerRules.clampSeek(-5_000, episode))
        assertEquals(episode - 1_000, PlayerRules.clampSeek(episode + 60_000, episode))
    }

    @Test
    fun formatsClockTimes() {
        assertEquals("00:09", PlayerRules.formatTime(9_400))
        assertEquals("12:05", PlayerRules.formatTime(725_000))
        assertEquals("1:02:05", PlayerRules.formatTime(3_725_000))
    }
}
