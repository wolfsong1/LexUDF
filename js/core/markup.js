// "Taslaklarım" için işaretli metin -> UDF.
// Kullanıcı belgenin TAMAMINI (başlık, etiket satırları, gövde, imza) düz bir metin kutusunda
// yazar; bu dosya o metni createDocument() paragraflarına çevirir. Böylece offset/kaçış/footer
// hesabı matbu şablonlarla aynı çekirdekten (xml.js) geçer.
//
// Biçim (Claude'un "udf" becerisindeki udf.py ile birebir aynı):
//   = METİN              ortalı, kalın satır
//   @ ETİKET | değer     "ETİKET<sekme>: değer", etiket kalın   (@2 / @1: sekme sayısı elle)
//   @ AÇIKLAMALAR |      yalnız etiket
//   ## BAŞLIK            kalın + altı çizili
//   >> metin             sağa yaslı          << metin   sola yaslı, girintisiz
//   - madde / 1. madde   sol girintili satır
//   İMZA: Av. Ad Soyad   sağa yaslı imza bloğu (boş satır + ad + "e-imzalıdır")
//   düz satır            iki yana yaslı, ilk satırı girintili gövde paragrafı
//   satır sonunda \      paragraf içinde satır kır
//   boş satır            önceki paragrafa satır sonu ekler
//   satır içi            **kalın**  *italik*  __altı çizili__   (kaçış: \* \_ \|)
import { createDocument } from './xml.js';

const INDENT = '25.51181';
const INLINE = /(\*\*.+?\*\*|__.+?__|(?<![*\p{L}\p{N}])\*(?!\s).+?(?<!\s)\*(?![*\p{L}\p{N}]))/gu;

const KORU = { '*': '\uE001', '_': '\uE002', '|': '\uE003' };
export function inlineRuns(s, base = {}) {
  s = s.replace(/\\([*_|])/g, (_, c) => KORU[c]);
  const out = [];
  let pos = 0;
  for (const m of s.matchAll(INLINE)) {
    if (m.index > pos) out.push({ text: s.slice(pos, m.index), attrs: { ...base } });
    const tok = m[0];
    const attrs = { ...base };
    let inner;
    if (tok.startsWith('**')) { attrs.bold = 'true'; inner = tok.slice(2, -2); }
    else if (tok.startsWith('__')) { attrs.underline = 'true'; inner = tok.slice(2, -2); }
    else { attrs.italic = 'true'; inner = tok.slice(1, -1); }
    out.push({ text: inner, attrs });
    pos = m.index + tok.length;
  }
  if (pos < s.length) out.push({ text: s.slice(pos), attrs: { ...base } });
  for (const r of out) r.text = r.text.replace(/\uE001/g, '*').replace(/\uE002/g, '_').replace(/\uE003/g, '|');
  const dolu = out.filter(r => r.text);
  return dolu.length ? dolu : [{ text: '', attrs: { ...base } }];
}

const labelTabs = label => (label.length < 8 ? '\t\t' : '\t');

