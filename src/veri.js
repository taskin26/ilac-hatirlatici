import { Capacitor, registerPlugin } from '@capacitor/core';

export const native = Capacitor.isNativePlatform();

// ---------- Yardımcılar ----------
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const pad = n => String(n).padStart(2, '0');
export const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
export const bugun = () => ymd(new Date());
export const tarihEkle = (s, n) => { const d = new Date(s + 'T12:00'); d.setDate(d.getDate() + n); return ymd(d); };
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export const GK = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
export const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
export const tarihYaz = s => { const d = new Date(s + 'T12:00'); return d.getDate() + ' ' + AYLAR[d.getMonth()] + ' ' + GUNLER[d.getDay()]; };
export const saatYaz = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
export const BIRIMLER = ['tablet', 'kapsül', 'ml', 'damla', 'ölçek', 'puf', 'iğne', 'şase', 'adet', 'yama'];
export const KULLANIM = ['Tok karnına', 'Aç karnına', 'Yemekle birlikte', 'Yatmadan önce', 'Fark etmez'];
export const RENKLER = ['#e0453a', '#f08c1a', '#e8c41a', '#2e9e4f', '#2f7ae0', '#8a4fd6', '#d94f9e', '#7a7a7a'];
export const miktarSayi = m => { const s = String(m || '').replace(',', '.').trim(); if (/^\d+\/\d+$/.test(s)) { const [a, b] = s.split('/'); return +a / +b; } const n = parseFloat(s); return isNaN(n) ? 1 : n; };
export const yeniId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

// ---------- Kalıcı veri ----------
const ANAHTAR = 'ilac.v1';
export const VARSAYILAN_AYAR = { sesli: true, tekrarSes: 2, hiz: 0.9, aralik: 10, maks: 3, isim: '' };

export const D = { ilaclar: [], ayar: { ...VARSAYILAN_AYAR }, sayilan: {}, kurulum: false };

export function yukle() {
  try {
    const v = JSON.parse(localStorage.getItem(ANAHTAR) || 'null');
    if (v) { D.ilaclar = v.ilaclar || []; D.ayar = { ...VARSAYILAN_AYAR, ...(v.ayar || {}) }; D.sayilan = v.sayilan || {}; D.kurulum = !!v.kurulum; }
  } catch { }
}
export function kaydet() {
  try { localStorage.setItem(ANAHTAR, JSON.stringify(D)); } catch { }
}

// ---------- Android köprüsü ----------
const sahte = (() => {
  // Tarayıcıda deneme için: alarm kurmaz, kayıtları bellekte tutar
  let kayit = [];
  return {
    async planla({ veri }) { return { sonraki: sonrakiDoz(JSON.parse(veri).ilaclar)?.z ?? -1 }; },
    async kayitlar() { return { json: JSON.stringify(kayit), sonraki: -1 }; },
    async isaretle({ zaman, id, durum }) {
      const k = kayit.find(x => x.z === zaman && x.id === id);
      const il = D.ilaclar.find(i => i.id === id);
      if (k) Object.assign(k, { durum, t: Date.now() }); else if (il) kayit.push({ z: zaman, id, ad: il.ad, miktar: il.miktar, birim: il.birim, durum, t: Date.now() });
    },
    async susun() { },
    async sesDene({ metin }) { try { const u = new SpeechSynthesisUtterance(metin); u.lang = 'tr-TR'; speechSynthesis.speak(u); } catch { } },
    async izinDurumu() { return { bildirim: true, tamAlarm: true, tamEkran: true, pil: true, uretici: 'tarayici' }; },
    async sesKontrol() { return { durum: 'hazir' }; },
    async bildirimIzniIste() { return { izin: true }; },
    async ayarAc() { },
    async acilisAlarmi() { return { zaman: 0 }; }
  };
})();
export const Ilac = native ? registerPlugin('Ilac') : sahte;

export async function senkronla() {
  const veri = JSON.stringify({ ayar: D.ayar, ilaclar: D.ilaclar });
  try { return await Ilac.planla({ veri }); } catch { return { sonraki: -1 }; }
}

export async function kayitlariAl() {
  try { const r = await Ilac.kayitlar(); return JSON.parse(r.json || '[]'); } catch { return []; }
}

// İçilen dozları stoktan düş (her kayıt bir kez)
export function stokGuncelle(kayitlar) {
  let degisti = false;
  for (const k of kayitlar) {
    if (k.durum !== 'icildi') continue;
    const anahtar = k.z + '|' + k.id;
    if (D.sayilan[anahtar]) continue;
    D.sayilan[anahtar] = 1; degisti = true;
    const il = D.ilaclar.find(i => i.id === k.id);
    if (il && il.stok !== '' && il.stok != null && !isNaN(+il.stok)) il.stok = Math.max(0, Math.round((+il.stok - miktarSayi(il.miktar)) * 100) / 100);
  }
  // Eski sayaçları temizle (60 günden eski)
  const sinir = Date.now() - 60 * 864e5;
  for (const a of Object.keys(D.sayilan)) if (+a.split('|')[0] < sinir) delete D.sayilan[a];
  if (degisti) kaydet();
  return degisti;
}

// ---------- Doz hesapları (Android tarafıyla aynı mantık) ----------
export function gunUygun(il, tarih) {
  if (il.aktif === false) return false;
  if (il.bas && tarih < il.bas) return false;
  if (il.bit && tarih > il.bit) return false;
  if (!il.gunler || !il.gunler.length) return true;
  return il.gunler.includes(new Date(tarih + 'T12:00').getDay());
}
export const saatMs = (tarih, saat) => new Date(tarih + 'T' + saat + ':00').getTime();

export function gununDozlari(tarih, ilaclar = D.ilaclar) {
  const out = [];
  for (const il of ilaclar) {
    if (!gunUygun(il, tarih)) continue;
    for (const s of il.saatler || []) out.push({ z: saatMs(tarih, s), saat: s, il });
  }
  return out.sort((a, b) => a.z - b.z || a.il.ad.localeCompare(b.il.ad, 'tr'));
}

export function sonrakiDoz(ilaclar = D.ilaclar) {
  const simdi = Date.now();
  for (let i = 0; i < 400; i++) {
    const t = tarihEkle(bugun(), i);
    const d = gununDozlari(t, ilaclar).filter(x => x.z > simdi);
    if (d.length) { const z = d[0].z; return { z, dozlar: d.filter(x => x.z === z) }; }
  }
  return null;
}

export const dozYazi = il => [il.miktar && `${il.miktar} ${il.birim || ''}`.trim(), il.kullanim && il.kullanim !== 'Fark etmez' ? il.kullanim.toLocaleLowerCase('tr') : ''].filter(Boolean).join(', ');

export function kalanGun(il) {
  if (il.stok === '' || il.stok == null || isNaN(+il.stok)) return null;
  const gunluk = (il.saatler || []).length * miktarSayi(il.miktar) * ((il.gunler && il.gunler.length) ? il.gunler.length / 7 : 1);
  return gunluk > 0 ? Math.floor(+il.stok / gunluk) : null;
}

export function sureYaz(ms) {
  const dk = Math.max(0, Math.round(ms / 60000));
  if (dk < 1) return 'şimdi';
  if (dk < 60) return dk + ' dakika sonra';
  const s = Math.floor(dk / 60), d = dk % 60;
  if (s < 24) return s + ' saat' + (d ? ' ' + d + ' dk' : '') + ' sonra';
  const g = Math.floor(s / 24);
  return g + ' gün sonra';
}
