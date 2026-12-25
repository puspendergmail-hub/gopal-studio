package com.gopalstudio.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import androidx.work.Constraints;
import androidx.work.ExistingWorkPolicy;
import androidx.work.NetworkType;
import androidx.work.OneTimeWorkRequest;
import androidx.work.WorkManager;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.concurrent.TimeUnit;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import org.json.JSONException;
import org.json.JSONObject;

/** What to post and when, plus the Meta account, kept on this phone only. */
final class PostJobs {
    private static final String KEY = "gopal_meta";
    private static final long STALE = 20 * 60000L;

    private PostJobs() {}

    private static SharedPreferences prefs(Context c, String name) { return c.getSharedPreferences(name, Context.MODE_PRIVATE); }
    static File file(Context c, String id) { return new File(new File(c.getFilesDir(), "posts"), id + ".mp4"); }
    static boolean goodId(String id) { return id != null && id.matches("[a-zA-Z0-9]{1,64}"); }

    static synchronized JSONObject get(Context c, String id) {
        try { String s = prefs(c, "post_jobs").getString(id, null); return s == null ? null : new JSONObject(s); } catch (JSONException e) { return null; }
    }
    static synchronized void put(Context c, String id, JSONObject job) { prefs(c, "post_jobs").edit().putString(id, job.toString()).commit(); }
    static synchronized JSONObject all(Context c) {
        JSONObject out = new JSONObject();
        for (String id : prefs(c, "post_jobs").getAll().keySet()) try { out.put(id, get(c, id)); } catch (JSONException ignored) { }
        return out;
    }
    /** Saves progress, unless the post was cancelled or scheduled again meanwhile. */
    static synchronized boolean save(Context c, String id, JSONObject job) {
        JSONObject now = get(c, id);
        if (now == null || now.optLong("rev") != job.optLong("rev")) return false;
        put(c, id, job);
        return true;
    }
    static boolean busy(Context c, String id) {
        JSONObject j = get(c, id);
        return j != null && !j.optBoolean("finished") && System.currentTimeMillis() - j.optLong("running") < STALE;
    }
    /** Lets exactly one runner take a job, so nothing is posted twice. */
    static synchronized JSONObject claim(Context c, String id) throws JSONException {
        JSONObject j = get(c, id);
        if (j == null || j.optBoolean("finished")) return null;
        long now = System.currentTimeMillis();
        if (j.optLong("at") > now + 60000 || now - j.optLong("running") < STALE) return null;
        j.put("running", now);
        put(c, id, j);
        return j;
    }

    static void schedule(Context c, String id, JSONObject job) {
        put(c, id, job);
        long wait = Math.max(0, job.optLong("at") - System.currentTimeMillis());
        work(c, id, "later", wait);
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, job.optLong("at"), alarm(c, id));
    }
    // Two starters: the alarm is closer to the chosen time, the delayed work survives a restart of the phone.
    static void work(Context c, String id, String kind, long wait) {
        OneTimeWorkRequest r = new OneTimeWorkRequest.Builder(PostWorker.class)
            .setInputData(new androidx.work.Data.Builder().putString("id", id).build())
            .setConstraints(new Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .setInitialDelay(wait, TimeUnit.MILLISECONDS).addTag("post-" + id).build();
        WorkManager.getInstance(c).enqueueUniqueWork(kind + "-" + id, kind.equals("later") ? ExistingWorkPolicy.REPLACE : ExistingWorkPolicy.KEEP, r);
    }
    private static PendingIntent alarm(Context c, String id) {
        return PendingIntent.getBroadcast(c, id.hashCode(), new Intent(c, PostAlarm.class).setAction("post." + id).putExtra("id", id), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }
    static void cancel(Context c, String id) {
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(alarm(c, id));
        WorkManager.getInstance(c).cancelAllWorkByTag("post-" + id);
        synchronized (PostJobs.class) { prefs(c, "post_jobs").edit().remove(id).commit(); }
        file(c, id).delete();
    }

    private static SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(KEY)) return (SecretKey) ks.getKey(KEY, null);
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(KEY, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return g.generateKey();
    }
    static void saveAccount(Context c, JSONObject a) throws Exception {
        Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
        x.init(Cipher.ENCRYPT_MODE, key());
        byte[] data = x.doFinal(a.toString().getBytes(StandardCharsets.UTF_8));
        prefs(c, "meta_account").edit().putString("iv", Base64.encodeToString(x.getIV(), Base64.NO_WRAP)).putString("data", Base64.encodeToString(data, Base64.NO_WRAP)).commit();
    }
    static JSONObject account(Context c) {
        SharedPreferences p = prefs(c, "meta_account");
        if (!p.contains("data")) return null;
        try {
            Cipher x = Cipher.getInstance("AES/GCM/NoPadding");
            x.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, Base64.decode(p.getString("iv", ""), Base64.NO_WRAP)));
            return new JSONObject(new String(x.doFinal(Base64.decode(p.getString("data", ""), Base64.NO_WRAP)), StandardCharsets.UTF_8));
        } catch (Exception e) { return null; }
    }
    static void forgetAccount(Context c) { prefs(c, "meta_account").edit().clear().commit(); }
}