// İşaretli metni paragraf listesine çevirir: [{ p: {...}, runs: [{text, attrs}] }]
export function parseMarkup(markup) {
  const src = String(markup ?? '').replace(/\r\n/g, '\n').replace(/\\\n/g, '\u0000');
  const lines = src.split('\n').map(l => l.replace(/\u0000/g, '\n'));
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();

  const paras = [];
  const P = (p, runs) => paras.push({ p, runs: runs.filter(r => r.text !== '') });
  const appendNewline = () => {
    const last = paras[paras.length - 1];
    if (last && last.runs.length) { last.runs[last.runs.length - 1].text += '\n'; return true; }
    return false;
  };
  const sp = { LineSpacing: '0.5' };

  for (const raw of lines) {
    const s = raw.trim();
    if (!s) {
      if (!appendNewline()) P({ Alignment: '3', ...sp }, [{ text: '\n', attrs: {} }]);
      continue;
    }
    let m;
    if (s.startsWith('= ')) {
      P({ Alignment: '1', ...sp }, inlineRuns(s.slice(2) + '\n', { bold: 'true' }));
    } else if ((m = s.match(/^@(\d)? (.*)$/))) {
      const body = m[2];
      const i = body.indexOf('|');
      const label = (i >= 0 ? body.slice(0, i) : body).trim();
      const value = (i >= 0 ? body.slice(i + 1) : '').trim();
      const lab = label + (m[1] ? '\t'.repeat(+m[1]) : labelTabs(label)) + ': ';
      if (value) P({ Alignment: '3', ...sp }, [{ text: lab, attrs: { bold: 'true' } }, ...inlineRuns(value + '\n')]);
      else P({ Alignment: '3', ...sp }, [{ text: lab.trimEnd() + '\n', attrs: { bold: 'true' } }]);
    } else if (s.startsWith('## ')) {
      P({ Alignment: '3', ...sp }, inlineRuns(s.slice(3) + '\n', { bold: 'true', underline: 'true' }));
    } else if (s.startsWith('>> ')) {
      P({ Alignment: '2', ...sp }, inlineRuns(s.slice(3) + '\n'));
    } else if (s.startsWith('<< ')) {
      P({ Alignment: '0', ...sp }, inlineRuns(s.slice(3) + '\n'));
    } else if (/^İMZA:/i.test(s) || /^IMZA:/i.test(s)) {
      let name = s.slice(s.indexOf(':') + 1).trim();
      if (!name.startsWith('Av.')) name = 'Av. ' + name;
      P({ Alignment: '2', ...sp }, [{ text: '\n', attrs: {} }]);
      P({ Alignment: '2', ...sp }, [{ text: name + '\n', attrs: {} }]);
      P({ Alignment: '2', ...sp }, [{ text: 'e-imzalıdır\n', attrs: {} }]);
    } else if (/^(-|•|\d+[.)])\s/.test(s)) {
      P({ Alignment: '3', LeftIndent: INDENT, ...sp }, inlineRuns(s + '\n'));
    } else {
      P({ Alignment: '3', FirstLineIndent: INDENT, ...sp }, inlineRuns(s + '\n', { resolver: 'hvl-default' }));
    }
  }
  return paras;
}

export function markupToXml(markup, font = 'Times New Roman') {
  const doc = createDocument(font);
  for (const { p, runs } of parseMarkup(markup)) doc.addPara(p, runs.length ? runs : [{ text: '\n', attrs: {} }]);
  return doc.toXml();
}

// ---- [Alan] yer tutucuları ----
const TOKEN = /\[([^\[\]\n]+)\]/g;
export const normalizeAlan = s => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr')
  .replace(/ç/g, 'c').replace(/ğ/g, 'g').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ş/g, 's').replace(/ü/g, 'u');

// Metindeki benzersiz [Alan] adları, ilk görülme sırasıyla
export function listAlanlar(markup) {
  const seen = new Map();
  for (const m of String(markup ?? '').matchAll(TOKEN)) {
    const k = normalizeAlan(m[1]);
    if (!seen.has(k)) seen.set(k, m[1].trim());
  }
  return [...seen.values()];
}

// values: { 'Alan Adı': 'değer' } (anahtar karşılaştırması harf/Türkçe karakter duyarsız)
export function fillAlanlar(markup, values) {
  const map = new Map(Object.entries(values || {}).map(([k, v]) => [normalizeAlan(k), v]));
  return String(markup ?? '').replace(TOKEN, (whole, name) => {
    const k = normalizeAlan(name);
    return map.has(k) && String(map.get(k)).trim() !== '' ? String(map.get(k)) : whole;
  });
}

// Profilden ve tarihten kendiliğinden dolan alanlar
export function otomatikAlanlar(profil = {}, tarih = new Date()) {
  const gun = String(tarih.getDate()).padStart(2, '0');
  const ay = String(tarih.getMonth() + 1).padStart(2, '0');
  return {
    'Bugün': `${gun}.${ay}.${tarih.getFullYear()}`,
    'Avukat Adı': profil.adSoyad || '',
    'Baro Sicil': profil.baro || '',
    'Vergi Dairesi': profil.vergi || '',
    'Büro Adresi': profil.adres || ''
  };
}
