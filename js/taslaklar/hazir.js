// "Taslaklarım" bölümünün hazır başlangıç taslakları.
// Kullanıcı bunları kopyalayıp dilediği gibi değiştirir; değiştirilen sürüm cihazda saklanır.
// [Köşeli] alanlar indirmeden önce formdan doldurulur. [Avukat Adı], [Baro Sicil],
// [Vergi Dairesi], [Büro Adresi] ve [Bugün] profilden/tarihten kendiliğinden gelir.

export const HAZIR_TASLAKLAR = [
  {
    id: 'hazir-mazeret',
    ad: 'Mazeret Dilekçesi (Duruşma)',
    dosyaAdi: '[Mahkeme] [Esas No] Mazeret',
    metin: `= [Mahkeme] MAHKEMESİNE

@ DOSYA NO | [Esas No] Esas
@ [Taraf Sıfatı] | [Müvekkil]
@ VEKİLİ | Av. [Avukat Adı]
@ KONU | Mazeret bildirimi ve duruşmanın ertelenmesi talebidir.
@ AÇIKLAMALAR |
Yukarıda esas numarası yazılı dosyanın [Duruşma Tarihi] günü saat [Duruşma Saati] itibarıyla yapılacak duruşmasına, [Mazeret Nedeni] nedeniyle katılamayacağım.
Mazeret belgem ekte sunulmuştur.

## SONUÇ VE İSTEM
Açıklanan nedenlerle mazeretimin kabulü ile duruşmanın başka bir güne ertelenmesini, yeni duruşma gününün tarafıma tebliğini saygılarımla vekâleten talep ederim.

>> [Bugün]
İMZA: Av. [Avukat Adı]`
  },
  {
    id: 'hazir-erisim',
    ad: 'Dosyaya Erişim Yetkisi Talebi',
    dosyaAdi: '[Mahkeme] [Esas No] Erisim Talebi',
    metin: `= [Mahkeme] MAHKEMESİNE

@ DOSYA NO | [Esas No] Esas
@ [Taraf Sıfatı] | [Müvekkil]
@ VEKİLİ | Av. [Avukat Adı]
@ KONU | Vekaletnamenin dosyaya kabulü ile UYAP üzerinden dosyaya erişim yetkisi tanımlanması talebidir.
@ AÇIKLAMALAR |
Mahkemenizin yukarıda esas numarası yazılı dosyasında [Taraf Sıfatı] [Müvekkil] vekili olarak görev almış bulunmaktayım. Vekaletnamem ekte sunulmuştur.
Vekaletnamemin dosyaya kabulü ile UYAP Avukat Portal üzerinden dosyayı inceleyebilmem ve evrak sunabilmem için tarafıma erişim yetkisi tanımlanmasını saygılarımla vekâleten talep ederim.

İMZA: Av. [Avukat Adı]`
  },
  {
    id: 'hazir-bos',
    ad: 'Boş Dilekçe İskeleti',
    dosyaAdi: '[Mahkeme] [Esas No] Dilekce',
    metin: `= [Mahkeme] MAHKEMESİNE

@ DOSYA NO | [Esas No]
@ [Taraf Sıfatı] | [Müvekkil]
@ VEKİLİ | Av. [Avukat Adı]
@ KONU | [Konu]
@ AÇIKLAMALAR |
[Açıklama]

## SONUÇ VE İSTEM
[Talep]

İMZA: Av. [Avukat Adı]`
  }
];
