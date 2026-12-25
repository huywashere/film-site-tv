package top.flexphim.tv.player

/**
 * When the player offers what, kept free of Android so it can be unit-tested.
 * Times are in milliseconds.
 */
object PlayerRules {
    /** Where "Bỏ qua giới thiệu" jumps to: past a typical series opening. */
    const val INTRO_END_MS = 90_000L
    private const val INTRO_OFFER_FROM_MS = 5_000L
    private const val MIN_EPISODE_FOR_INTRO_MS = 5 * 60_000L

    /** The "next episode" card appears this long before the end... */
    const val NEXT_CARD_LEAD_MS = 25_000L
    /** ...and counts down this long before moving on by itself. */
    const val NEXT_COUNTDOWN_MS = 10_000L

    const val SEEK_STEP_MS = 10_000L
    const val SEEK_HOLD_STEP_MS = 30_000L

    /** Series only: a film's first minutes are the film, not an opening. */
    fun offerSkipIntro(episodeCount: Int, positionMs: Long, durationMs: Long): Boolean =
        episodeCount > 1 &&
            durationMs >= MIN_EPISODE_FOR_INTRO_MS &&
            positionMs in INTRO_OFFER_FROM_MS until INTRO_END_MS

    fun offerNextEpisode(hasNext: Boolean, positionMs: Long, durationMs: Long): Boolean =
        hasNext && durationMs > NEXT_CARD_LEAD_MS * 2 && durationMs - positionMs in 1..NEXT_CARD_LEAD_MS

    /** Seconds left on the card's countdown, from when it appeared. */
    fun countdownSeconds(shownForMs: Long): Int =
        ((NEXT_COUNTDOWN_MS - shownForMs).coerceAtLeast(0L) + 999L).div(1000L).toInt()

    /** Seek step for a remote press: bigger while the key is held down. */
    fun seekStep(repeatCount: Int): Long = if (repeatCount > 0) SEEK_HOLD_STEP_MS else SEEK_STEP_MS

    fun clampSeek(targetMs: Long, durationMs: Long): Long =
        if (durationMs > 0) targetMs.coerceIn(0L, durationMs - 1_000L) else targetMs.coerceAtLeast(0L)

    /** "12:05" or "1:02:05". */
    fun formatTime(ms: Long): String {
        val total = (ms.coerceAtLeast(0L) / 1000L).toInt()
        val hours = total / 3600
        val minutes = total % 3600 / 60
        val seconds = total % 60
        return if (hours > 0) "%d:%02d:%02d".format(hours, minutes, seconds) else "%02d:%02d".format(minutes, seconds)
    }
}
