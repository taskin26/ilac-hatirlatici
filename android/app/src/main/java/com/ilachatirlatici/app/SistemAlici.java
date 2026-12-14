package com.ilachatirlatici.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Telefon yeniden başlayınca, saat değişince ya da uygulama güncellenince alarmı yeniden kurar. */
public class SistemAlici extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        Zamanlayici.sonrakiniKur(c);
    }
}
