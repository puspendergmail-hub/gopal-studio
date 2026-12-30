package com.gopalstudio.app;

import android.app.Activity;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.FrameLayout;
import androidx.annotation.NonNull;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.ads.AdListener;
import com.google.android.gms.ads.AdError;
import com.google.android.gms.ads.AdRequest;
import com.google.android.gms.ads.AdSize;
import com.google.android.gms.ads.AdView;
import com.google.android.gms.ads.FullScreenContentCallback;
import com.google.android.gms.ads.LoadAdError;
import com.google.android.gms.ads.MobileAds;
import com.google.android.gms.ads.RequestConfiguration;
import com.google.android.gms.ads.interstitial.InterstitialAd;
import com.google.android.gms.ads.interstitial.InterstitialAdLoadCallback;
import com.google.android.ump.ConsentInformation;
import com.google.android.ump.ConsentRequestParameters;
import com.google.android.ump.UserMessagingPlatform;

/** Google AdMob: a small banner above the menu and one full-screen ad. Nothing is asked for before consent is settled. */
@CapacitorPlugin(name = "Ads")
public class AdsPlugin extends Plugin {
    private String bannerId = "", fullId = "";
    private boolean ready, wanted;
    private int top;
    private AdView banner;
    private InterstitialAd full;

    @PluginMethod
    public void start(PluginCall call) {
        bannerId = call.getString("banner", "");
        fullId = call.getString("full", "");
        Activity a = getActivity();
        a.runOnUiThread(() -> {
            ConsentInformation info = UserMessagingPlatform.getConsentInformation(a);
            info.requestConsentInfoUpdate(a, new ConsentRequestParameters.Builder().build(),
                () -> UserMessagingPlatform.loadAndShowConsentFormIfRequired(a, e -> begin(info, call)),
                e -> begin(info, call)); // no internet or no message set up: use what was chosen before
        });
    }
    private void begin(ConsentInformation info, PluginCall call) {
        boolean choices = info.getPrivacyOptionsRequirementStatus() == ConsentInformation.PrivacyOptionsRequirementStatus.REQUIRED;
        if (!info.canRequestAds()) { call.resolve(new JSObject().put("ready", false).put("choices", choices)); return; }
        MobileAds.setRequestConfiguration(new RequestConfiguration.Builder().setMaxAdContentRating(RequestConfiguration.MAX_AD_CONTENT_RATING_PG).build());
        MobileAds.initialize(getContext(), s -> {
            ready = true;
            Activity a = getActivity();
            if (a != null) a.runOnUiThread(this::loadFull);
            call.resolve(new JSObject().put("ready", true).put("choices", choices));
        });
    }
    /** Where the page's own menu starts, in page pixels. The banner sits right above it, so it never covers a button. */
    @PluginMethod
    public void banner(PluginCall call) {
        wanted = Boolean.TRUE.equals(call.getBoolean("show", false));
        top = call.getInt("top", 0);
        Activity a = getActivity();
        a.runOnUiThread(() -> {
            if (!wanted || !ready) { if (banner != null) { banner.setVisibility(View.GONE); banner.pause(); } call.resolve(new JSObject().put("height", 0)); return; }
            float d = a.getResources().getDisplayMetrics().density;
            View web = getBridge().getWebView();
            AdSize size = AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(a, (int) (web.getWidth() / d));
            if (banner == null) {
                banner = new AdView(a);
                banner.setAdUnitId(bannerId);
                banner.setAdSize(size);
                banner.setAdListener(new AdListener() {
                    @Override
                    public void onAdLoaded() { if (banner != null && wanted) banner.setVisibility(View.VISIBLE); notifyListeners("banner", new JSObject().put("height", size.getHeight())); }
                    @Override
                    public void onAdFailedToLoad(@NonNull LoadAdError e) { notifyListeners("banner", new JSObject().put("height", 0)); }
                });
                a.addContentView(banner, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.TOP | Gravity.CENTER_HORIZONTAL));
                banner.loadAd(new AdRequest.Builder().build());
            } else { banner.setVisibility(View.VISIBLE); banner.resume(); }
            int[] w = new int[2], p = new int[2];
            web.getLocationInWindow(w);
            ((View) banner.getParent()).getLocationInWindow(p);
            FrameLayout.LayoutParams at = (FrameLayout.LayoutParams) banner.getLayoutParams();
            at.topMargin = w[1] - p[1] + Math.round(top * d) - size.getHeightInPixels(a);
            banner.setLayoutParams(at);
            call.resolve(new JSObject().put("height", size.getHeight()));
        });
    }
    private void loadFull() {
        if (fullId.isEmpty() || full != null) return;
        InterstitialAd.load(getContext(), fullId, new AdRequest.Builder().build(), new InterstitialAdLoadCallback() {
            @Override
            public void onAdLoaded(@NonNull InterstitialAd ad) { full = ad; }
        });
    }
    /** Answers when the person closes the ad, or at once when there is none. */
    @PluginMethod
    public void full(PluginCall call) {
        Activity a = getActivity();
        a.runOnUiThread(() -> {
            if (full == null) { if (ready) loadFull(); call.resolve(new JSObject().put("shown", false)); return; }
            InterstitialAd ad = full;
            full = null;
            ad.setFullScreenContentCallback(new FullScreenContentCallback() {
                @Override
                public void onAdDismissedFullScreenContent() { loadFull(); call.resolve(new JSObject().put("shown", true)); }
                @Override
                public void onAdFailedToShowFullScreenContent(@NonNull AdError e) { loadFull(); call.resolve(new JSObject().put("shown", false)); }
            });
            ad.show(a);
        });
    }
    @PluginMethod
    public void choices(PluginCall call) {
        Activity a = getActivity();
        a.runOnUiThread(() -> UserMessagingPlatform.showPrivacyOptionsForm(a, e -> call.resolve()));
    }
    @Override
    protected void handleOnPause() { if (banner != null) banner.pause(); }
    @Override
    protected void handleOnResume() { if (banner != null && wanted) banner.resume(); }
    @Override
    protected void handleOnDestroy() { if (banner != null) { banner.destroy(); banner = null; } }
}
