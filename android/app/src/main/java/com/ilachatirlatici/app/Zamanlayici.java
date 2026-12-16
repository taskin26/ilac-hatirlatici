package com.ilachatirlatici.app;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Calendar;
import java.util.List;

/** İlaç planını saklar, bir sonraki alarmı kurar, alım kayıtlarını tutar. */
public class Zamanlayici {
    static final String PREF = "ilac";
    static final String ACT_ALARM = "com.ilachatirlatici.app.ALARM";
    static final String ACT_TEKRAR = "com.ilachatirlatici.app.TEKRAR";
    static final String ACT_ICTIM = "com.ilachatirlatici.app.ICTIM";
    static final String ACT_ERTELE = "com.ilachatirlatici.app.ERTELE";
    static final int RC_ALARM = 1, RC_TEKRAR = 2;

    static SharedPreferences sp(Context c) { return c.getSharedPreferences(PREF, Context.MODE_PRIVATE); }

    static JSONObject veri(Context c) {
        try { return new JSONObject(sp(c).getString("veri", "{}")); } catch (Exception e) { return new JSONObject(); }
    }

    static void veriKaydet(Context c, String json) { sp(c).edit().putString("veri", json).apply(); }

    static JSONObject ayar(Context c) {
        JSONObject a = veri(c).optJSONObject("ayar");
        return a != null ? a : new JSONObject();
    }

    // ---------- Zaman hesapları ----------
    static String ymd(Calendar k) {
        return String.format(java.util.Locale.US, "%04d-%02d-%02d", k.get(Calendar.YEAR), k.get(Calendar.MONTH) + 1, k.get(Calendar.DAY_OF_MONTH));
    }

    /** O güne ait doz: güne göre farklı doz tanımlıysa o günün dozu, yoksa genel doz. */
    static String gunMiktar(JSONObject il, Calendar gun) {
        JSONObject gd = il.optJSONObject("gunDoz");
        if (gd != null && gd.length() > 0) return gd.optString(String.valueOf(gun.get(Calendar.DAY_OF_WEEK) - 1), "");
        return il.optString("miktar", "");
    }

    static boolean gunUygun(JSONObject ilac, Calendar gun) {
        if (!ilac.optBoolean("aktif", true)) return false;
        JSONObject gd = ilac.optJSONObject("gunDoz");
        if (gd != null && gd.length() > 0) {
            String m = gunMiktar(ilac, gun);
            if (m.isEmpty() || "yok".equals(m)) return false;
        }
        String g = ymd(gun);
        String bas = ilac.optString("bas", ""), bit = ilac.optString("bit", "");
        if (!bas.isEmpty() && g.compareTo(bas) < 0) return false;
        if (!bit.isEmpty() && g.compareTo(bit) > 0) return false;
        JSONArray gunler = ilac.optJSONArray("gunler");
        if (gunler == null || gunler.length() == 0) return true;
        int hg = gun.get(Calendar.DAY_OF_WEEK) - 1; // 0 = Pazar
        for (int i = 0; i < gunler.length(); i++) if (gunler.optInt(i, -1) == hg) return true;
        return false;
    }

    static long saatMillis(Calendar gun, String saat) {
        try {
            String[] p = saat.split(":");
            Calendar k = (Calendar) gun.clone();
            k.set(Calendar.HOUR_OF_DAY, Integer.parseInt(p[0]));
            k.set(Calendar.MINUTE, Integer.parseInt(p[1]));
            k.set(Calendar.SECOND, 0);
            k.set(Calendar.MILLISECOND, 0);
            return k.getTimeInMillis();
        } catch (Exception e) { return -1; }
    }

    /** Verilen andan sonraki ilk doz zamanı (yoksa -1). */
    static long sonrakiZaman(Context c, long sonra) {
        JSONArray ilaclar = veri(c).optJSONArray("ilaclar");
        if (ilaclar == null) return -1;
        long enKucuk = -1;
        Calendar gun = Calendar.getInstance();
        gun.setTimeInMillis(sonra);
        for (int d = 0; d < 400 && enKucuk < 0; d++) {
            for (int i = 0; i < ilaclar.length(); i++) {
                JSONObject il = ilaclar.optJSONObject(i);
                if (il == null || !gunUygun(il, gun)) continue;
                JSONArray saatler = il.optJSONArray("saatler");
                if (saatler == null) continue;
                for (int s = 0; s < saatler.length(); s++) {
                    long t = saatMillis(gun, saatler.optString(s));
                    if (t > sonra && (enKucuk < 0 || t < enKucuk)) enKucuk = t;
                }
            }
            gun.add(Calendar.DAY_OF_MONTH, 1);
        }
        return enKucuk;
    }

