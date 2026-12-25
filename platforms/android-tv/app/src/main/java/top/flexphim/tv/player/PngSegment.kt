package top.flexphim.tv.player

/**
 * Some providers (VSMov) wrap each MPEG-TS video segment in a PNG: a tiny real
 * image, then the video bytes appended after the image's end. This finds the
 * video again. Other PNG schemes (video packed into pixels or text chunks) are
 * not handled here; such streams fail natively and fall back to the web player,
 * which decodes them.
 */
object PngSegment {
    private val SIGNATURE = byteArrayOf(
        0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
    )
    private const val TS_PACKET = 188
    private const val TS_SYNC: Byte = 0x47
    private const val SEARCH_WINDOW = 64 * 1024

    fun isPng(bytes: ByteArray): Boolean =
        bytes.size >= SIGNATURE.size && SIGNATURE.indices.all { bytes[it] == SIGNATURE[it] }

    /** Offset just after the PNG's IEND chunk, or -1 when the image is malformed. */
    fun endOfImage(bytes: ByteArray): Int {
        var offset = SIGNATURE.size
        while (offset + 12 <= bytes.size) {
            val length = ((bytes[offset].toInt() and 0xFF) shl 24) or
                ((bytes[offset + 1].toInt() and 0xFF) shl 16) or
                ((bytes[offset + 2].toInt() and 0xFF) shl 8) or
                (bytes[offset + 3].toInt() and 0xFF)
            if (length < 0) return -1
            val end = offset.toLong() + 12 + length
            if (end > bytes.size) return -1
            val isEnd = bytes[offset + 4] == 'I'.code.toByte() && bytes[offset + 5] == 'E'.code.toByte() &&
                bytes[offset + 6] == 'N'.code.toByte() && bytes[offset + 7] == 'D'.code.toByte()
            if (isEnd) return end.toInt()
            offset = end.toInt()
        }
        return -1
    }

    /** Start of an MPEG-TS stream at or after [from] (four sync bytes a packet apart), or -1. */
    fun findTransportStream(bytes: ByteArray, from: Int): Int {
        val last = minOf(bytes.size - TS_PACKET * 3 - 1, from + SEARCH_WINDOW)
        var i = maxOf(0, from)
        while (i <= last) {
            if (bytes[i] == TS_SYNC && bytes[i + TS_PACKET] == TS_SYNC &&
                bytes[i + TS_PACKET * 2] == TS_SYNC && bytes[i + TS_PACKET * 3] == TS_SYNC
            ) return i
            i++
        }
        return -1
    }

    /**
     * The video bytes of a segment: unchanged when it is not a PNG, the appended
     * stream when it is one, null when it is a PNG this cannot unwrap.
     */
    fun unwrap(bytes: ByteArray): ByteArray? {
        if (!isPng(bytes)) return bytes
        val imageEnd = endOfImage(bytes)
        if (imageEnd < 0) return null
        val start = findTransportStream(bytes, imageEnd)
        return if (start < 0) null else bytes.copyOfRange(start, bytes.size)
    }
}
