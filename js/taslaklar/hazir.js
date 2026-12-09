// "Taslaklarım" bölümünün hazır başlangıç taslakları.
// Kullanıcı bunları dilediği gibi değiştirir, çoğaltır, yenilerini ekler; hepsi cihazda saklanır.
//
// [Köşeli] alanlar:
//  - UYAP Portal'daki LexUDF düğmesiyle indirirken AÇIK DOSYADAN dolar:
//      [Makam]            "İSTANBUL 5. ASLİYE HUKUK MAHKEMESİNE" / "YALOVA CUMHURİYET BAŞSAVCILIĞINA"
//      [Mahkeme]          dosya başlığındaki ad, olduğu gibi (büyük harf)
//      [Esas No] [Dosya No] [Soruşturma No]
//      [Müvekkil] [Taraf Sıfatı] [Karşı Taraf] [Karşı Taraf Sıfatı]
//      [Vekil Sıfatı]     VEKİLİ / MÜDAFİ     [Unvan]  "DAVACI VEKİLİ" / "MÜDAFİ"
//  - Profilden/tarihten: [Avukat Adı] [Baro Sicil] [Vergi Dairesi] [Büro Adresi] [Bugün]
//  - Diğerleri (ör. [Karar No], [Duruşma Tarihi]) indirirken küçük bir formda sorulur.
// Panelden indirirken bütün alanlar formda gösterilir.

