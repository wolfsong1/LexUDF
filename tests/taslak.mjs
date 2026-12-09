// "Taslaklarım" testleri: işaretli metin -> UDF (npm test içinde çalışır)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { markupToXml, parseMarkup, listAlanlar, fillAlanlar, otomatikAlanlar, inlineRuns } from '../js/core/markup.js';
import { findUnresolved } from '../js/core/placeholders.js';
import { HAZIR_TASLAKLAR } from '../js/taslaklar/hazir.js';

let passed = 0;
const ok = (name, fn) => { fn(); passed++; console.log('  ✓', name); };
console.log('\nTaslaklarım (işaretli metin)');

const golden = f => fs.readFileSync(new URL('./golden/' + f, import.meta.url), 'utf8');

// UYAP'ta doğrulanmış matbu icra itirazı, işaretli metinle bayt bayt aynı üretilebilmeli.
const ICRA = `= T.C.
= İSTANBUL 1. İCRA MÜDÜRLÜĞÜNE

@ ESAS NO | 2024/77 Esas
@ BORÇLU | Ğüzel ışık A.Ş.
@ VEKİLİ | Av. Ayşe Yılmaz
@ KONU | BORCA, FAİZE VE TÜM FERİLERE İTİRAZ HK.
@ AÇIKLAMALAR |
Yukarıda esas numarası belirtilen icra dosyası kapsamında tarafıma ilamsız icra takibi başlatılmış ve ödeme emri gönderilmiştir. Yasal süresi içerisinde itirazlarımı sunuyorum.
Alacaklı olduğunu iddia eden tarafça başlatılan işbu icra takibine ve ödeme emrine; takip konusu borcun tamamına, borcun tamamına ilişkin işlemiş ve işleyecek faizin tamamına, faiz oranına, faiz başlangıç tarihine, icra takip giderlerine, vekâlet ücretine ve ödeme emrinde yer alan veya yer almayan tüm asli ve fer’î alacak kalemlerine ayrı ayrı ve açıkça itiraz ediyorum.
Yukarıda belirtilen hususların tamamına yasal süresi içerisinde açıkça itiraz ettiğimin kabulü ile icra takibinin durdurulmasına karar verilmesini vekâleten talep ederim.

İMZA: Av. Ayşe Yılmaz`;

ok('icra itirazı golden ile bayt bayt aynı (Times + Cambria)', () => {
  assert.equal(markupToXml(ICRA, 'Times New Roman'), golden('icra_itiraz__varsayilan__times__normal.xml'));
  assert.equal(markupToXml(ICRA, 'Cambria'), golden('icra_itiraz__varsayilan__cambria__normal.xml'));
});

ok('kaçışlar: ]]> CDATA bölünür, & < " öznitelikte değil metinde kalır', () => {
  const xml = markupToXml('Metin ]]> & <b> "x"');
  assert.ok(xml.includes(']]]]><![CDATA[>'));
  assert.ok(xml.includes('& <b> "x"'));
});

ok('ofsetler kesintisiz ve metin uzunluğuyla tutarlı (emoji dahil)', () => {
  const xml = markupToXml('= BAŞLIK 😀\n@ DOSYA NO | 1\n**kalın** düz *italik* __alt__\\\nikinci satır\n>> sağ\n- madde\nİMZA: Ad');
  const cdata = xml.match(/<content><!\[CDATA\[([\s\S]*?)\]\]><\/content>/)[1];
  let pos = 0;
  for (const m of xml.matchAll(/startOffset="(\d+)" length="(\d+)"/g)) {
    assert.equal(+m[1], pos); pos += +m[2];
  }
  assert.equal(pos + 1, [...cdata].length); // sondaki ek \n footer'ın dışında
});

ok('satır içi biçim ve kaçış', () => {
  const r = inlineRuns('a **b** \\*c\\* __d__ *e*');
  assert.deepEqual(r.map(x => [x.text, x.attrs.bold || x.attrs.underline || x.attrs.italic || '']),
    [['a ', ''], ['b', 'true'], [' *c* ', ''], ['d', 'true'], [' ', ''], ['e', 'true']]);
});

ok('etiket sekmesi: kısa 2, uzun 1, @3 elle', () => {
  const p = parseMarkup('@ KONU | x\n@ SORUŞTURMA NO | y\n@3 ADRES | z');
  assert.equal(p[0].runs[0].text, 'KONU\t\t: ');
  assert.equal(p[1].runs[0].text, 'SORUŞTURMA NO\t: ');
  assert.equal(p[2].runs[0].text, 'ADRES\t\t\t: ');
});

