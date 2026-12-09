#!/usr/bin/env python3
"""UYAP UDF okuma ve oluşturma aracı (yalnız standart kütüphane).

Kullanım:
  python3 udf.py oku   dosya.udf                 # UDF -> işaretli metin (stdout)
  python3 udf.py oku   dosya.udf --json          # paragraf, biçim ve tablo ayrıntısı
  python3 udf.py olustur girdi.txt cikti.udf [--font "Times New Roman"|Cambria]
  python3 udf.py denetle dosya.udf               # yapı/offset tutarlılığı denetimi
  python3 udf.py xml   girdi.txt                 # UDF'nin içindeki content.xml'i yazdır

İşaretli metin biçimi (okuma çıktısı da aynı biçimdedir, düzenleyip geri UDF yapılabilir):
  = METİN              ortalı, kalın satır (T.C., mahkeme adı, belge başlığı)
  @ ETİKET | değer     "ETİKET<sekme>: değer" satırı, etiket kalın
  @ AÇIKLAMALAR |      yalnız etiket (değersiz)
  @2 DOSYA NO | değer  sekme sayısını elle ver (varsayılan: 8 karakterden kısa etikete 2, uzuna 1)
  ## BAŞLIK            kalın + altı çizili bölüm başlığı
  >> metin             sağa yaslı satır
  << metin             sola yaslı, girintisiz satır
  - madde / 1. madde   girintili liste satırı (işaret metinde kalır)
  | a | b |            tablo satırı (ardışık satırlar tek tablo olur)
  İMZA: Av. Ad Soyad   sağa yaslı imza bloğu (boş satır + "Av. ..." + "e-imzalıdır")
  ---                  sayfa sonu
  düz satır            iki yana yaslı, ilk satırı girintili gövde paragrafı
  boş satır            bir önceki paragrafa satır sonu ekler (UYAP'taki boşluk)
  Satır içi: **kalın**, *italik*, __altı çizili__.  Kaçış: \\* \\_ \\|
"""
import argparse
import io
import json
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

FOOTER_TEXT = '5070 Sayılı Kanuna Göre Güvenli Elektronik İmza ile İmzalanmıştır.'
MARGIN = '42.525000000000006'
INDENT = '25.51181'


# ---------------------------------------------------------------- yazma
def esc_attr(v):
    return (str(v).replace('&', '&amp;').replace('"', '&quot;')
            .replace('<', '&lt;').replace('>', '&gt;'))


def clean(text):
    return re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', '', text)


def attrs_str(a):
    return ''.join(f' {k}="{esc_attr(v)}"' for k, v in a.items())


