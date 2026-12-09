# UDF biçim notları

Kaynak: LexUDF (github.com/mustafayildiran/LexUDF) `js/core/xml.js`, `js/core/blocks.js` ve UYAP'ta doğrulanmış `tests/golden/*.xml` referansları.

## Arşiv
- ZIP, tek giriş: `content.xml` (UTF-8). Sıkıştırma deflate. UYAP Doküman Editörü'nün kendi kaydettiği dosyalarda başka girişler (ör. imza dosyaları) olabilir; okurken yok sayılır.

## content.xml iskeleti
```xml
<?xml version="1.0" encoding="UTF-8" ?>
<template format_id="1.8" >
<content><![CDATA[...belgenin tüm metni...]]></content>
<properties><pageFormat mediaSizeName="1" leftMargin="42.525..." rightMargin="..." topMargin="..." bottomMargin="..." paperOrientation="1" headerFOffset="20.0" footerFOffset="20.0" /></properties>
<elements resolver="hvl-default" >
  <paragraph Alignment="1" LineSpacing="0.5"><content bold="true" startOffset="0" length="5" /></paragraph>
  ...
  <footer><paragraph Alignment="1">...</paragraph></footer>
</elements>
<styles><style name="default" .../><style name="hvl-default" family="Times New Roman" size="12" description="Gövde" /></styles>
</template>
```

## Kurallar
- Her `<content>` öğesi CDATA metninden `startOffset`'ten başlayıp `length` kadar karakteri kapsar. Parçalar boşluksuz ve çakışmasız art arda gelir; footer metni de aynı CDATA'nın sonundadır.
- Uzunluk **kod noktası** sayısıdır (JS `.length` değil; emoji 1 sayılır).
- Her paragrafın son parçası `\n` ile biter.
- CDATA içinde `]]>` geçerse `]]]]><![CDATA[>` olarak bölünür; LexUDF ofseti bu kaçışlı hâl üzerinden sayar.
- Kontrol karakterleri (\x00–\x08, \x0B, \x0C, \x0E–\x1F) silinir.

## Paragraf öznitelikleri
| Öznitelik | Değer |
|---|---|
| Alignment | 0 sola, 1 orta, 2 sağa, 3 iki yana yaslı |
| LineSpacing | 0.5 (UYAP varsayılanı, tek satır görünür) |
| FirstLineIndent | 25.51181 pt = 0,9 cm ilk satır girintisi |
| LeftIndent | sol girinti (pt) |

## Parça (content) öznitelikleri
`bold`, `italic`, `underline` ("true"), `family`, `size`, `foreground` (Java RGB tamsayısı, ör. -196608 kırmızımsı), `resolver="hvl-default"` (gövde stili).

## Kalıplar (LexUDF blocks.js)
- Ortalı kalın başlık: `Alignment=1`, tek kalın parça.
- Etiket satırı: `Alignment=3`, kalın `ETİKET\t\t: ` + düz değer.
- Bölüm başlığı: kalın + altı çizili.
- Gövde: `Alignment=3 FirstLineIndent=25.51181`, `resolver=hvl-default`.
- İmza: sağa yaslı boş satır + `Av. Ad Soyad` + `e-imzalıdır`.
- Footer: 8 punto kırmızı "5070 Sayılı Kanuna Göre Güvenli Elektronik İmza ile İmzalanmıştır." + 12 punto `\n`.

## Doğrulanmamış
Tablo (`<table><row><cell><paragraph>`), `<page-break/>`, `<image>`: okuyucu bunları tanır; yazıcının tablo/sayfa sonu çıktısı UYAP'ta test edilmedi.
