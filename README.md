# İlaç Hatırlatıcı

İlaç saati gelince ilacın adını, dozunu ve nasıl alınacağını **sesli olarak söyleyen** Android uygulaması. İnternet ve hesap gerektirmez, tüm bilgiler telefonda kalır.

**İndir:** [Releases](../../releases/latest) → `IlacHatirlatici.apk`

## Özellikler
- İlaç adı, doz, birim, kullanım şekli (tok/aç karnına…), saatler, günler, kullanım süresi
- Saati gelince telefon kilitli ya da uygulama kapalı olsa da alarm çalar ve Türkçe sesli okur
- Bildirimde **✓ İçtim** ve **10 dk sonra** düğmeleri
- İçilmezse belirlenen aralıklarla tekrar hatırlatır
- Kutuda kalan ilacı sayar, bitmeden uyarır
- Geçmiş ve son 7 günün düzenlilik oranı
- Telefon yeniden başlasa da hatırlatmalar kaldığı yerden devam eder

## İlk kurulum
1. APK'yı indirip kurun ("bilinmeyen kaynaklar" izni isteyebilir).
2. İlk ilacı ekleyince uygulama gerekli izinleri ister: bildirim, tam saatinde alarm, pil kısıtlamasının kaldırılması.
3. **Ayarlar** sekmesindeki "Telefon ayarları" listesinde tüm satırların ✅ olduğundan emin olun.
4. Xiaomi, Huawei, Oppo, Vivo gibi telefonlarda ayrıca "Otomatik başlatma" iznini açın. Uygulama telefonunuza özel yolu Ayarlar'da gösterir.

> Bu uygulama yalnızca hatırlatıcıdır, tıbbi tavsiye vermez. İlaçlarınızı doktorunuzun ve eczacınızın söylediği şekilde kullanın.

## Geliştirici notları
- Arayüz: Vite + saf JavaScript (`src/`). Alarm ve sesli okuma: `android/app/src/main/java/com/ilachatirlatici/app/`
- Her `main` gönderiminde GitHub Actions APK'yı derler. İmzalı sürüm için depo gizli değeri `KEYSTORE_PASSWORD` gerekir (anahtar: `keystore/ilac-hatirlatici.jks`, takma ad `ilac`).
