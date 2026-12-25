package top.flexphim.tv.player

import org.json.JSONArray
import org.json.JSONObject

/** One episode the native player can play (HLS only). */
data class NativeEpisode(
    /** Position of the episode in the web app's list, reported back on close. */
    val index: Int,
    val key: String,
    val title: String,
    val url: String,
    val subtitles: List<NativeSubtitle>,
)

data class NativeSubtitle(val url: String, val label: String, val language: String)

data class NativeRequest(
    val movieId: String,
    val title: String,
    val serverLabel: String,
    val startEpisode: Int,
    val startPositionMs: Long,
    val episodes: List<NativeEpisode>,
)

/**
 * Hands the play request from the web page to [PlayerActivity] and the result
 * back. Kept in memory rather than in Intent extras: a long series can exceed
 * Android's limit for extras.
 */
object NativePlayerSession {
    @Volatile
    var pending: NativeRequest? = null

    @Volatile
    private var result: String? = null

    fun publishResult(json: String) {
        result = json
    }

    /** The result once, for the web page; null when there is none. */
    fun takeResult(): String? {
        val value = result
        result = null
        return value
    }

    private fun isHttpUrl(value: String) =
        value.startsWith("https://", ignoreCase = true) || value.startsWith("http://", ignoreCase = true)

    /** Parses and checks the web page's request; null when it is unusable. */
    fun parse(json: String): NativeRequest? = try {
        val root = JSONObject(json)
        val list = root.optJSONArray("episodes") ?: JSONArray()
        val episodes = (0 until list.length()).mapNotNull { position ->
            val item = list.optJSONObject(position) ?: return@mapNotNull null
            val url = item.optString("url")
            if (!isHttpUrl(url)) return@mapNotNull null
            val tracks = item.optJSONArray("subtitles") ?: JSONArray()
            NativeEpisode(
                index = item.optInt("index", position),
                key = item.optString("key", (position + 1).toString()),
                title = item.optString("title", "Tập ${position + 1}"),
                url = url,
                subtitles = (0 until tracks.length()).mapNotNull { t ->
                    val track = tracks.optJSONObject(t) ?: return@mapNotNull null
                    val trackUrl = track.optString("url")
                    if (!isHttpUrl(trackUrl)) null
                    else NativeSubtitle(trackUrl, track.optString("label", "Phụ đề"), track.optString("language", "vi"))
                },
            )
        }
        if (episodes.isEmpty()) null
        else NativeRequest(
            movieId = root.optString("movieId"),
            title = root.optString("title"),
            serverLabel = root.optString("serverLabel", "FlexPhim"),
            startEpisode = root.optInt("startEpisode", 0).coerceIn(0, episodes.size - 1),
            startPositionMs = root.optLong("startPositionMs", 0L).coerceAtLeast(0L),
            episodes = episodes,
        )
    } catch (error: Exception) {
        null
    }

    fun resultJson(
        request: NativeRequest,
        episode: NativeEpisode,
        positionMs: Long,
        durationMs: Long,
        fallback: Boolean,
    ): String = JSONObject()
        .put("movieId", request.movieId)
        .put("episodeIndex", episode.index)
        .put("episodeKey", episode.key)
        .put("positionMs", positionMs.coerceAtLeast(0L))
        .put("durationMs", durationMs.coerceAtLeast(0L))
        .put("fallback", fallback)
        .toString()
}