class Doc:
    """LexUDF js/core/xml.js ile birebir aynı content.xml'i üretir (golden testleriyle doğrulanır)."""

    def __init__(self, font='Times New Roman'):
        self.font = font
        self.text = ''
        self.items = []  # ('p', pattrs, [[text, attrs], ...]) | ('raw', xml)

    def para(self, pattrs, runs):
        self.items.append(['p', pattrs, [[clean(t).replace(']]>', ']]]]><![CDATA[>'), a] for t, a in runs if t != '']])

    def empty(self, alignment='3'):
        self.para({'Alignment': alignment, 'LineSpacing': '0.5'}, [['\n', {}]])

    def append_newline(self):
        for it in reversed(self.items):
            if it[0] == 'p' and it[2]:
                it[2][-1][0] += '\n'
                return True
            if it[0] == 'table':
                break
        return False

    def table(self, rows):
        self.items.append(['table', rows])

    def page_break(self):
        self.items.append(['pb'])

    def to_xml(self):
        off = 0
        text = ''
        body = ''

        def emit_para(pattrs, runs):
            nonlocal off, text
            inner = ''
            for t, a in runs:
                n = len(t)
                inner += f'<content{attrs_str(a)} startOffset="{off}" length="{n}" />'
                text += t
                off += n
            return f'<paragraph{attrs_str(pattrs)}>{inner}</paragraph>'

        for it in self.items:
            if it[0] == 'p':
                body += emit_para(it[1], it[2])
            elif it[0] == 'pb':
                body += '<page-break />'
            elif it[0] == 'table':
                rows = it[1]
                cols = max(len(r) for r in rows)
                spans = ','.join(['100'] * cols)
                body += f'<table tableName="Sabit" columnCount="{cols}" columnSpans="{spans}" border="borderCell">'
                for ri, r in enumerate(rows):
                    body += f'<row rowName="row{ri + 1}" rowType="dataRow">'
                    for ci in range(cols):
                        runs = r[ci] if ci < len(r) else [['', {}]]
                        runs = [x for x in runs if x[0]] or [[' ', {}]]
                        runs[-1] = [runs[-1][0] + '\n', runs[-1][1]]
                        body += '<cell>' + emit_para({'Alignment': '0'}, runs) + '</cell>'
                    body += '</row>'
                body += '</table>'

        f = esc_attr(self.font)
        footer = (f'<content size="8" foreground="-196608" startOffset="{off}" length="{len(FOOTER_TEXT)}" />')
        text += FOOTER_TEXT
        off += len(FOOTER_TEXT)
        footer += f'<content family="{f}" size="12" description="Gövde" startOffset="{off}" length="1" />'
        text += '\n\n'
        return ('<?xml version="1.0" encoding="UTF-8" ?> \n\n<template format_id="1.8" >\n'
                f'<content><![CDATA[{text}]]></content>'
                f'<properties><pageFormat mediaSizeName="1" leftMargin="{MARGIN}" rightMargin="{MARGIN}" '
                f'topMargin="{MARGIN}" bottomMargin="{MARGIN}" paperOrientation="1" headerFOffset="20.0" '
                'footerFOffset="20.0" /></properties>\n'
                '<elements resolver="hvl-default" >\n' + body +
                f'<footer><paragraph Alignment="1">{footer}</paragraph></footer>\n</elements>\n'
                f'<styles><style name="default" description="Geçerli" family="{f}" size="12" bold="false" '
                f'italic="false" foreground="-13421773" FONT_ATTRIBUTE_KEY="javax.swing.plaf.FontUIResource'
                f'[family={f},name={f},style=plain,size=12]" /><style name="hvl-default" family="{f}" '
                'size="12" description="Gövde" /></styles>\n</template>\n')


INLINE = re.compile(r'(\*\*.+?\*\*|__.+?__|(?<![\*\w])\*(?!\s).+?(?<!\s)\*(?![\*\w]))')


def inline_runs(s, base=None):
    """'**kalın** ve *italik*' -> [[metin, attrs], ...]"""
    base = dict(base or {})
    s = re.sub(r'\\([*_|])', lambda m: {'*': '\ue001', '_': '\ue002', '|': '\ue003'}[m.group(1)], s)
    out = []
    pos = 0
    for m in INLINE.finditer(s):
        if m.start() > pos:
            out.append([s[pos:m.start()], dict(base)])
        tok = m.group(0)
        a = dict(base)
        if tok.startswith('**'):
            a['bold'] = 'true'; inner = tok[2:-2]
        elif tok.startswith('__'):
            a['underline'] = 'true'; inner = tok[2:-2]
        else:
            a['italic'] = 'true'; inner = tok[1:-1]
        out.append([inner, a])
        pos = m.end()
    if pos < len(s):
        out.append([s[pos:], dict(base)])
    for r in out:
        r[0] = r[0].replace('\ue001', '*').replace('\ue002', '_').replace('\ue003', '|')
    return [r for r in out if r[0]] or [['', dict(base)]]


def label_tabs(label):
    return '\t\t' if len(label) < 8 else '\t'


def split_cells(line):
    cells = re.split(r'(?<!\\)\|', line.strip()[1:-1] if line.strip().endswith('|') else line.strip()[1:])
    return [c.strip() for c in cells]


