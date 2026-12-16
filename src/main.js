import '@fontsource/inter/400.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/archivo/800.css';
import './style.css';
import { App } from '@capacitor/app';
import {
  native, $, $$, esc, bugun, tarihEkle, tarihYaz, saatYaz, GUNLER, GK, BIRIMLER, KULLANIM, RENKLER, yeniId,
  D, yukle, kaydet, dozNormal, gunDozluMu, Ilac, senkronla, kayitlariAl, stokGuncelle, gununDozlari, sonrakiDoz, dozYazi, kalanGun, sureYaz, miktarSayi
} from './veri.js';

const IKON = {
  bugun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  ilac: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="8.5" width="18" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="M9.5 9.5l5 5"/></svg>',
  gecmis: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  ayar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/></svg>'
};

let sekme = 'bugun', K = [], izin = null, sesDurum = 'hazir';

const HAZIR_DOZ = ['çeyrek', 'yarım', 'üç çeyrek', '1', 'bir buçuk', '2'];
/* ---------- Ortak ---------- */
const basaKaydir = () => { const k = document.getElementById('kaydir'); if (k) k.scrollTop = 0; };
function toast(m) {
  let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.textContent = m; el.className = 'goster'; clearTimeout(el._t); el._t = setTimeout(() => el.className = '', 2800);
}
const acikModallar = [];
function modal(baslik, html) {
  const a = document.createElement('div'); a.className = 'modal-arka';
  a.innerHTML = `<div class="modal" role="dialog" aria-modal="true" aria-label="${esc(baslik)}"><div class="modal-bas"><h2>${esc(baslik)}</h2><button class="kapat" data-kapat aria-label="Kapat">✕</button></div><div>${html}</div></div>`;
  const kapat = () => { a.remove(); const i = acikModallar.indexOf(kapat); if (i >= 0) acikModallar.splice(i, 1); };
  a.addEventListener('click', e => { if (e.target === a || e.target.closest('[data-kapat]')) kapat(); });
  document.body.append(a); acikModallar.push(kapat);
  return { el: a, kapat };
}
function onay(mesaj, evet = 'Evet') {
  return new Promise(r => {
    const m = modal('Emin misiniz?', `<p>${esc(mesaj)}</p><div class="sira" style="justify-content:flex-end;margin-top:16px"><button class="btn ikincil" data-h>Vazgeç</button><button class="btn tehlike" data-e>${esc(evet)}</button></div>`);
    $('[data-h]', m.el).onclick = () => { m.kapat(); r(false); };
    $('[data-e]', m.el).onclick = () => { m.kapat(); r(true); };
  });
}

/* ---------- Veri yenileme ---------- */
async function yenile() {
  K = await kayitlariAl();
  if (stokGuncelle(K)) await senkronla();
  try { izin = await Ilac.izinDurumu(); } catch { izin = null; }
  ciz();
}
const kayitBul = (z, id) => K.find(k => k.z === z && k.id === id);
function dozDurumu(d) {
  const k = kayitBul(d.z, d.il.id);
  if (k && k.durum !== 'bekliyor') return k.durum;
  const simdi = Date.now();
  if (d.z > simdi) return 'gelecek';
  if (simdi - d.z > 3 * 3600e3) return 'kacti';
  return 'simdi';
}
async function isaretle(z, id, durum) {
  try { await Ilac.isaretle({ zaman: z, id, durum }); } catch { }
  await yenile();
}

/* ---------- İskelet ---------- */
function iskelet() {
  document.getElementById('app').innerHTML = `
  <header><div class="w"><div><h1 id="baslik">Bugün</h1><p id="alt"></p></div></div></header>
  <main id="kaydir"><div class="w" id="ic"></div></main>
  <nav class="alt">
    <button data-s="bugun">${IKON.bugun}Bugün</button>
    <button data-s="ilaclar">${IKON.ilac}İlaçlarım</button>
    <button data-s="gecmis">${IKON.gecmis}Geçmiş</button>
    <button data-s="ayarlar">${IKON.ayar}Ayarlar</button>
  </nav>`;
  $('nav.alt').onclick = e => { const b = e.target.closest('[data-s]'); if (b) { sekme = b.dataset.s; ciz(); basaKaydir(); } };
  $('#ic').onclick = icTik;
}

function ciz() {
  $$('nav.alt [data-s]').forEach(b => b.toggleAttribute('aria-current', b.dataset.s === sekme));
  const basliklar = { bugun: 'Bugün', ilaclar: 'İlaçlarım', gecmis: 'Geçmiş', ayarlar: 'Ayarlar' };
  $('#baslik').textContent = basliklar[sekme];
  $('#alt').textContent = sekme === 'bugun' ? tarihYaz(bugun()) : '';
  ({ bugun: bugunCiz, ilaclar: ilaclarCiz, gecmis: gecmisCiz, ayarlar: ayarlarCiz })[sekme]();
}

function izinEksik() {
  if (!izin || !native) return [];
  const e = [];
  if (!izin.bildirim) e.push('bildirim');
  if (!izin.tamAlarm) e.push('tamAlarm');
  if (!izin.pil) e.push('pil');
  if (sesDurum !== 'hazir') e.push('ses');
  return e;
}