ok('alan listesi, doldurma ve otomatik alanlar', () => {
  const m = '[Mahkeme] [esas no] [Esas No] [Avukat Adı] [Bugün]';
  assert.deepEqual(listAlanlar(m), ['Mahkeme', 'esas no', 'Avukat Adı', 'Bugün']);
  const oto = otomatikAlanlar({ adSoyad: 'Ayşe Yılmaz' }, new Date(2026, 0, 5));
  const dolu = fillAlanlar(m, { mahkeme: 'ANKARA 1. ASLİYE HUKUK', 'ESAS NO': '2025/1', ...oto });
  assert.equal(dolu, 'ANKARA 1. ASLİYE HUKUK 2025/1 2025/1 Ayşe Yılmaz 05.01.2026');
  assert.deepEqual(findUnresolved(fillAlanlar('[A] [B]', { A: 'x', B: '' })), ['[B]']);
});

ok('hazır taslaklar: geçerli XML, imza bloğu, boş alan kalmaz', () => {
  for (const t of HAZIR_TASLAKLAR) {
    const vals = {};
    for (const a of listAlanlar(t.metin + t.dosyaAdi)) vals[a] = 'X';
    const dolu = fillAlanlar(t.metin, vals);
    assert.deepEqual(findUnresolved(dolu), [], t.id);
    const xml = markupToXml(dolu);
    assert.ok(xml.includes('e-imzalıdır'), t.id);
    assert.ok(xml.startsWith('<?xml'), t.id);
    assert.ok(!/startOffset="NaN"/.test(xml), t.id);
  }
  assert.equal(new Set(HAZIR_TASLAKLAR.map(t => t.id)).size, HAZIR_TASLAKLAR.length);
});

