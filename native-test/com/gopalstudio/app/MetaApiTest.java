package com.gopalstudio.app;

import static org.junit.Assert.*;

import com.sun.net.httpserver.HttpServer;
import java.io.*;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.*;
import org.junit.*;

public class MetaApiTest {
    HttpServer s; List<String> log = new ArrayList<>(); Deque<Object[]> replies = new ArrayDeque<>(); MetaApi api; File f;

    @Before public void up() throws Exception {
        s = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        s.createContext("/", x -> {
            String body = new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8);
            log.add(x.getRequestMethod() + " " + x.getRequestURI() + " " + x.getRequestHeaders().getFirst("Authorization") + " " + x.getRequestHeaders().getFirst("file_size") + " " + body);
            Object[] r = replies.pop(); byte[] b = ((String) r[1]).getBytes(StandardCharsets.UTF_8);
            x.sendResponseHeaders((Integer) r[0], b.length); x.getResponseBody().write(b); x.close();
        });
        s.start(); String u = "http://127.0.0.1:" + s.getAddress().getPort() + "/"; api = new MetaApi(u, u, "TOK");
        f = File.createTempFile("v", ".mp4"); Files.write(f.toPath(), "video".getBytes());
    }
    @After public void down() { s.stop(0); f.delete(); }
    void reply(int code, String body) { replies.add(new Object[] { code, body }); }

    @Test public void instagramFlow() throws Exception {
        reply(200, "{\"id\":\"9\"}"); reply(200, "{\"success\":true}"); reply(200, "{\"status_code\":\"IN_PROGRESS\"}"); reply(200, "{\"status_code\":\"FINISHED\"}"); reply(200, "{\"id\":\"77\"}");
        String box = api.igCreate("5", "चाय & more #a"); api.igUpload(box, f); assertFalse(api.igReady(box)); assertTrue(api.igReady(box)); assertEquals("77", api.igPublish("5", box));
        assertTrue(log.get(0).startsWith("POST /v26.0/5/media Bearer TOK")); assertTrue(log.get(0).contains("media_type=REELS&upload_type=resumable")); assertTrue(log.get(0).contains("%26+more+%23a"));
        assertEquals("POST /ig-api-upload/v26.0/9 OAuth TOK 5 video", log.get(1)); assertTrue(log.get(4).contains("creation_id=9"));
        for (String l : log) assertFalse(l.split(" ")[1].contains("TOK"));
    }
    @Test public void facebookFlow() throws Exception {
        reply(200, "{\"video_id\":\"8\",\"upload_url\":\"https://evil.example/x\"}"); reply(200, "{\"success\":true}"); reply(200, "{\"success\":true}");
        String[] v = api.fbStart("3"); api.fbUpload(v[1], f); api.fbPublish("3", v[0], "hi");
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
