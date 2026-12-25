package com.gopalstudio.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class PostAlarm extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent i) {
        String id = i.getStringExtra("id");
        if (PostJobs.goodId(id)) PostJobs.work(c, id, "now", 0);
    }
}