def build(markup, font='Times New Roman'):
    doc = Doc(font)
    markup = markup.replace('\r\n', '\n').replace('\\\n', '\x00')
    lines = [ln.replace('\x00', '\n') for ln in markup.split('\n')]
    while lines and not lines[-1].strip():
        lines.pop()
    i = 0
    body_open = False  # son eklenen öğe gövde paragrafı mı (boş satır için)
    while i < len(lines):
        raw = lines[i]
        s = raw.strip()
        i += 1
        if not s:
            if not doc.append_newline():
                doc.empty()
            continue
        if s.startswith('|'):
            rows = [split_cells(s)]
            while i < len(lines) and lines[i].strip().startswith('|'):
                if not re.fullmatch(r'\|[\s:\-|]+\|?', lines[i].strip()):
                    rows.append(split_cells(lines[i]))
                i += 1
            rows = [r for r in rows if not all(re.fullmatch(r':?-+:?', c or '-') for c in r)]
            doc.table([[inline_runs(c) for c in r] for r in rows])
            continue
        if s == '---':
            doc.page_break(); continue
        if s.startswith('= '):
            doc.para({'Alignment': '1', 'LineSpacing': '0.5'}, inline_runs(s[2:] + '\n', {'bold': 'true'}))
        elif re.match(r'^@\d? ', s):
            ntabs = int(s[1]) if s[1].isdigit() else None
            body = s[3:] if ntabs is not None else s[2:]
            if '|' in body:
                label, value = body.split('|', 1)
            else:
                label, value = body, ''
            label, value = label.strip(), value.strip()
            lab = label + ('\t' * ntabs if ntabs is not None else label_tabs(label)) + ': '
            if value:
                doc.para({'Alignment': '3', 'LineSpacing': '0.5'},
                         [[lab, {'bold': 'true'}]] + inline_runs(value + '\n'))
            else:
                doc.para({'Alignment': '3', 'LineSpacing': '0.5'}, [[lab.rstrip() + '\n', {'bold': 'true'}]])
        elif s.startswith('## '):
            doc.para({'Alignment': '3', 'LineSpacing': '0.5'},
                     inline_runs(s[3:] + '\n', {'bold': 'true', 'underline': 'true'}))
        elif s.startswith('>> '):
            doc.para({'Alignment': '2', 'LineSpacing': '0.5'}, inline_runs(s[3:] + '\n'))
        elif s.startswith('<< '):
            doc.para({'Alignment': '0', 'LineSpacing': '0.5'}, inline_runs(s[3:] + '\n'))
        elif s.upper().startswith('İMZA:') or s.upper().startswith('IMZA:'):
            name = s.split(':', 1)[1].strip()
            if not name.startswith('Av.'):
                name = 'Av. ' + name
            doc.empty('2')
            doc.para({'Alignment': '2', 'LineSpacing': '0.5'}, [[name + '\n', {}]])
            doc.para({'Alignment': '2', 'LineSpacing': '0.5'}, [['e-imzalıdır\n', {}]])
        elif re.match(r'^(-|•|\d+[.)])\s', s):
            doc.para({'Alignment': '3', 'LeftIndent': INDENT, 'LineSpacing': '0.5'}, inline_runs(s + '\n'))
        else:
            doc.para({'Alignment': '3', 'FirstLineIndent': INDENT, 'LineSpacing': '0.5'},
                     inline_runs(s + '\n', {'resolver': 'hvl-default'}))
    return doc


def write_udf(xml, path):
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        z.writestr('content.xml', xml.encode('utf-8'))
    with open(path, 'wb') as f:
        f.write(buf.getvalue())


# ---------------------------------------------------------------- okuma
def load_xml(path):
    with open(path, 'rb') as f:
        data = f.read()
    if data[:2] == b'PK':
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            names = z.namelist()
            name = 'content.xml' if 'content.xml' in names else next(n for n in names if n.endswith('.xml'))
            extra = [n for n in names if n != name]
            return z.read(name).decode('utf-8'), extra
    return data.decode('utf-8'), []