    /** Belirli bir dakikada alınacak ilaçlar. */
    static List<JSONObject> dozlar(Context c, long zaman) {
        List<JSONObject> out = new ArrayList<>();
        JSONArray ilaclar = veri(c).optJSONArray("ilaclar");
        if (ilaclar == null) return out;
        Calendar gun = Calendar.getInstance();
        gun.setTimeInMillis(zaman);
        for (int i = 0; i < ilaclar.length(); i++) {
            JSONObject il = ilaclar.optJSONObject(i);
            if (il == null || !gunUygun(il, gun)) continue;
            JSONArray saatler = il.optJSONArray("saatler");
            if (saatler == null) continue;
            for (int s = 0; s < saatler.length(); s++) {
                if (saatMillis(gun, saatler.optString(s)) == zaman) { out.add(il); break; }
            }
        }
        return out;
    }

    static String dozYazi(JSONObject il, Calendar gun) {
        StringBuilder b = new StringBuilder(il.optString("ad"));
        String m = gunMiktar(il, gun), birim = il.optString("birim", "");
        if (!m.isEmpty()) b.append(", ").append(m).append(" ").append(birim);
        String k = il.optString("kullanim", "");
        if (!k.isEmpty()) b.append(", ").append(k);
        String n = il.optString("not", "");
        if (!n.isEmpty()) b.append(". ").append(n);
        return b.toString().trim();
    }

    static Calendar takvim(long zaman) {
        Calendar k = Calendar.getInstance();
        k.setTimeInMillis(zaman);
        return k;
    }

    static final String[] SIRA = {"Birinci", "İkinci", "Üçüncü", "Dördüncü", "Beşinci", "Altıncı", "Yedinci", "Sekizinci", "Dokuzuncu", "Onuncu"};

    static String konusmaMetni(Context c, long zaman, boolean tekrar) {
        List<JSONObject> d = dozlar(c, zaman);
        Calendar gun = Calendar.getInstance();
        gun.setTimeInMillis(zaman);
        String isim = ayar(c).optString("isim", "").trim();
        StringBuilder b = new StringBuilder();
        if (!isim.isEmpty()) b.append(isim).append(". ");
        b.append(tekrar ? "Hatırlatma. İlacınızı henüz içmediniz. " : "İlaç saatiniz geldi. ");
        if (d.size() == 1) b.append(dozYazi(d.get(0), gun)).append(".");
        else {
            b.append(d.size()).append(" ilacınız var. ");
            for (int i = 0; i < d.size(); i++) b.append(i < SIRA.length ? SIRA[i] : (i + 1) + ".").append(": ").append(dozYazi(d.get(i), gun)).append(". ");
        }
        b.append(" İçtiyseniz, İçtim düğmesine basın.");
        return b.toString();
    }

