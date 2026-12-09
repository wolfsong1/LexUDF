---
name: udf
description: UYAP UDF (.udf) belgelerini okur, metne çevirir, düzenler ve sıfırdan UYAP uyumlu UDF oluşturur. Kullanıcı bir .udf dosyası paylaştığında, "UDF'ye çevir", "UDF olarak ver", "UYAP'a yüklenecek dosya", "UYAP Doküman Editörü" dediğinde ya da bir dilekçenin UYAP'a yüklenecek hâlini istediğinde kullan.
---

# UDF: UYAP belge biçimi

UDF, içinde tek bir `content.xml` bulunan bir ZIP arşividir. `content.xml` üç parçadan oluşur:

- `<content><![CDATA[...]]></content>`: belgenin bütün düz metni, tek parça.
- `<elements>`: paragraflar (`<paragraph Alignment=...>`), her paragrafın içinde `<content startOffset=".." length=".." bold="true" .../>` parçaları. Biçim bilgisi buradadır; metin ofsetle yukarıdaki CDATA'dan kesilir. Ofsetler **kod noktası** sayar.
- `<styles>`: yazı tipi ve boyut.

Ayrıntılı biçim notları: `references/bicim.md`.

Elle XML yazma. Ofset hesabı tek karakterde kayarsa UYAP dosyayı bozuk açar. Her zaman `scripts/udf.py` kullan. Betik yalnız Python standart kütüphanesiyle çalışır.

## Okuma

```bash
python3 scripts/udf.py oku dilekce.udf          # işaretli metin
python3 scripts/udf.py oku dilekce.udf --json   # tüm paragraf ve biçim ayrıntısı, tablolar
python3 scripts/udf.py denetle dilekce.udf      # ofset/yapı tutarlılığı
```

Okuma çıktısı aşağıdaki işaretli metin biçimindedir. Kullanıcıya özetlerken işaretleri değil, içeriği aktar.

## Oluşturma

1. Metni aşağıdaki biçimde bir `.txt` dosyasına yaz.
2. `python3 scripts/udf.py olustur girdi.txt "Dosya Adı.udf" [--font Cambria]` çalıştır. Varsayılan yazı tipi Times New Roman.
3. `python3 scripts/udf.py denetle "Dosya Adı.udf"` ile kontrol et, sonra `oku` ile geri okuyup metni gözden geçir.
4. Dosyayı kullanıcıya gönder. Dosya adında mahkeme, esas no ve kısa konu olsun (ör. `Istanbul 5 Asliye Hukuk 2025-123 Mazeret.udf`).

Mevcut bir UDF'yi düzenlemek için: `oku` → metni düzenle → `olustur`. Yalnızca bu biçimin taşıdığı özellikler korunur (aşağıya bak).

### İşaretli metin biçimi

```
= T.C.                               ortalı, kalın satır
= İSTANBUL 5. ASLİYE HUKUK MAHKEMESİNE
                                     boş satır: önceki paragrafa satır sonu ekler
@ DOSYA NO | 2025/123 Esas           "ETİKET<sekme>: değer", etiket kalın, sekmeler hizalanır
@2 DOSYA NO | ...                    sekme sayısını elle ver (varsayılan: <8 karakter → 2, değilse 1)
@ AÇIKLAMALAR |                      değersiz etiket
## DELİLLER                          kalın + altı çizili bölüm başlığı
Düz satır                            iki yana yaslı, ilk satırı 0,9 cm girintili gövde paragrafı
Paragraf içinde satır kırmak için\   satırı ters bölü ile bitir
1. Madde / - Madde                   sol girintili liste satırı
>> Sağa yaslı satır
<< Sola yaslı, girintisiz satır
| Sütun 1 | Sütun 2 |                tablo (bkz. sınırlar)
---                                  sayfa sonu
İMZA: Av. Ad Soyad                   sağa yaslı imza bloğu: boş satır, "Av. Ad Soyad", "e-imzalıdır"
```

Satır içi: `**kalın**`, `*italik*`, `__altı çizili__`. Bu karakterleri metinde olduğu gibi yazmak için `\*`, `\_`, `\|`.

Belgenin altına UYAP'ın e-imza dipnotu ("5070 Sayılı Kanuna Göre Güvenli Elektronik İmza ile İmzalanmıştır.") kendiliğinden eklenir; metne yazma.

### Dilekçe iskeleti

UYAP'ta yaygın düzen: `= T.C.` (isteğe bağlı) → `= MAHKEMESİNE` başlığı → boş satır → `@` satırları (DOSYA NO, taraflar, VEKİLİ, KONU) → `@ AÇIKLAMALAR |` → gövde paragrafları → gerekiyorsa `## HUKUKİ NEDENLER`, `## DELİLLER`, `## SONUÇ VE İSTEM` → boş satır → `İMZA:`. İçerik kuralları için `dilekce-ustasi` becerisi varsa onu da kullan.

## Sınırlar

- Üretici LexUDF'in UYAP'ta doğrulanmış çekirdeğiyle aynı XML'i üretir: LexUDF'in 40 golden belgesinin hepsi okunup yeniden üretildiğinde metin birebir aynı çıkar, 28'i bayt bayt aynıdır (kalan farklar yalnızca biçimsel `resolver` öznitelikleri ve boş paragrafların birleşmesi).
- **Tablo, sayfa sonu ve liste girintisi yazımı UYAP'ta henüz doğrulanmadı.** Bunları kullanırsan kullanıcıya dosyayı UYAP Doküman Editörü'nde açıp kontrol etmesini söyle.
- Okuyucu UYAP'ın ürettiği görselleri `[GÖRSEL]` diye gösterir, yazıcı görsel ekleyemez. Yazı boyutu, renk, özel sekme durakları gibi ayrıntılar `oku`'da (`--json`) görünür ama işaretli metne geçmez; düzenleyip yeniden üretirken kaybolur. Böyle bir belgeyi düzenlemeden önce kullanıcıyı uyar.
- UDF imzasızdır. E-imza UYAP'ın imza uygulamasında, kullanıcının kartı ve PIN'iyle atılır; bunu yapamazsın.
