package top.flexphim.tv

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.FileProvider
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * In-app updates without a store.
 *
 * Reads a small JSON manifest (a few hundred bytes) at most once every few hours:
 *   { "versionCode": 7, "versionName": "1.0.7", "apkUrl": "https://…/FlexPhim-TV.apk",
 *     "sha256": "…", "size": 4757883, "notes": "…" }
 * The APK itself is downloaded only after the viewer presses "Cập nhật ngay", then
 * handed to Android's package installer. Android still asks the viewer to confirm.
 */
class UpdateChecker(private val activity: Activity) {

    private data class Release(
        val versionCode: Int,
        val versionName: String,
        val apkUrl: String,
        val sha256: String?,
        val size: Long,
        val notes: String,
    )

    private val main = Handler(Looper.getMainLooper())
    private val prefs = activity.getSharedPreferences("flexphim_updates", Context.MODE_PRIVATE)
    private var pendingInstall: File? = null
    @Volatile private var busy = false

    /** Called once after start-up. Does nothing if no manifest URL was built in. */
    fun checkInBackground() {
        val manifestUrl = BuildConfig.UPDATE_MANIFEST_URL
        if (manifestUrl.isBlank() || busy) return
        val now = System.currentTimeMillis()
        if (now - prefs.getLong(KEY_LAST_CHECK, 0) < CHECK_INTERVAL_MS) return

        busy = true
        Thread {
            val release = try {
                fetchRelease(manifestUrl).also {
                    // Only a check that reached the server waits for the next interval;
                    // a failed one (TV offline at start-up) retries on the next launch.
                    prefs.edit().putLong(KEY_LAST_CHECK, now).apply()
                }
            } catch (ignored: Exception) {
                null
            }
            busy = false
            if (release == null || release.versionCode <= BuildConfig.VERSION_CODE) return@Thread
            val snoozedVersion = prefs.getInt(KEY_SNOOZED_VERSION, 0)
            val snoozedAt = prefs.getLong(KEY_SNOOZED_AT, 0)
            if (snoozedVersion == release.versionCode && now - snoozedAt < SNOOZE_MS) return@Thread
            main.post { if (!activity.isFinishing) offer(release) }
        }.start()
    }

    /** Resumes an install that was waiting for the "install unknown apps" permission. */
    fun onResume() {
        val file = pendingInstall ?: return
        if (canInstallPackages()) {
            pendingInstall = null
            launchInstaller(file)
        }
    }

    private fun fetchRelease(manifestUrl: String): Release? {
        val connection = (URL(manifestUrl).openConnection() as HttpURLConnection).apply {
            connectTimeout = 8_000
            readTimeout = 8_000
            instanceFollowRedirects = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("Cache-Control", "no-cache")
        }
        try {
            if (connection.responseCode !in 200..299) return null
            val body = connection.inputStream.bufferedReader().use { it.readText() }
            if (body.length > 64 * 1024) return null
            val json = JSONObject(body)
            val apkUrl = json.optString("apkUrl")
            if (!apkUrl.startsWith("https://")) return null
            return Release(
                versionCode = json.optInt("versionCode", 0),
                versionName = json.optString("versionName", ""),
                apkUrl = apkUrl,
                sha256 = json.optString("sha256").takeIf { it.length == 64 },
                size = json.optLong("size", 0),
                notes = json.optString("notes", "").take(600),
            )
        } finally {
            connection.disconnect()
        }
    }

    private fun offer(release: Release) {
        val sizeText = if (release.size > 0) " · ${"%.1f".format(release.size / 1_048_576.0)} MB" else ""
        val message = buildString {
            append("Phiên bản ${release.versionName}$sizeText đã sẵn sàng.")
            if (release.notes.isNotBlank()) append("\n\n").append(release.notes)
            append("\n\nLịch sử xem và tài khoản của bạn được giữ nguyên.")
        }
        AlertDialog.Builder(activity)
            .setTitle("Có bản cập nhật FlexPhim TV")
            .setMessage(message)
            .setPositiveButton("Cập nhật ngay") { _, _ -> download(release) }
            .setNegativeButton("Để sau") { _, _ ->
                prefs.edit()
                    .putInt(KEY_SNOOZED_VERSION, release.versionCode)
                    .putLong(KEY_SNOOZED_AT, System.currentTimeMillis())
                    .apply()
            }
            .setCancelable(true)
            .show()
            .getButton(AlertDialog.BUTTON_POSITIVE)
            ?.requestFocus()
    }

    private fun download(release: Release) {
        val density = activity.resources.displayMetrics.density
        val padding = (24 * density).toInt()
        val label = TextView(activity).apply { text = "Đang tải bản cập nhật…" }
        val bar = ProgressBar(activity, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            isIndeterminate = release.size <= 0
        }
        val layout = LinearLayout(activity).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(padding, padding, padding, padding / 2)
            addView(label)
            addView(bar)
        }
        val dialog = AlertDialog.Builder(activity)
            .setTitle("Cập nhật FlexPhim TV")
            .setView(layout)
            .setCancelable(false)
            .show()