    // ---------- Alarm kurma ----------
    static PendingIntent alarmPI(Context c, String action, int rc, long zaman, int sayac) {
        Intent i = new Intent(c, AlarmAlici.class).setAction(action).putExtra("zaman", zaman).putExtra("sayac", sayac);
        return PendingIntent.getBroadcast(c, rc, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static void kur(Context c, long ne, PendingIntent pi) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ne, pi);
                return;
            }
            Intent ac = new Intent(c, MainActivity.class);
            PendingIntent goster = PendingIntent.getActivity(c, 9, ac, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(ne, goster), pi);
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, ne, pi);
        }
    }

    static long sonrakiniKur(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent pi = alarmPI(c, ACT_ALARM, RC_ALARM, 0, 0);
        am.cancel(pi);
        long t = sonrakiZaman(c, System.currentTimeMillis() + 1000);
        if (t > 0) kur(c, t, alarmPI(c, ACT_ALARM, RC_ALARM, t, 0));
        sp(c).edit().putLong("sonraki", t).apply();
        return t;
    }

    static void tekrarKur(Context c, long zaman, int sayac, long ne) {
        kur(c, ne, alarmPI(c, ACT_TEKRAR, RC_TEKRAR, zaman, sayac));
        sp(c).edit().putLong("tekrarZaman", zaman).apply();
    }

    static void tekrarIptal(Context c, long zaman) {
        if (sp(c).getLong("tekrarZaman", -1) != zaman) return;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        am.cancel(alarmPI(c, ACT_TEKRAR, RC_TEKRAR, 0, 0));
        sp(c).edit().remove("tekrarZaman").apply();
    }

    // ---------- Kayıtlar ----------
    static synchronized JSONArray kayitlar(Context c) {
        try { return new JSONArray(sp(c).getString("kayitlar", "[]")); } catch (Exception e) { return new JSONArray(); }
    }

    static synchronized void kayitlariKaydet(Context c, JSONArray a) {
        JSONArray k = a;
        if (a.length() > 1500) {
            k = new JSONArray();
            for (int i = a.length() - 1500; i < a.length(); i++) k.put(a.opt(i));
        }
        sp(c).edit().putString("kayitlar", k.toString()).apply();
    }

    static synchronized void bekleyenEkle(Context c, long zaman) {
        JSONArray a = kayitlar(c);
        for (JSONObject il : dozlar(c, zaman)) {
            boolean var = false;
            for (int i = 0; i < a.length(); i++) {
                JSONObject k = a.optJSONObject(i);
                if (k != null && k.optLong("z") == zaman && il.optString("id").equals(k.optString("id"))) { var = true; break; }
            }
            if (var) continue;
            try {
                JSONObject k = new JSONObject();
                k.put("z", zaman).put("id", il.optString("id")).put("ad", il.optString("ad"))
                        .put("miktar", gunMiktar(il, takvim(zaman))).put("birim", il.optString("birim"))
                        .put("durum", "bekliyor").put("t", System.currentTimeMillis());
                a.put(k);
            } catch (Exception ignored) { }
        }
        kayitlariKaydet(c, a);
    }

    /** durum: icildi | atlandi | bekliyor. id boşsa o zamandaki tüm ilaçlar. */
    static synchronized void isaretle(Context c, long zaman, String id, String durum) {
        JSONArray a = kayitlar(c);
        boolean bulundu = false;
        for (int i = 0; i < a.length(); i++) {
            JSONObject k = a.optJSONObject(i);
            if (k == null || k.optLong("z") != zaman) continue;
            if (id != null && !id.isEmpty() && !id.equals(k.optString("id"))) continue;
            try { k.put("durum", durum).put("t", System.currentTimeMillis()); bulundu = true; } catch (Exception ignored) { }
        }
        if (!bulundu && id != null && !id.isEmpty()) {
            // Alarm çalmadan önce uygulamadan işaretlendi
            for (JSONObject il : dozlar(c, zaman)) {
                if (!id.equals(il.optString("id"))) continue;
                try {
                    a.put(new JSONObject().put("z", zaman).put("id", id).put("ad", il.optString("ad"))
                            .put("miktar", gunMiktar(il, takvim(zaman))).put("birim", il.optString("birim"))
                            .put("durum", durum).put("t", System.currentTimeMillis()));
                } catch (Exception ignored) { }
            }
        }
        kayitlariKaydet(c, a);
    }

    static synchronized void haberIsaretle(Context c, long zaman, String durum) {
        JSONArray a = kayitlar(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject k = a.optJSONObject(i);
            if (k != null && k.optLong("z") == zaman && "bekliyor".equals(k.optString("durum"))) {
                try { k.put("haber", durum); } catch (Exception ignored) { }
            }
        }
        kayitlariKaydet(c, a);
    }

    static synchronized boolean bekleyenVar(Context c, long zaman) {
        JSONArray a = kayitlar(c);
        for (int i = 0; i < a.length(); i++) {
            JSONObject k = a.optJSONObject(i);
            if (k != null && k.optLong("z") == zaman && "bekliyor".equals(k.optString("durum"))) return true;
        }
        return false;
    }
}