export const HAZIR_TASLAKLAR = [
  {
    id: 'hazir-erisim',
    ad: 'Dosyaya Erişim Yetkisi Talebi',
    dosyaAdi: 'Erisim Talebi [Esas No] [Müvekkil]',
    portal: true,
    metin: `= T.C.
= [Makam]

@ DOSYA NO | [Esas No]
@ [Taraf Sıfatı] | [Müvekkil]
@ [Vekil Sıfatı] | Av. [Avukat Adı]
@ KONU | Vekaletnamenin dosyaya kabulü ile UYAP üzerinden dosyaya erişim yetkisi tanımlanması talebidir.
@ AÇIKLAMALAR |
Yukarıda numarası yazılı dosyada [Taraf Sıfatı] [Müvekkil] vekili olarak görev almış bulunmaktayım. Vekaletnamem ekte sunulmuştur.
Vekaletnamemin dosyaya kabulü ile UYAP Avukat Portal üzerinden dosyayı inceleyebilmem ve evrak sunabilmem için tarafıma erişim yetkisi tanımlanmasını saygılarımla vekâleten talep ederim.

İMZA: Av. [Avukat Adı]`
  },
  {
    id: 'hazir-mazeret',
    ad: 'Mazeret Dilekçesi (Duruşma)',
    dosyaAdi: 'Mazeret [Esas No] [Müvekkil]',
    portal: true,
    metin: `= T.C.
= [Makam]

@ DOSYA NO | [Esas No]
@ [Taraf Sıfatı] | [Müvekkil]
@ [Vekil Sıfatı] | Av. [Avukat Adı]
@ KONU | Mazeret bildirimi ve duruşmanın ertelenmesi talebidir.
@ AÇIKLAMALAR |
Yukarıda numarası yazılı dosyanın [Duruşma Tarihi] günü saat [Duruşma Saati] itibarıyla yapılacak duruşmasına, [Mazeret Nedeni] nedeniyle katılamayacağım. Mazeret belgem ekte sunulmuştur.
Açıklanan nedenlerle mazeretimin kabulü ile duruşmanın başka bir güne ertelenmesini, yeni duruşma gününün tarafıma bildirilmesini saygılarımla vekâleten talep ederim.

>> [Bugün]
İMZA: Av. [Avukat Adı]`
  },
  {
    id: 'hazir-inceleme',
    ad: 'Soruşturma Dosyasını İnceleme Talebi',
    dosyaAdi: 'Inceleme Talebi [Soruşturma No]',
    portal: true,
    metin: `= T.C.
= [Makam]

@ SORUŞTURMA NO | [Soruşturma No]
@ [Taraf Sıfatı] | [Müvekkil]
@ [Vekil Sıfatı] | Av. [Avukat Adı]
@ KONU | Avukatın soruşturma dosyasını inceleme talebi (Portal)
@ AÇIKLAMALAR |
Başsavcılığınızın yukarıda numarası belirtilen soruşturma dosyasının, UYAP Avukat Portal üzerinden tarafımızca incelenebilmesi ve dosya kapsamında bulunan belgelere erişim sağlanabilmesi için gerekli yetkilendirmenin yapılmasını vekâleten talep ederim.

İMZA: Av. [Avukat Adı]`
  },
  {
    id: 'hazir-cmk',
    ad: 'CMK Müdafi / Vekil Kaydı',
    dosyaAdi: 'CMK Kayit [Soruşturma No]',
    portal: true,
    metin: `= T.C.
= [Makam]

@ SORUŞTURMA NO | [Soruşturma No]
@ [Taraf Sıfatı] | [Müvekkil]
@ [Vekil Sıfatı] | Av. [Avukat Adı]
@ KONU | CMK uyarınca zorunlu [Vekil Sıfatı] kaydımızın yapılması ve dosya erişim yetkisi verilmesi talebidir.
@ AÇIKLAMALAR |
Başsavcılığınızın yukarıda soruşturma numarası belirtilen dosyasında, Ceza Muhakemesi Kanunu kapsamında görevlendirilmiş bulunmaktayım. Görevlendirmeye ilişkin işlemlerin yürütülmesi amacıyla dosyada kaydımın yapılmasını vekâleten talep ederim.

İMZA: Av. [Avukat Adı]`
  },
  {
    id: 'hazir-gerekceli',
    ad: 'Gerekçeli Kararın Tebliği ve Avans İadesi',
    dosyaAdi: 'Gerekceli Karar [Esas No]',
    portal: true,
    metin: `= T.C.
= [Makam]

@ DOSYA NO | [Esas No] E., [Karar No] K.
@ [Taraf Sıfatı] | [Müvekkil]
@ [Vekil Sıfatı] | Av. [Avukat Adı]
@ KONU | Gerekçeli kararın tebliğe çıkarılması ve artan gider avansının iadesi talebidir.
@ AÇIKLAMALAR |
Mahkemenizin yukarıda esas numarası belirtilen dosyasında verilen kararın tebliğe çıkarılmasını ve artan gider avansının tarafımıza iadesini vekâleten talep ederiz.

İMZA: Av. [Avukat Adı]`
  },
  {
    id: 'hazir-kesinlesme',
    ad: 'Kesinleştirme Talebi',
    dosyaAdi: 'Kesinlesme Talebi [Esas No]',
    portal: true,
    metin: `= T.C.
= [Makam]

@ DOSYA NO | [Esas No] E., [Karar No] K.
@ [Taraf Sıfatı] | [Müvekkil]
@ [Vekil Sıfatı] | Av. [Avukat Adı]
@ KONU | Kararın kesinleştirilmesi ve şerh verilmesi talebidir.
@ AÇIKLAMALAR |
Mahkemenizce verilen kararın kesinleşmesine ilişkin şartların oluştuğu gözetilerek kesinleşme şerhinin düzenlenmesini vekâleten talep ederiz.

İMZA: Av. [Avukat Adı]`
  },
  {
    id: 'hazir-bos',
    ad: 'Boş Dilekçe İskeleti',
    dosyaAdi: 'Dilekce [Esas No] [Müvekkil]',
    portal: false,
    metin: `= T.C.
= [Makam]

@ DOSYA NO | [Esas No]
@ [Taraf Sıfatı] | [Müvekkil]
@ [Vekil Sıfatı] | Av. [Avukat Adı]
@ KONU | [Konu]
@ AÇIKLAMALAR |
[Açıklama]

## SONUÇ VE İSTEM
[Talep]

İMZA: Av. [Avukat Adı]`
  }
];