/* ---------- Bugün ---------- */
function bugunCiz() {
  const dozlar = gununDozlari(bugun());
  // Dünden kalan ve 3 saati geçmemiş dozlar da "şimdi" listesine girsin
  const dun = gununDozlari(tarihEkle(bugun(), -1)).filter(d => Date.now() - d.z < 3 * 3600e3);
  const simdi = [...dun, ...dozlar].filter(d => dozDurumu(d) === 'simdi');
  const sonraki = sonrakiDoz();
  const eksik = izinEksik();
  let html = '';
  if (!D.ilaclar.length) {
    html += `<div class="kart sonraki"><h2 style="font-size:24px">Hoş geldiniz</h2><p>İlaçlarınızı ekleyin; saati gelince telefonunuz sesli olarak hatırlatsın.</p><button class="btn tam" data-e="ekle">+ İlk ilacı ekle</button></div>`;
  }
  if (eksik.length) html += `<div class="kart uyari-kart" style="margin-bottom:14px"><b>⚠ Hatırlatmalar kaçabilir</b><p class="kucukyazi" style="margin:6px 0 10px">Telefonunuzun bazı ayarları eksik. Düzeltmek bir dakika sürer.</p><button class="btn kucuk" data-e="izinler">Ayarları düzelt</button></div>`;
  if (simdi.length) {
    const z = simdi[0].z;
    html += `<div class="kart simdi"><h2>Şimdi içilecek</h2><p style="margin:0">${saatYaz(z)} ilaçları</p>
      ${simdi.map(d => `<div class="doz"><div><b style="font-size:20px"><span class="hap" style="background:${esc(d.il.renk)}"></span>${esc(d.il.ad)}</b><br>${esc(dozYazi(d.il, d.tarih))}${d.il.not ? '<br><small>' + esc(d.il.not) + '</small>' : ''}</div><button class="btn kucuk" data-ic="${d.z}|${esc(d.il.id)}">İçtim</button></div>`).join('')}
      ${simdi.length > 1 ? `<button class="btn tam" style="margin-top:12px" data-hepsi="${simdi.map(d => d.z + '|' + d.il.id).join(',')}">✓ Hepsini içtim</button>` : ''}
    </div>`;
  }
  if (sonraki) {
    const kalan = sonraki.z - Date.now();
    html += `<div class="kart sonraki" style="margin-top:14px"><p style="margin:0 0 6px;font-weight:700">Sıradaki ilaç · ${esc(sureYaz(kalan))}</p>
      <div style="display:flex;gap:16px;align-items:center"><div class="saat">${saatYaz(sonraki.z)}</div>
      <div>${sonraki.dozlar.map(d => `<div><span class="hap" style="background:${esc(d.il.renk)}"></span><b>${esc(d.il.ad)}</b> <span class="mut">${esc(dozYazi(d.il, d.tarih))}</span></div>`).join('')}</div></div>
      ${new Date(sonraki.z).toDateString() !== new Date().toDateString() ? `<p class="mut kucukyazi" style="margin:8px 0 0">${esc(tarihYaz(ymdYerel(sonraki.z)))}</p>` : ''}</div>`;
  }
  if (dozlar.length) {
    html += `<h2 class="bas">Bugünün ilaçları</h2><div class="kart">${dozlar.map(d => {
      const du = dozDurumu(d), k = kayitBul(d.z, d.il.id);
      const etiket = { icildi: `<span class="etiket icildi">✓ İçildi${k?.t ? ' ' + saatYaz(k.t) : ''}</span>`, atlandi: '<span class="etiket atlandi">Atlandı</span>', kacti: '<span class="etiket kacti">Kaçırıldı</span>', simdi: '<span class="etiket kacti">Saati geldi</span>', gelecek: '' }[du];
      const btn = du === 'gelecek' || du === 'simdi' || du === 'kacti' ? `<button class="btn kucuk ${du === 'gelecek' ? 'ikincil' : ''}" data-ic="${d.z}|${esc(d.il.id)}">İçtim</button>` : `<button class="btn kucuk ikincil" data-geri="${d.z}|${esc(d.il.id)}" aria-label="Geri al">↺</button>`;
      return `<div class="doz-satir"><div class="s">${esc(d.saat)}</div><div class="bu"><b><span class="hap" style="background:${esc(d.il.renk)}"></span>${esc(d.il.ad)}</b><span class="mut kucukyazi">${esc(dozYazi(d.il, d.tarih))}</span><div style="margin-top:4px">${etiket}</div></div>${btn}</div>`;
    }).join('')}</div>`;
  } else if (D.ilaclar.length) html += `<div class="kart" style="margin-top:14px"><p style="margin:0">Bugün için planlanmış ilaç yok.</p></div>`;
  const azalan = D.ilaclar.filter(il => il.aktif !== false && kalanGun(il) !== null && kalanGun(il) <= (+il.stokUyari || 5));
  if (azalan.length) html += `<h2 class="bas">Bitmek üzere</h2><div class="kart">${azalan.map(il => `<p style="margin:6px 0"><span class="hap" style="background:${esc(il.renk)}"></span><b>${esc(il.ad)}</b> <span class="stok-az">~${kalanGun(il)} gün kaldı</span></p>`).join('')}<p class="mut kucukyazi" style="margin:8px 0 0">Reçete ve eczane için zamanında hazırlık yapın.</p></div>`;
  $('#ic').innerHTML = html;
}
const ymdYerel = ms => { const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

/* ---------- İlaçlar ---------- */
function gunlerYazi(il) {
  if (gunDozluMu(il)) return [1, 2, 3, 4, 5, 6, 0].map(g => GK[g] + ' ' + (il.gunDoz[g] && il.gunDoz[g] !== 'yok' ? il.gunDoz[g] : '—')).join(' · ');
  if (!il.gunler || !il.gunler.length || il.gunler.length === 7) return 'Her gün';
  return il.gunler.slice().sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)).map(g => GK[g]).join(', ');
}
function ilaclarCiz() {
  const L = D.ilaclar;
  $('#ic').innerHTML = `<button class="btn tam" data-e="ekle">+ İlaç ekle</button>
    ${L.length ? L.map(il => {
      const kg = kalanGun(il);
      return `<div class="kart" style="margin-top:14px;${il.aktif === false ? 'opacity:.55' : ''}"><button class="ilac" data-duzenle="${esc(il.id)}"><span class="hap" style="background:${esc(il.renk)}"></span><div style="flex:1"><h3>${esc(il.ad)}${il.aktif === false ? ' <span class="etiket atlandi">Duraklatıldı</span>' : ''}</h3>
        <p>${esc(dozYazi(il)) || '—'}</p><p><b style="color:var(--ink)">${esc((il.saatler || []).join(' · '))}</b> · ${esc(gunlerYazi(il))}</p>
        ${il.bit ? `<p>Bitiş: ${esc(tarihYaz(il.bit))}</p>` : ''}
        ${kg !== null ? `<p class="${kg <= (+il.stokUyari || 5) ? 'stok-az' : ''}">Kalan: ${esc(il.stok)} ${esc(il.birim)} · yaklaşık ${kg} gün</p>` : ''}</div></button></div>`;
    }).join('') : '<p class="mut" style="text-align:center;margin-top:30px">Henüz ilaç eklenmedi.</p>'}
    <p class="alt-bilgi">Bu uygulama yalnızca hatırlatıcıdır. İlaçlarınızı doktorunuzun ve eczacınızın söylediği şekilde kullanın.</p>`;
}

