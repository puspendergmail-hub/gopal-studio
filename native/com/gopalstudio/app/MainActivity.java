package com.gopalstudio.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GoogleAccessPlugin.class);
        registerPlugin(PublisherPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
