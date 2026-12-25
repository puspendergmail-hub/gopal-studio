package com.gopalstudio.app;

import static org.junit.Assert.*;

import java.io.*;
import java.nio.ByteBuffer;
import java.nio.file.Files;
import org.junit.Test;

public class FastStartTest {
    static byte[] box(String type, byte[]... parts) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        for (byte[] p : parts) o.write(p);
        return ByteBuffer.allocate(8 + o.size()).putInt(8 + o.size()).put(type.getBytes("US-ASCII")).put(o.toByteArray()).array();
    }
    static byte[] join(byte[]... parts) throws IOException { ByteArrayOutputStream o = new ByteArrayOutputStream(); for (byte[] p : parts) o.write(p); return o.toByteArray(); }

    @Test public void movesTheIndexAndFixesPositions() throws Exception {
        byte[] ftyp = box("ftyp", new byte[8]), mdat = box("mdat", "HELLO".getBytes());
        byte[] stco = box("stco", ByteBuffer.allocate(12).putInt(0).putInt(1).putInt(ftyp.length + 8).array());
        byte[] moov = box("moov", box("mvhd", new byte[4]), box("trak", box("mdia", box("minf", box("stbl", stco)))));
        File a = File.createTempFile("vida", ".mp4"), b = File.createTempFile("vidb", ".mp4"), c = File.createTempFile("vidc", ".mp4");
        Files.write(a.toPath(), join(ftyp, mdat, moov));
        assertTrue(FastStart.write(a, b));
        byte[] r = Files.readAllBytes(b.toPath());
        assertEquals(a.length(), r.length);
        assertEquals("moov", new String(r, ftyp.length + 4, 4));
        int pos = ByteBuffer.wrap(r).getInt(ftyp.length + moov.length - 4);
        assertEquals("HELLO", new String(r, pos, 5));
        assertFalse(FastStart.write(b, c));
        Files.write(a.toPath(), "not a video at all".getBytes());
        try { FastStart.write(a, c); fail(); } catch (IOException e) { }
    }
}