def parse(xml):
    root = ET.fromstring(xml.encode('utf-8'))
    # Ofsetler CDATA'nın HAM metni üzerinden sayılır; "]]>" kaçışı (]]]]><![CDATA[>) varsa
    # ElementTree'nin birleştirdiği metin kayar. Bu yüzden ham bölümü doğrudan kesiyoruz.
    m = re.search(r'<content>\s*<!\[CDATA\[(.*?)\]\]>\s*</content>', xml, re.S)
    if m:
        full = m.group(1)
    else:
        content = root.find('content')
        full = (content.text or '') if content is not None else ''
    elements = root.find('elements')

    def runs_of(p):
        out = []
        for c in p:
            if c.tag == 'content':
                st = int(c.get('startOffset', 0)); ln = int(c.get('length', 0))
                a = {k: v for k, v in c.attrib.items() if k not in ('startOffset', 'length')}
                out.append({'text': full[st:st + ln].replace(']]]]><![CDATA[>', ']]>'), 'attrs': a})
            elif c.tag in ('tab',):
                st = int(c.get('startOffset', 0)); ln = int(c.get('length', 1))
                out.append({'text': full[st:st + ln] or '\t', 'attrs': {}})
            elif c.tag == 'space':
                st = int(c.get('startOffset', 0)); ln = int(c.get('length', 1))
                out.append({'text': full[st:st + ln] or ' ', 'attrs': {}})
            elif c.tag == 'image':
                out.append({'text': '[GÖRSEL]', 'attrs': {'image': 'true'}})
            elif c.tag == 'field':
                st = int(c.get('startOffset', 0)); ln = int(c.get('length', 0))
                out.append({'text': full[st:st + ln], 'attrs': {'field': c.get('fieldName', '')}})
        return out

    def walk(node, where):
        items = []
        for ch in node:
            if ch.tag == 'paragraph':
                items.append({'type': 'paragraph', 'where': where, 'attrs': dict(ch.attrib), 'runs': runs_of(ch)})
            elif ch.tag == 'table':
                rows = []
                for r in ch.iter('row'):
                    cells = []
                    for c in r.findall('cell'):
                        cells.append(' '.join(''.join(x['text'] for x in runs_of(p)).strip()
                                              for p in c.findall('paragraph')))
                    rows.append(cells)
                items.append({'type': 'table', 'where': where, 'attrs': dict(ch.attrib), 'rows': rows})
            elif ch.tag == 'page-break':
                items.append({'type': 'page-break', 'where': where})
            elif ch.tag in ('header', 'footer'):
                items.extend(walk(ch, ch.tag))
        return items

    items = walk(elements, 'body') if elements is not None else []
    props = root.find('properties/pageFormat')
    return {'format_id': root.get('format_id'), 'page': dict(props.attrib) if props is not None else {},
            'items': items, 'text': full}


def fmt_inline(runs, drop=()):
    out = ''
    for r in runs:
        t = r['text'].replace('*', '\\*').replace('|', '\\|').replace('\n', '\x00')
        a = r['attrs']
        if not t.strip():
            out += t; continue
        lead = t[:len(t) - len(t.lstrip())]; trail = t[len(t.rstrip()):]; core = t.strip()
        if a.get('bold') == 'true' and 'bold' not in drop:
            core = f'**{core}**'
        if a.get('italic') == 'true':
            core = f'*{core}*'
        if a.get('underline') == 'true' and 'underline' not in drop:
            core = f'__{core}__'
        out += lead + core + trail
    out = re.sub(r'\*\*\s*\*\*', ' ', out).rstrip('\x00 ')
    return out.replace('\x00', '\\\n')


def to_markup(doc):
    lines = []
    body = [x for x in doc['items'] if x['where'] == 'body']
    k = 0
    while k < len(body):
        it = body[k]
        k += 1
        if it['type'] == 'page-break':
            lines.append('---'); continue
        if it['type'] == 'table':
            for r in it['rows']:
                lines.append('| ' + ' | '.join(c.replace('|', '\\|') for c in r) + ' |')
            continue
        runs = it['runs']; a = it['attrs']
        raw = ''.join(r['text'] for r in runs)
        trailing = len(raw) - len(raw.rstrip('\n'))
        txt = raw.strip()
        al = a.get('Alignment', '0')
        allbold = runs and all(r['attrs'].get('bold') == 'true' for r in runs if r['text'].strip())
        allund = runs and all(r['attrs'].get('underline') == 'true' for r in runs if r['text'].strip())
        # imza bloğu: boş sağa yaslı + "Av. ..." + "e-imzalıdır"
        if (not txt and al == '2' and k + 1 < len(body) and body[k]['type'] == 'paragraph'
                and body[k + 1]['type'] == 'paragraph'):
            n1 = ''.join(r['text'] for r in body[k]['runs']).strip()
            n2 = ''.join(r['text'] for r in body[k + 1]['runs']).strip()
            if n1.startswith('Av.') and n2.lower() == 'e-imzalıdır':
                lines.append('İMZA: ' + n1); k += 2; continue
        if not txt:
            lines.append(''); continue
        first = runs[0]['text'] if runs else ''
        m = re.match(r'^(.*?)(\t+):\s?$', first.rstrip('\n'))
        if m and al == '3' and runs[0]['attrs'].get('bold') == 'true':
            label = m.group(1).strip()
            value = fmt_inline(runs[1:]) if len(runs) > 1 else ''
            n = len(m.group(2))
            mark = '@' if label_tabs(label) == '\t' * n else f'@{n}'
            lines.append(f'{mark} {label} | {value}'.rstrip())
        elif al == '1' and allbold:
            lines.append('= ' + fmt_inline(runs, drop=('bold',)))
        elif allbold and allund:
            lines.append('## ' + fmt_inline(runs, drop=('bold', 'underline')))
        elif al == '2':
            lines.append('>> ' + fmt_inline(runs))
        elif a.get('LeftIndent') and re.match(r'^(-|•|\d+[.)])\s', txt):
            lines.append(fmt_inline(runs))
        elif al in ('3',) and a.get('FirstLineIndent'):
            lines.append(fmt_inline(runs))
        else:
            lines.append(('<< ' if al == '0' else '') + fmt_inline(runs))
        lines.extend([''] * max(0, trailing - 1))
    return '\n'.join(lines).rstrip() + '\n'


