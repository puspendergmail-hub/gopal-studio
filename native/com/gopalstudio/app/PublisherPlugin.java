package com.gopalstudio.app;

import android.net.Uri;
import androidx.annotation.NonNull;
import androidx.annotation.OptIn;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.transformer.Composition;
import androidx.media3.transformer.ExportException;
import androidx.media3.transformer.ExportResult;
import androidx.media3.transformer.Transformer;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.IOException;
import java.util.Iterator;
import org.json.JSONException;
import org.json.JSONObject;

@CapacitorPlugin(name = "Publisher")
public class PublisherPlugin extends Plugin {
    @PluginMethod
    public void connect(PluginCall call) {
        try {
            JSONObject a = new JSONObject();
            for (String k : new String[] { "token", "pageId", "pageName", "igId", "igName" }) a.put(k, call.getString(k, ""));
            if (a.optString("token").isEmpty() || !a.optString("pageId").matches("[0-9]+") || !a.optString("igId").matches("[0-9]*")) { call.reject("Bad account"); return; }
            PostJobs.saveAccount(getContext(), a);
            call.resolve();
        } catch (Exception e) { call.reject("Could not save the account", e); }
    }
    /** Names only. The token never goes back to the page. */
    @PluginMethod
    public void account(PluginCall call) {
        JSONObject a = PostJobs.account(getContext());
        JSObject out = new JSObject().put("connected", a != null);
        if (a != null) out.put("pageName", a.optString("pageName")).put("igName", a.optString("igName")).put("hasInstagram", !a.optString("igId").isEmpty());
        call.resolve(out);
    }
    @PluginMethod
    public void disconnect(PluginCall call) { PostJobs.forgetAccount(getContext()); call.resolve(); }

    @PluginMethod
    public void schedule(PluginCall call) {
        String id = call.getString("id");
        Long at = call.getLong("at");
        if (!PostJobs.goodId(id) || at == null || !PostJobs.file(getContext(), id).isFile()) { call.reject("Bad post"); return; }
        if (PostJobs.busy(getContext(), id)) { call.reject("This video is being posted right now", "BUSY"); return; }
        try {
            PostJobs.schedule(getContext(), id, new JSONObject().put("rev", System.nanoTime()).put("at", at.longValue()).put("title", call.getString("title", "")).put("caption", call.getString("caption", ""))
                .put("ig", Boolean.TRUE.equals(call.getBoolean("ig", false))).put("fb", Boolean.TRUE.equals(call.getBoolean("fb", false))));
            call.resolve();
        } catch (JSONException e) { call.reject("Bad post", e); }
    }
    @PluginMethod
    public void cancel(PluginCall call) {
        String id = call.getString("id");
        if (PostJobs.goodId(id)) PostJobs.cancel(getContext(), id);
        call.resolve();
    }
    @PluginMethod
    public void results(PluginCall call) throws JSONException {
        JSObject out = new JSObject();
        JSONObject all = PostJobs.all(getContext());
        for (Iterator<String> i = all.keys(); i.hasNext(); ) {
            String id = i.next();
            JSONObject j = all.optJSONObject(id);
            if (j != null && j.optBoolean("finished")) out.put(id, new JSObject().put("ig", j.optString("igResult")).put("fb", j.optString("fbResult")));
        }
        call.resolve(new JSObject().put("posts", out));
    }

    /** Is the video file for this post already prepared? */
    @PluginMethod
    public void ready(PluginCall call) {
        String id = call.getString("id");
        call.resolve(new JSObject().put("ready", PostJobs.goodId(id) && PostJobs.file(getContext(), id).isFile()));
    }

    /** Rewrites a video as H.264 MP4, which Instagram needs. Input and output are inside the app's own folders. */
    @OptIn(markerClass = UnstableApi.class)
    @PluginMethod
    public void convert(PluginCall call) {
        String from = call.getString("from", ""), id = call.getString("id");
        if (!PostJobs.goodId(id)) { call.reject("No video"); return; }
        File in = new File(getContext().getCacheDir(), new File(from).getName()), out = PostJobs.file(getContext(), id);
        if (!in.isFile()) { call.reject("No video"); return; }
        out.getParentFile().mkdirs();
        File part = new File(out.getPath() + ".part");
        part.delete();
        getActivity().runOnUiThread(() -> {
            try {
                new Transformer.Builder(getContext()).setVideoMimeType(MimeTypes.VIDEO_H264).setAudioMimeType(MimeTypes.AUDIO_AAC).addListener(new Transformer.Listener() {
                    @Override
                    public void onCompleted(@NonNull Composition c, @NonNull ExportResult r) {
                        in.delete();
                        new Thread(() -> {
                            try {
                                if (FastStart.write(part, out)) part.delete();
                                else if (!part.renameTo(out)) throw new IOException("rename");
                                call.resolve();
                            } catch (IOException e) { part.delete(); out.delete(); call.reject("Could not save the video", e); }
                        }).start();
                    }
                    @Override
                    public void onError(@NonNull Composition c, @NonNull ExportResult r, @NonNull ExportException e) {
                        part.delete();
                        in.delete();
                        call.reject("This phone could not prepare the video", e);
                    }
                }).build().start(MediaItem.fromUri(Uri.fromFile(in)), part.getPath());
            } catch (RuntimeException e) { call.reject("This phone could not prepare the video", e); }
        });
    }
}