function ilacFormu(id) {
  const eski = D.ilaclar.find(i => i.id === id);
  const il = eski ? JSON.parse(JSON.stringify(eski)) : { id: yeniId(), ad: '', miktar: '1', birim: 'tablet', kullanim: 'Tok karnına', not: '', saatler: ['09:00'], gunler: [], bas: bugun(), bit: '', stok: '', stokUyari: 5, renk: RENKLER[D.ilaclar.length % RENKLER.length], aktif: true };
  const sureGun = il.bit ? Math.round((new Date(il.bit + 'T12:00') - new Date(il.bas + 'T12:00')) / 864e5) + 1 : '';
  const m = modal(eski ? 'İlacı düzenle' : 'Yeni ilaç', `<form class="form" id="f" novalidate>
    <label>İlacın adı<input id="ad" value="${esc(il.ad)}" placeholder="Örn. Coraspin 100 mg" autocomplete="off"></label>
    <div class="iki"><label id="dozAlan">Doz<input id="miktar" value="${esc(il.miktar)}" placeholder="1, yarım, çeyrek" autocomplete="off"></label>
      <label>Birim<select id="birim">${BIRIMLER.map(b => `<option ${b === il.birim ? 'selected' : ''}>${b}</option>`).join('')}</select></label></div>
    <div class="cipler" id="dozHazir">${HAZIR_DOZ.map(d => `<button type="button" class="cip" data-doz="${esc(d)}">${esc(d)}</button>`).join('')}</div>
    <div class="grup"><span>Nasıl alınacak?</span><div class="cipler" id="kul">${KULLANIM.map(k => `<button type="button" class="cip" data-k="${esc(k)}" aria-pressed="${il.kullanim === k}">${esc(k)}</button>`).join('')}</div></div>
    <label>Ek not (isteğe bağlı)<input id="not" value="${esc(il.not)}" placeholder="Örn. bol su ile için" maxlength="80"></label>
    <div class="grup"><span>Günde kaç kez?</span><div class="cipler" id="sik">${[1, 2, 3, 4].map(n => `<button type="button" class="cip" data-n="${n}" aria-pressed="${il.saatler.length === n}">${n} kez</button>`).join('')}</div></div>
    <div class="grup"><span>Saatler</span><div class="saatler" id="saatler"></div><button type="button" class="btn ikincil kucuk" id="saatEkle" style="justify-self:start">+ Saat ekle</button></div>
    <div class="grup"><span>Hangi günler?</span>
      <label style="display:flex;align-items:center;gap:12px;font-weight:600"><input type="checkbox" id="gunDozAc" style="width:28px;height:28px;min-height:0" ${gunDozluMu(il) ? 'checked' : ''}>Günlere göre doz farklı (örn. bazı günler yarım, bazı günler çeyrek)</label>
      <div id="gunDozTablo" class="kart" style="padding:10px 14px" ${gunDozluMu(il) ? '' : 'hidden'}></div>
      <div class="cipler" id="gunsec" ${gunDozluMu(il) ? 'hidden' : ''}><button type="button" class="cip" data-her aria-pressed="${!il.gunler.length}">Her gün</button>${[1, 2, 3, 4, 5, 6, 0].map(g => `<button type="button" class="cip" data-g="${g}" aria-pressed="${il.gunler.includes(g)}">${GK[g]}</button>`).join('')}</div></div>
    <div class="iki"><label>Başlangıç<input id="bas" type="date" value="${esc(il.bas)}"></label>
      <label>Kaç gün kullanılacak?<input id="sure" inputmode="numeric" value="${esc(sureGun)}" placeholder="Süresiz"></label></div>
    <div class="iki"><label>Elinizdeki adet<input id="stok" inputmode="decimal" value="${esc(il.stok)}" placeholder="İsteğe bağlı"></label>
      <label>Kaç gün kala uyar?<input id="stokUyari" inputmode="numeric" value="${esc(il.stokUyari)}"></label></div>
    <div class="grup"><span>Renk (ilacı tanımak için)</span><div class="cipler" id="renk">${RENKLER.map(r => `<button type="button" class="renk" style="background:${r}" data-r="${r}" aria-pressed="${il.renk === r}" aria-label="Renk"></button>`).join('')}</div></div>
    ${eski ? `<label style="display:flex;align-items:center;gap:12px"><input type="checkbox" id="aktif" style="width:28px;height:28px;min-height:0" ${il.aktif !== false ? 'checked' : ''}>Hatırlatma açık</label>` : ''}
    <p class="hata" id="hata"></p>
    <button class="btn tam">Kaydet</button>
    ${eski ? '<button type="button" class="btn tehlike tam" id="sil">İlacı sil</button>' : ''}
  </form>`);
  const el = m.el;
  const saatCiz = () => {
    $('#saatler', el).innerHTML = il.saatler.map((s, i) => `<div class="saat-sat"><input type="time" value="${esc(s)}" data-i="${i}" aria-label="${i + 1}. saat">${il.saatler.length > 1 ? `<button type="button" class="btn ikincil kucuk" data-sil="${i}" aria-label="Saati sil">✕</button>` : ''}</div>`).join('');
    $$('#sik .cip', el).forEach(b => b.setAttribute('aria-pressed', il.saatler.length === +b.dataset.n));
  };
  saatCiz();
  const gunDozCiz = () => {
    $('#gunDozTablo', el).innerHTML = [1, 2, 3, 4, 5, 6, 0].map(g => {
      const v = il.gunDoz?.[g] || 'yok';
      const ops = [['yok', 'İçmeyecek'], ...HAZIR_DOZ.map(d => [d, d])];
      if (!ops.some(o => o[0] === v)) ops.push([v, v]);
      return `<div class="izin" style="padding:8px 0"><b style="width:110px;flex:none">${GUNLER[g]}</b><select data-gd="${g}" aria-label="${GUNLER[g]} dozu">${ops.map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
    }).join('');
  };
  if (gunDozluMu(il)) gunDozCiz();
  $('#dozAlan', el).hidden = gunDozluMu(il); $('#dozHazir', el).hidden = gunDozluMu(il);
  $('#gunDozAc', el).onchange = e => {
    const ac = e.target.checked;
    if (ac) { const m = dozNormal($('#miktar', el).value) || '1'; il.gunDoz = {}; for (let g = 0; g < 7; g++) il.gunDoz[g] = (!il.gunler.length || il.gunler.includes(g)) ? m : 'yok'; gunDozCiz(); }
    else il.gunDoz = {};
    $('#gunDozTablo', el).hidden = !ac; $('#gunsec', el).hidden = ac; $('#dozAlan', el).hidden = ac; $('#dozHazir', el).hidden = ac;
  };
  const VARS = { 1: ['09:00'], 2: ['09:00', '21:00'], 3: ['08:00', '14:00', '20:00'], 4: ['08:00', '12:00', '16:00', '20:00'] };
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset;
    if (d.doz) { $('#miktar', el).value = d.doz; }
    else if (d.k) { il.kullanim = d.k; $$('#kul .cip', el).forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if (d.n) { il.saatler = [...VARS[d.n]]; saatCiz(); }
    else if (d.sil !== undefined) { il.saatler.splice(+d.sil, 1); saatCiz(); }
    else if (b.id === 'saatEkle') { il.saatler.push('12:00'); saatCiz(); }
    else if (d.her !== undefined) { il.gunler = []; $$('#gunsec .cip', el).forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if (d.g !== undefined) {
      const g = +d.g; il.gunler = il.gunler.includes(g) ? il.gunler.filter(x => x !== g) : [...il.gunler, g];
      if (il.gunler.length === 7) il.gunler = [];
      $$('#gunsec .cip', el).forEach(x => x.setAttribute('aria-pressed', x.dataset.her !== undefined ? !il.gunler.length : il.gunler.includes(+x.dataset.g)));
    }
    else if (d.r) { il.renk = d.r; $$('#renk .renk', el).forEach(x => x.setAttribute('aria-pressed', x === b)); }
  });
  el.addEventListener('change', e => {
    if (e.target.dataset.i !== undefined) il.saatler[+e.target.dataset.i] = e.target.value;
    if (e.target.dataset.gd !== undefined) { il.gunDoz = il.gunDoz || {}; il.gunDoz[e.target.dataset.gd] = e.target.value; }
  });
  $('#f', el).onsubmit = async e => {
    e.preventDefault();
    const h = $('#hata', el);
    il.ad = $('#ad', el).value.trim(); il.miktar = dozNormal($('#miktar', el).value); il.birim = $('#birim', el).value; il.not = $('#not', el).value.trim();
    il.bas = $('#bas', el).value || bugun();
    const sure = parseInt($('#sure', el).value, 10);
    il.bit = sure > 0 ? tarihEkle(il.bas, sure - 1) : '';
    const st = $('#stok', el).value.trim().replace(',', '.');
    il.stok = st === '' ? '' : +st; il.stokUyari = parseInt($('#stokUyari', el).value, 10) || 5;
    if ($('#aktif', el)) il.aktif = $('#aktif', el).checked;
    il.saatler = [...new Set(il.saatler.filter(Boolean))].sort();
    if (!il.ad) return h.textContent = 'İlacın adını yazın.';
    if (!il.saatler.length) return h.textContent = 'En az bir saat seçin.';
    if (st !== '' && isNaN(il.stok)) return h.textContent = 'Adet bir sayı olmalı.';
    if ($('#gunDozAc', el).checked) {
      const gd = {}; for (let g = 0; g < 7; g++) gd[g] = dozNormal(il.gunDoz?.[g] || 'yok') || 'yok';
      il.gunDoz = gd; il.gunler = [0, 1, 2, 3, 4, 5, 6].filter(g => gd[g] !== 'yok');
      if (!il.gunler.length) return h.textContent = 'En az bir gün için doz seçin.';
      if (!il.miktar) il.miktar = gd[il.gunler[0]];
    } else {
      delete il.gunDoz;
      if (!miktarSayi(il.miktar)) return h.textContent = 'Dozu yazın (örn. 1, yarım, çeyrek).';
    }
    const i = D.ilaclar.findIndex(x => x.id === il.id);
    i >= 0 ? D.ilaclar[i] = il : D.ilaclar.push(il);
    kaydet(); await senkronla(); m.kapat();
    toast(eski ? 'Kaydedildi' : 'İlaç eklendi, hatırlatma kuruldu');
    if (!eski && native) ilkIzinler();
    ciz();
  };
  const s = $('#sil', el);
  if (s) s.onclick = async () => {
    if (!(await onay(`"${il.ad}" silinsin mi? Hatırlatmaları da kaldırılacak.`, 'Sil'))) return;
    D.ilaclar = D.ilaclar.filter(x => x.id !== il.id); kaydet(); await senkronla(); m.kapat(); toast('İlaç silindi'); ciz();
  };
}

/* ---------- Geçmiş ---------- */
function gecmisCiz() {
  const gunler = []; for (let i = 0; i < 30; i++) gunler.push(tarihEkle(bugun(), -i));
  const ozet = gunler.map(t => {
    const d = gununDozlari(t).filter(x => x.z <= Date.now());
    const ic = d.filter(x => dozDurumu(x) === 'icildi').length;
    return { t, top: d.length, ic, d };
  }).filter(o => o.top);
  const son7 = ozet.filter(o => o.t > tarihEkle(bugun(), -7));
  const top7 = son7.reduce((s, o) => s + o.top, 0), ic7 = son7.reduce((s, o) => s + o.ic, 0);
  const oran = top7 ? Math.round(ic7 / top7 * 100) : null;
  $('#ic').innerHTML = `<div class="kart sonraki"><p style="margin:0;font-weight:700">Son 7 gün</p>
    <div style="display:flex;align-items:baseline;gap:10px"><span class="saat">${oran === null ? '—' : '%' + oran}</span><span>ilaçlar zamanında içildi</span></div>
    <p class="mut" style="margin:4px 0 0">${ic7} / ${top7} doz</p></div>
    <h2 class="bas">Günlere göre</h2>
    ${ozet.length ? `<div class="kart">${ozet.map(o => `<details class="gun-ozet" style="display:block"><summary style="display:flex;justify-content:space-between;gap:10px;cursor:pointer;min-height:44px;align-items:center"><b>${esc(tarihYaz(o.t))}</b><span>${o.ic}/${o.top}</span></summary>
      <div class="cubuk" style="margin:6px 0 10px"><i style="width:${Math.round(o.ic / o.top * 100)}%"></i></div>
      ${o.d.map(x => { const du = dozDurumu(x), k = kayitBul(x.z, x.il.id); return `<div class="kucukyazi" style="display:flex;justify-content:space-between;padding:4px 0"><span>${esc(x.saat)} · ${esc(x.il.ad)}${k?.haber === 'gonderildi' ? ' · 📩 Yakına haber verildi' : k?.haber === 'hata' ? ' · ⚠ SMS gönderilemedi' : ''}</span><span>${{ icildi: '✓ ' + (k?.t ? saatYaz(k.t) : ''), atlandi: 'Atlandı', kacti: '✗ Kaçırıldı', simdi: 'Bekliyor', gelecek: '' }[du]}</span></div>`; }).join('')}
    </details>`).join('')}</div>` : '<p class="mut">Henüz kayıt yok.</p>'}`;
}

/* ---------- Ayarlar ---------- */
const URETICI = { xiaomi: 'Xiaomi / Redmi / POCO: Ayarlar → Uygulamalar → İlaç Hatırlatıcı → "Otomatik başlatma"yı açın ve "Pil tasarrufu"nu "Kısıtlama yok" yapın.', huawei: 'Huawei: Ayarlar → Pil → Uygulama başlatma → İlaç Hatırlatıcı → "Manuel yönet" ve üç seçeneği de açın.', oppo: 'Oppo / Realme: Ayarlar → Pil → İlaç Hatırlatıcı → "Arka planda çalışmaya izin ver"i açın.', vivo: 'Vivo: Ayarlar → Pil → Arka plan güç tüketimi → İlaç Hatırlatıcı → izin verin.', samsung: 'Samsung: Ayarlar → Pil → Arka plan kullanım sınırları → "Uyku moduna alınmayacak uygulamalar"a İlaç Hatırlatıcı\'yı ekleyin.' };
function ureticiNotu() {
  const u = String(izin?.uretici || '').toLowerCase();
  const k = Object.keys(URETICI).find(x => u.includes(x)) || (u.includes('redmi') || u.includes('poco') ? 'xiaomi' : u.includes('realme') ? 'oppo' : u.includes('honor') ? 'huawei' : null);
  return k ? URETICI[k] : '';
}
function izinSatirlari() {
  if (!native) return '<p class="mut" style="margin:0">Bu kontroller telefonda çalışır.</p>';
  const s = (ok, ad, acik, tur) => `<div class="izin"><span class="i">${ok ? '✅' : '⚠️'}</span><div class="bu"><b>${ad}</b><small>${acik}</small></div>${ok ? '' : `<button class="btn kucuk" data-izin="${tur}">Düzelt</button>`}</div>`;
  return [
    s(izin?.bildirim, 'Bildirimler', 'Hatırlatma ekranda görünsün', 'bildirim'),
    s(izin?.tamAlarm, 'Tam saatinde alarm', 'Hatırlatma dakikası dakikasına çalsın', 'tamAlarm'),
    s(izin?.pil, 'Pil kısıtlaması yok', 'Telefon uygulamayı uyutmasın', 'pil'),
    s(izin?.tamEkran, 'Kilit ekranında göster', 'Ekran kilitliyken de büyük açılsın', 'tamEkran'),
    s(sesDurum === 'hazir', 'Türkçe sesli okuma', sesDurum === 'hazir' ? 'Hazır' : 'Telefonda Türkçe ses paketi eksik', 'ses')
  ].join('');
}
function ayarlarCiz() {
  const a = D.ayar, not = ureticiNotu();
  $('#ic').innerHTML = `
  <h2 class="bas" style="margin-top:6px">Telefon ayarları</h2>
  <div class="kart" id="izinler">${izinSatirlari()}
    ${not ? `<p class="kucukyazi" style="margin:12px 0 0"><b>Telefonunuza özel:</b> ${esc(not)}</p>` : ''}</div>

  <h2 class="bas">Sesli hatırlatma</h2>
  <div class="kart form">
    <label style="display:flex;align-items:center;gap:12px"><input type="checkbox" id="sesli" style="width:28px;height:28px;min-height:0" ${a.sesli ? 'checked' : ''}>İlaç adını sesli oku</label>
    <label>Size nasıl hitap etsin? (isteğe bağlı)<input id="isim" value="${esc(a.isim)}" placeholder="Örn. Ayşe Hanım" maxlength="30"></label>
    <div class="grup"><span>Kaç kez okusun?</span><div class="cipler" data-ayar="tekrarSes">${[1, 2, 3].map(n => `<button class="cip" data-v="${n}" aria-pressed="${+a.tekrarSes === n}">${n} kez</button>`).join('')}</div></div>
    <div class="grup"><span>Konuşma hızı</span><div class="cipler" data-ayar="hiz">${[[0.75, 'Yavaş'], [0.9, 'Normal'], [1.1, 'Hızlı']].map(([v, t]) => `<button class="cip" data-v="${v}" aria-pressed="${+a.hiz === v}">${t}</button>`).join('')}</div></div>
    <button class="btn ikincil" id="dene">🔊 Sesi dene</button>
  </div>

  <h2 class="bas">İçilmezse tekrar hatırlat</h2>
  <div class="kart form">
    <div class="grup"><span>Kaç dakikada bir?</span><div class="cipler" data-ayar="aralik">${[5, 10, 15, 30].map(n => `<button class="cip" data-v="${n}" aria-pressed="${+a.aralik === n}">${n} dk</button>`).join('')}</div></div>
    <div class="grup"><span>En fazla kaç kez?</span><div class="cipler" data-ayar="maks">${[0, 1, 2, 3, 5].map(n => `<button class="cip" data-v="${n}" aria-pressed="${+a.maks === n}">${n === 0 ? 'Tekrarlama' : n + ' kez'}</button>`).join('')}</div></div>
  </div>
  <h2 class="bas">İçilmezse yakınıma haber ver</h2>
  <div class="kart form" id="yakinKart">
    <label style="display:flex;align-items:center;gap:12px"><input type="checkbox" id="yakinAc" style="width:28px;height:28px;min-height:0" ${a.yakinHaber ? 'checked' : ''}>İlaç içilmezse SMS gönder</label>
    <p class="kucukyazi mut" style="margin:0">Tekrar hatırlatmalar bittiği hâlde "İçtim"e basılmazsa, aşağıdaki kişilere telefonunuzdan otomatik SMS gider. Her ilaç saati için en fazla bir kez gönderilir. Hattınızın SMS ücreti uygulanır.</p>
    <div id="yakinAlan" ${a.yakinHaber ? '' : 'hidden'}>
      ${[0, 1].map(i => { const y = (a.yakinlar || [])[i] || {}; return `<div class="yakin-satir"><label>${i + 1}. kişinin adı${i ? ' (isteğe bağlı)' : ''}<input data-yad="${i}" value="${esc(y.ad || '')}" placeholder="Örn. Oğlum Mehmet" maxlength="30"></label>
        <label>Telefon numarası<input data-ytel="${i}" type="tel" inputmode="tel" value="${esc(y.tel || '')}" placeholder="05xx xxx xx xx" maxlength="20"></label></div>`; }).join('')}
      <p class="kucukyazi" id="yakinOrnek" style="margin:4px 0 12px"></p>
      <div id="yakinIzin"></div>
      <button class="btn ikincil" id="smsDene">📩 Deneme SMS'i gönder</button>
    </div>
  </div>
  <p class="alt-bilgi">İlaç Hatırlatıcı 1.0<br>Bu uygulama yalnızca hatırlatıcıdır; tıbbi tavsiye vermez. İlaçlarınızı doktorunuzun ve eczacınızın söylediği şekilde kullanın.</p>`;
  const kaydetAyar = async () => { kaydet(); await senkronla(); };
  $('#sesli').onchange = e => { D.ayar.sesli = e.target.checked; kaydetAyar(); };
  $('#isim').onchange = e => { D.ayar.isim = e.target.value.trim(); kaydetAyar(); toast('Kaydedildi'); };
  yakinBagla(kaydetAyar);
  $('#dene').onclick = () => {
    const il = D.ilaclar[0];
    const metin = (D.ayar.isim ? D.ayar.isim + '. ' : '') + 'İlaç saatiniz geldi. ' + (il ? il.ad + ', ' + dozYazi(il, bugun()) : 'Coraspin, 1 tablet, tok karnına') + '.';
    Ilac.sesDene({ metin }).catch(() => toast('Ses çalınamadı'));
  };
}

/* ---------- Yakına SMS ile haber ---------- */
const telTemiz = t => String(t || '').replace(/[^0-9+]/g, '');
const telGecerli = t => /^(\+?90)?0?5\d{9}$/.test(telTemiz(t)) || /^\+\d{10,15}$/.test(telTemiz(t));
function yakinOrnek() {
  const il = D.ilaclar[0];
  return `${D.ayar.isim || 'Yakınınız'} saat 09:00 ilacını henüz içmedi: ${il ? il.ad : 'Coraspin'}. Arayıp hatırlatabilirsiniz. (İlaç Hatırlatıcı)`;
}
function yakinBagla(kaydetAyar) {
  const izinYaz = () => {
    const el = $('#yakinIzin'); if (!el) return;
    el.innerHTML = native && D.ayar.yakinHaber && izin && izin.sms === false
      ? `<div class="izin" style="margin-bottom:12px"><span class="i">⚠️</span><div class="bu"><b>SMS izni yok</b><small>İzin verilmezse haber gönderilemez</small></div><button class="btn kucuk" id="smsIzin">İzin ver</button></div>` : '';
    const b = $('#smsIzin'); if (b) b.onclick = smsIzniAl;
  };
  const smsIzniAl = async () => {
    const r = await Ilac.smsIzniIste().catch(() => ({ izin: false }));
    if (izin) izin.sms = !!r.izin;
    if (!r.izin) { toast('SMS izni verilmedi'); await Ilac.ayarAc({ tur: 'uygulama' }).catch(() => { }); }
    izinYaz(); return r.izin;
  };
  const oku = () => {
    const l = [];
    [0, 1].forEach(i => {
      const ad = $(`[data-yad="${i}"]`).value.trim(), tel = $(`[data-ytel="${i}"]`).value.trim();
      if (ad || tel) l.push({ ad, tel });
    });
    return l;
  };
  $('#yakinOrnek').innerHTML = '<b>Gidecek mesaj:</b> ' + esc(yakinOrnek());
  izinYaz();
  $('#yakinAc').onchange = async e => {
    D.ayar.yakinHaber = e.target.checked; $('#yakinAlan').hidden = !e.target.checked;
    if (e.target.checked && native) await smsIzniAl();
    kaydetAyar();
  };
  $$('[data-yad],[data-ytel]').forEach(inp => inp.onchange = () => {
    const l = oku(), hatali = l.find(y => y.tel && !telGecerli(y.tel));
    D.ayar.yakinlar = l; kaydetAyar();
    toast(hatali ? 'Telefon numarasını kontrol edin' : 'Kaydedildi');
  });
  $('#smsDene').onclick = async () => {
    const y = oku().find(x => telGecerli(x.tel));
    if (!y) return toast('Önce geçerli bir telefon numarası yazın');
    if (native && !(await smsIzniAl())) return;
    if (!await onay(`${y.ad || y.tel} kişisine deneme SMS'i gönderilsin mi?`, 'Gönder')) return;
    try { await Ilac.smsDene({ tel: y.tel, metin: 'Deneme: İlaç Hatırlatıcı, ilaç içilmediğinde size bu numaradan haber verecek.' }); toast('Deneme SMS\'i gönderildi'); }
    catch (er) { toast('SMS gönderilemedi: ' + (er?.message || '')); }
  };
}

async function izinIste(tur) {
  if (tur === 'bildirim') {
    const r = await Ilac.bildirimIzniIste().catch(() => ({ izin: false }));
    if (!r.izin) await Ilac.ayarAc({ tur: 'bildirim' });
  } else await Ilac.ayarAc({ tur }).catch(() => toast('Ayar açılamadı'));
}

async function ilkIzinler() {
  if (D.kurulum) return;
  D.kurulum = true; kaydet();
  await Ilac.bildirimIzniIste().catch(() => { });
  izin = await Ilac.izinDurumu().catch(() => izin);
  if (izinEksik().length) {
    const m = modal('Son bir adım', `<p>Hatırlatmaların telefon kilitliyken ve uygulama kapalıyken de çalması için telefonunuzun birkaç ayarını açmamız gerekiyor.</p><div class="kart" id="izinler">${izinSatirlari()}</div><p class="kucukyazi mut">${esc(ureticiNotu())}</p><button class="btn tam" data-kapat style="margin-top:12px">Tamam</button>`);
    m.el.addEventListener('click', e => { const b = e.target.closest('[data-izin]'); if (b) izinIste(b.dataset.izin); });
  }
}

/* ---------- Tıklamalar ---------- */
async function icTik(e) {
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (d.e === 'ekle') ilacFormu();
  else if (d.e === 'izinler') { sekme = 'ayarlar'; ciz(); }
  else if (d.duzenle) ilacFormu(d.duzenle);
  else if (d.ic) { const [z, id] = d.ic.split('|'); b.disabled = true; await isaretle(+z, id, 'icildi'); toast('Kaydedildi ✓'); }
  else if (d.hepsi) { b.disabled = true; for (const p of d.hepsi.split(',')) { const [z, id] = p.split('|'); try { await Ilac.isaretle({ zaman: +z, id, durum: 'icildi' }); } catch { } } await yenile(); toast('Hepsi kaydedildi'); }
  else if (d.geri) { const [z, id] = d.geri.split('|'); await isaretle(+z, id, 'bekliyor'); }
  else if (d.izin) izinIste(d.izin);
  else if (d.v !== undefined) {
    const grup = b.closest('[data-ayar]'); if (!grup) return;
    D.ayar[grup.dataset.ayar] = +d.v; $$('.cip', grup).forEach(x => x.setAttribute('aria-pressed', x === b));
    kaydet(); senkronla();
  }
}

/* ---------- Başlangıç ---------- */
async function basla() {
  yukle();
  iskelet();
  ciz();
  await senkronla();
  if (native) { try { sesDurum = (await Ilac.sesKontrol()).durum; } catch { } }
  await yenile();
  alarmKontrol();
  setInterval(() => { if (sekme === 'bugun' && !acikModallar.length) bugunCiz(); }, 30000);
}
async function alarmKontrol() {
  try { const r = await Ilac.acilisAlarmi(); if (r.zaman > 0) { sekme = 'bugun'; await yenile(); basaKaydir(); } } catch { }
}
if (native) {
  App.addListener('appStateChange', s => { if (s.isActive) { yenile(); alarmKontrol(); } });
  App.addListener('backButton', () => {
    if (acikModallar.length) return acikModallar[acikModallar.length - 1]();
    if (sekme !== 'bugun') { sekme = 'bugun'; ciz(); } else App.exitApp();
  });
  window.addEventListener('alarmacildi', () => alarmKontrol());
}
basla();
