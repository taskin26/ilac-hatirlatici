package com.ilachatirlatici.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.view.WindowManager;

import androidx.activity.EdgeToEdge;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    static long sonAlarm = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(IlacPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        alarmKontrol(getIntent());
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        alarmKontrol(intent);
        if (bridge != null) bridge.triggerWindowJSEvent("alarmacildi");
    }

    private void alarmKontrol(Intent intent) {
        long z = intent != null ? intent.getLongExtra("alarmZaman", 0) : 0;
        if (z <= 0) return;
        sonAlarm = z;
        // Alarmdan açıldığında kilit ekranının üzerinde göster ve ekranı aç
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }
}
