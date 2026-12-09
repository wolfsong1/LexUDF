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

console.log(`\n✅ ${passed} taslak testi geçti`);
