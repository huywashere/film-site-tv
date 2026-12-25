package top.flexphim.tv.player

import android.app.Activity
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.StateListDrawable
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.annotation.OptIn
import androidx.appcompat.app.AlertDialog
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.MimeTypes
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DefaultHttpDataSource
import androidx.media3.exoplayer.DefaultLoadControl
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.exoplayer.trackselection.DefaultTrackSelector
import androidx.media3.exoplayer.upstream.DefaultBandwidthMeter
import androidx.media3.exoplayer.upstream.DefaultLoadErrorHandlingPolicy
import androidx.media3.session.MediaSession
import androidx.media3.ui.AspectRatioFrameLayout
import androidx.media3.ui.CaptionStyleCompat
import androidx.media3.ui.DefaultTimeBar
import androidx.media3.ui.PlayerView
import androidx.media3.ui.SubtitleView
import androidx.media3.ui.TrackSelectionDialogBuilder
import top.flexphim.tv.R
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * Full-screen native player (ExoPlayer) for m3u8 sources, with what viewers
 * expect from the big streaming apps on a TV:
 *  - the server's episodes as one playlist: next/previous, an episode list,
 *    a "next episode" card with a countdown, auto-advance;
 *  - "skip intro" on series; seeking with the remote that adds up (+30s) and
 *    speeds up while the key is held; the time the film will end;
 *  - quality, aspect (fit / zoom / stretch), subtitles, audio and speed;
 *  - buffering tuned for TV boxes, retries on a flaky network, and a media
 *    session for the remote's media keys and Google Assistant.
 * When it closes it leaves a result for the web app: watch progress, or a
 * request to retry the episode in the web player when the stream would not
 * play here.
 */
@OptIn(UnstableApi::class)
class PlayerActivity : Activity() {

    private lateinit var request: NativeRequest
    private lateinit var playerView: PlayerView
    private lateinit var header: LinearLayout
    private lateinit var titleView: TextView
    private lateinit var episodeView: TextView
    private lateinit var endsAtView: TextView
    private lateinit var aspectButton: TextView
    private lateinit var skipIntroButton: TextView
    private lateinit var nextCard: LinearLayout
    private lateinit var nextTitleView: TextView
    private lateinit var nextButton: TextView
    private lateinit var seekBadge: TextView
    private var player: ExoPlayer? = null
    private var mediaSession: MediaSession? = null

    private var hasPlayed = false
    private var retried = false
    private var resultSent = false

    // Per-episode state for the overlays.
    private var introSkippedOrPassed = false
    private var nextDismissed = false
    private var nextShownAt = 0L

    // Seek presses that add up while the controls are hidden.
    private var seekTotalMs = 0L
    private var lastSeekAt = 0L

    private val handler = Handler(Looper.getMainLooper())
    private val ticker = object : Runnable {
        override fun run() {
            updateOverlays()
            handler.postDelayed(this, TICK_MS)
        }
    }
    private val hideSeekBadge = Runnable {
        seekTotalMs = 0L
        seekBadge.animate().alpha(0f).setDuration(220L).withEndAction { seekBadge.visibility = View.GONE }.start()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val pending = NativePlayerSession.pending
        if (pending == null) {
            finish()
            return
        }
        request = pending

        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        @Suppress("DEPRECATION")
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
            )

