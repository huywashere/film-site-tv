package top.flexphim.tv.player

import android.app.Activity
import android.content.Intent
import android.webkit.JavascriptInterface
import org.json.JSONObject

/**
 * `window.FlexPhimNative` in the web app. Android also exposes this object to
 * iframes (provider embeds), so each request must carry [token], which only the
 * app's own page receives (see MainActivity).
 */
class NativePlayerBridge(private val activity: Activity, private val token: String) {

    @JavascriptInterface
    fun play(payload: String): Boolean {
        val sentToken = try { JSONObject(payload).optString("token") } catch (error: Exception) { "" }
        if (sentToken != token) return false
        val request = NativePlayerSession.parse(payload) ?: return false
        NativePlayerSession.pending = request
        activity.runOnUiThread {
            activity.startActivity(Intent(activity, PlayerActivity::class.java))
        }
        return true
    }
}
