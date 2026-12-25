package com.gopalstudio.app;

import java.io.EOFException;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.RandomAccessFile;
import java.nio.ByteBuffer;
import java.nio.channels.FileChannel;

/** Instagram wants the index of an MP4 (the "moov" box) before the video data. This writes a copy in that order. */
final class FastStart {
    private FastStart() {}

    private static final int MOOV = 0x6d6f6f76, MDAT = 0x6d646174, STCO = 0x7374636f, CO64 = 0x636f3634;

    /** False when the file is already in the right order; nothing is written then. */
    static boolean write(File from, File to) throws IOException {
        try (RandomAccessFile in = new RandomAccessFile(from, "r")) {
            long len = in.length(), at = 0, moovAt = -1, moovLen = 0, mdatAt = -1;
            while (at + 8 <= len) {
                in.seek(at);
                long size = in.readInt() & 0xffffffffL;
                int type = in.readInt();
                if (size == 1) size = in.readLong(); else if (size == 0) size = len - at;
                if (size < 8 || at + size > len) throw new IOException("Broken video file");
                if (type == MOOV) { moovAt = at; moovLen = size; }
                if (type == MDAT && mdatAt < 0) mdatAt = at;
                at += size;
            }
            if (moovAt < 0 || mdatAt < 0) throw new IOException("Broken video file");
            if (moovAt < mdatAt) return false;
            if (moovLen > 64 << 20) throw new IOException("Video index is too large");
            byte[] moov = new byte[(int) moovLen];
            in.seek(moovAt);
            in.readFully(moov);
            shift(ByteBuffer.wrap(moov), 8, moov.length, moovLen, moovAt);
            try (FileOutputStream out = new FileOutputStream(to)) {
                FileChannel src = in.getChannel(), dst = out.getChannel();
                copy(src, 0, mdatAt, dst);
                ByteBuffer m = ByteBuffer.wrap(moov);
                while (m.hasRemaining()) dst.write(m);
                copy(src, mdatAt, moovAt, dst);
                copy(src, moovAt + moovLen, len, dst);
            }
            return true;
        }
    }
    private static void copy(FileChannel src, long a, long b, FileChannel dst) throws IOException {
        while (a < b) { long n = src.transferTo(a, b - a, dst); if (n <= 0) throw new EOFException(); a += n; }
    }
    /** Every position between the new and old place of the index moves forward by its length. */
    private static void shift(ByteBuffer b, int at, int end, long by, long moovAt) throws IOException {
        while (at + 8 <= end) {
            int size = b.getInt(at), type = b.getInt(at + 4);
            if (size < 8 || size > end - at) throw new IOException("Broken video index");
            if (type == STCO || type == CO64) {
                int n = b.getInt(at + 12), w = type == STCO ? 4 : 8;
                if (n < 0 || 16L + (long) n * w > size) throw new IOException("Broken video index");
                for (int i = 0, p = at + 16; i < n; i++, p += w) {
                    long v = w == 4 ? b.getInt(p) & 0xffffffffL : b.getLong(p);
                    if (v < moovAt) v += by;
                    if (w == 8) b.putLong(p, v); else if (v > 0xffffffffL) throw new IOException("Video is too large"); else b.putInt(p, (int) v);
                }
            } else if (type == 0x7472616b || type == 0x6d646961 || type == 0x6d696e66 || type == 0x7374626c) shift(b, at + 8, at + size, by, moovAt); // trak, mdia, minf, stbl
            at += size;
        }
    }
}