        Thread {
            val result = try {
                downloadApk(release) { percent ->
                    main.post {
                        bar.isIndeterminate = false
                        bar.progress = percent
                        label.text = "Đang tải bản cập nhật… $percent%"
                    }
                }
            } catch (ignored: Exception) {
                null
            }
            main.post {
                if (dialog.isShowing) dialog.dismiss()
                if (result == null) {
                    Toast.makeText(activity, "Không tải được bản cập nhật. Hãy thử lại sau.", Toast.LENGTH_LONG).show()
                } else {
                    install(result)
                }
            }
        }.start()
    }

    private fun downloadApk(release: Release, onProgress: (Int) -> Unit): File? {
        val dir = updatesDir().apply { mkdirs() }
        dir.listFiles()?.forEach { it.delete() } // keep only the newest download
        val target = File(dir, "FlexPhim-TV-${release.versionCode}.apk")

        val connection = openFollowingHttpsRedirects(URL(release.apkUrl)) ?: return null

        val digest = MessageDigest.getInstance("SHA-256")
        val total = connection.contentLength.toLong().takeIf { it > 0 } ?: release.size
        try {
            connection.inputStream.use { input ->
                FileOutputStream(target).use { output ->
                    val buffer = ByteArray(64 * 1024)
                    var written = 0L
                    var lastPercent = -1
                    while (true) {
                        val read = input.read(buffer)
                        if (read < 0) break
                        output.write(buffer, 0, read)
                        digest.update(buffer, 0, read)
                        written += read
                        if (written > MAX_APK_BYTES) throw IllegalStateException("APK too large")
                        if (total > 0) {
                            val percent = ((written * 100) / total).toInt().coerceIn(0, 100)
                            if (percent != lastPercent) {
                                lastPercent = percent
                                onProgress(percent)
                            }
                        }
                    }
                }
            }
        } finally {
            connection.disconnect()
        }

        val expected = release.sha256
        if (expected != null) {
            val actual = digest.digest().joinToString("") { "%02x".format(it) }
            if (!actual.equals(expected, ignoreCase = true)) {
                target.delete()
                return null
            }
        }
        // Android 6 and older hand the installer a plain file path, so it must be readable.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.N) target.setReadable(true, false)
        return target
    }

    /** Follows up to five redirects (GitHub and CDNs use them) but never leaves HTTPS. */
    private fun openFollowingHttpsRedirects(start: URL): HttpURLConnection? {
        var url = start
        repeat(6) {
            if (url.protocol != "https") return null
            val connection = (url.openConnection() as HttpURLConnection).apply {
                connectTimeout = 15_000
                readTimeout = 30_000
                instanceFollowRedirects = false
            }
            val code = connection.responseCode
            if (code in 200..299) return connection
            val location = if (code in 300..399) connection.getHeaderField("Location") else null
            connection.disconnect()
            if (location == null) return null
            url = URL(url, location)
        }
        return null
    }

    private fun install(file: File) {
        if (!canInstallPackages()) {
            pendingInstall = file
            AlertDialog.Builder(activity)
                .setTitle("Cho phép cài bản cập nhật")
                .setMessage(
                    "Android cần bạn cho phép FlexPhim TV cài ứng dụng.\n\n" +
                        "Ở màn hình tiếp theo, bật \"Cho phép từ nguồn này\" rồi bấm Back để quay lại. " +
                        "Bản cập nhật sẽ tự tiếp tục."
                )
                .setPositiveButton("Mở cài đặt") { _, _ -> openInstallPermissionSettings() }
                .setNegativeButton("Để sau", null)
                .show()
            return
        }
        launchInstaller(file)
    }

    private fun canInstallPackages(): Boolean =
        Build.VERSION.SDK_INT < Build.VERSION_CODES.O || activity.packageManager.canRequestPackageInstalls()

    private fun openInstallPermissionSettings() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
        val intent = Intent(
            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
            Uri.parse("package:${activity.packageName}"),
        )
        try {
            activity.startActivity(intent)
        } catch (ignored: Exception) {
            // Some TV launchers hide this screen; fall back to the general security settings.
            try {
                activity.startActivity(Intent(Settings.ACTION_SECURITY_SETTINGS))
            } catch (ignored: Exception) {
                Toast.makeText(
                    activity,
                    "Hãy vào Cài đặt > Ứng dụng > Bảo mật và cho phép FlexPhim TV cài ứng dụng.",
                    Toast.LENGTH_LONG,
                ).show()
            }
        }
    }

    private fun launchInstaller(file: File) {
        val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            val uri = FileProvider.getUriForFile(activity, "${activity.packageName}.updates", file)
            Intent(Intent.ACTION_VIEW).apply {
                setDataAndType(uri, APK_MIME)
                addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            }
        } else {
            Intent(Intent.ACTION_VIEW).apply { setDataAndType(Uri.fromFile(file), APK_MIME) }
        }
        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        try {
            activity.startActivity(intent)
        } catch (ignored: Exception) {
            Toast.makeText(activity, "TV này không mở được trình cài đặt ứng dụng.", Toast.LENGTH_LONG).show()
        }
    }

    private fun updatesDir(): File =
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
            File(activity.cacheDir, "updates")
        } else {
            File(activity.externalCacheDir ?: activity.cacheDir, "updates")
        }

    companion object {
        private const val KEY_LAST_CHECK = "last_check"
        private const val KEY_SNOOZED_VERSION = "snoozed_version"
        private const val KEY_SNOOZED_AT = "snoozed_at"
        private const val CHECK_INTERVAL_MS = 6L * 60 * 60 * 1000
        private const val SNOOZE_MS = 24L * 60 * 60 * 1000
        private const val MAX_APK_BYTES = 200L * 1024 * 1024
        private const val APK_MIME = "application/vnd.android.package-archive"
    }
}
