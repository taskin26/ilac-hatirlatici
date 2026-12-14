package com.ilachatirlatici.app;

import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import java.util.Locale;

/** Bildirimi gösterir ve metni Türkçe sesli okur. */
public class KonusmaServisi extends Service implements TextToSpeech.OnInitListener {
    private TextToSpeech tts;
    private String metin;
    private long zaman;
    private int tekrar = 2;
    private float hiz = 0.9f;
    private final Handler h = new Handler(Looper.getMainLooper());

    static void baslat(Context c, long zaman, String metin) {
        Intent i = new Intent(c, KonusmaServisi.class).putExtra("zaman", zaman).putExtra("metin", metin);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) c.startForegroundService(i); else c.startService(i);
        } catch (Exception e) {
            // Arka planda servis başlatılamazsa en azından bildirimi göster
            Bildirim.goster(c, zaman, metin);
        }
    }

    static void durdur(Context c) { c.stopService(new Intent(c, KonusmaServisi.class)); }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent == null) { stopSelf(); return START_NOT_STICKY; }
        zaman = intent.getLongExtra("zaman", 0);
        metin = intent.getStringExtra("metin");
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q)
                startForeground(Bildirim.id(zaman), Bildirim.olustur(this, zaman, metin), ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
            else startForeground(Bildirim.id(zaman), Bildirim.olustur(this, zaman, metin));
        } catch (Exception e) {
            Bildirim.goster(this, zaman, metin);
        }
        org.json.JSONObject a = Zamanlayici.ayar(this);
        if (!a.optBoolean("sesli", true)) { bitir(); return START_NOT_STICKY; }
        tekrar = Math.max(1, Math.min(5, a.optInt("tekrarSes", 2)));
        hiz = (float) Math.max(0.5, Math.min(1.5, a.optDouble("hiz", 0.9)));
        if (tts != null) { tts.stop(); konus(); }
        else tts = new TextToSpeech(this, this);
        h.removeCallbacksAndMessages(null);
        h.postDelayed(this::bitir, 120000); // güvenlik: en fazla 2 dakika
        return START_NOT_STICKY;
    }

    @Override
    public void onInit(int status) {
        if (status != TextToSpeech.SUCCESS) { bitir(); return; }
        tts.setLanguage(new Locale("tr", "TR"));
        tts.setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build());
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String id) { }
            @Override public void onDone(String id) { if ("son".equals(id)) h.post(KonusmaServisi.this::bitir); }
            @Override public void onError(String id) { h.post(KonusmaServisi.this::bitir); }
        });
        konus();
    }

    private void konus() {
        tts.setSpeechRate(hiz);
        Bundle p = new Bundle();
        p.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, android.media.AudioManager.STREAM_ALARM);
        tts.playSilentUtterance(1200, TextToSpeech.QUEUE_FLUSH, "bas");
        for (int i = 0; i < tekrar; i++) {
            tts.speak(metin, TextToSpeech.QUEUE_ADD, p, i == tekrar - 1 ? "son" : "m" + i);
            if (i < tekrar - 1) tts.playSilentUtterance(2500, TextToSpeech.QUEUE_ADD, "ara" + i);
        }
    }

    private void bitir() {
        h.removeCallbacksAndMessages(null);
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) stopForeground(zaman > 0 ? STOP_FOREGROUND_DETACH : STOP_FOREGROUND_REMOVE);
            else stopForeground(zaman <= 0);
        } catch (Exception ignored) { }
        stopSelf();
    }

    @Override
    public void onDestroy() {
        h.removeCallbacksAndMessages(null);
        if (tts != null) { tts.stop(); tts.shutdown(); tts = null; }
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
