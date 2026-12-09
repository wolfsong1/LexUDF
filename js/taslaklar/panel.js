// "Taslaklarım": kullanıcının kendi yazdığı, tamamen serbest dilekçe taslakları.
// Taslaklar ve son girilen alan değerleri yalnız chrome.storage.local'da (cihazda) saklanır.
import { markupToXml, listAlanlar, fillAlanlar, otomatikAlanlar, normalizeAlan } from '../core/markup.js';
import { findUnresolved } from '../core/placeholders.js';
import { createZipBlob } from '../core/zip.js';
import { cleanPartForFilename } from '../core/utils.js';
import { HAZIR_TASLAKLAR } from './hazir.js';

const KEY = 'kullaniciTaslaklari';
const DEGER_KEY = 'taslakDegerleri';
const OTOMATIK = new Set(Object.keys(otomatikAlanlar()).map(normalizeAlan));
// Portal düğmesiyle indirirken açık dosyadan dolan alanlar (portal/content-uyap-sablon.js taslakSayfaAlanlari)
const PORTAL_ALANLARI = new Set(['Makam', 'Mahkeme', 'Esas No', 'Dosya No', 'Soruşturma No', 'Müvekkil', 'Taraf Sıfatı',
  'Karşı Taraf', 'Karşı Taraf Sıfatı', 'Unvan', 'Vekil Sıfatı'].map(normalizeAlan));
const SIFAT_ONERILERI = ['DAVACI', 'DAVALI', 'ŞÜPHELİ', 'SANIK', 'MÜŞTEKİ', 'KATILAN', 'ALACAKLI', 'BORÇLU', 'İHTAR EDEN', 'BAŞVURUCU'];

const $ = id => document.getElementById(id);
const hasStorage = () => typeof chrome !== 'undefined' && !!chrome.storage?.local;
const store = {
  async get(keys) { return hasStorage() ? chrome.storage.local.get(keys) : {}; },
  async set(obj) { if (hasStorage()) await chrome.storage.local.set(obj); }
};
const yeniId = () => 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

let taslaklar = [];
let degerler = {};   // { taslakId: { 'Alan': 'değer' } }
let profil = {};
let kirli = false;

function msg(text, kind) {
  const el = $('taslakMsg');
  el.textContent = text;
  el.className = 'msg show ' + kind;
}

const secili = () => taslaklar.find(t => t.id === $('taslakSecim').value);

function renderListe(seciliId) {
  const sel = $('taslakSecim');
  sel.innerHTML = '';
  for (const t of taslaklar) {
    const o = document.createElement('option');
    o.value = t.id; o.textContent = t.ad || '(adsız taslak)';
    sel.appendChild(o);
  }
  if (seciliId && taslaklar.some(t => t.id === seciliId)) sel.value = seciliId;
}

function yukle(t) {
  $('taslakAd').value = t ? t.ad : '';
  $('taslakDosyaAdi').value = t ? (t.dosyaAdi || '') : '';
  $('taslakMetin').value = t ? t.metin : '';
  $('taslakPortal').checked = t ? t.portal !== false : true;
  $('taslakYaziTipi').value = (t && t.yaziTipi) || 'Times New Roman';
  kirli = false;
  renderAlanlar();
}

// Metindeki [Alan]'lar için giriş kutuları. Profil/tarih alanları önceden dolu gelir ama değiştirilebilir.
function renderAlanlar() {
  const kutu = $('taslakAlanlar');
  const t = secili();
  const onceki = toplaAlanlar();
  const kayitli = (t && degerler[t.id]) || {};
  const oto = otomatikAlanlar(profil);
  const otoN = new Map(Object.entries(oto).map(([k, v]) => [normalizeAlan(k), v]));
  const alanlar = listAlanlar($('taslakMetin').value + '\n' + $('taslakDosyaAdi').value);
  kutu.innerHTML = '';
  if (alanlar.length === 0) {
    kutu.innerHTML = '<div class="hint">Metinde [Köşeli Parantez] içinde alan yok. Örn. [Esas No] yazarsanız burada doldurma kutusu çıkar.</div>';
    return;
  }
  for (const ad of alanlar) {
    const n = normalizeAlan(ad);
    const lab = document.createElement('label');
    lab.textContent = ad + (OTOMATIK.has(n) ? ' (otomatik)' : PORTAL_ALANLARI.has(n) ? ' (Portal\'da dosyadan gelir)' : '');
    const inp = document.createElement('input');
    inp.type = 'text';
    inp.dataset.alan = ad;
    const vekilMi = n === 'vekil sifati';
    inp.value = onceki[n] ?? kayitli[ad] ?? (otoN.get(n) || (vekilMi ? 'VEKİLİ' : ''));
    if (/sıfat/i.test(ad)) {
      const dl = document.createElement('datalist');
      dl.id = 'dl-' + n.replace(/[^a-z0-9]/g, '');
      for (const s of (vekilMi ? ['VEKİLİ', 'MÜDAFİ'] : SIFAT_ONERILERI)) { const o = document.createElement('option'); o.value = s; dl.appendChild(o); }
      inp.setAttribute('list', dl.id);
      kutu.appendChild(dl);
    }
    kutu.appendChild(lab);
    kutu.appendChild(inp);
  }
}

