package com.gopalstudio.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import androidx.annotation.NonNull;
import androidx.core.app.NotificationCompat;
import androidx.work.Worker;
import androidx.work.WorkerParameters;
import java.io.File;
import java.io.IOException;
import org.json.JSONException;
import org.json.JSONObject;

/** Posts one video at its time, even when the app is closed. */
public class PostWorker extends Worker {
    private static final int MAX_TRIES = 5;
    private static final long TOO_LATE = 24 * 3600000L;

    /** The post was cancelled or changed while it was running. */
    private static class Changed extends RuntimeException { }

    public PostWorker(@NonNull Context c, @NonNull WorkerParameters p) { super(c, p); }

    @NonNull
    @Override
    public Result doWork() {
        Context c = getApplicationContext();
        String id = getInputData().getString("id");
        if (!PostJobs.goodId(id)) return Result.failure();
        try {
            JSONObject j = PostJobs.claim(c, id);
            // Another runner has it. Look again later, in case the phone stopped that one.
            if (j == null) return PostJobs.busy(c, id) ? Result.retry() : Result.success();
            JSONObject a = PostJobs.account(c);
            boolean again = run(c, id, j, a, "ig") | run(c, id, j, a, "fb");
            if (isStopped()) again = true;
            j.put("running", 0);
            j.put("tries", j.optInt("tries") + 1);
            if (again && j.optInt("tries") >= MAX_TRIES) {
                for (String k : new String[] { "ig", "fb" }) if (waiting(j, k)) j.put(k + "Result", j.optString(k + "Last", "The internet did not work at the time"));
                again = false;
            }
            if (!again) j.put("finished", true);
            keep(c, id, j);
            if (again) return Result.retry();
            PostJobs.file(c, id).delete();
            tell(c, id, j);
            return Result.success();
        } catch (Changed e) { return Result.success();
        } catch (JSONException e) { return Result.failure(); }
    }
    private static void keep(Context c, String id, JSONObject j) { if (!PostJobs.save(c, id, j)) throw new Changed(); }
    private static boolean waiting(JSONObject j, String k) { return j.optBoolean(k) && j.optString(k + "Result").isEmpty(); }

    /** True when it should be tried again later. */
    private boolean run(Context c, String id, JSONObject j, JSONObject a, String k) throws JSONException {
        if (!waiting(j, k)) return false;
        String result;
        // It was interrupted at the very last step. It may already be online, so never send it twice.
        if (j.optBoolean(k + "Publishing")) result = "It may already be posted. Please check before you post again";
        else if (System.currentTimeMillis() - j.optLong("at") > TOO_LATE) result = "The phone was off or had no internet at the time";
        else if (a == null) result = "Please connect Facebook and Instagram again";
        else {
            MetaApi api = new MetaApi(a.optString("token"));
            File f = PostJobs.file(c, id);
            try {
                if (!f.isFile()) throw new MetaApi.Refused("The video file is missing");
                boolean done = k.equals("ig") ? instagram(c, id, j, a, api, f) : facebook(c, id, j, a, api, f);
                if (!done) { j.put(k + "Last", "Instagram did not finish preparing the video"); return true; }
                result = "ok";
            } catch (MetaApi.Refused e) {
                result = e.getMessage();
            } catch (IOException e) {
                if (!j.optBoolean(k + "Publishing")) {
                    j.put(k + "Last", e.getMessage() != null && e.getMessage().startsWith("Meta was busy") ? e.getMessage() : "The internet did not work at the time");
                    return true;
                }
                result = "It may already be posted. Please check before you post again";
            }
        }
        j.put(k + "Result", result);
        keep(c, id, j);
        return false;
    }
    private boolean instagram(Context c, String id, JSONObject j, JSONObject a, MetaApi api, File f) throws IOException, MetaApi.Refused, JSONException {
        String ig = a.optString("igId");
        if (ig.isEmpty()) throw new MetaApi.Refused("No Instagram account is connected");
        if (!j.optBoolean("igUploaded")) {
            j.put("igContainer", api.igCreate(ig, j.optString("caption")));
            api.igUpload(j.optString("igContainer"), f);
            j.put("igUploaded", true);
            keep(c, id, j);
        }
        String box = j.optString("igContainer");
        long end = System.currentTimeMillis() + 5 * 60000;
        while (!api.igReady(box)) {
            if (isStopped() || System.currentTimeMillis() > end) return false;
            try { Thread.sleep(10000); } catch (InterruptedException e) { return false; }
        }
        mark(c, id, j, "ig");
        api.igPublish(ig, box);
        return true;
    }
    private boolean facebook(Context c, String id, JSONObject j, JSONObject a, MetaApi api, File f) throws IOException, MetaApi.Refused, JSONException {
        String page = a.optString("pageId");
        String[] video = api.fbStart(page);
        api.fbUpload(video[1], f);
        mark(c, id, j, "fb");
        api.fbPublish(page, video[0], j.optString("caption"));
        return true;
    }
    private static void mark(Context c, String id, JSONObject j, String k) throws JSONException { j.put(k + "Publishing", true); keep(c, id, j); }

    private static void tell(Context c, String id, JSONObject j) {
        StringBuilder good = new StringBuilder(), bad = new StringBuilder();
        for (String[] k : new String[][] { { "ig", "Instagram" }, { "fb", "Facebook" } }) {
            if (!j.optBoolean(k[0])) continue;
            StringBuilder b = j.optString(k[0] + "Result").equals("ok") ? good : bad;
            b.append(b.length() == 0 ? "" : " and ").append(k[1]);
        }
        String title = bad.length() == 0 ? "Posted on " + good : "Could not post on " + bad + ". Tap to see why";
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel("posts", "Posts", NotificationManager.IMPORTANCE_DEFAULT));
        Intent open = c.getPackageManager().getLaunchIntentForPackage(c.getPackageName());
        nm.notify(id.hashCode(), new NotificationCompat.Builder(c, "posts").setSmallIcon(android.R.drawable.stat_sys_upload_done).setContentTitle(title).setContentText(j.optString("title"))
            .setAutoCancel(true).setContentIntent(PendingIntent.getActivity(c, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)).build());
    }
}