ok('popup.html: Taslaklarım öğeleri yerinde', () => {
  const html = fs.readFileSync(new URL('../popup.html', import.meta.url), 'utf8');
  for (const id of ['sekmeMatbu', 'sekmeTaslak', 'matbuPanel', 'taslakPanel', 'taslakSecim', 'taslakAd', 'taslakDosyaAdi',
    'taslakMetin', 'taslakAlanlar', 'taslakYaziTipi', 'taslakIndir', 'taslakMsg', 'taslakKaydet', 'taslakYeni',
    'taslakCogalt', 'taslakSil', 'taslakDisa', 'taslakIce', 'taslakIceDosya', 'taslakHazir']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
});


// ---- Portal gömülü kopyası: aynı XML, doğru alan doldurma ----
console.log('\nTaslaklarım — Portal düğmesi');
const portalSrc = fs.readFileSync(new URL('../portal/content-uyap-sablon.js', import.meta.url), 'utf8');
const fn = (name) => {
  const i = portalSrc.indexOf('function ' + name + '(');
  assert.ok(i >= 0, 'portalda yok: ' + name);
  const j = portalSrc.indexOf('\n}\n', i);
  return portalSrc.slice(i, j + 3);
};
const blok = portalSrc.slice(portalSrc.indexOf('// LEXUDF-TASLAK:BAŞ'), portalSrc.indexOf('// LEXUDF-TASLAK:BİT'));
const cfg = portalSrc.slice(portalSrc.indexOf('const CONFIG = {'), portalSrc.indexOf('};', portalSrc.indexOf('const CONFIG = {')) + 2);
const portal = new Function(
  cfg + '\n' + ['sanitizeXmlText', 'udfTextLength', 'escapeCdata', 'escapeXmlAttr', 'udfAttrsToStr', 'createUdfDocument',
    'normalizeText', 'isMudafiRole', 'decideUnvan', 'turkishUpper', 'taslakMakam', 'taslakSayfaAlanlari'].map(fn).join('\n') +
  '\n' + blok + '\nreturn { taslakToXml, taslakDoldur, taslakAlanlariListele, taslakMakam, taslakSayfaAlanlari };'
)();

ok('portal ve panel aynı XML\'i üretir (hazır taslaklar + biçim örneği)', () => {
  const ornek = '= BAŞLIK 😀\n@3 ADRES | x\n**k** *i* __a__ \\*y\\*\\\nalt\n- m\n>> sağ\n<< sol\n\nİMZA: Ad\n';
  for (const metin of [ornek, ICRA, ...HAZIR_TASLAKLAR.map(t => t.metin)]) {
    for (const font of ['Times New Roman', 'Cambria']) assert.equal(portal.taslakToXml(metin, font), markupToXml(metin, font));
  }
  assert.equal(portal.taslakToXml(ICRA, 'Times New Roman'), golden('icra_itiraz__varsayilan__times__normal.xml'));
});

ok('makam: mahkeme / başsavcılık / icra sonekleri', () => {
  assert.equal(portal.taslakMakam('İstanbul 5. Asliye Hukuk Mahkemesi'), 'İSTANBUL 5. ASLİYE HUKUK MAHKEMESİNE');
  assert.equal(portal.taslakMakam('Yalova Cumhuriyet Başsavcılığı'), 'YALOVA CUMHURİYET BAŞSAVCILIĞINA');
  assert.equal(portal.taslakMakam('Yalova İcra Dairesi'), 'YALOVA İCRA DAİRESİNE');
  assert.equal(portal.taslakMakam('Ankara 2. İcra Müdürlüğü'), 'ANKARA 2. İCRA MÜDÜRLÜĞÜNE');
  assert.equal(portal.taslakMakam('İzmir Bölge Adliye Mahkemesi 3. Hukuk Dairesi'), 'İZMİR BÖLGE ADLİYE MAHKEMESİ 3. HUKUK DAİRESİNE');
  assert.equal(portal.taslakMakam('Bursa Batı Mahkemesine'), 'BURSA BATI MAHKEMESİNE');
  assert.equal(portal.taslakMakam(''), '');
});

ok('açık dosyadan alanlar: dava (vekil) ve ceza (müdafi)', () => {
  const dava = portal.taslakSayfaAlanlari({
    mahkeme: 'İstanbul 5. Asliye Hukuk Mahkemesi', dosya_no: '2025/123', tarih: '09.12.2026', avukat_adi: 'AYŞE YILMAZ',
    muvekkiller: [{ rol: 'Davacı', adi: 'Ali Veli' }], karsi_taraflar: [{ rol: 'Davalı', adi: 'X A.Ş.' }], taraflar: []
  }, { adSoyad: 'Ayşe Yılmaz', baro: 'İstanbul Barosu 1' });
  assert.equal(dava['Makam'], 'İSTANBUL 5. ASLİYE HUKUK MAHKEMESİNE');
  assert.equal(dava['Esas No'], '2025/123');
  assert.equal(dava['Müvekkil'], 'ALİ VELİ');
  assert.equal(dava['Taraf Sıfatı'], 'DAVACI');
  assert.equal(dava['Karşı Taraf'], 'X A.Ş.');
  assert.equal(dava['Vekil Sıfatı'], 'VEKİLİ');
  assert.equal(dava['Avukat Adı'], 'Ayşe Yılmaz');
  const ceza = portal.taslakSayfaAlanlari({
    mahkeme: 'Yalova Cumhuriyet Başsavcılığı', dosya_no: '2026/55', tarih: '', avukat_adi: 'AYŞE YILMAZ',
    muvekkiller: [{ rol: 'Şüpheli', adi: 'Cem Aydın' }], karsi_taraflar: [], taraflar: [], isCBS: true
  }, {});
  assert.equal(ceza['Vekil Sıfatı'], 'MÜDAFİ');
  assert.equal(ceza['Avukat Adı'], 'AYŞE YILMAZ');
  assert.equal(ceza['Soruşturma No'], '2026/55');
  // "Tespit Edilemedi" alanı doldurmaz, kullanıcıya sorulur
  const yok = portal.taslakSayfaAlanlari({ mahkeme: 'Tespit Edilemedi', dosya_no: 'Tespit Edilemedi' }, {});
  assert.equal(yok['Makam'], ''); assert.equal(yok['Esas No'], '');
});

ok('hazır taslak portalda: yalnız sayfada olmayan alanlar sorulur', () => {
  const sayfa = portal.taslakSayfaAlanlari({ mahkeme: 'A Mahkemesi', dosya_no: '1/2', tarih: '01.01.2026',
    muvekkiller: [{ rol: 'Davacı', adi: 'B' }], karsi_taraflar: [], taraflar: [] }, { adSoyad: 'C' });
  const bilinen = new Set(Object.entries(sayfa).filter(([, v]) => v).map(([k]) => k));
  const sor = t => portal.taslakAlanlariListele(t.metin + '\n' + t.dosyaAdi).filter(a => !bilinen.has(a));
  const h = id => HAZIR_TASLAKLAR.find(t => t.id === id);
  assert.deepEqual(sor(h('hazir-erisim')), []);
  assert.deepEqual(sor(h('hazir-mazeret')), ['Duruşma Tarihi', 'Duruşma Saati', 'Mazeret Nedeni']);
  assert.deepEqual(sor(h('hazir-gerekceli')), ['Karar No']);
});

ok('portal: taslak yoksa eski indir davranışı, varsa menü', () => {
  assert.ok(portalSrc.includes('await taslakAkisi(downloadBtn, fullData, eskiDavranis)'));
  assert.ok(/if \(!taslaklar\.length\) \{ await eskiDavranis\(\); return; \}/.test(portalSrc));
  assert.ok(portalSrc.includes("t.portal !== false"));
});

console.log(`\n✅ ${passed} taslak testi geçti (toplam)`);