        val root = FrameLayout(this).apply { setBackgroundColor(Color.BLACK) }
        playerView = PlayerView(this).apply {
            useController = true
            controllerAutoShow = true
            controllerShowTimeoutMs = 4_000
            setShowNextButton(true)
            setShowPreviousButton(true)
            setShowFastForwardButton(true)
            setShowRewindButton(true)
            setShowSubtitleButton(true)
            setShowBuffering(PlayerView.SHOW_BUFFERING_ALWAYS)
            keepScreenOn = true
        }
        root.addView(playerView, matchParent())
        root.addView(buildHeader(), FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP))
        root.addView(buildSkipIntro(), bottomEnd())
        root.addView(buildNextCard(), bottomEnd())
        root.addView(buildSeekBadge(), FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER))
        setContentView(root)

        // The title bar shows and hides together with the controls.
        playerView.setControllerVisibilityListener(PlayerView.ControllerVisibilityListener { visibility ->
            header.visibility = visibility
            if (visibility == View.VISIBLE) updateEndsAt()
        })
        playerView.findViewById<DefaultTimeBar>(androidx.media3.ui.R.id.exo_progress)?.apply {
            setPlayedColor(ACCENT)
            setScrubberColor(Color.WHITE)
            setBufferedColor(0x66FFFFFF)
            setUnplayedColor(0x33FFFFFF)
            setKeyTimeIncrement(PlayerRules.SEEK_STEP_MS)
        }
        // Subtitles readable from the sofa: larger, white on a soft dark box.
        playerView.subtitleView?.apply {
            setApplyEmbeddedStyles(false)
            setApplyEmbeddedFontSizes(false)
            setFractionalTextSize(SubtitleView.DEFAULT_TEXT_SIZE_FRACTION * 1.25f)
            setStyle(
                CaptionStyleCompat(
                    Color.WHITE, 0x99000000.toInt(), Color.TRANSPARENT,
                    CaptionStyleCompat.EDGE_TYPE_DROP_SHADOW, Color.BLACK, Typeface.DEFAULT_BOLD,
                ),
            )
        }

        startPlayer()
    }

    // ---------------------------------------------------------------- player

    private fun startPlayer() {
        val http = DefaultHttpDataSource.Factory()
            .setUserAgent(USER_AGENT)
            .setAllowCrossProtocolRedirects(true)
            .setConnectTimeoutMs(15_000)
            .setReadTimeoutMs(20_000)
        val mediaSources = DefaultMediaSourceFactory(this)
            .setDataSourceFactory(PngSegmentDataSource.Factory(http))
            // A slow or missing segment is retried several times before the
            // film stops: provider CDNs drop the odd request.
            .setLoadErrorHandlingPolicy(DefaultLoadErrorHandlingPolicy(LOAD_RETRIES))

        // Start playing after 1.5s of video, keep up to 50s ahead: quick starts
        // without overfilling the small memory of TV boxes.
        val loadControl = DefaultLoadControl.Builder()
            .setBufferDurationsMs(15_000, 50_000, 1_500, 3_000)
            .setPrioritizeTimeOverSizeThresholds(true)
            .build()
        // Never pick a stream sharper than the screen; prefer Vietnamese subtitles.
        val trackSelector = DefaultTrackSelector(this).apply {
            setParameters(
                buildUponParameters()
                    .setViewportSizeToPhysicalDisplaySize(this@PlayerActivity, true)
                    .setPreferredTextLanguage("vi"),
            )
        }
        // A home-broadband first guess, so playback does not open at the lowest quality.
        val bandwidthMeter = DefaultBandwidthMeter.Builder(this).setInitialBitrateEstimate(6_000_000L).build()
        val renderers = DefaultRenderersFactory(this).setEnableDecoderFallback(true)

        val exo = ExoPlayer.Builder(this, renderers)
            .setMediaSourceFactory(mediaSources)
            .setLoadControl(loadControl)
            .setTrackSelector(trackSelector)
            .setBandwidthMeter(bandwidthMeter)
            .setSeekBackIncrementMs(PlayerRules.SEEK_STEP_MS)
            .setSeekForwardIncrementMs(PlayerRules.SEEK_STEP_MS)
            .setAudioAttributes(
                AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MOVIE).build(),
                /* handleAudioFocus= */ true,
            )
            .build()

        val items = request.episodes.mapIndexed { position, episode ->
            MediaItem.Builder()
                .setUri(episode.url)
                .setMimeType(MimeTypes.APPLICATION_M3U8)
                .setMediaId(position.toString())
                .setMediaMetadata(MediaMetadata.Builder().setTitle(request.title).setSubtitle(episode.title).build())
                .setSubtitleConfigurations(episode.subtitles.mapIndexed { i, track ->
                    MediaItem.SubtitleConfiguration.Builder(Uri.parse(track.url))
                        .setMimeType(subtitleMime(track.url))
                        .setLanguage(track.language)
                        .setLabel(track.label)
                        .setSelectionFlags(if (i == 0) C.SELECTION_FLAG_DEFAULT else 0)
                        .build()
                })
                .build()
        }
        exo.addListener(object : Player.Listener {
            override fun onMediaItemTransition(mediaItem: MediaItem?, reason: Int) {
                retried = false
                introSkippedOrPassed = false
                nextDismissed = false
                hideNextCard()
                updateHeader()
            }

            override fun onIsPlayingChanged(isPlaying: Boolean) {
                if (isPlaying) hasPlayed = true
                updateEndsAt()
            }

            override fun onPlaybackStateChanged(playbackState: Int) {
                if (playbackState == Player.STATE_ENDED) finishWithResult(fallback = false)
            }

            override fun onPlayerError(error: PlaybackException) {
                // One more try for a network drop mid-film; otherwise let the
                // web player (which handles more stream quirks) take over.
                if (hasPlayed && !retried && error.errorCode in NETWORK_ERRORS) {
                    retried = true
                    exo.prepare()
                    return
                }
                finishWithResult(fallback = true)
            }
        })
        exo.setMediaItems(items, request.startEpisode, request.startPositionMs)
        exo.prepare()
        exo.playWhenReady = true
        playerView.player = exo
        player = exo
        mediaSession = try { MediaSession.Builder(this, exo).build() } catch (error: Exception) { null }
        updateHeader()
    }

    private fun currentEpisode(): NativeEpisode {
        val index = player?.currentMediaItemIndex ?: request.startEpisode
        return request.episodes[index.coerceIn(0, request.episodes.size - 1)]
    }

    // ------------------------------------------------------------------ views

    private fun dp(value: Int) =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, value.toFloat(), resources.displayMetrics).toInt()

    private fun sp(value: Float) =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, value, resources.displayMetrics)

    private fun matchParent() =
        FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)

    /** Bottom-right, above the control bar. */
    private fun bottomEnd() =
        FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.BOTTOM or Gravity.END).apply {
            rightMargin = dp(48)
            bottomMargin = dp(132)
        }

    private fun rounded(color: Int, radiusDp: Int = 10) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = dp(radiusDp).toFloat()
    }

    /** A remote-friendly button: soft when idle, white with dark text when focused. */
    private fun pillButton(label: String, onClick: () -> Unit): TextView = TextView(this).apply {
        text = label
        isFocusable = true
        isClickable = true
        typeface = Typeface.DEFAULT_BOLD
        setTextSize(TypedValue.COMPLEX_UNIT_PX, sp(15f))
        setPadding(dp(18), dp(10), dp(18), dp(10))
        setTextColor(
            ColorStateList(
                arrayOf(intArrayOf(android.R.attr.state_focused), intArrayOf()),
                intArrayOf(Color.BLACK, Color.WHITE),
            ),
        )
        background = StateListDrawable().apply {
            addState(intArrayOf(android.R.attr.state_focused), rounded(Color.WHITE))
            addState(intArrayOf(), rounded(0x33FFFFFF))
        }
        setOnClickListener {
            onClick()
            playerView.showController()
        }
    }

    private fun buildHeader(): View {
        titleView = TextView(this).apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_PX, sp(24f))
            typeface = Typeface.DEFAULT_BOLD
            maxLines = 1
        }
        episodeView = TextView(this).apply {
            setTextColor(0xFFC9C7D4.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_PX, sp(15f))
            maxLines = 1
        }
        endsAtView = TextView(this).apply {
            setTextColor(0xFF9A98A6.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_PX, sp(13f))
            maxLines = 1
        }
        val texts = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(titleView)
            addView(episodeView)
            addView(endsAtView)
        }
        val actions = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        fun addAction(button: TextView) {
            actions.addView(button, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                leftMargin = dp(10)
            })
        }
        if (request.episodes.size > 1) addAction(pillButton("Danh sách tập") { showEpisodes() })
        addAction(pillButton("Chất lượng") { showQuality() })
        aspectButton = pillButton(aspectLabel(AspectRatioFrameLayout.RESIZE_MODE_FIT)) { cycleAspect() }
        addAction(aspectButton)

        header = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.TOP
            setPadding(dp(48), dp(28), dp(48), dp(56))
            background = GradientDrawable(
                GradientDrawable.Orientation.TOP_BOTTOM,
                intArrayOf(0xCC000000.toInt(), 0x00000000),
            )
            addView(texts, LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f))
            addView(actions)
        }
        return header
    }

    private fun buildSkipIntro(): View {
        skipIntroButton = pillButton("Bỏ qua giới thiệu  ›") { skipIntro() }.apply {
            setTextSize(TypedValue.COMPLEX_UNIT_PX, sp(17f))
            setPadding(dp(24), dp(14), dp(24), dp(14))
            visibility = View.GONE
        }
        return skipIntroButton
    }

    private fun buildNextCard(): View {
        val label = TextView(this).apply {
            text = "Tập tiếp theo"
            setTextColor(0xFF9A98A6.toInt())
            setTextSize(TypedValue.COMPLEX_UNIT_PX, sp(13f))
        }
        nextTitleView = TextView(this).apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_PX, sp(19f))
            typeface = Typeface.DEFAULT_BOLD
            maxLines = 1
        }
        nextButton = pillButton("Phát ngay") { playNext() }
        nextCard = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(22), dp(18), dp(22), dp(18))
            background = rounded(0xEE141419.toInt(), 14)
            minimumWidth = dp(320)
            addView(label)
            addView(nextTitleView, LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT).apply {
                topMargin = dp(4)
                bottomMargin = dp(14)
            })
            addView(nextButton)
            visibility = View.GONE
        }
        return nextCard
    }

    /** A soft round badge on the side being sought towards: "↻ 10" over the new time. */
    private fun buildSeekBadge(): View {
        seekBadge = TextView(this).apply {
            setTextColor(Color.WHITE)
            setTextSize(TypedValue.COMPLEX_UNIT_PX, sp(20f))
            typeface = Typeface.DEFAULT_BOLD
            gravity = Gravity.CENTER
            setLineSpacing(0f, 1.1f)
            background = GradientDrawable().apply {
                shape = GradientDrawable.OVAL
                setColor(0x6B000000)
            }
            setShadowLayer(dp(3).toFloat(), 0f, dp(1).toFloat(), Color.BLACK)
            visibility = View.GONE
        }
        return seekBadge
    }

    private fun placeSeekBadge(forward: Boolean) {
        val size = dp(124)
        seekBadge.layoutParams = FrameLayout.LayoutParams(size, size, Gravity.CENTER_VERTICAL or if (forward) Gravity.END else Gravity.START).apply {
            val side = (resources.displayMetrics.widthPixels * 0.16f).toInt()
            if (forward) rightMargin = side else leftMargin = side
        }
    }

    // --------------------------------------------------------------- overlays

    private fun updateHeader() {
        titleView.text = request.title
        episodeView.text = "${currentEpisode().title} · ${request.serverLabel}"
        updateEndsAt()
    }

    /** "Kết thúc lúc 22:45", taking the playback speed into account. */
    private fun updateEndsAt() {
        val exo = player ?: return
        val duration = exo.duration
        if (duration == C.TIME_UNSET || duration <= 0) {
            endsAtView.text = ""
            return
        }
        val speed = exo.playbackParameters.speed.takeIf { it > 0f } ?: 1f
        val remaining = ((duration - exo.currentPosition).coerceAtLeast(0L) / speed).toLong()
        val clock = SimpleDateFormat("HH:mm", Locale.getDefault()).format(Date(System.currentTimeMillis() + remaining))
        endsAtView.text = "${PlayerRules.formatTime(exo.currentPosition)} / ${PlayerRules.formatTime(duration)} · Kết thúc lúc $clock"
    }

    private fun updateOverlays() {
        val exo = player ?: return
        val duration = exo.duration.takeIf { it != C.TIME_UNSET } ?: 0L
        val position = exo.currentPosition

        val showSkip = !introSkippedOrPassed && PlayerRules.offerSkipIntro(request.episodes.size, position, duration)
        if (position >= PlayerRules.INTRO_END_MS) introSkippedOrPassed = true
        showIf(skipIntroButton, showSkip)

        val showNext = !nextDismissed && PlayerRules.offerNextEpisode(exo.hasNextMediaItem(), position, duration)
        if (showNext) {
            if (nextCard.visibility != View.VISIBLE) {
                nextShownAt = System.currentTimeMillis()
                val next = request.episodes.getOrNull(exo.currentMediaItemIndex + 1)
                nextTitleView.text = next?.title ?: ""
                nextCard.visibility = View.VISIBLE
                if (!playerView.isControllerFullyVisible) nextButton.requestFocus()
            }
            val seconds = PlayerRules.countdownSeconds(System.currentTimeMillis() - nextShownAt)
            nextButton.text = "Phát ngay · $seconds"
            if (seconds == 0 && exo.isPlaying) playNext()
        } else if (nextCard.visibility == View.VISIBLE) {
            hideNextCard()
        }

        if (header.visibility == View.VISIBLE) updateEndsAt()
    }

    private fun showIf(view: View, visible: Boolean) {
        val target = if (visible) View.VISIBLE else View.GONE
        if (view.visibility != target) view.visibility = target
    }

    private fun hideNextCard() {
        if (::nextCard.isInitialized) nextCard.visibility = View.GONE
    }

    private fun skipIntro() {
        player?.seekTo(PlayerRules.INTRO_END_MS)
        introSkippedOrPassed = true
        skipIntroButton.visibility = View.GONE
    }

    private fun playNext() {
        val exo = player ?: return
        hideNextCard()
        if (exo.hasNextMediaItem()) exo.seekToNextMediaItem()
    }

    private fun seekBy(deltaMs: Long) {
        val exo = player ?: return
        val now = System.currentTimeMillis()
        val sameRun = now - lastSeekAt < 1_100L && (seekTotalMs == 0L || (seekTotalMs > 0) == (deltaMs > 0))
        seekTotalMs = (if (sameRun) seekTotalMs else 0L) + deltaMs
        lastSeekAt = now
        val duration = exo.duration.takeIf { it != C.TIME_UNSET } ?: 0L
        val target = PlayerRules.clampSeek(exo.currentPosition + deltaMs, duration)
        exo.seekTo(target)
        val forward = seekTotalMs >= 0
        val arrow = if (forward) "↻" else "↺"
        seekBadge.text = "$arrow ${kotlin.math.abs(seekTotalMs) / 1000}\n${PlayerRules.formatTime(target)}"
        placeSeekBadge(forward)
        if (seekBadge.visibility != View.VISIBLE) {
            seekBadge.alpha = 0f
            seekBadge.scaleX = 0.85f
            seekBadge.scaleY = 0.85f
            seekBadge.visibility = View.VISIBLE
        }
        // A small pop on every press, then it stays until the seeking stops.
        seekBadge.animate().cancel()
        seekBadge.scaleX = 0.94f
        seekBadge.scaleY = 0.94f
        seekBadge.animate().alpha(1f).scaleX(1f).scaleY(1f).setDuration(160L).start()
        handler.removeCallbacks(hideSeekBadge)
        handler.postDelayed(hideSeekBadge, 1_100L)
    }

    // ---------------------------------------------------------------- dialogs

    private fun showEpisodes() {
        val exo = player ?: return
        val titles = request.episodes.map { it.title }.toTypedArray()
        AlertDialog.Builder(this, R.style.Theme_FlexPhimTV_Dialog)
            .setTitle("Danh sách tập")
            .setSingleChoiceItems(titles, exo.currentMediaItemIndex) { dialog, which ->
                if (which != exo.currentMediaItemIndex) exo.seekTo(which, 0L)
                dialog.dismiss()
            }
            .show()
    }

    private fun showQuality() {
        val exo = player ?: return
        try {
            TrackSelectionDialogBuilder(this, "Chất lượng", exo, C.TRACK_TYPE_VIDEO)
                .setTheme(R.style.Theme_FlexPhimTV_Dialog)
                .setShowDisableOption(false)
                .setAllowAdaptiveSelections(false)
                .build()
                .show()
        } catch (error: Exception) {
            // A stream with a single quality has nothing to choose from.
        }
    }

    private fun aspectLabel(mode: Int) = when (mode) {
        AspectRatioFrameLayout.RESIZE_MODE_ZOOM -> "Khung hình: Phóng to"
        AspectRatioFrameLayout.RESIZE_MODE_FILL -> "Khung hình: Kéo giãn"
        else -> "Khung hình: Vừa"
    }

    private fun cycleAspect() {
        val next = when (playerView.resizeMode) {
            AspectRatioFrameLayout.RESIZE_MODE_FIT -> AspectRatioFrameLayout.RESIZE_MODE_ZOOM
            AspectRatioFrameLayout.RESIZE_MODE_ZOOM -> AspectRatioFrameLayout.RESIZE_MODE_FILL
            else -> AspectRatioFrameLayout.RESIZE_MODE_FIT
        }
        playerView.resizeMode = next
        aspectButton.text = aspectLabel(next)
    }

    // ------------------------------------------------------------------- keys

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        val exo = player
        if (exo != null && event.action == KeyEvent.ACTION_DOWN) {
            when (event.keyCode) {
                KeyEvent.KEYCODE_BACK -> {
                    if (nextCard.visibility == View.VISIBLE) {
                        nextDismissed = true
                        hideNextCard()
                        return true
                    }
                    if (playerView.isControllerFullyVisible) {
                        playerView.hideController()
                        return true
                    }
                }
                KeyEvent.KEYCODE_MEDIA_FAST_FORWARD -> { seekBy(PlayerRules.seekStep(event.repeatCount)); return true }
                KeyEvent.KEYCODE_MEDIA_REWIND -> { seekBy(-PlayerRules.seekStep(event.repeatCount)); return true }
                KeyEvent.KEYCODE_MEDIA_NEXT -> { playNext(); return true }
            }
            if (!playerView.isControllerFullyVisible) {
                // Controls hidden: arrows seek (held = faster), OK takes the
                // offered action (skip intro, next episode) or pauses.
                when (event.keyCode) {
                    KeyEvent.KEYCODE_DPAD_LEFT -> { seekBy(-PlayerRules.seekStep(event.repeatCount)); return true }
                    KeyEvent.KEYCODE_DPAD_RIGHT -> { seekBy(PlayerRules.seekStep(event.repeatCount)); return true }
                    KeyEvent.KEYCODE_DPAD_CENTER, KeyEvent.KEYCODE_ENTER -> {
                        when {
                            nextCard.visibility == View.VISIBLE -> playNext()
                            skipIntroButton.visibility == View.VISIBLE -> skipIntro()
                            else -> {
                                if (exo.isPlaying) exo.pause() else exo.play()
                                playerView.showController()
                            }
                        }
                        return true
                    }
                }
            }
        }
        return playerView.dispatchKeyEvent(event) || super.dispatchKeyEvent(event)
    }

    // -------------------------------------------------------------- lifecycle

    private fun publishResult(fallback: Boolean) {
        val exo = player ?: return
        val duration = exo.duration.takeIf { it != C.TIME_UNSET } ?: 0L
        NativePlayerSession.publishResult(
            NativePlayerSession.resultJson(request, currentEpisode(), exo.currentPosition, duration, fallback),
        )
    }

    private fun finishWithResult(fallback: Boolean) {
        if (resultSent) return
        resultSent = true
        publishResult(fallback)
        finish()
    }

    override fun onResume() {
        super.onResume()
        handler.post(ticker)
    }

    override fun onPause() {
        super.onPause()
        handler.removeCallbacks(ticker)
        // Leave progress for the web app whenever the player goes away
        // (Back, Home, another app); a fallback result was already left.
        if (!resultSent) publishResult(fallback = false)
        player?.pause()
    }

    override fun onDestroy() {
        handler.removeCallbacksAndMessages(null)
        mediaSession?.release()
        mediaSession = null
        player?.release()
        player = null
        super.onDestroy()
    }

    private fun subtitleMime(url: String): String {
        val path = Uri.parse(url).path.orEmpty().lowercase()
        return when {
            path.endsWith(".srt") -> MimeTypes.APPLICATION_SUBRIP
            path.endsWith(".ass") || path.endsWith(".ssa") -> MimeTypes.TEXT_SSA
            else -> MimeTypes.TEXT_VTT
        }
    }

    private companion object {
        const val TICK_MS = 500L
        const val LOAD_RETRIES = 6
        const val ACCENT = 0xFF7C3AED.toInt()
        const val USER_AGENT = "Mozilla/5.0 (Linux; Android 10; Android TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0 Safari/537.36 FlexPhimTV/1.0"
        val NETWORK_ERRORS = setOf(
            PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED,
            PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT,
            PlaybackException.ERROR_CODE_BEHIND_LIVE_WINDOW,
        )
    }
}
