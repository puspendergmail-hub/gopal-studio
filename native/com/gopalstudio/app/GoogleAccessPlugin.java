package com.gopalstudio.app;

import android.app.Activity;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.auth.api.identity.AuthorizationRequest;
import com.google.android.gms.auth.api.identity.AuthorizationResult;
import com.google.android.gms.auth.api.identity.Identity;
import com.google.android.gms.common.api.Scope;
import java.util.Collections;

/** Asks Google for a short-lived token that can only upload YouTube videos. No password or secret is involved. */
@CapacitorPlugin(name = "GoogleAccess")
public class GoogleAccessPlugin extends Plugin {
    private static final String UPLOAD = "https://www.googleapis.com/auth/youtube.upload";
    private ActivityResultLauncher<IntentSenderRequest> consent;
    private PluginCall waiting;

    @Override
    public void load() {
        consent = bridge.registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), result -> {
            PluginCall call = waiting;
            waiting = null;
            if (call == null) return;
            if (result.getResultCode() != Activity.RESULT_OK) {
                call.reject("Cancelled", "CANCELLED");
                return;
            }
            try {
                finish(call, Identity.getAuthorizationClient(getActivity()).getAuthorizationResultFromIntent(result.getData()));
            } catch (Exception e) {
                call.reject("Google did not allow access", "FAILED", e);
            }
        });
    }

    @PluginMethod
    public void youtube(PluginCall call) {
        if (waiting != null) {
            call.reject("Already asking", "BUSY");
            return;
        }
        boolean ask = Boolean.TRUE.equals(call.getBoolean("ask", true));
        AuthorizationRequest request = AuthorizationRequest.builder()
            .setRequestedScopes(Collections.singletonList(new Scope(UPLOAD))).build();
        Identity.getAuthorizationClient(getActivity()).authorize(request)
            .addOnSuccessListener(result -> {
                if (!result.hasResolution()) {
                    finish(call, result);
                } else if (!ask || result.getPendingIntent() == null) {
                    call.reject("Access needed", "NEEDS_ACCESS");
                } else {
                    waiting = call;
                    consent.launch(new IntentSenderRequest.Builder(result.getPendingIntent().getIntentSender()).build());
                }
            })
            .addOnFailureListener(e -> call.reject("Google sign-in failed", "FAILED", e));
    }

    private void finish(PluginCall call, AuthorizationResult result) {
        if (result.getAccessToken() == null) {
            call.reject("Google did not allow access", "FAILED");
            return;
        }
        call.resolve(new JSObject().put("token", result.getAccessToken()));
    }
}
