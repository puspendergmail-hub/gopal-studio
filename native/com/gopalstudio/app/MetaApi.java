package com.gopalstudio.app;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/** The few Meta calls needed to publish one reel. Plain Java, so it can be tested without a phone. */
class MetaApi {
    static final String VERSION = "v26.0";

    /** Meta said no. Trying the same thing again will not help. */
    static class Refused extends Exception {
        Refused(String message) { super(message); }
    }

    private final String graph, upload, token;

    MetaApi(String token) { this("https://graph.facebook.com/", "https://rupload.facebook.com/", token); }
    MetaApi(String graph, String upload, String token) { this.graph = graph; this.upload = upload; this.token = token; }

    String igCreate(String igId, String caption) throws IOException, Refused {
        return need(post(igId + "/media", "media_type", "REELS", "upload_type", "resumable", "share_to_feed", "true", "caption", caption), "id");
    }
    void igUpload(String container, File file) throws IOException, Refused { send(upload + "ig-api-upload/" + VERSION + "/" + container, file); }
    /** True when ready to publish, false while Meta is still working on it. */
    boolean igReady(String container) throws IOException, Refused {
        JSONObject j = call("GET", graph + VERSION + "/" + container + "?fields=status_code,status", null);
        String s = j.optString("status_code"), why = j.optString("status");
        if (s.equals("ERROR")) throw new Refused("Instagram could not use this video" + (why.isEmpty() ? "" : ". " + (why.length() > 160 ? why.substring(0, 160) : why)));
        if (s.equals("EXPIRED")) throw new Refused("Instagram took too long with this video");
        return s.equals("FINISHED") || s.equals("PUBLISHED");
    }
    String igPublish(String igId, String container) throws IOException, Refused { return need(post(igId + "/media_publish", "creation_id", container), "id"); }

    /** Gives the video id and the address to upload to. */
    String[] fbStart(String pageId) throws IOException, Refused {
        JSONObject j = post(pageId + "/video_reels", "upload_phase", "start");
        String video = need(j, "video_id"), to = j.optString("upload_url");
        // The token goes only to Meta's own upload address.
        return new String[] { video, to.startsWith(upload) ? to : upload + "video-upload/" + VERSION + "/" + video };
    }
    void fbUpload(String to, File file) throws IOException, Refused { send(to, file); }
    void fbPublish(String pageId, String video, String text) throws IOException, Refused {
        post(pageId + "/video_reels", "upload_phase", "finish", "video_id", video, "video_state", "PUBLISHED", "description", text);
    }

    private static String need(JSONObject j, String key) throws Refused {
        String v = j.optString(key);
        if (v.isEmpty()) throw new Refused("Meta sent an answer we did not expect");
        return v;
    }
    private JSONObject post(String path, String... pairs) throws IOException, Refused {
        StringBuilder b = new StringBuilder();
        for (int i = 0; i < pairs.length; i += 2) b.append(i == 0 ? "" : "&").append(pairs[i]).append('=').append(URLEncoder.encode(pairs[i + 1], "UTF-8"));
        return call("POST", graph + VERSION + "/" + path, b.toString());
    }
    private JSONObject call(String method, String url, String body) throws IOException, Refused {
        HttpURLConnection c = open(url, method, "Bearer ");
        if (body != null) {
            byte[] data = body.getBytes(StandardCharsets.UTF_8);
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
            c.setFixedLengthStreamingMode(data.length);
            try (OutputStream o = c.getOutputStream()) { o.write(data); }
        }
        return answer(c);
    }
    private void send(String url, File file) throws IOException, Refused {
        HttpURLConnection c = open(url, "POST", "OAuth ");
        c.setDoOutput(true);
        c.setRequestProperty("offset", "0");
        c.setRequestProperty("file_size", String.valueOf(file.length()));
        c.setRequestProperty("Content-Type", "application/octet-stream");
        c.setFixedLengthStreamingMode(file.length());
        try (InputStream in = new FileInputStream(file); OutputStream o = c.getOutputStream()) {
            byte[] buf = new byte[65536];
            for (int n; (n = in.read(buf)) > 0; ) o.write(buf, 0, n);
        }
        if (!answer(c).optBoolean("success", false)) throw new Refused("Meta did not accept the video file");
    }
    private HttpURLConnection open(String url, String method, String scheme) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setRequestMethod(method);
        c.setConnectTimeout(30000);
        c.setReadTimeout(120000);
        c.setInstanceFollowRedirects(false); // never carry the token to another address
        c.setRequestProperty("Authorization", scheme + token);
        return c;
    }
    private static JSONObject answer(HttpURLConnection c) throws IOException, Refused {
        try {
            int code = c.getResponseCode();
            InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            if (in != null) { byte[] buf = new byte[8192]; for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n); in.close(); }
            JSONObject j;
            try { j = new JSONObject(out.toString("UTF-8")); } catch (JSONException e) { j = new JSONObject(); }
            JSONObject err = j.optJSONObject("error");
            if (code < 400 && err == null) return j;
            if (code >= 500 || (err != null && err.optBoolean("is_transient"))) throw new IOException("Meta was busy (" + (err == null ? code : err.optInt("code")) + ")");
            if (err != null && err.optInt("code") == 190) throw new Refused("Please connect Facebook and Instagram again");
            String why = err == null ? "" : err.optString("error_user_msg", err.optString("message"));
            throw new Refused(why.isEmpty() ? "Meta did not accept this post" : why.length() > 200 ? why.substring(0, 200) : why);
        } finally { c.disconnect(); }
    }
}