def check(xml):
    problems = []
    try:
        doc = parse(xml)
    except ET.ParseError as e:
        return [f'XML ayrıştırılamadı: {e}']
    root = ET.fromstring(xml.encode('utf-8'))
    full = doc['text']
    spans = []
    for c in root.iter('content'):
        if c.get('startOffset') is None:
            continue
        st = int(c.get('startOffset')); ln = int(c.get('length', 0))
        if st + ln > len(full):
            problems.append(f'content startOffset={st} length={ln} metnin sonunu ({len(full)}) aşıyor')
        spans.append((st, ln))
    spans.sort()
    pos = 0
    for st, ln in spans:
        if st > pos:
            problems.append(f'{pos}-{st} arası metin hiçbir content öğesine bağlı değil')
        elif st < pos:
            problems.append(f'{st} konumunda üst üste binen content öğeleri')
        pos = max(pos, st + ln)
    if root.get('format_id') is None:
        problems.append('template format_id yok')
    if root.find('styles') is None:
        problems.append('styles bölümü yok')
    return problems


def main():
    ap = argparse.ArgumentParser(description='UYAP UDF okuma/oluşturma')
    sp = ap.add_subparsers(dest='cmd', required=True)
    o = sp.add_parser('oku'); o.add_argument('udf'); o.add_argument('--json', action='store_true')
    c = sp.add_parser('olustur'); c.add_argument('girdi'); c.add_argument('cikti')
    c.add_argument('--font', default='Times New Roman')
    x = sp.add_parser('xml'); x.add_argument('girdi'); x.add_argument('--font', default='Times New Roman')
    d = sp.add_parser('denetle'); d.add_argument('udf')
    a = ap.parse_args()

    if a.cmd == 'oku':
        xml, extra = load_xml(a.udf)
        doc = parse(xml)
        if a.json:
            doc.pop('text')
            json.dump(doc, sys.stdout, ensure_ascii=False, indent=1)
            print()
        else:
            sys.stdout.write(to_markup(doc))
        if extra:
            print(f'NOT: arşivde content.xml dışında dosyalar var: {", ".join(extra)}', file=sys.stderr)
    elif a.cmd in ('olustur', 'xml'):
        markup = sys.stdin.read() if a.girdi == '-' else open(a.girdi, encoding='utf-8').read()
        xml = build(markup, a.font).to_xml()
        probs = check(xml)
        if probs:
            print('UYARI: ' + '; '.join(probs), file=sys.stderr)
        if a.cmd == 'xml':
            sys.stdout.write(xml)
        else:
            write_udf(xml, a.cikti)
            print(f'Yazıldı: {a.cikti}')
    elif a.cmd == 'denetle':
        xml, _ = load_xml(a.udf)
        probs = check(xml)
        print('Sorun yok.' if not probs else '\n'.join('- ' + p for p in probs))
        sys.exit(1 if probs else 0)


if __name__ == '__main__':
    main()
