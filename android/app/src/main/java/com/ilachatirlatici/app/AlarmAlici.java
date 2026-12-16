package com.ilachatirlatici.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class AlarmAlici extends BroadcastReceiver {
    @Override
    public void onReceive(Context c, Intent intent) {
        String a = intent.getAction();
        if (a == null) return;
        long zaman = intent.getLongExtra("zaman", 0);
        int aralik = Math.max(1, Zamanlayici.ayar(c).optInt("aralik", 10));
        int maks = Math.max(0, Zamanlayici.ayar(c).optInt("maks", 3));
        long simdi = System.currentTimeMillis();
        switch (a) {
            case Zamanlayici.ACT_ALARM:
                Zamanlayici.sonrakiniKur(c);
                if (zaman <= 0 || Zamanlayici.dozlar(c, zaman).isEmpty()) return;
                if (simdi - zaman > 3 * 60 * 60 * 1000L) return; // çok gecikmiş alarm
                Zamanlayici.bekleyenEkle(c, zaman);
                KonusmaServisi.baslat(c, zaman, Zamanlayici.konusmaMetni(c, zaman, false));
                if (maks > 0) Zamanlayici.tekrarKur(c, zaman, 1, simdi + aralik * 60000L);
                else YakinHaber.kontrolKur(c, zaman, simdi + aralik * 60000L);
                break;
            case Zamanlayici.ACT_TEKRAR:
                int sayac = intent.getIntExtra("sayac", 1);
                if (!Zamanlayici.bekleyenVar(c, zaman)) return;
                KonusmaServisi.baslat(c, zaman, Zamanlayici.konusmaMetni(c, zaman, true));
                if (sayac < maks) Zamanlayici.tekrarKur(c, zaman, sayac + 1, simdi + aralik * 60000L);
                else YakinHaber.kontrolKur(c, zaman, simdi + aralik * 60000L); // son hatırlatmadan sonra
                break;
            case YakinHaber.ACT_YAKIN:
                YakinHaber.calistir(c, zaman);
                break;
            case Zamanlayici.ACT_ICTIM:
                Zamanlayici.isaretle(c, zaman, null, "icildi");
                Zamanlayici.tekrarIptal(c, zaman);
                KonusmaServisi.durdur(c);
                Bildirim.kaldir(c, zaman);
                break;
            case Zamanlayici.ACT_ERTELE:
                KonusmaServisi.durdur(c);
                Zamanlayici.tekrarKur(c, zaman, 0, simdi + 10 * 60000L);
                break;
            case Intent.ACTION_BOOT_COMPLETED:
            case Intent.ACTION_LOCKED_BOOT_COMPLETED:
            case Intent.ACTION_MY_PACKAGE_REPLACED:
            case Intent.ACTION_TIME_CHANGED:
            case Intent.ACTION_TIMEZONE_CHANGED:
            case "android.app.action.SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED":
                Zamanlayici.sonrakiniKur(c);
                break;
        }
    }
}
