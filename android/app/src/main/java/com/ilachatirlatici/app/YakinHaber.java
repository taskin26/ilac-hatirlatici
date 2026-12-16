package com.ilachatirlatici.app;

import android.Manifest;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import android.telephony.SmsManager;
import android.telephony.SubscriptionManager;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import org.json.JSONArray;
import org.json.JSONObject;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashSet;
import java.util.Locale;
import java.util.Set;

/** İlaç içilmediğinde kayıtlı yakınlara SMS ile haber verir. */
public class YakinHaber {
    static final String ACT_YAKIN = "com.ilachatirlatici.app.YAKIN";
    static final String KANAL = "yakin_haber_v1";

    static boolean acik(Context c) {
        JSONObject a = Zamanlayici.ayar(c);
        return a.optBoolean("yakinHaber", false) && numaralar(c).size() > 0;
    }

    static ArrayList<String> numaralar(Context c) {
        ArrayList<String> l = new ArrayList<>();
        JSONArray y = Zamanlayici.ayar(c).optJSONArray("yakinlar");
        if (y == null) return l;
        for (int i = 0; i < y.length(); i++) {
            JSONObject k = y.optJSONObject(i);
            String t = k == null ? "" : k.optString("tel", "").replaceAll("[^0-9+]", "");
            if (t.length() >= 10) l.add(t);
        }
        return l;
    }

    static PendingIntent pi(Context c, long zaman) {
        Intent i = new Intent(c, AlarmAlici.class).setAction(ACT_YAKIN).putExtra("zaman", zaman);
        int rc = (int) ((zaman / 60000L) % 1000000L) + 2000000;
        return PendingIntent.getBroadcast(c, rc, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** Son hatırlatmadan sonra bir kontrol kurar. */
    static void kontrolKur(Context c, long zaman, long ne) {
        if (!acik(c)) return;
        Zamanlayici.kur(c, ne, pi(c, zaman));
    }

    static String mesaj(Context c, long zaman) {
        String isim = Zamanlayici.ayar(c).optString("isim", "").trim();
        String saat = new SimpleDateFormat("HH:mm", new Locale("tr", "TR")).format(new Date(zaman));
        Set<String> adlar = new LinkedHashSet<>();
        JSONArray a = Zamanlayici.kayitlar(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject k = a.optJSONObject(i);
            if (k == null || k.optLong("z") != zaman || !"bekliyor".equals(k.optString("durum"))) continue;
            String m = k.optString("miktar", "").trim(), b = k.optString("birim", "").trim();
            adlar.add((k.optString("ad") + (m.isEmpty() ? "" : " " + m + (b.isEmpty() ? "" : " " + b))).trim());
        }
        String kim = isim.isEmpty() ? "Yakınınız" : isim;
        return kim + " saat " + saat + " ilacını henüz içmedi: " + android.text.TextUtils.join(", ", adlar)
                + ". Arayıp hatırlatabilirsiniz. (İlaç Hatırlatıcı)";
    }

    static boolean izinVar(Context c) {
        return ContextCompat.checkSelfPermission(c, Manifest.permission.SEND_SMS) == PackageManager.PERMISSION_GRANTED;
    }

    static SmsManager yonetici(Context c) {
        int sub = SubscriptionManager.getDefaultSmsSubscriptionId();
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            SmsManager s = c.getSystemService(SmsManager.class);
            return sub != SubscriptionManager.INVALID_SUBSCRIPTION_ID ? s.createForSubscriptionId(sub) : s;
        }
        return sub != SubscriptionManager.INVALID_SUBSCRIPTION_ID ? SmsManager.getSmsManagerForSubscriptionId(sub) : SmsManager.getDefault();
    }

    /** Hata yoksa null, varsa açıklama döner. */
    static String gonder(Context c, String tel, String metin) {
        if (!izinVar(c)) return "SMS izni verilmemiş";
        try {
            SmsManager s = yonetici(c);
            ArrayList<String> parca = s.divideMessage(metin);
            if (parca.size() > 1) s.sendMultipartTextMessage(tel, null, parca, null, null);
            else s.sendTextMessage(tel, null, metin, null, null);
            return null;
        } catch (Exception e) {
            return e.getMessage() == null ? "SMS gönderilemedi" : e.getMessage();
        }
    }

    /** Kontrol zamanı geldi: hâlâ içilmediyse haber ver. */
    static void calistir(Context c, long zaman) {
        if (!acik(c) || !Zamanlayici.bekleyenVar(c, zaman)) return;
        if (Zamanlayici.sp(c).getLong("haberVerilen", -1) == zaman) return; // aynı doz için bir kez
        Zamanlayici.sp(c).edit().putLong("haberVerilen", zaman).apply();
        String metin = mesaj(c, zaman);
        int basarili = 0; String hata = null;
        for (String tel : numaralar(c)) {
            String h = gonder(c, tel, metin);
            if (h == null) basarili++; else hata = h;
        }
        Zamanlayici.haberIsaretle(c, zaman, basarili > 0 ? "gonderildi" : "hata");
        bilgiVer(c, zaman, basarili > 0
                ? "İlaç içilmediği için yakınınıza SMS ile haber verildi."
                : "Yakınınıza SMS gönderilemedi: " + hata);
    }

    static void bilgiVer(Context c, long zaman, String metin) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && nm.getNotificationChannel(KANAL) == null) {
            NotificationChannel ch = new NotificationChannel(KANAL, "Yakına haber", NotificationManager.IMPORTANCE_DEFAULT);
            ch.setDescription("Yakınınıza haber verildiğinde gösterilir");
            nm.createNotificationChannel(ch);
        }
        PendingIntent ac = PendingIntent.getActivity(c, 11, new Intent(c, MainActivity.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        try {
            nm.notify(Bildirim.id(zaman) + 500000, new NotificationCompat.Builder(c, KANAL)
                    .setSmallIcon(R.drawable.ic_bildirim).setContentTitle("Yakınınıza haber verildi")
                    .setContentText(metin).setStyle(new NotificationCompat.BigTextStyle().bigText(metin))
                    .setContentIntent(ac).setAutoCancel(true).build());
        } catch (Exception ignored) { }
    }
}
