package com.ilachatirlatici.app;

import android.Manifest;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;

import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.Locale;

@CapacitorPlugin(name = "Ilac", permissions = {
        @Permission(alias = "bildirim", strings = {Manifest.permission.POST_NOTIFICATIONS}),
        @Permission(alias = "sms", strings = {Manifest.permission.SEND_SMS})
})
public class IlacPlugin extends Plugin {
    private TextToSpeech kontrolTts;

    private Context ctx() { return getContext(); }

    /** JS tüm planı (ayar + ilaçlar) JSON metni olarak gönderir. */
    @PluginMethod
    public void planla(PluginCall call) {
        String veri = call.getString("veri");
        if (veri == null) { call.reject("veri yok"); return; }
        Zamanlayici.veriKaydet(ctx(), veri);
        long t = Zamanlayici.sonrakiniKur(ctx());
        JSObject r = new JSObject();
        r.put("sonraki", t);
        call.resolve(r);
    }

    @PluginMethod
    public void kayitlar(PluginCall call) {
        JSObject r = new JSObject();
        r.put("json", Zamanlayici.kayitlar(ctx()).toString());
        r.put("sonraki", Zamanlayici.sp(ctx()).getLong("sonraki", -1));
        call.resolve(r);
    }

    @PluginMethod
    public void isaretle(PluginCall call) {
        Long zaman = call.getLong("zaman");
        String id = call.getString("id", "");
        String durum = call.getString("durum", "icildi");
        if (zaman == null) { call.reject("zaman yok"); return; }
        Zamanlayici.isaretle(ctx(), zaman, id, durum);
        if (!Zamanlayici.bekleyenVar(ctx(), zaman)) {
            Zamanlayici.tekrarIptal(ctx(), zaman);
            KonusmaServisi.durdur(ctx());
            Bildirim.kaldir(ctx(), zaman);
        }
        call.resolve();
    }

    @PluginMethod
    public void susun(PluginCall call) {
        KonusmaServisi.durdur(ctx());
        call.resolve();
    }

    @PluginMethod
    public void sesDene(PluginCall call) {
        String metin = call.getString("metin", "Merhaba. Bu bir ses denemesidir.");
        KonusmaServisi.baslat(ctx(), 0, metin);
        call.resolve();
    }

    @PluginMethod
    public void izinDurumu(PluginCall call) {
        Context c = ctx();
        JSObject r = new JSObject();
        r.put("bildirim", NotificationManagerCompat.from(c).areNotificationsEnabled());
        boolean tamAlarm = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S)
            tamAlarm = ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).canScheduleExactAlarms();
        r.put("tamAlarm", tamAlarm);
        boolean tamEkran = true;
        if (Build.VERSION.SDK_INT >= 34)
            tamEkran = ((NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE)).canUseFullScreenIntent();
        r.put("tamEkran", tamEkran);
        PowerManager pm = (PowerManager) c.getSystemService(Context.POWER_SERVICE);
        r.put("pil", pm.isIgnoringBatteryOptimizations(c.getPackageName()));
        r.put("uretici", Build.MANUFACTURER);
        r.put("sms", YakinHaber.izinVar(c));
        call.resolve(r);
    }

    @PluginMethod
    public void sesKontrol(PluginCall call) {
        if (kontrolTts != null) { kontrolTts.shutdown(); kontrolTts = null; }
        final TextToSpeech[] ref = new TextToSpeech[1];
        ref[0] = new TextToSpeech(ctx(), status -> {
            JSObject r = new JSObject();
            if (status != TextToSpeech.SUCCESS) { r.put("durum", "motor_yok"); }
            else {
                int s = ref[0].isLanguageAvailable(new Locale("tr", "TR"));
                r.put("durum", s >= TextToSpeech.LANG_AVAILABLE ? "hazir" : (s == TextToSpeech.LANG_MISSING_DATA ? "veri_eksik" : "turkce_yok"));
            }
            call.resolve(r);
            ref[0].shutdown();
        });
        kontrolTts = ref[0];
    }

    @PluginMethod
    public void bildirimIzniIste(PluginCall call) {
        if (Build.VERSION.SDK_INT < 33 || getPermissionState("bildirim") == PermissionState.GRANTED) {
            JSObject r = new JSObject(); r.put("izin", NotificationManagerCompat.from(ctx()).areNotificationsEnabled()); call.resolve(r); return;
        }
        requestPermissionForAlias("bildirim", call, "bildirimSonuc");
    }

    @PermissionCallback
    private void bildirimSonuc(PluginCall call) {
        JSObject r = new JSObject();
        r.put("izin", getPermissionState("bildirim") == PermissionState.GRANTED);
        call.resolve(r);
    }

    @PluginMethod
    public void smsIzniIste(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) { JSObject r = new JSObject(); r.put("izin", true); call.resolve(r); return; }
        requestPermissionForAlias("sms", call, "smsSonuc");
    }

    @PermissionCallback
    private void smsSonuc(PluginCall call) {
        JSObject r = new JSObject();
        r.put("izin", getPermissionState("sms") == PermissionState.GRANTED);
        call.resolve(r);
    }

    /** Ayarlardaki "Deneme SMS'i gönder" düğmesi */
    @PluginMethod
    public void smsDene(PluginCall call) {
        String tel = call.getString("tel", "").replaceAll("[^0-9+]", "");
        String metin = call.getString("metin", "");
        if (tel.length() < 10) { call.reject("Telefon numarası hatalı"); return; }
        String h = YakinHaber.gonder(ctx(), tel, metin);
        if (h != null) { call.reject(h); return; }
        call.resolve();
    }

    @PluginMethod
    public void ayarAc(PluginCall call) {
        String tur = call.getString("tur", "uygulama");
        Context c = ctx();
        Uri paket = Uri.parse("package:" + c.getPackageName());
        Intent i;
        try {
            switch (tur) {
                case "tamAlarm":
                    i = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, paket) : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, paket);
                    break;
                case "tamEkran":
                    i = Build.VERSION.SDK_INT >= 34 ? new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT, paket) : new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, paket);
                    break;
                case "pil":
                    i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, paket);
                    break;
                case "bildirim":
                    i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, c.getPackageName());
                    break;
                case "ses":
                    i = new Intent(TextToSpeech.Engine.ACTION_INSTALL_TTS_DATA);
                    break;
                default:
                    i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, paket);
            }
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            c.startActivity(i);
            call.resolve();
        } catch (Exception e) {
            try {
                c.startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, paket).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                call.resolve();
            } catch (Exception e2) { call.reject("Ayar açılamadı"); }
        }
    }

    /** Uygulama bir alarmdan açıldıysa o zamanı döndürür (bir kez). */
    @PluginMethod
    public void acilisAlarmi(PluginCall call) {
        JSObject r = new JSObject();
        r.put("zaman", MainActivity.sonAlarm);
        MainActivity.sonAlarm = 0;
        call.resolve(r);
    }
}
