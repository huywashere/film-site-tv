package top.flexphim.tv

import android.annotation.SuppressLint
import android.app.Activity
import android.os.Bundle
import android.view.KeyEvent
import android.view.View
import android.view.WindowManager
import android.webkit.ConsoleMessage
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import org.json.JSONObject
import top.flexphim.tv.player.NativePlayerBridge
import top.flexphim.tv.player.NativePlayerSession
import java.util.UUID

class MainActivity : Activity() {

    private lateinit var webView: WebView
    private var lastBackPressTime: Long = 0
    private lateinit var updateChecker: UpdateChecker
    private val nativeToken: String = UUID.randomUUID().toString()

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Giữ màn hình luôn sáng khi xem phim trên TV
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)

        // Thiết lập Fullscreen tối đa
        window.decorView.systemUiVisibility = (
            View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_LAYOUT_STABLE
        )

        webView = WebView(this)
        setContentView(webView)

        val settings = webView.settings
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        settings.databaseEnabled = true
        settings.mediaPlaybackRequiresUserGesture = false
        settings.allowFileAccess = true
        settings.allowContentAccess = true
        @Suppress("DEPRECATION")
        settings.allowFileAccessFromFileURLs = true
        @Suppress("DEPRECATION")
        settings.allowUniversalAccessFromFileURLs = true
        settings.loadsImagesAutomatically = true
        settings.setSupportZoom(false)
        settings.builtInZoomControls = false
        settings.displayZoomControls = false
        settings.useWideViewPort = true
        settings.loadWithOverviewMode = true
        settings.mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
        settings.cacheMode = WebSettings.LOAD_DEFAULT
        settings.userAgentString = settings.userAgentString + " FlexPhimTV/1.0 (Android TV; SmartTV)"

        webView.isVerticalScrollBarEnabled = false
        webView.isHorizontalScrollBarEnabled = false
        webView.overScrollMode = View.OVER_SCROLL_NEVER

        webView.isFocusable = true
        webView.isFocusableInTouchMode = true
        webView.requestFocus()

        webView.webChromeClient = object : WebChromeClient() {
            override fun onConsoleMessage(message: ConsoleMessage): Boolean {
                return true
            }
        }

        // Native ExoPlayer for m3u8 sources. Android exposes this object to
        // iframes too (provider embeds), so play requests must carry a token
        // that only the app's own top-level page is given, after each load.
        webView.addJavascriptInterface(NativePlayerBridge(this, nativeToken), "FlexPhimNative")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(view: WebView, request: WebResourceRequest): Boolean {
                return false
            }

            override fun onPageFinished(view: WebView, url: String) {
                super.onPageFinished(view, url)
                if (url.startsWith("file:///android_asset/")) {
                    view.evaluateJavascript("window.__flexphimNativeToken=${JSONObject.quote(nativeToken)};", null)
                }
            }
        }

        // Tải ứng dụng offline đóng gói sẵn trong thư mục assets
        webView.loadUrl("file:///android_asset/dist/index.html")

        // Look for a newer APK a little after start-up so it never slows the first screen.
        updateChecker = UpdateChecker(this)
        webView.postDelayed({ updateChecker.checkInBackground() }, 8_000)
    }

    override fun dispatchKeyEvent(event: KeyEvent): Boolean {
        if (event.action == KeyEvent.ACTION_DOWN) {
            when (event.keyCode) {
                KeyEvent.KEYCODE_BACK -> {
                    handleBackPress()
                    return true
                }
                KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE,
                KeyEvent.KEYCODE_MEDIA_PLAY,
                KeyEvent.KEYCODE_MEDIA_PAUSE -> {
                    // Chuyển phím Media Play/Pause thành phím Space
                    injectKeyToWeb(" ", 32)
                    return true
                }
                KeyEvent.KEYCODE_MEDIA_FAST_FORWARD,
                KeyEvent.KEYCODE_MEDIA_NEXT -> {
                    // Tua tới
                    injectKeyToWeb("ArrowRight", 39)
                    return true
                }
                KeyEvent.KEYCODE_MEDIA_REWIND,
                KeyEvent.KEYCODE_MEDIA_PREVIOUS -> {
                    // Tua lùi
                    injectKeyToWeb("ArrowLeft", 37)
                    return true
                }
            }
        }
        return super.dispatchKeyEvent(event)
    }

    private fun handleBackPress() {
        val checkScript = """
            (function() {
                var hasOverlay = !!document.querySelector('.tv-fullscreen-overlay, .tv-player, [role="dialog"], .tv-movie-dialog');
                var evt = new KeyboardEvent('keydown', {
                    key: 'Escape',
                    code: 'Escape',
                    keyCode: 27,
                    which: 27,
                    bubbles: true,
                    cancelable: true
                });
                document.dispatchEvent(evt);
                return hasOverlay;
            })();
        """.trimIndent()

        webView.evaluateJavascript(checkScript) { result ->
            val hadOverlay = result == "true"
            if (!hadOverlay) {
                val currentTime = System.currentTimeMillis()
                if (currentTime - lastBackPressTime < 2000) {
                    finish()
                } else {
                    lastBackPressTime = currentTime
                    Toast.makeText(this, "Nhấn Back lần nữa để thoát FlexPhim TV", Toast.LENGTH_SHORT).show()
                }
            }
        }
    }

    private fun injectKeyToWeb(key: String, keyCode: Int) {
        val script = """
            (function() {
                var evt = new KeyboardEvent('keydown', {
                    key: '$key',
                    code: '$key',
                    keyCode: $keyCode,
                    which: $keyCode,
                    bubbles: true,
                    cancelable: true
                });
                document.dispatchEvent(evt);
            })();
        """.trimIndent()
        webView.post { webView.evaluateJavascript(script, null) }
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        if (::updateChecker.isInitialized) updateChecker.onResume()
        // Back from the native player: hand its result (progress, or "retry in
        // the web player") to the web app.
        NativePlayerSession.takeResult()?.let { result ->
            webView.evaluateJavascript(
                "window.__flexphimNativeResult && window.__flexphimNativeResult(${JSONObject.quote(result)});",
                null,
            )
        }
    }

    override fun onPause() {
        super.onPause()
        webView.onPause()
    }

    override fun onDestroy() {
        webView.destroy()
        super.onDestroy()
    }
}

