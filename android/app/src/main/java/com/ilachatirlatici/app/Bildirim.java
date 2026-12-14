package com.ilachatirlatici.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;

import androidx.core.app.NotificationCompat;

import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.List;
import java.util.Locale;

public class Bildirim {
    static final String KANAL = "ilac_saati_v1";

    static void kanal(Context c) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm.getNotificationChannel(KANAL) != null) return;
        NotificationChannel ch = new NotificationChannel(KANAL, "İlaç saati", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("İlaç saati geldiğinde çalan alarm");
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[]{0, 600, 300, 600, 300, 600});
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        ch.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION),
                new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        nm.createNotificationChannel(ch);
    }

    static int id(long zaman) { return zaman <= 0 ? 4242 : (int) ((zaman / 60000L) % 1000000L) + 1000; }

    static PendingIntent eylem(Context c, String action, long zaman, int rc) {
        Intent i = new Intent(c, AlarmAlici.class).setAction(action).putExtra("zaman", zaman);
        return PendingIntent.getBroadcast(c, rc, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static Notification olustur(Context c, long zaman, String metin) {
        kanal(c);
        Intent ac = new Intent(c, MainActivity.class).putExtra("alarmZaman", zaman)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent acPI = PendingIntent.getActivity(c, id(zaman), ac, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        String baslik, govde;
        if (zaman <= 0) { baslik = "Ses denemesi"; govde = metin; }
        else {
            baslik = "İlaç saati · " + new SimpleDateFormat("HH:mm", new Locale("tr", "TR")).format(new Date(zaman));
            List<JSONObject> d = Zamanlayici.dozlar(c, zaman);
            StringBuilder b = new StringBuilder();
            for (JSONObject il : d) { if (b.length() > 0) b.append("\n"); b.append("• ").append(Zamanlayici.dozYazi(il, Zamanlayici.takvim(zaman))); }
            govde = b.length() > 0 ? b.toString() : metin;
        }
        NotificationCompat.Builder nb = new NotificationCompat.Builder(c, KANAL)
                .setSmallIcon(R.drawable.ic_bildirim)
                .setContentTitle(baslik)
                .setContentText(govde)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(govde))
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setCategory(NotificationCompat.CATEGORY_ALARM)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setContentIntent(acPI)
                .setAutoCancel(false)
                .setOngoing(zaman > 0);
        if (zaman > 0) {
            nb.setFullScreenIntent(acPI, true);
            nb.addAction(0, "✓ İçtim", eylem(c, Zamanlayici.ACT_ICTIM, zaman, id(zaman) * 2));
            nb.addAction(0, "10 dk sonra", eylem(c, Zamanlayici.ACT_ERTELE, zaman, id(zaman) * 2 + 1));
        }
        return nb.build();
    }

    static void goster(Context c, long zaman, String metin) {
        try {
            NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
            nm.notify(id(zaman), olustur(c, zaman, metin));
        } catch (SecurityException ignored) { }
    }

    static void kaldir(Context c, long zaman) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        nm.cancel(id(zaman));
    }
}