// { normalize(alan): değer } — yeniden çizimde yazılanlar kaybolmasın diye
function toplaAlanlar() {
  const out = {};
  for (const inp of document.querySelectorAll('#taslakAlanlar input[data-alan]')) out[normalizeAlan(inp.dataset.alan)] = inp.value;
  return out;
}
function alanDegerleri() {
  const out = {};
  for (const inp of document.querySelectorAll('#taslakAlanlar input[data-alan]')) out[inp.dataset.alan] = inp.value.trim();
  return out;
}

async function kaydet(sessiz) {
  const ad = $('taslakAd').value.trim();
  const metin = $('taslakMetin').value;
  if (!ad) { msg('Taslağa bir ad verin.', 'err'); return false; }
  if (!metin.trim()) { msg('Taslak metni boş.', 'err'); return false; }
  let t = secili();
  if (!t) { t = { id: yeniId() }; taslaklar.push(t); }
  Object.assign(t, {
    ad, dosyaAdi: $('taslakDosyaAdi').value.trim(), metin,
    portal: $('taslakPortal').checked, yaziTipi: $('taslakYaziTipi').value, guncelleme: Date.now()
  });
  try { await store.set({ [KEY]: taslaklar }); } catch (e) { console.error(e); msg('Taslak kaydedilemedi.', 'err'); return false; }
  renderListe(t.id);
  kirli = false;
  if (!sessiz) msg('Taslak cihazınıza kaydedildi.', 'ok');
  return true;
}

async function indir() {
  const btn = $('taslakIndir');
  const metin = $('taslakMetin').value;
  if (!metin.trim()) { msg('Taslak metni boş.', 'err'); return; }
  const vals = alanDegerleri();
  const dolu = fillAlanlar(metin, vals);
  const kalan = [...new Set(findUnresolved(dolu))];
  if (kalan.length && !confirm('Şu alanlar boş kaldı ve belgede aynen görünecek:\n\n' + kalan.join('\n') + '\n\nYine de indirilsin mi?')) return;

  const t = secili();
  if (t) { degerler[t.id] = vals; store.set({ [DEGER_KEY]: degerler }).catch(console.error); }
  if (kirli && t && confirm('Taslakta kaydedilmemiş değişiklik var. Taslağı da kaydedeyim mi?')) await kaydet(true);

  let ad = fillAlanlar($('taslakDosyaAdi').value || $('taslakAd').value || 'dilekce', vals).replace(/\[[^\]]*\]/g, '');
  ad = cleanPartForFilename(ad).replace(/\s+/g, ' ').trim().slice(0, 120) || 'dilekce';

  btn.disabled = true;
  try {
    const xml = markupToXml(dolu, $('taslakYaziTipi').value);
    const zip = await createZipBlob('content.xml', xml);
    const url = URL.createObjectURL(new Blob([zip], { type: 'application/octet-stream' }));
    const a = document.createElement('a');
    a.href = url; a.download = ad + '.udf';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    msg('UDF indirildi: ' + ad + '.udf — UYAP\'a yüklemeden önce kontrol edin.', 'ok');
  } catch (e) {
    console.error(e);
    msg('Belge oluşturulamadı.', 'err');
  } finally { btn.disabled = false; }
}

