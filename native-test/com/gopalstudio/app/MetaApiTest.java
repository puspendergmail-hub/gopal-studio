package com.gopalstudio.app;

import static org.junit.Assert.*;

import java.io.*;
import java.nio.file.Files;
import java.util.*;
import okhttp3.mockwebserver.*;
import org.junit.*;

public class MetaApiTest {
    MockWebServer s; MetaApi api; File f;

    @Before public void up() throws Exception {
        s = new MockWebServer(); s.start(); String u = s.url("/").toString(); api = new MetaApi(u, u, "TOK");
        f = File.createTempFile("vidv", ".mp4"); Files.write(f.toPath(), "video".getBytes());
    }
    @After public void down() throws Exception { s.shutdown(); f.delete(); }
    void reply(int code, String body) { s.enqueue(new MockResponse().setResponseCode(code).setBody(body)); }
    List<String> log() throws Exception {
        List<String> out = new ArrayList<>();
        for (int i = 0, n = s.getRequestCount(); i < n; i++) { RecordedRequest r = s.takeRequest(); out.add(r.getMethod() + " " + r.getPath() + " " + r.getHeader("Authorization") + " " + r.getHeader("file_size") + " " + r.getBody().readUtf8()); }
        return out;
    }

    @Test public void instagramFlow() throws Exception {
        reply(200, "{\"id\":\"9\"}"); reply(200, "{\"success\":true}"); reply(200, "{\"status_code\":\"IN_PROGRESS\"}"); reply(200, "{\"status_code\":\"FINISHED\"}"); reply(200, "{\"id\":\"77\"}");
        String box = api.igCreate("5", "चाय & more #a"); api.igUpload(box, f); assertFalse(api.igReady(box)); assertTrue(api.igReady(box)); assertEquals("77", api.igPublish("5", box));
        List<String> log = log();
        assertTrue(log.get(0).startsWith("POST /v26.0/5/media Bearer TOK")); assertTrue(log.get(0).contains("media_type=REELS&upload_type=resumable")); assertTrue(log.get(0).contains("%26+more+%23a"));
        assertEquals("POST /ig-api-upload/v26.0/9 OAuth TOK 5 video", log.get(1)); assertTrue(log.get(4).contains("creation_id=9"));
        for (String l : log) assertFalse(l.split(" ")[1].contains("TOK"));
    }
    @Test public void facebookFlow() throws Exception {
        reply(200, "{\"video_id\":\"8\",\"upload_url\":\"https://evil.example/x\"}"); reply(200, "{\"success\":true}"); reply(200, "{\"success\":true}");
        String[] v = api.fbStart("3"); api.fbUpload(v[1], f); api.fbPublish("3", v[0], "hi");
        List<String> log = log();
        assertTrue(log.get(1).startsWith("POST /video-upload/v26.0/8 OAuth TOK 5")); assertTrue(log.get(2).contains("upload_phase=finish&video_id=8&video_state=PUBLISHED&description=hi"));
    }
    @Test public void errors() throws Exception {
        reply(400, "{\"error\":{\"code\":190,\"message\":\"x\"}}"); try { api.fbStart("3"); fail(); } catch (MetaApi.Refused e) { assertTrue(e.getMessage().contains("connect")); }
        reply(400, "{\"error\":{\"code\":100,\"message\":\"raw\",\"error_user_msg\":\"Too short\"}}"); try { api.fbStart("3"); fail(); } catch (MetaApi.Refused e) { assertEquals("Too short", e.getMessage()); }
        reply(500, "oops"); try { api.fbStart("3"); fail(); } catch (IOException e) { }
        reply(400, "{\"error\":{\"code\":2,\"is_transient\":true}}"); try { api.fbStart("3"); fail(); } catch (IOException e) { }
        reply(200, "{\"status_code\":\"ERROR\"}"); try { api.igReady("1"); fail(); } catch (MetaApi.Refused e) { }
        reply(200, "{}"); try { api.igCreate("5", ""); fail(); } catch (MetaApi.Refused e) { }
    }
}
