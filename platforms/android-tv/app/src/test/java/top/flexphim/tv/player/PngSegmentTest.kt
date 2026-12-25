package top.flexphim.tv.player

import org.junit.Assert.assertArrayEquals
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

class PngSegmentTest {

    private val signature = byteArrayOf(0x89.toByte(), 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A)

    private fun chunk(type: String, data: ByteArray = ByteArray(0)): ByteArray {
        val length = byteArrayOf(
            (data.size ushr 24).toByte(), (data.size ushr 16).toByte(), (data.size ushr 8).toByte(), data.size.toByte(),
        )
        return length + type.toByteArray(Charsets.US_ASCII) + data + ByteArray(4)
    }

    private fun transportStream(packets: Int): ByteArray {
        val bytes = ByteArray(packets * 188)
        for (p in 0 until packets) {
            bytes[p * 188] = 0x47
            for (i in 1 until 188) bytes[p * 188 + i] = ((p + i) and 0x7F).toByte()
        }
        return bytes
    }

    @Test
    fun returnsTheVideoAppendedAfterTheImage() {
        val ts = transportStream(6)
        val file = signature + chunk("IHDR", ByteArray(13) { 1 }) + chunk("IEND") + byteArrayOf(0, 0) + ts
        assertArrayEquals(ts, PngSegment.unwrap(file))
    }

    @Test
    fun leavesOrdinarySegmentsAlone() {
        val ts = transportStream(4)
        assertArrayEquals(ts, PngSegment.unwrap(ts))
    }

    @Test
    fun refusesAPngWithNoVideo() {
        val file = signature + chunk("IHDR", ByteArray(13)) + chunk("IDAT", ByteArray(500) { 7 }) + chunk("IEND")
        assertNull(PngSegment.unwrap(file))
    }

    @Test
    fun refusesATruncatedPng() {
        val file = signature + byteArrayOf(0x7F, 0, 0, 0) + "IHDR".toByteArray()
        assertEquals(-1, PngSegment.endOfImage(file))
        assertNull(PngSegment.unwrap(file))
    }
}
