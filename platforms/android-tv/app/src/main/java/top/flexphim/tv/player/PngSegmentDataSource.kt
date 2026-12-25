package top.flexphim.tv.player

import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.C
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DataSpec
import androidx.media3.datasource.TransferListener
import java.io.ByteArrayOutputStream
import java.io.IOException

/**
 * Reads segments through [upstream]; a segment served as `.png` is downloaded
 * whole and replaced by the video it carries (see [PngSegment]). Everything
 * else (playlists, ordinary .ts segments) passes straight through.
 */
@OptIn(UnstableApi::class)
class PngSegmentDataSource(private val upstream: DataSource) : DataSource {

    class Factory(private val upstream: DataSource.Factory) : DataSource.Factory {
        override fun createDataSource(): DataSource = PngSegmentDataSource(upstream.createDataSource())
    }

    private var payload: ByteArray? = null
    private var readPosition = 0
    private var bytesRemaining = 0
    private var currentUri: Uri? = null

    override fun addTransferListener(transferListener: TransferListener) {
        upstream.addTransferListener(transferListener)
    }

    override fun open(dataSpec: DataSpec): Long {
        currentUri = dataSpec.uri
        val path = dataSpec.uri.path.orEmpty()
        if (!path.endsWith(".png", ignoreCase = true)) {
            payload = null
            return upstream.open(dataSpec)
        }

        val whole = dataSpec.buildUpon().setPosition(0).setLength(C.LENGTH_UNSET.toLong()).build()
        upstream.open(whole)
        val bytes = try { readAll(upstream) } finally { upstream.close() }
        val video = PngSegment.unwrap(bytes) ?: throw IOException("Unsupported PNG video segment")

        val start = dataSpec.position.coerceIn(0L, video.size.toLong()).toInt()
        val available = video.size - start
        val length = if (dataSpec.length == C.LENGTH_UNSET.toLong()) available
        else minOf(dataSpec.length, available.toLong()).toInt()
        payload = video
        readPosition = start
        bytesRemaining = length
        return length.toLong()
    }

    override fun read(buffer: ByteArray, offset: Int, length: Int): Int {
        val video = payload ?: return upstream.read(buffer, offset, length)
        if (length == 0) return 0
        if (bytesRemaining == 0) return C.RESULT_END_OF_INPUT
        val count = minOf(length, bytesRemaining)
        System.arraycopy(video, readPosition, buffer, offset, count)
        readPosition += count
        bytesRemaining -= count
        return count
    }

    override fun getUri(): Uri? = if (payload != null) currentUri else upstream.uri

    override fun getResponseHeaders(): Map<String, List<String>> = upstream.responseHeaders

    override fun close() {
        if (payload != null) {
            payload = null
        } else {
            upstream.close()
        }
    }

    private fun readAll(source: DataSource): ByteArray {
        val out = ByteArrayOutputStream()
        val chunk = ByteArray(64 * 1024)
        while (true) {
            val read = source.read(chunk, 0, chunk.size)
            if (read == C.RESULT_END_OF_INPUT) break
            out.write(chunk, 0, read)
            if (out.size() > MAX_SEGMENT_BYTES) throw IOException("PNG video segment too large")
        }
        return out.toByteArray()
    }

    private companion object {
        const val MAX_SEGMENT_BYTES = 64 * 1024 * 1024
    }
}