function disaAktar() {
  const blob = new Blob([JSON.stringify({ lexudfTaslaklari: 1, taslaklar }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'LexUDF taslaklarim.json';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function iceAktar(file) {
  try {
    const veri = JSON.parse(await file.text());
    const gelen = Array.isArray(veri) ? veri : veri.taslaklar;
    if (!Array.isArray(gelen)) throw new Error('biçim');
    let n = 0;
    for (const g of gelen) {
      if (!g || typeof g.metin !== 'string' || typeof g.ad !== 'string') continue;
      const t = {
        id: yeniId(), ad: g.ad.slice(0, 200), dosyaAdi: String(g.dosyaAdi || '').slice(0, 200), metin: g.metin.slice(0, 100000),
        portal: g.portal !== false, yaziTipi: g.yaziTipi === 'Cambria' ? 'Cambria' : 'Times New Roman', guncelleme: Date.now()
      };
      taslaklar.push(t); n++;
    }
    await store.set({ [KEY]: taslaklar });
    renderListe(taslaklar[taslaklar.length - 1]?.id);
    yukle(secili());
    msg(n + ' taslak içe aktarıldı.', 'ok');
  } catch (e) {
    console.error(e);
    msg('Dosya okunamadı — LexUDF\'ten dışa aktarılmış bir .json seçin.', 'err');
  }
}

export async function aktifProfiliAyarla(p) {
  profil = p || {};
  if ($('taslakAlanlar')) {
    // profilden gelen alanları güncelle (kullanıcı elle değiştirmediyse)
    const oto = otomatikAlanlar(profil);
    for (const inp of document.querySelectorAll('#taslakAlanlar input[data-alan]')) {
      const k = Object.keys(oto).find(x => normalizeAlan(x) === normalizeAlan(inp.dataset.alan));
      if (k && (!inp.value || inp.dataset.oto === '1')) { inp.value = oto[k]; inp.dataset.oto = '1'; }
    }
  }
}

export async function initTaslaklar() {
  if (!$('taslakPanel')) return;
  const res = await store.get([KEY, DEGER_KEY, 'avukatlarListesi', 'aktifAvukatIndex']);
  taslaklar = Array.isArray(res[KEY]) ? res[KEY] : HAZIR_TASLAKLAR.map(t => ({ ...t }));
  degerler = res[DEGER_KEY] && typeof res[DEGER_KEY] === 'object' ? res[DEGER_KEY] : {};
  const liste = Array.isArray(res.avukatlarListesi) ? res.avukatlarListesi : [];
  profil = liste[res.aktifAvukatIndex] || liste[0] || {};
  if (!Array.isArray(res[KEY])) store.set({ [KEY]: taslaklar }).catch(console.error);

  renderListe(taslaklar[0]?.id);
  yukle(secili());

  $('taslakSecim').addEventListener('change', () => {
    yukle(secili());
    $('taslakMsg').className = 'msg';
  });
  let zaman;
  const metinDegisti = () => { kirli = true; clearTimeout(zaman); zaman = setTimeout(renderAlanlar, 350); };
  $('taslakMetin').addEventListener('input', metinDegisti);
  $('taslakDosyaAdi').addEventListener('input', metinDegisti);
  $('taslakAd').addEventListener('input', () => { kirli = true; });
  $('taslakPortal').addEventListener('change', () => { kirli = true; });
  $('taslakYaziTipi').addEventListener('change', () => { kirli = true; });
  $('taslakKaydet').addEventListener('click', () => kaydet(false));
  $('taslakIndir').addEventListener('click', indir);

  $('taslakYeni').addEventListener('click', () => {
    const bos = HAZIR_TASLAKLAR.find(x => x.id === 'hazir-bos');
    const t = { id: yeniId(), ad: 'Yeni taslak', dosyaAdi: bos.dosyaAdi, metin: bos.metin, portal: true };
    taslaklar.push(t);
    renderListe(t.id); yukle(t); kirli = true;
    $('taslakAd').focus(); $('taslakAd').select();
    msg('Yeni taslak oluşturuldu — düzenleyip "Taslağı Kaydet"e basın.', 'ok');
  });
  $('taslakCogalt').addEventListener('click', async () => {
    const k = secili(); if (!k) return;
    const t = { ...k, id: yeniId(), ad: k.ad + ' (kopya)', metin: $('taslakMetin').value, dosyaAdi: $('taslakDosyaAdi').value };
    taslaklar.push(t);
    await store.set({ [KEY]: taslaklar }).catch(console.error);
    renderListe(t.id); yukle(t);
    msg('Kopya oluşturuldu.', 'ok');
  });
  $('taslakSil').addEventListener('click', async () => {
    const t = secili(); if (!t) return;
    if (!confirm('"' + t.ad + '" taslağı silinsin mi?')) return;
    taslaklar = taslaklar.filter(x => x !== t);
    delete degerler[t.id];
    await store.set({ [KEY]: taslaklar, [DEGER_KEY]: degerler }).catch(console.error);
    renderListe(taslaklar[0]?.id); yukle(secili());
    msg('Taslak silindi.', 'ok');
  });
  $('taslakHazir').addEventListener('click', async () => {
    let n = 0;
    for (const h of HAZIR_TASLAKLAR) {
      if (!taslaklar.some(t => t.id === h.id)) { taslaklar.push({ ...h }); n++; }
    }
    await store.set({ [KEY]: taslaklar }).catch(console.error);
    renderListe(secili()?.id);
    msg(n ? n + ' hazır taslak geri eklendi.' : 'Hazır taslakların hepsi zaten listede.', 'ok');
  });
  $('taslakDisa').addEventListener('click', disaAktar);
  $('taslakIce').addEventListener('click', () => $('taslakIceDosya').click());
  $('taslakIceDosya').addEventListener('change', e => { const f = e.target.files?.[0]; if (f) iceAktar(f); e.target.value = ''; });

  if (hasStorage() && chrome.storage.onChanged) {
    chrome.storage.onChanged.addListener((d, alan) => {
      if (alan !== 'local' || !(d.avukatlarListesi || d.aktifAvukatIndex)) return;
      store.get(['avukatlarListesi', 'aktifAvukatIndex']).then(r => {
        const l = Array.isArray(r.avukatlarListesi) ? r.avukatlarListesi : [];
        aktifProfiliAyarla(l[r.aktifAvukatIndex] || l[0] || {});
      });
    });
  }
}
