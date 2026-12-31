# İstek listesi

Kullanım sırasında gelen istekler. Derleme komutu **"OK"** (24.11.2026'dan itibaren; eskiden "Derle"): yalnız "OK" yazılınca
bekleyenler öncelik sırasına konup birlikte uygulanır.

**Soru sorma şekli (28.11.2026):** Birden çok madde sorulacaksa her madde ayrı soru olarak, altında cevap yeri (seçenekler + "Diğer" ile serbest yazı) olacak şekilde sorulur; en sona "Başlayayım mı?" gibi genel soru eklenir.

## Bekleyen istekler

### 1. Telefon arayüzü — kalan aşamalar (26.11.2026 isteğinin devamı)
1. aşama (kabuk + İşler) 29. derlemede tamamlandı. Kalanlar telefona özel yazılacak (şimdilik bilgisayar sayfası telefon kabuğunda açılıyor):
- **Cariler:** arama, cari kartı (vergi / iletişim), ekstre kart görünümü, tahsilat / ödeme girme.
- **Satış fişi ve stok:** hızlı satış, stok arama, barkod okutma (kamera).
- **Panel ve raporlar:** özet rakamlar, kasa / banka, KDV durumu.

### 2. Teklif / proforma ve alış faturası telefonda sade (32. derlemedeki satış fişi düzeniyle)
Satış fişi 32. derlemede yapıldı; aynı düzen (kalem kartı, tam ekran kalem düzenleme, alt toplam çubuğu, ⋯ menüsü) teklif / proforma ve alış faturasına uygulanacak.

### 3. (Hatırlatma) Güncellemede şifre onayını tekrar aç
Kullanıcı "bir sonraki komutumla tekrar ekleriz" dedi (26.11.2026). Komut gelince `SIFRE_ONAYI = true` (iki dosya), test/guncelleme_testi.js'te şifre adımları geri.

### 4. İnternet / sunucu kesintisinde iş akışı durmasın (çevrimdışı çalışma) (07.12.2026)
- Kullanıcı Windows exe sordu; amaç "ara sıra internet gitmesi, sunucuda sorun olduğunda düzeltilene kadar iş akışı
  kesilmesin". Exe yerine mevcut programa çevrimdışı mod. Ayrıntılar kullanıcıya soruldu.

### 4. İnternet / sunucu kesintisinde iş akışı durmasın (çevrimdışı çalışma) (07.12.2026)
- Kullanıcı Windows exe sordu; amaç "ara sıra internet gitmesi, sunucuda sorun olduğunda düzeltilene kadar iş akışı
  kesilmesin". Exe yerine mevcut programa çevrimdışı mod. Ayrıntılar kullanıcıya soruldu.

### 4. Windows masaüstü uygulaması (exe): tüm veriler bilgisayarda, sunucuyla eşitlenen (07.12.2026)
- Kullanıcı (54'ten sonra): "Hayır istediğim bu değil; masaüstü Windows'ta çalışabilen exe, verilerin eşitlendiği,
  tüm verilerimin bilgisayarımda da olduğu." 54 (tarayıcıda çevrimdışı) yerinde kalır; bu ayrı proje. Ayrıntılar soruldu.

## İsteğe bağlı fikirler
- **Gider menüsü (askıda — kullanıcı 02.12.2026: "şimdilik askıya alalım"):** kira, personel maaşı, SGK / vergi, yakıt,
  araç bakım / arıza vb. giderler. Önerilen taslak: Finans → "Giderler"; tür listesi (Ayarlar'dan düzenlenir); hangi hesaptan
  ödendiği ya da "henüz ödenmedi"; kira / maaş için "her ay tekrarla" (ödenecek olarak düşer, tek dokunuşla Ödendi);
  araç plakası / personel seçimi ve fiş fotoğrafı; yönetici + muhasebe girer, teknisyen yalnız kendi yakıt / araç masrafını
  fotoğrafla girer; ay toplamı, türlere göre dağılım, aylık gider raporu, panelde "Bu ay gider". Kâr hesabına etkisi sorulacak.
- **İptal edildi (kullanıcı 24.11.2026 23:36, "ilk 2 iş iptal, onları istemiyorum"):** ekibe atanan işe "Servis" kalemi eklenmesi;
  cari açarken vergi numarası ile sorgulama.
- **Mysoft entegrasyonu (beklemede — kullanıcı 24.11.2026: "şimdilik dursun"):** gelen e-Faturaları Mysoft API'den otomatik
  çekip "Fatura yükle" akışına düşürme; onaylı satış fişinden e-Fatura / e-Arşiv kesme. Gerekenler: Mysoft'tan API kullanıcısı
  + test hesabı + API dokümanı; şifre sunucuda gizli girilir.
- Excel'den toplu ürün ve cari (açılış bakiyesi) aktarımı.
- Teklif / proforma / teslim formunu WhatsApp'tan link olarak gönderme; vadesi geçenlere hatırlatma mesajı.
- Yedeklerin ikinci bir konuma (ör. Google Drive) otomatik kopyalanması.
- Logonun yüksek çözünürlüklü orijinal dosyası gelirse Ayarlar'dan değiştirilmesi (şu anki logo e-posta imzasından kırpıldı, ~300 px).

## Bekleyenler

### 21.12.2026 — Tarama sonucu, kullanıcı "şimdilik kalsın" dedi
- Eksik: güncelleme şifre onayı kapalı (SIFRE_ONAYI = false) — açılması önerildi.
- Eksik: uzak yedek kopyası yalnız UZAK_YEDEK_HEDEF ayarlıysa; sunucuda ayar ve geri yükleme denemesi kontrol edilmeli.
- Eksik: 8 eski test başarısız (borc_alacak, kdv_testi, stoksuz, panel_widget, panel_uyari, mobil_kabuk, mobil_testi, rol_testi).
- Eksik: teknisyen saha ekranında "Parça bul" / müşteri cihazından sorma yok.
- Öneri: toner/sarf tüketim tahmini ve hatırlatma (envanter + uyumluluk listesi → tek dokunuşla fiş).
- Öneri: sözleşmeli müşteriye periyodik bakım işi otomatik havuza.
- Öneri: iş bitince müşteriye WhatsApp özet + imzalı form linki.
- Öneri: vadesi geçenlere hazır WhatsApp tahsilat mesajı.
- Öneri: B2B alış fiyatı artınca satış fiyatı / kâr uyarısı.

## Tamamlananlar

### 31.12.2026 — 143: Yanlış girilen devir düzeltilir / silinir
- Cari → Devir / düzeltme penceresinde "Girilmiş devirler" listesi: her devirde ✎ Düzelt (doğru tutar, tarih, açıklama) ve 🗑 Sil. Ekstredeki devir satırında da "✎ düzelt" bağlantısı.
- Kayıt fiziksel olarak silinmez: eski devir iptal edilir (işlem kayıtlarında iz kalır), düzeltmede yenisi yazılır; bakiye hemen doğru tutara iner. Yalnız yönetici / muhasebe; yalnız o carinin devir kayıtları.
- Test: devir_duzelt_testi (13/13).

### 31.12.2026 — 142: Masaüstü uygulaması yeni sürümü kendiliğinden görür
- Sorun: iş detayında İş özeti / fişteki malzemeler görünmüyordu. Ekran eski sürümdü: masaüstü uygulamasının sürüm numarası (masaustu/SURUM = 1.0.2) 83. derlemeden beri değişmediği için uygulama "güncel" sanıyor, yeni derlemeleri hiç indirmiyordu.
- Sürüm artık "1.0.2+st-vNNN" (lib/surum.js; derleme numarası sw.js'ten): her derlemede değişir. Masaüstü uygulaması sunucudaki sürümü 10 dk'da bir yoklar; yeni sürüm varsa ekranda "Masaüstü uygulamasının yeni sürümü hazır — Şimdi güncelle" bildirimi çıkar.
- Bir kereye mahsus: eski uygulamada bu bildirim olmadığından Menü → Masaüstü uygulaması → Uygulamayı güncelle elle yapılmalı.

### 31.12.2026 — 141: İş detayında iş özeti ve fişteki malzemeler
- İş detayının sağ üstünde "İş özeti": Oluşturan (kim, ne zaman), Atanan (ekip, plan), Sahaya giden (teknisyen, saat), İşi bitiren (kim, saat, süre), Kullanılan (kalem sayısı ve ilk kalemler), Teslim alan (ad, telefon, imzalı / imzasız, teknisyen), Satış fişi (no, durum, tutar, kesen). Olmamış adımlar soluk.
- Malzemeler: işte malzeme eklenmediyse "Henüz malzeme eklenmedi" yerine satış fişindeki kalemler (ürün / işçilik, miktar, yönetici ve muhasebeye fiyat ve tutar) görünür; malzeme de varsa altında "Satış fişine yansıyan kalemler". Teknisyene fiyat gönderilmez. Telefon iş ekranında da var.
- Test: is_ozeti_testi (15/15).

### 31.12.2026 — 140: İş durum renkleri
- Başlanmayan kırmızı (Havuzda koyu kırmızı, Planlandı açık kırmızı), devam eden sarı (Sahada; dış servisteki cihaz da sarı), biten yeşil (Tamamlandı açık yeşil, Fişi kesildi dolu yeşil). İptal gri ve üstü çizili. Durum rozetinin geçtiği her yerde (iş listeleri, iş detayı, panel, cari geçmişi).

### 31.12.2026 — 139: Satış Fişleri listesinde "Fiyat bekleyen"
- Durum süzgecine "Fiyat bekleyen" eklendi: fiyatı girilmemiş satırı olan taslak fişler (tarih aralığından bağımsız, eski tarihliler de).
- Bu fişlerin durumu listede kırmızı "Fiyat bekliyor · N" rozetiyle görünür; varsa listenin üstünde uyarı şeridi ve "Fiyat bekleyenleri göster" düğmesi.
- Fiyat girilip fiş kapanınca listeden düşer. Test: fis_listesi_fiyat_bekleyen_testi (8/8).

### 31.12.2026 — 138: Fiyatı girilmemiş satış fişi kapanmaz, "Fiyat bekleyen"de kalır
- İçinde fiyatı 0 olan tek bir satır bile varsa satış fişi onaylanamaz (sunucu kuralı: satis_fisi_onayla, db/056). Önceki "yine de onayla?" sorusu kalktı; bilgisayarda ilk fiyatsız satırın fiyat kutusuna, telefonda o kalemin penceresine gidilir.
- Taslak fiş ekranında fiyatsız satırın fiyat kutusu kırmızı.
- Fiyatlandırma sayfasında yeni bölüm "Fiyatı girilmemiş satış fişleri" (fiş, cari, tarih, fiyatsız / toplam satır, Fiyat gir). İşten gelen fişler iş satırında kalır, tekrar listelenmez. Menü sayacı ve paneldeki "Fiyat bekleyen" bu fişleri de sayar.
- Test: fiyatsiz_fis_testi (15/15).

### 31.12.2026 — 137: Liste sayfalarında küp görünüm
- Liste sayfalarının başlığında ▦ düğmesi: Cariler, Ürünler / Stok, İş Havuzu, Tüm İşler, Dış Servis, Satış Fişleri, Teklif / Proforma, Alış Faturaları, Faturalar (gelen / giden), Resmi faturalar, Kasa / Banka, Envanter, Fiyatlandırma, Silinenler.
- Basınca satırlar kart kart ızgarada (bilgisayarda satırda 4–5, telefonda 2): üstte kalın başlık, altında etiketli bilgiler, bakiye / toplam kalın. Karta tıklamak satıra tıklamakla aynı. Düğme ☰ olur, basınca listeye döner.
- Tercih her sayfa için ayrı, bu cihazda hatırlanır. Arama / filtre / sayfa değişiminde görünüm korunur. Sayfaların kodu değişmedi (public/js/kupGorunum.js tabloyu CSS ile karta çevirir; etiketi olmayan hücreye sütun başlığı yazılır).
- Test: kup_gorunum_testi (23/23).

### 31.12.2026 — 136: Yeni dönem temizliği düğmesiz, güncellemede bir kez
- Kullanıcı isteği: düğme / ekran olmasın, bu bir kereye mahsus, bir daha böyle bir şey olmasın. 135'teki Ayarlar → Yeni dönem sekmesi ve /bakim/temiz-baslangic adresi tamamen kaldırıldı.
- Temizlik db/055_yeni_donem_temizligi.sql ile "Programı güncelle"de sunucuda bir kez çalışır (sema_gecmisi; bir daha asla çalışmaz). Kalanlar / silinenler 135'tekiyle aynı.
- Silinen her satır önce aynı veritabanında arsiv_2026 şemasına kopyalanır (program bu şemayı görmez). Güncelleme 3 Ocak 2027 veya sonrasında uygulanırsa hiçbir şey silinmez. Masaüstü kopyası sunucudan baştan alınır.
- /dosya gizli dosya düzeltmesi (135) yerinde. Test: yeni_donem_testi (18/18).

### 31.12.2026 — 135: Yeni döneme temiz başlangıç (eski programdan geçiş)
- Ayarlar → **Yeni dönem** (yalnız yönetici): şifre + "TEMİZLE" yazıp son onayla, tek seferlik.
- Kalır: cari kartlar, Notlar (fotoğraflarıyla; iş bağlantıları kalkar), takvim notları, kullanıcılar, ekipler, firma ayarları / kaşe / logo, form tasarımları, kasa-banka hesap tanımları, ekip mesajları, Mysoft ve bayi ayarları, işlem kayıtları.
- Silinir: stok kartları ve hareketleri, tüm cari hareketler (bakiyeler), işler / havuz / dış servis / malzeme / iş fotoğrafları / teslim imzaları, satış fişleri, alış faturaları, teklif / proforma, kasa-banka hareketleri, e-Fatura listesi (ödendi işaretleriyle), müşteri cihazları, teklif çalışma, uyumluluk listesi, silinenler kutusu. Fiş / teklif / proforma numaraları 1'den başlar.
- Önce silinecek her şey sunucuda dosyalar/yedek/temiz-baslangic-*.json.gz olarak arşivlenir. Tek işlemde yapılır (hata olursa hiçbir şey silinmez); kural tetikleyicileri yalnız o işlem için kapatılır, masaüstü eşitlemesi silmeleri alır.
- Güvenlik düzeltmesi: /dosya/ adresinden gizli dosyalar (.gizli-anahtar) ve yedek/ arşivleri artık indirilemiyor (önceden giriş yapmış herkes şifreleme anahtarını indirebiliyordu).
- Test: temiz_baslangic_testi (25/25).

### 26.12.2026 — 134: Şifremi unuttum Telegram'sız (yönetici geçici şifre verir)
- Telegram kullanılmayacak: 133'teki kodlu yöntem kaldırıldı (db/054 sifre_sifirlama tablosunu siler).
- Giriş ekranında "Şifremi unuttum" → kullanıcı adı → yöneticilere telefon bildirimi; yönetici panelinde turuncu uyarı ve Ayarlar → Kullanıcılar'da "🔑 Şifresini unuttu" rozeti + "Geçici şifre ver" düğmesi (Düzenle penceresinde de var).
- Geçici şifre (xxxx-xxxx, karışan harf yok) bir kez gösterilir; Kopyala ve kullanıcının telefonu kayıtlıysa "WhatsApp ile gönder". Eski şifre ve oturumlar geçersiz olur.
- Kullanıcı geçici şifreyle girince "Yeni şifrenizi belirleyin" ekranı çıkar; kendi şifresini (geçiciden farklı, en az 8) belirlemeden programa geçemez.
- Yanıttan kullanıcının var olup olmadığı anlaşılmaz; aynı kişi için 30 dk içinde tekrar bildirim gitmez; IP başına 15 dk'da 10 istek.
- Bu derlemede panelde ortaya çıkan bir yazım hatası (aynı değişken adı) da düzeltildi. Test: sifre_unuttum_testi (22/22).

### 26.12.2026 — 133: Giriş ekranında "Şifremi unuttum"
- Giriş düğmesinin altında "Şifremi unuttum". Kullanıcı adı yazılır → Telegram'ı programa bağlıysa 6 haneli kod gelir; kod + yeni şifre (2 kez) yazılınca şifre yenilenir, eski oturumlar kapanır ve doğrudan giriş yapılır.
- Telegram'ı bağlı değilse yöneticilere telefon bildirimi + Telegram mesajı gider ("X şifresini unuttu"); yönetici Ayarlar → Kullanıcılar'dan yeni şifre verir.
- Güvenlik: kod veritabanında özet olarak durur, 10 dk geçerli, 5 yanlışta geçersiz, tek kullanımlık; kullanıcı başına saatte en çok 3 kod, IP başına 15 dk'da 10 istek; yanıttan kullanıcının var olup olmadığı anlaşılmaz. db/053 sifre_sifirlama (masaüstüne eşitlenmez).
- Test: sifre_unuttum_testi (18/18, sahte Telegram ile).

### 24.12.2026 — 132: Birim listeden seçilir; belgelerde stoklu kalemin birimi sabit
- Stok kartında birim artık yazılamıyor: listeden seçiliyor (Adet, Metre, Kutu…); yanındaki ＋ ile listeye yeni birim eklenir (standart yazıma çevrilir). Sunucu da listede olmayan birimi reddeder (eski kartın mevcut birimi korunur). Liste: ayarlar "birimler"; ilk açılışta varsayılanlar + kartlarda kullanılanlar.
- Satış fişi, teklif, proforma (bilgisayar ve telefon): stoklu kalemin birimi yalnız gösterilir, değiştirilemez; değiştirmek için satıra sağ tık → Stok kartını düzenle (değişiklik açık belgeye hemen yansır). Stoksuz işçilik / eğitim / hizmet satırlarında birim listeden seçilir.
- Miktar yazıp Enter → birim fiyat (bilgisayarda zaten böyleydi; telefonda kalem penceresi kapanıyordu, artık fiyata geçiyor).
- Test: birim_testi (19/19).

### 24.12.2026 — 131: Notlar gün gün ayrılmadan yan yana
- Gün başlıkları kalktı; tüm notlar tek ızgarada tarih sırasıyla (en yeni başta) yan yana diziliyor. Yapıldı sekmesinde yapılma zamanına göre.
- Tarih kartın altında: bugün → saat, dün → "Dün 17:57", bu yıl → "22.12 12:19", eski yıllar → tam tarih.
- Test: notlar_kup_testi (32/32).

### 24.12.2026 — 130: Notlar küp küp, üzerine gelince ayrıntı, tıklayınca düzenleme balonu
- Notlar artık ızgarada eşit boy kutular (bilgisayarda satırda 5–6, telefonda 2). Kartta yalnız metin (kısaltılmış), kapak fotoğrafı (+N), saat, yazan, 📷 / 🔗 İş rozetleri ve yapıldı kutucuğu; düğme kalabalığı kalktı.
- Fareyle üzerine gelince ayrıntı balonu: tam metin, fotoğraflar, yazıldığı/düzenlendiği zaman, yazan, bağlı iş, yapan.
- Tıklayınca sayfa açılmaz; kartın hemen altında (yer yoksa üstünde) oklu düzenleme balonu açılır: metin (🎤 ile), fotoğraflar (sil / 📷 ekle), Yapıldı, İş olarak ekle, Sil, Kaydet. Dışarı tıklayınca değişiklik kaydedilir, Esc vazgeçer, Ctrl+Enter kaydeder. Telefonda balon alttan açılır.
- Başkasının notu teknisyen için salt okunur (fotoğraf ve iş olarak ekleme açık).
- Test: notlar_kup_testi (28/28). Eskimiş not_testi kaldırıldı (yerini yeni test aldı).

### 20.12.2026 — 129: Teklif çalışmada 3 firmanın ortalaması
- Tablonun en altına "3 firmanın ortalaması" satırı eklendi: (A + B + C toplamı) ÷ 3 ve A fiyatına göre farkı. CSV'de de Toplam ve Ortalama satırları var.

### 20.12.2026 — 128: Teklif çalışma (iç hesap)
- Finans → **Teklif çalışma**: stok listesinden ayrı, elle ürün adı girilen bir liste (ürün, miktar, birim).
- Üç fiyat sütunu: A (bizim firma) elle girilir; B ve C, A'nın üzerine ayardaki aralıkta (varsayılan %3–15) rastgele, birbirinden farklı oranla sistemce konur. Fiyatlar doğal yuvarlanır (≥1000 tam lira, ≥100 yarım lira).
- B / C elle değiştirilebilir (sarı, "elle" yazar, yeniden karıştırmada korunur); silinirse yeniden otomatik olur. A değişince otomatik olanlar yeniden hesaplanır.
- 🎲 Yeniden karıştır (tümü / tek satır), ⚙ Firma adları ve oran aralığı, toplamlar ve A'ya göre fark yüzdesi, CSV, listeyi temizle. Telefonda kart görünümü.
- İç hesap içindir (kullanıcı teyit etti). db/052 teklif_calisma; routes/teklifCalisma.js. Test: teklif_calisma_testi (22/22).

### 20.12.2026 — 127: Ekip mesajları (kim okudu bilgili)
- Telefonda asistanın altındaki hızlı işlem düğmeleri (alt çubukta zaten olanlar) kalktı; yerine **ekip mesaj kutusu** geldi. Bilgisayarda panelde "Ekip mesajları" widget'ı, teknisyenlerde İşlerim ekranının üstünde.
- Mesaj herkese gider, telefon bildirimi düşer (mesai dışıysa sabah). Her mesajın altında "✓✓ Herkes okudu" / "1 okudu · 2 okumadı · Mehmet"; dokununca kim hangi saatte okudu, kim okumadı listesi.
- Kutu ekranda görünce okundu sayılır; okunmamışlar kırmızı çizgi ve "N yeni" rozetiyle 2 dk vurgulu kalır. 30 sn'de bir yenilenir. 🎤 ile sesle yazılabilir.
- Kendi mesajını gönderen, herkesinkini yönetici silebilir. "Tümü" ile son 100 mesaj.
- db/051 ekip_mesaj + ekip_mesaj_okuma; routes/mesaj.js. Test: ekip_mesaj_testi (16/16).

### 20.12.2026 — 126: Açılış ekranı yenilendi
- **⋯ düğmesi:** "＋ Widget" ve "⚙ Paneli düzenle" kalktı; selamlamanın sağında tek ⋯ düğmesi → Widget ekle / Paneli düzenle / Görünüm (telefonda alttan açılır).
- **Telefon:** en üstte tek satır asistan çubuğu (📷 / 🎤); dokununca tam ekran asistan. Altında İş ekle · Satış fişi · Tahsilat · Not hızlı düğmeleri, 3'lü renkli özet kartları (dokununca ilgili liste), "Bugün" akışı (sahadakiler, bugün planlılar, vadesi geçen tahsilatlar). Bugünkü işler / sahada widget'ları telefonda akışa taşındı.
- **Bilgisayar:** asistan daha ince (başlık yalnız sonuç varken).
- **Asistan sonuçları:** satıra dokununca ＋ Fişe (taslak fiş ya da yeni fiş) / ＋ İşe (planlı-sahadaki iş) / ＋ Teklife (taslak teklif), ✓ Uyumlu, stokta yoksa 📝 Sipariş notu (Notlar'a), Kartı aç.
- **Kendi uyumluluk listemiz** (db/050 urun_uyumluluk): "✓ Uyumlu" denen kart, o cihaz sorulunca yapay zekâya sorulmadan en üstte yeşil gelir; listeden çıkarılabilir. Parça koduyla aranıp işaretlenirse cihaz adı bir önceki aramadan önerilir.
- **Son aramalar** (bu cihazda, kullanıcıya özel son 8) ve **Müşteri cihazından sor** (envanterdeki marka/model çipleri).
- **İş detayında 🔍 Parça bul:** müşterinin cihazıyla hemen arar, "＋ Bu işe" ile malzeme olarak ekler.
- Test: acilis_ekrani_testi (37/37).

### 19.12.2026 — 125: Sistem taraması ve optimizasyon (11 madde)
- İstek: "Sistemi genel olarak tarayıp tekrarlayan işlemleri, gereksiz noktaları ve daha hızlı çalışmasını sağlayacak optimizasyonu önce bana aktar" → "Yukarıda yazdığın tüm maddeleri yap".
- Ölçüm verisi: 3.000 cari, 6.000 ürün, 8.000 fiş (32.000 satır), 3.000 iş, 30.000 iş malzemesi.
- 1–2 db/049: is_malzemeleri (urun_id, zaman) indeksi → teknisyen ürün listesi 8,5 sn → ~45 ms; satış fişi / teklif / alış satırlarında urun_id indeksleri.
- 3 Ürün araması: urunler.arama / arama_sik saklı (generated) sütunlar + pg_trgm GIN indeksleri → seçici aramalar ~75 ms → ~10 ms. Sütunlar istemciye gönderilmiyor; masaüstü eşitleme üretilen sütunları zaten atlıyor.
- 4 Panel özeti: cari bakiye ve vadesi geçenler tek geçişte; ay cirosu tarih aralığıyla (indeksli); 30 sn ön bellek, kayıt değiştiren her istekte geçersizlenir (web.yazmaOldu). Kullanılmayan havuz_isler sorgusu kaldırıldı.
- 5 Fiyatlandırma: ?sayfali=1 ile 200'er iş + toplam / taslak / maliyet özeti; sayfada "Daha fazla göster" (790 KB → 58 KB).
- 6 Ürünler sayfası: 300'er ürün, aşağı kaydırdıkça devamı (offset); toplam ve stok değeri ?ozet=1 ile; Excel'e aktar tümünü çeker (1 MB → 150 KB ilk yük).
- 7 Panel iş havuzu widget'ı ilk 40 işi çeker (/havuz?limit=40), sayı özetten.
- 8 r2 / r4 yuvarlama tek yerde (ui.js, lib/yardim.js); 14 dosyadaki kopyalar kaldırıldı (bilesen.js ve cariler.js'teki EPSILON'suz sürüm de düzeldi); teknikAsistan kendi kaçırma işlevi yerine ui.esc.
- 9 CSS: hiçbir kaynakta geçmeyen sınıflara ait 137 kural ve 3 özdeş tekrar silindi (257 → 246 KB); 23 ekranın önce / sonra ekran görüntüsü karşılaştırması aynı.
- 10 PC toplama (menüde gizli) bayi listelerinin her sabah arka planda Chrome ile çekilmesi varsayılan kapalı (PC_ZAMANLAYICI=1 ile açılır).
- 11 Groq bağlantısı kaldırıldı (lib/groq.js, /asistan/groq-ayar, /asistan/sor-hizli, Ayarlar kartı, widget); kayıtlı Groq anahtarı db/049 ile silinir. Gemini kalıyor.
- Test: hiz_optimizasyon_testi.js (yeni) + 30 mevcut test.

### 19.12.2026 — 124: Yapay zekâ menüsü geri getirildi
- İstek: "YAPAY ZEKA MENÜSÜNÜ GERİ GETİR".
- 118. maddedeki kaldırma geri alındı: Ayarlar → Yapay zekâ (Gemini + isteğe bağlı Groq), /asistan/* uç noktaları, widget'ta yanıt kartları ve fotoğrafla sorma. Kaldırırken silinen anahtarlar yeniden girilmeli (db/046 bir kez çalıştı, yeniden silmez).
- Test: teknik_asistan_gemini_testi.js, teknik_asistan_testi.js.

### 19.12.2026 — 123: KDV dahil fiyatla satırda kuruşlu tutar (4.999,99)
- Kullanıcı ekran görüntüsü: 2 × 2.500 → 4.999,99; 50 × 25 → 1.249,8 ("NEDEN KÜSÜRATLI ÇIKIYOR").
- Neden: KDV dahil girilen fiyat KDV hariç birim fiyata çevrilirken 2 ondalığa yuvarlanıyordu (2.500 / 1,20 = 2.083,33 → 2 × 2.083,33 + KDV = 4.999,99).
- db/048: satis_fisi_satirlari ve teklif_satirlari birim_fiyat numeric(14,4). KDV dahil giriş, tutardan fiyat ve Fiyatlandır artık 4 ondalık saklıyor (bilgisayar, telefon, teklif); satır/fiş toplamları yine 2 ondalık.
- Test: kdv_dahil_kurus_testi.js.

### 19.12.2026 — 122: Kişisel menü sağdan boydan açılan panel
- İstek: "bu menü isim üzerine gelince boydan açılsın sağ tarafta harici bir pencere gibi; ayarlar kısmı en altta çark simgesi olsun, kişisel menüler en üstte olsun".
- Bilgisayarda (≥1025 px) isim üzerine gelince sağda tam boy panel: üstte avatar + ad + rol + ✕; "Kişisel" bölümü (çalışma modu, teknisyen modu, görünüm, masaüstü, bildirimler, şifre, yüz tanıma, Çıkış); en altta çarklı "Ayarlar" bölümü (Ayarlar, Form tasarımı, Silinenler, Programı güncelle).
- Üst çubuktaysa çubuğun altından, ikon modunda görev çubuğunun üstüne kadar açılır (açan ismi örtmez); dönüşümlü üst öğelerin "fixed" kaymasını düzeltir. Kurumsal tema kurallarıyla uyumlu. Telefon / dar ekran eski akordeon menü.

### 19.12.2026 — 121: Yüz tanıma: telefon menüsünde yoktu, teklif bir kez çıkıyordu
- Kullanıcı: "kaçırdım daha da gelmiyor soru".
- Telefon menüsüne (Menü → Hesap) "🙂 Yüz tanıma ile giriş" eklendi. Teklif bu cihaz eklenene kadar şifreyle girişlerde en çok 3 kez çıkıyor, 20 sn ekranda kalıyor ve menü yolunu da söylüyor.

### 19.12.2026 — 120: iPhone "kaydedilmiş geçiş anahtarınız yok" penceresi
- Kullanıcı ekran görüntüsü: cihaz eklenmeden yüz tanıma düğmesine basınca iOS "QR kodunu tara / güvenlik anahtarı" penceresi çıkıyordu.
- Bu cihazda kayıt yoksa düğme önce yol gösteriyor (şifreyle gir → 🙂 Aç / kişisel menü → Bu cihazı ekle); "Daha önce açtım, dene" ile yine de denenebilir (ör. Safari'de açılıp ana ekran simgesinden girilen durum).

### 19.12.2026 — 119: Yüz tanıma / parmak izi ile giriş (WebAuthn geçiş anahtarı)
- İstek: "ilk girişte yüz tanıma ile girebilir miyiz?"
- Telefonun Face ID / Touch ID / Android biyometrisi ya da bilgisayarın Windows Hello'su ile şifresiz giriş. Biyometri cihazdan çıkmaz; sunucuda yalnız cihazın açık anahtarı (db/047 webauthn_anahtar, masaüstüne eşitlenmez).
- lib/webauthn.js: bağımlılıksız doğrulama (CBOR, COSE → ES256 / EdDSA / RS256), tek kullanımlık 5 dk meydan okuma, köken + alan adı özeti, kullanıcı doğrulaması (UV) zorunlu, imza sayacı. routes/webauthn.js: kayıt (oturum açıkken), giriş (hatalı denemede 15 dk kilit), kendi cihazlarını listele / kaldır.
- Giriş ekranı: "🙂 Yüz tanıma / parmak izi ile giriş" (bu cihaz kayıtlıysa en üstte, şifre altta); kullanıcı adı kutusunun önerilerinde de çıkar. Şifreyle girince bir kez "Aç" teklifi; kişisel menü → "Yüz tanıma ile giriş" penceresi. Masaüstü uygulamasında (127.0.0.1) tarayıcı izin vermediği için gizli. Şifreyle giriş her zaman açık.
- Test: yuz_giris_testi.js (Chromium sanal doğrulayıcı).

### 19.12.2026 — 118: Gemini ve Groq bağlantısı tamamen kaldırıldı
- Kullanıcı: "ikisi de düzgün çalışmıyor … hem gemini hem grok kaldır, hiçbir bağlantısı kalmasın sisteme" (Groq: DCP-8060 için TN-1050, MF752Cdw için 125A gibi yanlış kodlar).
- Silindi: lib/gemini.js, lib/groq.js, routes/asistan.js (/asistan/* uç noktaları), Ayarlar → Yapay zekâ sekmesi, widget'taki yanıt kartları ve fotoğrafla sorma. db/046 kayıtlı Gemini/Groq anahtar ve ayarlarını siler.
- Teknik asistan yalnız stok kartı araması + "Claude'a sor" / "Google'da ara" bağlantılarıyla çalışıyor (sunucudan hiçbir yapay zekâ servisine istek gitmiyor).
- Test: teknik_asistan_testi.js (yapay zekâ isteği yok, uç nokta 404, sekme yok).

### 19.12.2026 — 117: Teknik asistana fotoğrafla soru
- İstek: "soruyu resimle de sorabileyim, makinanın modelini resimden de bulup bana öneride bulunabilsin".
- Widget'ta 📷 düğmesi (telefonda kamera / galeri), masaüstünde Ctrl+V ile yapıştırma ve sürükle-bırak. Fotoğraf tarayıcıda küçültülüp (1600 px JPEG) Gemini'ye gider; soru boşsa "cihazın marka-modelini bul, uyumlu sarf/parça öner".
- Gemini yanıtında "Cihaz: …" ayrı gösterilir; tanınan model ve kodlar stokta aranır. Groq fotoğraf görmediği için fotoğraflı soruda çağrılmaz. Fotoğraflı sorular fotoğraf özetine göre önbelleğe alınır.
- Test: teknik_asistan_gemini_testi.js (fotoğraflı soru).

### 19.12.2026 — 116: Teknik asistan: Gemini hızlandı + Groq aynı anda
- İstek: "başka ücretsiz daha hızlı model var mı" → "ikisinde de aynı anda arasın".
- Gemini: varsayılan hafif model gemini-flash-lite-latest (eski varsayılan flash-latest buna çevrilir), "düşünme" kapalı (thinkingBudget 0; desteklemeyen modelde açık haliyle yeniden denenir). Yedek sırası: 2.5-flash-lite → 2.5-flash → flash-latest.
- Groq (lib/groq.js, isteğe bağlı ücretsiz anahtar): Ayarlar → Yapay zekâ'da ayrı kart (anahtar şifreli, model, dene, kaldır). POST /asistan/sor-hizli. Web araması yok; ekranda "hafızadan — kodları teyit edin" uyarısıyla mor kart. Model kaldırılır/yoğunsa gpt-oss-20b → llama-3.3-70b → qwen3-32b.
- Widget iki motoru aynı anda sorar; iki yanıttaki kodlar birlikte stokta aranır.
- Test: teknik_asistan_gemini_testi.js (Groq taklidi, hafif model + düşünme kapalı).

### 19.12.2026 — 115: Gemini "high demand" (503) — yedek modele geçiş
- Kullanıcı ekran görüntüsü: "This model is currently experiencing high demand…" / "arama yapmıyor".
- Ana model yoğun ya da geçici hata verirse (500/502/503/504, ya da model yok 404) sırayla gemini-2.5-flash → gemini-flash-lite-latest → gemini-2.5-flash-lite deneniyor; her birinde önce Google aramalı. Yanıtın üstünde kullanılan model yazıyor. Hepsi yoğunsa Türkçe açıklama.
- Test: teknik_asistan_gemini_testi.js (yoğun model, hepsi yoğun).

### 19.12.2026 — 114: "Gemini'ye ulaşılamadı (internet / zaman aşımı)"
- Kullanıcı ekran görüntüsü: "hp 1102 hangi toneri kullanır?" sorusunda bağlantı hatası.
- Büyük olasılıkla Google aramalı yanıt 45 sn sınırını aştı. Aramalı istek 60 sn bekliyor; aşarsa aramasız hızlı yanıt isteniyor (35 sn). Anlık bağlantı kopmasında bir kez yeniden deneniyor.
- Hata mesajı artık nedeni ayırıyor: zaman aşımı / ağ hatası (kodla: ENOTFOUND, ECONNRESET…); sunucu günlüğüne de yazılıyor. Bekleme yazısı "20–40 sn sürebilir".
- Test: teknik_asistan_gemini_testi.js (yavaş arama senaryosu).

### 19.12.2026 — 113: Teknik asistan görünümü yenilendi
- İstek: "teknik asistanı güzelleştirelim" (ikon modunda kutu daralmış, soru alanı küçük kalıyordu).
- Turuncu logo rozeti + başlık + alt satır (Gemini / stok), sağda büyük saat; tam genişlik arama çubuğu (büyüteç, içte 🎤, turuncu Sor), odakta turuncu halka.
- Boşken hızlı şablon çipleri: Toner uyumu / RAM desteği / Adaptör / Disk-SSD (model adını yazmak için imleç başa gelir). Yanıt ve stok satırları beyaz kart.

### 18.12.2026 — 112: Gemini anahtarı "biçimi hatalı" diyordu
- Kullanıcı: "anahtar biçimi hatalı diyor".
- Katı biçim denetimi (yalnız harf-rakam-_-, 20–120) kaldırıldı: kopyalarken gelen boşluk / satır sonu / tırnak temizleniyor, Google'ın yeni biçimli (noktalı vb.) anahtarları kabul ediliyor; yalnız Türkçe harf / açıklama içeren metin reddediliyor. Geçerliliği "Bağlantıyı dene" gösteriyor.

### 18.12.2026 — 111: Teknik asistana Google Gemini (ücretsiz AI Studio anahtarı)
- İstek: "ücretsiz çalışan yapay zeka motorlarına bağlayabilir misin gemini deepseek gibi" → "API KEYİ GİREBİLECEĞİM HALE GETİR". DeepSeek API ücretli olduğundan Gemini seçildi.
- Ayarlar → Yapay zekâ: Gemini API anahtarı (şifreli, geri gösterilmez, eşitlenmez), model (varsayılan gemini-flash-latest), Bağlantıyı dene, Anahtarı kaldır, anahtar alma adımları.
- lib/gemini.js + routes/asistan.js: POST /asistan/sor (tüm kullanıcılar), ayar yalnız yönetici. Google araması (grounding) açık; ücretsiz hesapta desteklenmezse aramasız yanıta düşer ve sonra boşuna denemez. Aynı soru önbellekten (kota harcanmaz), günlük 200 soru sınırı. Yalnız soru metni gider.
- Widget: yanıt kutunun içinde (kaynaklar, "KODLAR" çipleri); yanıttaki kodlar otomatik stokta aranır. Claude / Google düğmeleri yedek olarak duruyor.
- Test: teknik_asistan_gemini_testi.js (taklit Gemini sunucusu).

### 18.12.2026 — 110: Teknik asistan widget'ı (saat widget'ının yerinde)
- İstek: "saat widgetinin olduğu yere hangi toner hangi makina ile uyumlu, bilgisayarın ram desteği ... gibi araştırma; Opus ya da başka motor + Google web arama". Kullanıcı seçimi: ücretli API yok ("senin ücretsiz versiyonunda arasın"), stok kartlarını tarayıp uyumluları önersin, tüm kullanıcılar.
- public/js/teknikAsistan.js: soru kutusu + 🎤 + Sor. Stok kartlarında sorudaki model/parça kodlarına göre puanlı arama (stok adedi; satış fiyatı yalnız yönetici). "Claude'a sor" claude.ai'yi soru hazır yazılı açar (soru panoya da kopyalanır), "Google'da ara". Büyüt penceresi.
- İkon modunda saat widget'ının yerine (saat sağ üstte küçük); normal modda ve telefonda Panel'in en üstünde.
- Test: teknik_asistan_testi.js.

### 17.12.2026 — 109: Mikrofon her seferinde izin istiyordu
- Kullanıcı: "Mikrofon her seferinde izin istiyor istemesin".
- Neden: iPhone, ana ekrana "web uygulaması" olarak eklenen sitelerde mikrofon iznini saklamıyor (WebKit kısıtı; sayfa değişince de yeniden soruyor). Safari'de site ayarı "İzin Ver" kalıcı.
- /kisayol/is ve /kisayol/not artık tam ekran web uygulaması işareti vermiyor (apple-mobile-web-app-capable yok) → Safari'de açılır, izin hatırlanır.
- Ana ekran uygulamasında 🎤'ye ilk basışta bir kerelik açıklama.

### 17.12.2026 — 108: Damga ekranı sadeleşti: ay seçimi, Tümü / Ödemesi gelen / Ödemesi gelmeyen
- İstek: "bu ekranı daha sadeleştirelim fatura filtreleme ay seçimi olsun önceki ay ile karışıyor tümü ... ödemesi gelen ödemesi gelmeyen diye 3 başlıkta toplayalım".
- Fatura ayı seçici (açılışta bu ay, "Tüm aylar" da var). Tablo tek: Tümü / Ödemesi gelen / Ödemesi gelmeyen; her satırda durum rozeti (Bekliyor / Geldi + tarih + tutar / Tahsil edilmeyecek — üstü çizili, yalnız Tümü'nde).
- Özet 3 kutu: ayın fatura toplamı, hesaba gelen, gelecek. "Kurum bazında" sekmesi kaldırıldı.
- Eşleştirme tüm bekleyenlerde aranır; seçili aydan değilse "Kasım 2026 faturası" diye belirtilir.

### 17.12.2026 — 107: Damga vergisi ekranında fatura–tahsilat eşleştirme
- İstek: "DAMGA VERGİSİ HESAPLAMA EKRANINA ... FATURA LİSTESİ VE HESABA GELEN ÖDEME MİKTARI YAZIP EŞLEŞTİRME ... GELECEK OLAN BAKİYELERİ GÖRELİM ... AÇIĞA KESİLEN FATURALAR ... TAHSİL EDİLMEYECEK BUTONU". Önerilen hali onaylandı.
- db/045: fatura_odeme'ye durum (odendi / tahsil_yok), tutar, aciklama. Anahtar ETTN, ETTN'siz faturada 'rf-<id>'.
- routes/damga.js: GET /damga/faturalar (giden resmi faturalar, KDV hariç tutulanlar ve iadeler dışarıda), PUT /damga/durum.
- Ekran: "Hesaba gelen tutar" yazılınca bekleyen faturalardan net tutarı tutan (±1 TL) tek fatura ya da aynı kurumun 2–3 faturası önerilir → Eşleştir. Elle seçip eşleştirme (fark gösterilir, tahsil tarihi seçilir). Özet: bekleyen, fatura toplamı, damga+tevkifat, hesaba gelecek. Sekmeler: Bekleyen / Kurum bazında / Tahsil edildi / Tahsil edilmeyecek, Geri al. Kamu kurumu unvandan tahmin (damga yalnız onlarda); "Yalnız kamu kurumları" süzgeci.
- Faturalar ekranı ✓ işareti yalnız 'odendi' durumunu gösterir. Cari bakiyesine ve KDV'ye dokunulmaz.
- Test: damga_eslestirme_testi.js.

### 17.12.2026 — 106: Giden faturalar "Filtreleri temizle" demeden görünmüyordu
- Kullanıcı: "GİDEN FATURALARA BASINCA FİLTRELERİ TEMİZLE DEMEDEN GELMİYOR".
- Neden: Gelen'de seçilen süzgeç (İşlem bekleyen / Ödenmeyen / arama / tutar) Giden'e geçince de kalıyordu; giden faturalar çoğunlukla işlenmiş olduğundan liste boş görünüyordu. Gelen ↔ Giden geçişinde artık yalnız tarih aralığı kalıyor, diğer süzgeçler sıfırlanıyor; sayfa açılışında da durum süzgeci hatırlanmıyor.
- Test: mysoft_testi.js.

### 17.12.2026 — 105: Notta sesle yazma, telefonda alttan açılan pencereler, mikrofon izni
- İstek: "Ses ile ekleme olayını not eklemeye de yapalım / Safari her girişte erişim izni istiyor / Ekleme ekranları telefon için yukarda kalıyor... aşağıya alalım". Önerilen hali onaylandı.
- Notlar (telefon): yazma kutusu + 🎤 en altta, alt menünün üstünde sabit; Ekle deyince dinleme durur, kutu boşalır.
- Telefonda tüm pencereler alttan açılan sayfa (üstte tutamak, yuvarlak üst köşeler); kaydet/vazgeç altta.
- İş ekle (telefon): İş tanımı + büyük 🎤 en altta, Havuza ekle'nin üstünde; açılınca oraya kayar.
- sesliYaz.js: tek dinleme nesnesi (her durakta yeniden kurulmaz → Safari izni daha az sorar); izin reddinde ayar yolu gösterilir.
- Test: sesli_yaz_testi.js (not bölümü eklendi).

### 17.12.2026 — 104: İş ekle'de sesle yazma (🎤)
- İstek: "Telefonda iş ekle ana kutunun oraya erişimi kolay bir mikrofon simgesi koyalım bas çek yaparsam sesli yazmaya geçsin basılı tutarsam söylediklerimi metine dönüştürsün".
- public/js/sesliYaz.js: İş tanımı kutusunun sağ alt köşesinde büyük 🎤. Kısa dokunuş: sesle yazma açılır (sessizlikte kendiliğinden yeniden dinler), tekrar dokununca durur. Basılı tut: tuttukça dinler, bırakınca durur. Türkçe (tr-TR), yazılanın sonuna ekler, kesinleşmemiş son söz de kalır. Desteklenmeyen cihazda klavye mikrofonu önerilir.
- Test: sesli_yaz_testi.js.

### 17.12.2026 — 103: Kısayol yine ana sayfaya açılıyordu
- Kullanıcı: "Yine aynı". Canlı sunucu kontrolünde /kisayol/is başlığı hâlâ "Servis Takip" idi, yani 102. güncelleme sunucuya henüz inmemişti.
- Ek önlem: kısayol sayfalarında manifest bağlantısı hiç verilmiyor; iPhone "Ana Ekrana Ekle"de başlangıç adresi olarak açık sayfayı (/kisayol/is, /kisayol/not) kaydediyor (apple-mobile-web-app-capable ile tam ekran).

### 17.12.2026 — 102: Kısayol simgesi ikinci açılışta ana sayfada kalıyordu
- Kullanıcı: "1 kere oldu sonra uygulamanın anasayfasına dönüyor".
- Neden: iPhone simgeye dokununca sayfayı yeniden yüklemiyor, arka plandaki uygulamayı öne getiriyor. Artık uygulama öne gelince (açık pencere yoksa) İş ekle / Not ekranı yeniden açılıyor.
- Ayrıca /kisayol/is ve /kisayol/not sayfası sunucuda hazırlanıyor (manifest, ad, simge HTML'de), "Ana Ekrana Ekle" doğru başlangıç adresini kesin görsün.

### 17.12.2026 — 101: iPhone ana ekran kısayolları (İş ekle, Not)
- İstek: "Not ve iş ekleme ekranını telefonuma widget yapmak istiyorum kısayolda olur iphone için".
- /kisayol/is → açılınca doğrudan "İş ekle" penceresi; /kisayol/not → Notlar, yazma alanı odakta.
- Bu adreslerde sayfa kendi manifestini (kisayol-is/not.webmanifest, start_url kısayol), adını ve simgesini (turuncu + / not defteri) verir; Safari → Paylaş → Ana Ekrana Ekle ile ayrı simge olur.
- Test: kisayol_testi.js.

### 16.12.2026 — 100: Faturalarda ödendi / tahsil edildi işareti
- İstek: "Ödemesi yapılan faturalara işaret koyayım gelen giden faturalarda".
- db/044 `fatura_odeme` (ETTN ile; tarih, kullanıcı). PUT /mysoft/odeme; /mysoft/liste her satıra `odendi` tarihini ekler.
- Faturalar ekranında her satırda ✓ düğmesi: tıklayınca yeşil "Ödendi" (giden: "Tahsil edildi") + tarih; tekrar tıklayınca kalkar; bildirimde "Geri al".
- 4. özet kutusu "Ödenmeyen / Tahsil edilmeyen" toplamı; tıklayınca yalnızca ödenmeyenler. Filtre penceresinde Ödeme: Tümü / Ödenmeyenler / Ödenenler.
- Test: mysoft_testi.js (işaretle, filtre, yenileyince kalıcı).

### 16.12.2026 — 99: Yönetici için teknisyen modu
- İstek: "Yönetici rolüne özel teknisyen rolüne geçebileceğim mod ayarı yapalım."
- Kişisel menü → "🔧 Teknisyen moduna geç" (yalnız yönetici; muhasebe ve teknisyende yok). Program teknisyen ekranıyla açılır: İşlerim / Havuz, iş detayı, sahada başlat-bitir, malzeme, fotoğraf, imza. Ekibiniz varsa ekibin işleri, yoksa tüm ekiplerin saha işleri görünür (üstte bilgi notu).
- Sağ üstte "↩ Yönetici modu" ile geri dönülür. Seçim kişiye özel, yenileyince kalır. Yalnız görünüm değişir; sunucudaki yetkiler aynıdır.
- Ayrıca: teknisyen üst çubuğundaki logo kesik görünüyordu, düzeltildi. Test: test/teknisyen_modu_testi.js.

### 16.12.2026 — 98: KDV durumu: sağ sütunda kesilen rakamlar + başlıktan sıralama
- İstek (ekran görüntüsü: satış sütununda Toplam tutar kesik): "Sağdaki bölmede rakamlar kayboluyor, düzeltelim; satır başlıklarına tıklayınca sıralama yapsın."
- KDV tablolarında hücre boşlukları daraltıldı, rakamlar alt satıra kaymaz, cari adı satır içinde kırılır; yine sığmazsa tablo kendi içinde yana kayar (rakam kesilmez). Ekran daralınca alış / satış alt alta geçer.
- Alış ve satış tablolarında başlığa tıklayınca sıralama: Fatura (tarih + no), Cari (A→Z), Fatura tutarı, KDV tutarı, Toplam tutar (tutarlarda ilk tık büyükten küçüğe); tekrar tıklayınca ters. "Cariye göre" görünümünde de (Cari, Fatura sayısı, tutarlar).

### 16.12.2026 — 97: Kurumsal tasarım varsayılan: sol menü, özet kutuları, Cariler'de bölme
- İstek: "Yok ben genel olarak tasarımdan bahsediyorum" → iki örnek düzen (A: sol menü, B: sağda detay paneli) → "Bölme seçeneği olsun, istersem böleyim."
- Kurumsal görünüm artık herkes için varsayılan (kişisel menü → "Görünüm: Kurumsal → Klasik" ile eskiye dönülür).
- Bilgisayarda menü solda dikey ve gruplu (İşler, Satış, Cariler, Stok, Finans), seçili sayfa turuncu çizgili; üst çubuk beyaz (kur, + Satış fişi, + İş ekle, Notlar, kişisel menü). Telefon ve ikon modu aynı kaldı.
- Cariler: üstte özet kutuları (toplam alacak, toplam borç, net bakiye). "◫ Böl" düğmesi: açıkken bir cariye tıklayınca sağ panelde bakiye, iletişim bilgileri, son hareketler ve + Satış fişi / Tahsilat (tedarikçide Ödeme) / Cari kartı düğmeleri açılır; listeden çıkmadan cari cari gezilir. Çift tık ya da Ctrl+tık cari kartını açar. Seçim kişiye özel hatırlanır.

### 16.12.2026 — 96: Kurumsal görünüm (önizleme)
- İstek: "Görünümü biraz daha kurumsallaştıralım." Form onaylandı (bilgisayar + telefon, belgeler/PDF aynı; logo renkleri; emojiler yerine çizgi ikonlar; düz yüzeyler; önce önce/sonra görseli).
- Not: logo renkleri lacivert-kırmızı değil antrasit gri + turuncu (#e6490a); tema buna göre: üst çubuk antrasit + turuncu alt çizgi, seçili menü/sekme turuncu çizgi, ana düğmeler antrasit, öne çıkan düğmeler (+ İş ekle) turuncu, odak halkası turuncu, köşeler 5-6 px, gölgeler hafif, tablo başlıkları küçük büyük harf. KDV şeritleri ve alış/satış başlıkları gradyansız (renkli sol / üst çizgi). İkon modu masaüstü düz antrasit. Giriş ekranı düz.
- Emojiler ekranda çizilirken tek renkli çizgi ikona çevrilir (public/js/kurumsal.js; 50+ emoji; yazdırılan belgeler, kutular ve seçim listeleri hariç).
- Şimdilik kişisel menü → "Görünüm: Klasik → Kurumsal" ile açılır (kişiye özel); onaylanınca varsayılan yapılacak.
- Ayrıca: filtre satırlarındaki onay kutularının 140 px genişleyip yazıdan kopması düzeltildi (Cariler "Sadece bakiyesi olanlar").

### 16.12.2026 — 95: Seçim yuvarlakları (radyo düğmeleri) düzeltildi
- İstek (KDV hesabından çıkar penceresi ekran görüntüsü): "Şu menüyü düzeltelim, çok kötü görünüyor; hangi ekranda varsa."
- Sebep: radyo düğmelerine genel kutu stili (tam genişlik, iç boşluk) uygulanıyordu; yuvarlak ekran boyunca uzuyor, yazı sağa kayıyordu. Artık tüm ekranlarda radyo düğmeleri onay kutusu gibi küçük ve yazının solunda (Faturaları filtrele, KDV, cari, form ve belge pencereleri).
- KDV hesabından çıkar penceresinde nedenler iki sütunlu seçilebilir kartlar; seçili olan mavi.

### 16.12.2026 — 94: KDV hesabından fatura çıkarma (hatalı / şahsi)
- İstek: "KDV hesabı yaparken hatalı kesilen faturalar, şahsi faturalar — hem alışta hem satışta hesaba dahil edilmemesi gereken faturalar var."
- KDV durumunda her faturanın (alış: stoklu ve gider; satış) numarasının yanında ⊘ düğmesi: neden seçilir (Hatalı kesilen fatura / Şahsi fatura / İptal-iade edildi / Diğer + isteğe bağlı not) ve fatura KDV hesabında sayılmaz. Fatura silinmez; cari bakiye, stok ve resmi fatura kaydı değişmez.
- Çıkarılan faturalar listenin altında soluk ve üstü çizili, "KDV'ye sayılmadı · neden" etiketiyle durur; "↩ Geri al" ile yeniden sayılır. Toplamlar, ödenecek / devreden ve "kapatmak için alım" kutusu buna göre hesaplanır. Telefonda da var.
- db/043 (resmi_faturalar.kdv_haric, alis_faturalari.kdv_haric), PUT /kdv/haric. Test: kdv_kapat_testi.js.

### 16.12.2026 — 93: KDV durumu: ödenecek KDV'yi kapatacak alım
- İstek: "KDV durumu ekranında çıkan KDV rakamını kapatacak %20 KDV ile toplam ne kadar mal almam gerektiğini gösteren bilgi ekranı."
- KDV çıkıyorsa denklemin altında "🛒 Bu KDV'yi kapatmak için alım" kutusu: alınması gereken mal (KDV dahil toplam = ödenecek × 6 %20'de), KDV hariç tutar (ödenecek ÷ oran) ve bu alışın KDV'si. Oran seçilebilir (%20 / %10 / %1, hatırlanır). Devreden KDV hesaba katılır. Bilgi amaçlı.
- Test: test/kdv_kapat_testi.js.

### 15.12.2026 — 92: Alış eşleştirme: renk sürümleri, ortak model kodu, marka
- İstek (ekran görüntüsü: CALLIGRAPH CRG-069 Kırmızı / Siyah faturası "Daha önce eşleştirildi" diye Sarı karta, öneriler başka markalı tonerler): "Bu ürün eşleştirme tahmin ekranından hiç memnun değilim."
- Renk artık ayırt edici özellik: siyah / kırmızı (magenta) / mavi (cyan) / sarı ve diğer renkler (BK, MG, CY, YL kısaltmaları dahil). Fatura ve kart rengi farklıysa kart kendiliğinden seçilmez, önerilerde "⚠ Kırmızı ≠ Sarı" uyarısıyla geride kalır. Markadaki renk sözcüğü ("Premium Mavi") renk sayılmaz.
- Eski yanlış eşleşmeler: model kodu hafızası, aynı kod birden çok karta bağlanmışsa (CRG-069'un 4 rengi) artık karar vermez; tedarikçi kodu / ad hafızası rengi tutmuyorsa yok sayılır.
- Aynı model kodu birden çok kartta varsa model eşleşmesi tek başına %97 değil, güçlü ipucu sayılır (renk / kapasite ile ayrılır).
- Faturada marka yazmasa da adda bilinen bir marka geçiyorsa (CALLIGRAPH) başka markalı kartlar (Premium Mavi) geriye düşer. "Diğer öneriler": yalnız %45 üstü ve özelliği tutanlar; yeterince yoksa çelişkililer uyarıyla.
- Test: eslesme_ozellik_testi.js (CRG-069 dört renk + yanlış hafıza + başka marka), eslestirme_testi, efatura_testi.

### 15.12.2026 — 91: İkon modu: pencere kenar / köşelerden boyutlandırma
- İstek: "İkon modunda açılan bir pencereyi küçültünce kenarlarından istediğim boyuta getirebileyim."
- Pencere "önceki boyut"tayken (▢) serbest pencere: dört kenar ve dört köşeden fareyle boyutlandırılır (en az 420×240), başlıktan taşınır; içerik pencerenin içinde kayar. Konum ve boyut kişiye özel hatırlanır; ekran küçülünce pencere ekrana sığdırılır. ▢ / başlığa çift tık tam ekran ↔ önceki boyut.
- Test: ikon_modu_testi.js (köşeden küçültme, sol kenardan genişletme, içerik kaydırma).

### 15.12.2026 — 90: Masaüstü simgelerini seç (ikon modu)
- İstek: "Ana ekrana istediğim menüyü ekleyip çıkarabileceğim bir ayar sayfası var mı?"
- "Masaüstü simgeleri" penceresi: tüm sayfalar gruplu, onay kutularıyla (Hepsini seç / Hiçbiri / Varsayılana dön). Açılış: boş masaüstüne sağ tık → "Masaüstü simgelerini seç…", ya da Başlat menüsü → "🖥 Masaüstü simgeleri". Ayarlar, Form tasarımı, Silinenler, Programı güncelle de masaüstüne eklenebilir (varsayılan kapalı).
- Sağ tık kısayolları: simgede Aç / Masaüstünden kaldır; Başlat menüsündeki sayfada Masaüstüne ekle / kaldır; boş masaüstünde simge boyutunu sıfırla, widget ekle / kaldır. Seçim kişiye özel.

### 15.12.2026 — 89: İkon modu: widget'lar masaüstünde, Panel yok, Ctrl+tekerlek simge boyutu
- İstek: "İkon modunda widget'ları masaüstüne göm, ayrı kapanmayan panel sayfası olmasın; başlangıç ekranı masaüstü olsun; ikonları Ctrl basılı tutup tekerlekle büyütüp küçülteyim; hangi widget'ları istediğimi ayarlayabileyim."
- Panel'in kartları (özet sayılar, bugünkü işler, iş havuzu, notlar, dış servis, kasa, döviz…) masaüstünün sağına cam görünümle gömüldü; "＋ Widget" ile ekle / kaldır, "⚙ Widget'ları düzenle" ile sürükleyerek yer değiştir (Panel düzeniyle aynı, kişiye özel). Üstte saat-tarih. 2 dk'da bir ve kayıt sonrası (yazarken / düzenlerken değil) yenilenir.
- İkon modunda Panel ayrı sayfa / pencere değil: simge ve Başlat menüsünden kalktı; #/panel ve son pencere kapanınca masaüstü görünür; görev çubuğunda Panel düğmesi yok.
- Masaüstünde Ctrl + fare tekerleği simgeleri büyütür / küçültür (%60–%200, kişiye özel hatırlanır); widget alanında tarayıcı yakınlaştırması bozulmaz.
- Test: ikon_modu_testi.js (widget'lar, Panel yok, Ctrl+tekerlek, widget seçimi, son pencere → masaüstü).

### 15.12.2026 — 88: Çalışma modu — İkon (Windows masaüstü gibi)
- İstek: "Bilgisayarda sağ üst köşedeki kişisel menüde çalışma modu diye seçenek olsun: menü (mevcut hali) ve ikon; ikon ise Windows tasarımına benzer bir masaüstü gibi." Örnek görsel onaylandı ("Yap").
- Kişisel menü → "Çalışma modu: Menü → İkon" (kişiye özel, bu tarayıcıda hatırlanır; ekran 900 px'ten darsa ve telefonda uygulanmaz).
- İkon modu: duvar kâğıdı + firma amblemi; sayfa simgeleri (tek tık seçer, çift tık / Enter açar, dokunmatikte tek dokunuş; sürükle-bırak ile sıralama kişiye özel; iş havuzu / fiyatlandırma / dış servis / notlar rozetleri); sağda canlı kutucuklar (saat-tarih, bugünkü işler, bekleyenler, kasa/banka bakiyeleri; 2 dk'da bir ve kayıt sonrası yenilenir).
- Açılan sayfa pencere: başlık çubuğunda küçült / büyüt-önceki boyut / kapat; normal boyutta başlıktan sürüklenir, çift tık büyütür. Program içi sekmeler görev çubuğunda pencere düğmeleri (etkin olana basınca küçülür, orta tık kapatır).
- Görev çubuğu: logo = Başlat menüsü (gruplu tüm sayfalar, arama — Enter ilk sayfayı açar, sayfa yoksa carilerde arar; Menü moduna dön, Çıkış; Ctrl+Boşluk açar), + İş ekle, + Satış fişi, Notlar, kişisel menü (yukarı açılır), saat, sağ uçta "masaüstünü göster".
- public/js/ikonModu.js. Test: test/ikon_modu_testi.js.

### 13.12.2026 — 87: Damga vergisi hesapla (Finans)
- İstek: "Finans menüsü altına damga vergisi hesaplama diye bir menü koy; oraya hesaba gelen rakamı yazalım, bize kestiğimiz rakamı versin."
- Finans → Damga vergisi hesapla (#/damga-vergisi, muhasebe de görür). Hesaba gelen tutar yazılınca faturaya yazılması gereken KDV dahil tutar (büyük, Kopyala düğmeli) ve dökümü: matrah, KDV, fatura toplamı, − damga vergisi (KDV hariç tutarın binde 9,48'i), − varsa KDV tevkifatı, hesaba gelen (kuruşu kuruşuna tutacak şekilde ayarlanır).
- Ters yön: fatura toplamından hesaba gelecek tutar. KDV % (20/10/1/0), damga oranı (binde, değiştirilebilir) ve tevkifat (yok, 2/10 … 9/10) seçilebilir; son seçimler hatırlanır. Sunucu tarafı yok. Test: test/damga_testi.js.

### 12.12.2026 — 86: PDF dosya adında Türkçe karakter bozulması (WhatsApp)
- Sorun: WhatsApp'ta ekstre dosyasının adı "Dumlupınar" yerine "DumlupÄ±nar" görünüyordu (WhatsApp masaüstü / Windows paylaşımı UTF-8 dosya adını bozuyor).
- Paylaşılan / indirilen PDF'lerin dosya adı Türkçe karaktersiz yazılıyor (ı→i, ş→s, ğ→g, ü→u, ö→o, ç→c, İ→I): "Ekstre - Tirebolu Dumlupinar Ilkokulu Mudurlugu - 12.12.2026.pdf". PDF'in içi ve iç başlığı Türkçe karakterli kalır. Tüm WhatsApp'tan gönder / iPhone yazdır PDF'leri (ekstre, fiş, teklif, proforma…) için geçerli.

### 12.12.2026 — 85: Ekstre sıkılaştırıldı + PDF başlığında Türkçe karakter
- İstek: "Ekstre çok fazla yer kaplıyor, bunu optimize edelim; WhatsApp'tan ekstre gönder deyince Türkçe karakterler çıkmıyor PDF başlığında."
- Detaylı ekstrede her belgenin altındaki kalem tablosunun başlık satırı (Aldığı ürün / Miktar / Birim fiyat / İsk. / Tutar) kaldırıldı; kalemler başlıksız, küçük ve sıkı satırlar: ad · miktar · × fiyat (iskonto varsa yanında) · tutar, solda ince çizgiyle belgeye bağlı. Satır boşlukları azaltıldı, Borç/Alacak/Bakiye sütunları daraltıldı, Açıklama sütunu genişledi (tek satıra sığar). Ekran, yazdırma ve PDF aynı.
- PDF'in iç başlığı (Title) "about:blank" yerine Türkçe karakterli belge adı oluyor (ör. "Ekstre - Şebinkarahisar … - 12.12.2026"); WhatsApp / dosya önizlemesinde görünen başlık bu.

### 12.12.2026 — 84: PC toplama menüsü şimdilik kaldırıldı
- İstek: "PC toplama menüsünü kaldıralım şimdilik."
- Satış menüsündeki "PC toplama", üst çubuktaki 🖥 PC toplama düğmesi ve tedarikçi kartındaki "Bayi paneli" düğmesi kaldırıldı (bilgisayar ve telefon). Sayfa, sunucu tarafı ve kayıtlı bayi girişleri silinmedi; app.js'teki menü satırı yorum olarak duruyor, geri açmak kolay. (pctoplama_testi / pc_sayfa_testi menüyü aradığı için şu an beklenen şekilde düşer.)

### 12.12.2026 — 83: End tuşu = Onayla ve cariye işle
- İstek: "End kaydet değil de onayla ve cariye işlenin kısayolu olsun."
- Satış fişi ve alış faturasında (taslak) End artık "Onayla ve cariye işle" düğmesine basar (önce kaydeder; fiyatı 0 satır varsa yine sorar). Kaydet yalnız Ctrl+S. Teklif / proformada onay olmadığı için End bir şey yapmaz. Onay düğmesinin ipucunda "End", kısayol satırında "End onayla" yazar.
- Test: test/end_onayla_testi.js.

### 12.12.2026 — 82: End tuşu = Kaydet
- İstek: "Kaydedilmesi gereken belgelerde satış fişi, teklif, proforma vs End tuşuna basınca kaydet yerine geçsin."
- Satış fişi, teklif / proforma ve alış faturasında (taslak) End tuşu Kaydet düğmesine basar; bir kutunun içindeyken de, hiçbir kutu seçili değilken de çalışır (pencere açıkken çalışmaz). Ctrl+S de duruyor. Kutuda imleci sona götürmek için End artık kullanılmaz; Shift+End (sona kadar seçme) çalışır.
- izgara.js: sayfa kısayolları odak sayfa dışındayken de dinlenir. Test: test/end_kaydet_testi.js.

### 11.12.2026 — 81: Stok kartı değişikliği açık belgeye anında yansır
- İstek: "Sağ tık yapıp ürüne maliyet girdiğimde satış fişine döndüğümde sayfayı yenilemeden maliyet vs değişiklikler aktif olsun."
- Stok kartı düzenleme penceresi kaydedince güncel kartı yayınlar ('urun-guncellendi'); açık sayfalar dinler: taslak satış fişi (bilgisayar ve telefon) maliyet / kâr, kod ve "maliyeti girilmemiş ürün" uyarısını; teklif / proforma maliyet ve kodu; alış faturası kod ve birimi anında günceller. Onaylı fişin maliyeti (onay anındaki) değişmez; satır adı ve satış fiyatı değişmez.
- Test: sag_tik_testi.js (maliyet 300 girilince fişte "Maliyet 600 · Kâr 400" yenilemeden).

### 11.12.2026 — 80: Belge satırında sağ tık → stok kartı
- İstek: "Satış fişinde veya faturada stoğa sağ tıklayıp stok düzenleme ekranına girebilelim."
- Satış fişi, alış faturası, teklif / proformada stoklu kalem satırına sağ tıklayınca küçük menü: ✎ Stok kartını düzenle (kart penceresi belgeden çıkmadan açılır) · 📦 Stok kartını aç (ürün sayfasına gider). Taslak ve onaylı belgede çalışır; yazı kutularının içinde tarayıcının kendi menüsü (kopyala / yapıştır) kalır. Telefonda (Android) kaleme uzun basınca açılır.
- Kartta yapılan değişiklik belgedeki satırın adını / fiyatını değiştirmez. public/js/urunSagTik.js. Test: test/sag_tik_testi.js.

### 11.12.2026 — 79: Göz simgesinde "Önizle" ipucu kaldırıldı
- İstek: "Gözün üzerine gelince önizle yazısı çıkmasın hiçbir yerde."
- 👁 düğmelerinin title ipucu kaldırıldı (Faturalar ekranı ve tüm listeler); ekran okuyucu etiketi duruyor.

### 11.12.2026 — 78: 👁 belge önizleme tüm listelerde
- İstek: "Bu önizleme işini tüm fatura, satış fişi, alış faturası diğer ekranlarda da olsun."
- Satış fişleri, alış faturaları, teklif / proforma listeleri, KDV durumu (alış ve satış faturaları), carinin Satış fişleri / Resmi faturalar sekmeleri ve ekstredeki satış fişlerinde belge numarasının yanında 👁.
- Fare üzerine gelince küçük önizleme: cari, belge türü · no · tarih · durum, ilk 7 kalem (miktar × fiyat, tutar), KDV ve toplam. Tıklayınca belge her zamanki gibi açılır. Telefonda dokununca önizleme ortada açılır (Kapat / Belgeyi aç).
- GET /belge-onizle/:tur/:id (fis, fisno, alis, teklif, resmi; kâr / maliyet içermez). public/js/belgeGoz.js. Test: test/belge_goz_testi.js.

### 11.12.2026 — 77: Faturalarda içerikte arama
- İstek: "Gelen ve giden fatura içeriğinde arama yapılabilir mi?"
- Faturalar ekranındaki arama kutusu artık firma / fatura no / VKN'nin yanında faturanın içinde de arıyor: kalem adları, ürün / model kodları, notlar. 3 harften sonra devreye girer; eşleşen satırda 🔎 ile bulunan kalem adı yazar.
- Fatura içerikleri dizinde tutulur (db/042 efatura_icerik, masaüstüne eşitlenmez): önizlenen, dosyadan yüklenen, giden otomatik aktarılan faturalar kendiliğinden eklenir; programdaki kayıtlı faturalar kalemlerinden doldurulur; eksikler ilk aramada Mysoft'tan indirilir (4'erli, aramada en çok 150). Sunucu 30 dk'lık kontrolde son 15 günün gelen faturalarını da dizine alır.
- POST /mysoft/icerik-ara. Test: mysoft_testi.js (kalem adı, ürün kodu, geçmeyen sözcük).

### 11.12.2026 — 76: Faturalar ekranı yeni tasarım + göz simgesiyle önizleme
- İstek: "Faturalar ekranını beğenmiyorum, güncel bir tasarım yapalım; + yerine göz simgesi olsun, üzerine gelince fatura önizleme görünsün."
- Üstte üç özet kutusu: 📥 Gelen ve 📤 Giden (dönem toplamı, fatura ve yeni sayısı; tıklayınca o yöne geçer), İşlem bekleyen (turuncu; tıklayınca yalnız bekleyenler, hepsi işlendiyse yeşil "hepsi işlendi ✓").
- Ay seçici (‹ Aralık 2026 ›), yazdıkça süzen arama kutusu (firma, fatura no, vergi no), ⚙ Filtre (tarih aralığı, durum, tutar).
- Liste günlere göre gruplu (Bugün, Dün, 9 Aralık Çarşamba; gün toplamıyla). Satırda firma baş harfli renkli yuvarlak, firma, fatura no · VKN, sağda tutar ve durum yazısı; yeniler solda turuncu noktayla.
- ＋ yerine 👁 göz simgesi (Mysoft'taki her faturada): fare üzerine gelince küçük önizleme balonu (firma, kalemler, KDV, ödenecek; bir kez indirilir, hatırlanır), tıklayınca büyük önizleme (Aktar düğmesiyle). Telefonda dokununca büyük önizleme.
- /mysoft/onizle `ozet` seçeneği (balon için dosya gönderilmez). Test: mysoft_testi.js (balon, arama eklendi).

### 11.12.2026 — 75: Mysoft'ta bugün kesilen giden faturalar gelmiyordu
- İstek: "Mysoft ile mesela bugün kesilen faturalar düşmemiş, neden?"
- Neden: giden fatura listesi Mysoft'a saatsiz bitiş tarihiyle (bugün) soruluyordu; Mysoft bunu bugünün 00:00'ı sayıyor, bugün kesilenler listeye girmiyordu (gelen faturalarda 23:59:59 yazıldığı için sorun yoktu).
- Düzeltme: giden listesinde bitiş tarihi ertesi gün verilir; tarihler UTC yerine İstanbul gününe göre (gece 00:00–03:00 arası önceki güne kaymaz). Faturalar ekranının varsayılan "bu ay" aralığı da İstanbul gününe göre.
- Test: mysoft_testi.js sahte sunucusu Mysoft gibi davranıyor (eski kodla 3 kontrol düşüyor, yeniyle geçiyor).

### 11.12.2026 — 74: Alış eşleştirmede kapasite / sürüm karışıklığı
- İstek: "Alış faturasında stok kartı eşleşme önerilerinde çok hata var; aynı markanın 8 GB ve 16 GB RAM modellerini karıştırıyor."
- Kalem adından teknik özellikler okunuyor: GB/TB/MB, DDR3/4/5, CAT5e/6/6a, MP, MHz/GHz, W/VA/V, mAh, port, kanal, metre/cm/mm, inç (1 TB = 1000 GB gibi eşdeğerler tanınır).
- Faturadaki ve karttaki özellik çelişiyorsa (8 GB ≠ 16 GB, DDR4 ≠ DDR5) kart asla kendiliğinden seçilmez; önerilerde "⚠ 8 GB ≠ 16 GB" uyarısıyla geride görünür.
- Daha önce yanlış bağlanmış eşleşme hafızası (tedarikçi kodu / model hafızası) özellik çelişiyorsa artık kullanılmıyor.
- İlk iki aday birbirine çok yakınsa seçim kullanıcıya bırakılıyor; farklı sayılar için ceza artırıldı; "3200MHz", "500GB" gibi ölçüler model kodu sanılıp atılmıyor.
- Test: test/eslesme_ozellik_testi.js (+ eslestirme_testi, efatura_testi geçiyor).

### 11.12.2026 — 73: Dış servisten cariye satış fişi
- İstek: "Dış serviste cariye satış fişi işleme butonu olsun, yapılan işi cariye bakiye olarak işlesin."
- Dış servis penceresinde "🧾 Cariye satış fişi işle": açıklama (cihaz, model, seri no, arıza hazır), tutar (servis ücreti hazır gelir), KDV, "Tutar KDV dahil", "Hemen onayla".
- Tek stoksuz hizmet satırlı satış fişi açılır; onaylıysa tutar hemen cari bakiyesine işlenir, onaysızsa taslak fiş açılır.
- Bir kayda tek geçerli fiş (db/041 satis_fisleri.dis_servis_id); sonra pencerede fiş numarası bağlantı olarak görünür.
- Test: test/dis_servis_fis_testi.js.

### 10.12.2026 — 72: Satır kaydırma (Düzenle/Sil) + alışta hizmet / masraf satırı
- İstek: "Alış satış faturası satış fişi vs belgelerde çalışırken mobilde sağa sola kaydırarak satır sil ve düzenle seçenekleri çıksın; mal olan faturada kargo hizmet bedeli var, cariye bakiye olarak işlenmesi lazım ama stoğu olan bir şey değil."
- Telefonda satış fişi, alış faturası, teklif ve proformada kalem satırı sola çekilince sağda ✎ Düzenle / 🗑 Sil çıkar (yalnız taslakta). Sil soru sormaz, altta 5 sn "Geri al".
- Alış faturasına "＋ Hizmet / masraf" satırı: açıklama, tutar, KDV. Cariye ve KDV'ye işlenir, stoğa girmez, kart açılmaz (db/040: urun_id boş olabilir, tip='hizmet').
- "Ürün maliyetlerine dağıt" kutusu (varsayılan kapalı): bedel ürünlere net tutarları oranında paylaştırılıp ortalama maliyete eklenir; iptal geri alır.
- e-Fatura aktarımında "stoksuz masraf" seçeneği; kargo/nakliye/taşıma/gönderi/navlun geçen kalem kendiliğinden bu seçenekle gelir, tedarikçi bazında hatırlanır.
- Test: test/alis_hizmet_testi.js.

### 10.12.2026 — 71: Cari ekstresinde "Yazdır / PDF" telefonda çalışmıyordu

İki neden: telefonda düğme "Filtre" panelinin içinde gizli kalıyordu; açılsa da iPhone'da ana ekrana eklenmiş uygulamada tarayıcının yazdır penceresi açılmıyor (iOS kısıtı). Düzeltme: Ekstre ve Detaylı ekstre sekmelerinde düğme telefonda da her zaman görünüyor; iPhone uygulamasında yazdırma belgeyi sunucuda PDF'e çevirip paylaşım menüsünü açıyor (Yazdır / Dosyalara Kaydet / WhatsApp…). Bu, programdaki tüm yazdır düğmeleri (fiş, teklif, makbuz…) için geçerli; bilgisayarda ve Safari'de eskisi gibi yazdır penceresi açılır.

### 10.12.2026 — 70: Onaylarda ikinci "emin misiniz" sorusu kaldırıldı

Satış fişi (bilgisayar ve telefon) **Onayla ve cariye işle**, alış faturası **Onayla** ve teklif **Satış fişine dönüştür** artık tek tıkla işliyor. Satış fişinde yalnız fiyatı 0 olan satır varsa uyarı sorusu çıkar. Silme, iptal, kaydetmeden kapatma, taslağa alma gibi geri dönüşü zor işlemlerin soruları duruyor.

### 08.12.2026 — 69: Telefon menüsü kare kare, gruplar ＋ ile açılır

Telefondaki Menü'de gruplar (İşler, Satış, Cariler, Stok, Finans, Hesap) kapalı başlar; başlığın yanındaki ＋ ile açılır (− ile kapanır), içindeki sayfalar üçlü kare düğmeler (simge + ad). Açık bırakılan gruplar hatırlanır. Tek sayfalık Panel doğrudan bağlantı; teknisyende Hesap grubu açık gelir.

### 08.12.2026 — 68: Program simgesi ve üst çubuk logosu Atar Bilişim amblemi

Ana ekran simgesi (iPhone / Android), tarayıcı sekme simgesi ve üst çubuktaki logo Atar Bilişim amblemi oldu (logo PDF'inden, kenar boşluğu kırpılarak; simgede amblem tam boy). Üst çubukta amblem beyaz kutu olmadan, koyu zemine uygun açık gri tonuyla ve firma adıyla görünüyor. Ayarlar'a yüklenen firma logosu belgelerde (teklif, fiş) kullanılmaya devam ediyor. Telefonda yeni simge için uygulamayı ana ekrandan silip yeniden eklemek gerekir.

### 08.12.2026 — 67: İş ekle: "İş tanımı" etiketi, iPhone rehber açma tarifi

"İş / telefondaki konuşma" alanının adı "İş tanımı" oldu. iPhone'da rehber (kişi seçici) Safari'de varsayılan kapalı olduğu için "📇 Rehberden" çalışmıyordu; pencere artık bir kerelik ayarı gösteriyor: Ayarlar → Uygulamalar → Safari → Gelişmiş → Özellik Bayrakları → Contact Picker API (iOS 17 ve öncesi: Safari → Gelişmiş → Deneysel Özellikler). Açıldıktan sonra düğme telefonun kişi listesini açar, seçilen kişinin adı ve numarası gelir, numarası kayıtlı cari kendiliğinden seçilir. Ayar açılmadıysa numara yine elle yazılabilir.

### 08.12.2026 — 66: Bildirim saatleri (08:30–18:00), mesai dışı bildirimler sabah gider

Telefon bildirimleri (havuza iş, ekibe iş, acil iş, Mysoft yeni fatura) yalnız 08:30–18:00 arasında (İstanbul saati, 18:00 dahil) anında gider. 18:01'den sonra oluşanlar kuyrukta bekler, ertesi sabah 08:30'da gönderilir; bu arada tamamlanan / iptal edilen / silinen işin bildirimi atılır; bir kişiye 3'ten fazla birikmişse tek özet bildirim ("Mesai dışında 5 bildirim birikti") gider. Saatleri yönetici 🔔 Bildirimler penceresinden değiştirir; pencere sabahı bekleyen bildirim sayısını da gösterir. Deneme bildirimi saatten bağımsız. (db/039 bildirim_kuyruk, masaüstüne eşitlenmez)

### 08.12.2026 — 65: "Şebin fen" yazınca Şebinkarahisar Fen Lisesi bulunmuyordu

Neden: iPhone / yapıştırılan metinde "İ" ve "Ş" harfleri ayrışık (I + nokta, S + çengel) gelebiliyor; standart yazım bunu "Şebi̇nkarahi̇sar" (i + fazladan nokta) diye kaydediyordu, arama da eşleştiremiyordu. Düzeltme: yazım girdiyi önce birleşik biçime çeviriyor; arama_metni() tüm aksan/çengel işaretlerini atıyor (NFKD), nokta/tire boşluk sayılıyor ("Ş.Karahisar"); mevcut bozuk cari ünvanları ve ürün adları güncellemeyle bir kez düzeltiliyor. (db/038)

### 08.12.2026 — 64: Satış fişinde Fiyatlandır (ortalama kâr % / fiş tutarı, kuruş yuvarlama)

Taslak satış fişinde kalem tablosunun üstünde "Fiyatlandır" şeridi: **Ortalama kâr %** (fiyat = maliyet × (1+%), iskontolu satırda net bu olur) ya da **Fiş tutarı (KDV dahil)** (fiyatlar maliyetleri oranında tek kâr oranıyla dağıtılır, toplam kuruşu kuruşuna tutturulur). Yazdıkça fiyatlar ve toplamlar anında değişir. **Yuvarla** yok / 0,10 / 0,50 / 1 / 5 / 10 ₺ ve **yukarı / en yakın / aşağı**; KDV dahil birim fiyata uygulanır. Yalnız maliyeti bilinen stok kartlı ürünler değişir; işçilik/hizmet ve fiyatı elle yazılan satırlar (🔒, tıklayınca kilit açılır) dokunulmaz. "↶ Geri al" önceki fiyatlara döner. Seçimler cihazda hatırlanır. Telefonda ⋯ → "Fiyatlandır" penceresi (yazdıkça listeye yansır, Vazgeç geri alır). Muhasebe rolünde görünmez. (public/js/fiyatlandir.js)

### 08.12.2026 — 63: KDV durumu ve Faturalar ekranı telefona uyarlandı

Faturalar (telefon): üstteki başlık ve düğmeler kalktı, ⋯ menüsünde Yenile / Dosya yükle / KDV durumu / Mysoft bağlantısı; satır iki katlı: üstte firma + tutar, altta VKN · fatura no · tarih + durum, sağda ＋; önizleme penceresinde kalemler kart düzeninde. KDV durumu (telefon): ‹ Aralık 2026 › ay geçişi (İngilizce ay kutusu yerine), ⋯ menüsünde Elle KDV kaydı / Faturalar; özet şerit sıkılaştırıldı; Satış − Alış − Devreden = Sonraki aya / Ödenecek 2×2 kutu (taşma düzeltildi); Alış / Satış iki sekme (tutarlarıyla), faturalar tek tek kart satır (cari, no · tarih, KDV, toplam) ve alt toplam. Bilgisayar görünümü değişmedi.

### 07.12.2026 — 62.3: Giden faturalar vergi no ile carilere kendiliğinden işlenir

Mysoft'taki giden faturalardan alıcının vergi no / TCKN'si programdaki bir cariyle uyuşanlar ＋'ya basmadan resmi satış faturası olarak kaydedilir; carinin "Resmi faturalar" sekmesine ve KDV durumuna düşer. Sunucu bunu 30 dakikada bir yapar, Faturalar → Giden açılınca da hemen yapar (kaç fatura işlendiği bildirilir). Uyuşmayanlar turuncu "yeni" kalır; o vergi no sonradan bir cariye girilirse bir sonraki kontrolde onlar da işlenir. Dövizli olup kuru olmayan fatura elle aktarılır. (resmi fatura kaydı lib/resmiFatura.js'e taşındı)

### 07.12.2026 — 62.2: Faturalar: ince satırlar, VKN ve tutar sütunu, ＋ ile basit önizleme

Liste tek satırlık ince düzende (firma · fatura no | VKN/TCKN | tarih | tutar | durum | ＋), başlık satırıyla; telefonda iki satıra iner. ＋ artık aktarım ekranını açmıyor: faturayı Mysoft'tan alıp basit önizleme penceresi açar (firma, VKN, vergi dairesi, adres, tarih/vade/tür, kalemler, ara toplam/KDV/ödenecek, uyarılar). Pencerede "Aktar (alış / yalnız KDV) →" (giden faturada "KDV durumuna işle") denirse aktarım ekranı açılır; "Kapat" ile listede kalınır. (POST /mysoft/onizle)

### 07.12.2026 — 62.1: Faturalar ekranı: Gelen / Giden, renkli liste, ＋ ile önizleme, filtre

Resmi fatura ekranı artık listeyle açılıyor (menüde "Faturalar (gelen / giden)"): 📥 Gelen ve 📤 Giden sekmeleri (yeni sayısı rozetiyle). Mysoft'taki faturalar programdakilerle ETTN üzerinden eşleşir: yeni gelenler turuncu ve en üstte, stoklu alış olarak aktarılanlar yeşil, yalnız KDV / KDV'ye işlenenler gri. Yeni faturanın yanındaki **＋** faturayı Mysoft'tan indirip bugünkü önizlemeye açar ("Hepsini önizle" ile topluca); aktarılmış faturaya dokununca alış faturasına / resmi kayda gider. Tümü / Yeni / Aktarılan hızlı süzgeci ve **⚙ Filtrele** penceresi: tarih aralığı (bu ay, geçen ay, son 3 ay, bu yıl, özel), durum, firma / fatura no / vergi no, en az–en çok tutar; seçim hatırlanır. Dosya yükleme düğmesi ve sayfaya sürükle-bırak duruyor.

### 07.12.2026 — 62: Mysoft e-Fatura bağlantısı

Ayarlar → **Mysoft e-Fatura**: Client Id / Client Secret (ya da Mysoft'tan indirilen CSV dosyası seçilerek), Canlı/Test ortamı, "Bağlantıyı dene" (firma adı, son 7 gün gelen fatura sayısı). Secret şifreli saklanır, geri gösterilmez, masaüstüne eşitlenmez. Resmi fatura yükleme ekranında **☁ Mysoft'tan çek**: son çekişten (ilk seferde son 30 gün) bu yana gelen ve giden e-faturaları indirir, dosya yüklenmiş gibi işler (gelen → alış önizlemesi, giden → KDV durumu); programda olan ETTN atlanır. Sunucu 30 dk'da bir yeni gelen faturaya bakar, yöneticilere bildirim gönderir; düğmede bekleyen sayısı görünür. (lib/mysoft.js, routes/mysoft.js)

### 07.12.2026 — 61.2: İşler "Hepsi": kare takvim, tamamlananlar, sürükle bırak

Solda iş havuzu; ortada (geniş) iki hafta alt alta, gün gün kare takvim (bugün çerçeveli, geçmiş günler soluk, ‹ › ile hafta kaydırma); sağda tamamlanan işler (arama ile). Havuzdaki iş takvimde bir güne sürüklenip bırakılınca o gün 09:00 ile "Takvime yerleştir" penceresi açılır (ekip/saat/süre seçilip kaydedilir); takvimdeki planlı iş başka güne sürüklenince aynı saatle taşıma penceresi açılır.

### 07.12.2026 — 61.1: İşler sayfasında üç widget yan yana ("Hepsi")

İşler sayfası artık "Hepsi" bölümüyle açılıyor: panel tarzında üç widget yan yana — İş havuzu (Planla, ✓ Teslim, ＋ hızlı iş), Takvim (haftalık, gün gün, ‹ › hafta geçişi), Tüm işler (yazdıkça arama, son 60 iş). Her widget başlığındaki düğme o bölümün tam sayfa görünümüne geçer; İş Havuzu / Takvim / Tüm İşler düğmeleri de duruyor.

### 07.12.2026 — 61: İş Havuzu, Takvim ve Tüm İşler tek sayfada

Bilgisayar menüsünde İşler altında tek "İş Havuzu · Takvim · Tüm İşler" girişi; açılan "İşler" sekmesinin üstünde üç bölüm düğmesi (İş Havuzu, Takvim, Tüm İşler). Son açılan bölüm hatırlanır; eski #/havuz, #/takvim, #/isler bağlantıları ilgili bölüme açılır, ayrı sekme açmaz. Telefon görünümü değişmedi (orada zaten Bugün/Havuz/Takvim/Tümü bölümleri var).

### 07.12.2026 — 60: Deneme verileri temizlendi (gerçek veri girişine geçiş)

Tek seferlik geçiş (db/037): stok kartları ve stok hareketleri, cari hareketleri, satış fişleri, alış faturaları, teklifler, kasa/banka hareketleri, resmi faturalar, envanter, dış servis, havuz/planlandı dışındaki tüm işler, çöp kutusu, denetim kaydı ve konum geçmişi silindi; fiş/teklif numaraları 1'den başlıyor. Kalanlar: kullanıcılar, ekipler, ayarlar, şablonlar, kasa/banka hesap tanımları (bakiye 0), cari kartları (tüm bilgileriyle, bakiye 0), notlar, havuzdaki ve planlanmış işler. Masaüstü uygulaması kopyasını sunucudan baştan alır.

### 07.12.2026 — 59: Cari aramada büyük/küçük harf ve Türkçe karakter farkı yok

Cari ararken "gure", "GÜRE", "güre" aynı sonucu verir; ı/i, ş/s, ğ/g, ü/u, ö/o, ç/c, â/a farkı gözetilmez. Kelimeler ayrı ayrı aranır ("okul güre" → Güre Ortaokulu); il/ilçe ile de bulunur. Öneri listesinde eşleşen kısım Türkçe karakterli de olsa vurgulanır. Satış fişi, alış, teklif, iş ve resmi fatura listelerindeki cari aramaları da aynı kuralla çalışır. (db/036)

### 07.12.2026 — 58: Alış faturasından cariye satış fişi

Alış faturası onaylandıktan sonra (ürünler stoğa girdikten sonra) fatura ekranında **🧾 Cariye satış fişi aç** düğmesi çıkıyor. Açılan pencerede müşteri seçilir, faturadaki ürünler işaretli gelir; istenmeyenin işareti kaldırılır, adet değiştirilebilir. Fiyat stok kartındaki satış fiyatından gelir (yoksa alış fiyatı). Taslak satış fişi açılır, açıklamasına "Alış faturası … ile" yazılır; alış faturasında "Bu faturadan açılan satış fişleri" bağlantısı görünür. (db/035)

### 07.12.2026 — 57: Üst menüler fare üzerine gelince açılsın

Üzerine gelince açılma vardı ama ekranın "fare var mı" sorgusuna bağlıydı; dokunmatik ekranlı bilgisayarlarda bu sorgu yanılıp açılmıyordu. Artık fare olup olmadığı hareketin kendisinden anlaşılıyor: fareyle üzerine gelince açılır, çıkınca kapanır; dokunmatikte dokunarak açılır/kapanır.

### 07.12.2026 — 56: Cariler listesinde sıralama

Cariler listesinde **Bakiye** başlığına basınca bakiye büyükten küçüğe, tekrar basınca küçükten büyüğe; **Ünvan** başlığına basınca A→Z, tekrar basınca Z→A sıralanıyor. Sıralama sunucuda yapılıyor (500+ caride de doğru), Türkçe alfabeye göre (Ç, Ş, İ doğru yerde). Seçim hatırlanıyor. Telefonda Filtre içinde "Sıralama" seçimi var.

### 07.12.2026 — 55.2: Masaüstü uygulaması her zaman bilgisayar görünümünde

Windows uygulaması dar açıldığında telefon arayüzüne geçiyordu. Artık uygulama (yerel sunucu 127.0.0.1:3199) her zaman bilgisayar görünümünü kullanıyor, "Mobil görünüm" düğmesi ve dar ekran düzenlemeleri orada kapalı; pencere tam ekran açılıyor. Telefon ve web etkilenmez. Kurulum sürümü 1.0.2.

### 07.12.2026 — 55.1: Masaüstü uygulaması "açılıyor…" ekranında takılıyordu

Başlatıcı, veritabanını başlatan komutun çıktısını beklerken arka planda çalışan veritabanı süreci çıktıyı açık tuttuğu için sonsuza dek bekliyordu. Komut artık çıktıya bağlanmadan çalıştırılıyor, zaten çalışan veritabanı algılanıyor, 90 sn zaman aşımı var. Kurulum sürümü 1.0.1.

### 07.12.2026 — 55: Windows masaüstü uygulaması (tüm veriler bilgisayarda, sunucuyla eşitlenen)
- **Kurulum:** ServisTakipKurulum.exe (NSIS, `masaustu/kurulum.nsi`), GitHub Actions'ta derlenir ve
  https://github.com/atarbil/servis-takip/releases/download/masaustu/ServisTakipKurulum.exe adresinde yayınlanır
  (`.github/workflows/masaustu.yml`, masaustu/ değişince). Kurulum masaüstü / Başlat kısayolu açar; ilk açılışta
  `baslat.ps1` Node.js 22 (nodejs.org), PostgreSQL 16 ikili dosyaları (EDB) ve uygulama paketini
  (`/api/masaustu/paket`) indirir, %LOCALAPPDATA%\ServisTakip altında veritabanını hazırlar; program Edge penceresinde
  (--app) açılır, pencere kapanınca yerel sunucu ve veritabanı durur.
- **Çalışma:** yerel sunucu (MASAUSTU_UZAK) sunucuya ulaşabiliyorsa her isteği ana sunucuya aktarır (telefonlarla aynı
  canlı veri, en güncel arayüz). Arka planda tüm tablolar ve dosyalar (fotoğraf, imza, logo) bilgisayardaki
  PostgreSQL'e eşitlenir: ilk kopya + değişiklik günlüğü (db/034 `es_gunluk`, her tabloda tetikleyici), 4 sn'de bir.
  Sunucu sırları (sistem_gizli, bayi şifreleri) gitmez. Yalnız yönetici hesabıyla eşitlenir.
- **Kesintide:** aynı program bilgisayardaki kopyadan çalışır (okumalar, raporlar, ekstreler); "Bağlantı yok" şeridi;
  iş / not / saha / tahsilat işlemleri 54'teki kuyrukla bekletilir, sunucu dönünce gönderilir ve geri eşitlenir.
- **Menü → 🖥 Masaüstü uygulaması:** tarayıcıda indirme ve kurulum adımları; masaüstünde bağlantı, son eşitleme,
  kopya durumu, sürüm, **Şimdi eşitle** ve **Uygulamayı güncelle** (yeni paket iner, uygulama birkaç saniyede yeniden açılır).
- Linux'ta iki örnekle test edildi (test/masaustu_testi.js); Windows kısmı (baslat.ps1, kurulum) kullanıcının
  bilgisayarında denenecek.

### 07.12.2026 — 54: Çevrimdışı çalışma (internet / sunucu kesintisinde iş akışı durmasın)
- Kullanıcı Windows exe sordu; amaç ara sıra kesinti. Exe yerine mevcut programa çevrimdışı mod.
- **Okuma:** her cihaz açtığı verileri (cariler, cari, ürünler, işler, havuz, fişler, teklifler, panel, notlar…) saklar
  (hizmet çalışanı, `api-veri` önbelleği). Sunucuya ulaşılamazsa (bağlantı yok, 502/503/504, 15 sn yanıt yok) son hali
  gelir; şerit: "⚠ Bağlantı yok — 14:32'deki veriler gösteriliyor". Cari / ürün seçicide arama son tam listeden süzülür.
  Tüm arayüz dosyaları kurulumda önceden alınır (`/varlik-listesi`), hiç açılmamış sayfa da açılır.
- **Yazma (kuyruk):** İş ekle (havuz / teknisyen), Not ekle / yapıldı, saha adımları (İşe başla, malzeme, müşteri
  onayı, tamamla, ben alıyorum, bırak), Tahsilat / ödeme. Bağlantı yoksa bu cihazda bekler ("Gönderilmeyi bekleyen N
  işlem · Göster"); bağlantı gelince sırayla gönderilir. Her işlemin kimliği var (x-istek-kimligi, db/033): aynı işlem
  iki kez işlenmez. Sunucunun reddettiği kırmızı kalır (Yeniden dene / Sil). Fiş onayı, alış faturası vb. kesintide yok;
  teklif / fiş yazımı yarım belge olarak cihazda durur.
- Çıkışta bu cihazdaki veriler silinir; başka kullanıcı girerse önceki kullanıcının verisi silinir. Bekleyen işlem
  varken çıkışta uyarı.
- Sonraki adım (ayrı): sunucu yedeğinin kopyası bilgisayara / Drive'a.
- Test: test/cevrimdisi_testi.js

### 05.12.2026 — 53: Form tasarımında "Prestij" teması (kurumsal teklif başlığı)
- İki renkli üst bant (vurgu turuncu #e2571e + lacivert), solda logo, sağda büyük harf firma adı ve künye; "TEKLİF FORMU"
  başlığı solda vurgu çubuğu ve solan çizgiyle; SAYIN kutusu gri zemin + turuncu kenar; Tarih / No / Geçerlilik koyu
  etiketli kutu; tablo başlığı ve Toplam satırı lacivert. Vurgu rengi tasarımda değiştirilebilir.
- Seçilince Ayarlar'daki teklif şeridi görseli kapatılır (yoksa başlığın yerine görsel çıkardı).

### 05.12.2026 — 52.1: Telefonda cari sekmeleri kaydırmalı değil, düğme düğme
- Detaylı ekstre / Ekstre / İşler / Envanter / Dış servis / Satış fişleri / Resmi faturalar / Yıllık özet / Bilgiler:
  yana kaydırmalı şerit yerine alt alta sarılan düğmeler (eski işlem düğmeleri gibi), açık olan mavi.
  İlk deneme (tek düğme + alttan liste) kullanıcı beğenmedi. Bilgisayarda sekmeler aynı.

### 05.12.2026 — 52: Cari borç / alacak fişi; telefonda cari ekranı sadeleşti
- Cari ekranında **± Borç / alacak fişi**: Borç fişi (cari borçlanır) / Alacak fişi (cari alacaklanır), tutar, tarih,
  **+ KDV (%20)** kutusu, açıklama. Numara BF-yıl-0001 / AF-yıl-0001. Kasa ve stok etkilenmez; ekstrede "Borç fişi" /
  "Alacak fişi" yazar, Ekstre sekmesinde 🗑 ile silinir (db/032).
- Telefon: cari ekranında üstte yalnız Tahsilat al (tedarikçide Ödeme yap); Yeni iş, Satış fişi, Alış faturası, Teklif,
  Proforma, Bayi paneli, Borç / alacak fişi, Devir, Düzenle, Sil üst çubuktaki ⋯ menüsünde. Sekmeler hemen altında.
- Telefonda Detaylı ekstre ekrana sığacak kadar küçülür (önce sağı kesiliyordu).
- Test: test/borc_alacak_testi.js

### 05.12.2026 — 51.3: Bilgisayarda da satış fişi listesinde cari adı önde; üst çubuk çakışması giderildi
- Tablo sütunları: Cari (kalın, altında İş #) · Tarih · Fiş no (soluk) · Durum · tutarlar.
- Üst çubuk: menü kur kutusunun altına giriyordu (1300–1700 px). Artık sığmazsa önce Satış fişi / PC toplama / Notlar
  düğmeleri simgeye kısalır, yine sığmazsa kur kutusu gizlenir (ölçerek; pencere boyutu değişince yeniden).

### 05.12.2026 — 51.2: Telefonda satış fişi listesinde cari adı başlıkta
- Kartın büyük başlığı cari adı; fiş no altta küçük (önce tersiydi). Bilgisayar tablosu aynı.

### 05.12.2026 — 51.1: Panelde uyarı kutuları telefonda en altta
- "Tarihi geçmiş planlı iş", "maliyet onayı bekleyen ürün", "kritik stok" kutuları telefonda kartların altına indi;
  bilgisayarda üstte kalır. Test: test/panel_uyari_testi.js

### 05.12.2026 — 51: Telefonda hızlanma
- Ölçüm (yavaş 4G + 4x yavaş işlemci): programı yeniden açma 4,0 sn → 1,5 sn; bir işi açma 1,9 sn → 0,4 sn;
  1500 ürünlü Ürünler listesinin çizimi ~%40 daha kısa, Cariler ~%40.
- Hizmet çalışanı: js / css / ikon artık bu sürümün telefondaki önbelleğinden anında (önce: her açılışta hepsi ağdan
  yeniden iniyordu). Sayfanın kendisi hâlâ önce ağdan; her güncellemede sürüm değişip önbellek yenilenir.
- Sunucu: dosyalara ETag; değişmeyen dosya için yalnız "304 değişmedi" (önce her seferinde tam dosya).
- Ürünler / Cariler: uzun liste önce 60 satır, aşağı kaydırdıkça devamı çizilir.
- Telefonda sayfa değişince eski sayfanın zamanlayıcıları durdurulur (yarım belge koruması birikiyordu).
- Test: test/hiz_testi.js

### 03.12.2026 — 50.2: Yönetici de havuzdaki işi "Bu işi ben alıyorum" ile üstlenir
- Kullanıcı: havuzdan iş seçince "bu işi ben alıyorum" gelsin; "Teslim et / Tamamla" arada stok listesi açıp ürün istiyordu.
- Havuzdaki işte (bilgisayar ve telefon) ilk düğme **🙋 Bu işi ben alıyorum**: iş kendi ekibine şimdi planlanır, saha ekranı
  açılır (İşe başla → malzeme / foto / teslim). Malzeme sorulmaz. Hesabın ekibi yoksa önce ekip sorulur. Muhasebede yok.
- Test: test/ben_al_testi.js (mobil_kabuk testindeki "yönetici alamaz" kontrolü güncellendi)

### 03.12.2026 — 50.1: Telefonda havuz kaydırmasında Sil ve Düzenle yer değişti
- Sağa çekince solda 🗑 Sil, sağda (karta yakın) ✎ Düzenle.

### 03.12.2026 — 50: Dövizli alış maliyeti; yarım kalan belgeyi kurtarma; telefonda havuz işini sağa çekince Düzenle / Sil
- **Alış maliyeti (stok kartı, yeni ve düzenle):** tutar + **$ Dolar / ₺ TL / € Euro** (yeni kartta Dolar seçili). Kur elle girilmez,
  TCMB satış kuru kendiliğinden; altında "≈ TL karşılığı · 1 USD = … ₺ (TCMB tarih)". Dövizli kartların TL maliyeti saatte bir
  güncel kurla yenilenir (db/031, `urun_doviz_maliyet_uygula`). Sahadan gelen ürünü onaylarken de aynı alan.
  Alış faturası onaylanınca son alış maliyeti (fatura dövizi ve fiyatıyla) karta yazılır. Muhasebeye alış maliyeti gitmez.
  Kartta yalnız ad vb. değişince maliyete dokunulmaz (alış faturalarıyla oluşan ortalama bozulmaz).
- **Yarım kalan belge:** teklif / proforma / satış fişi (bilgisayar ve telefon) yazılırken kaydedilmemiş hali 2,5 sn'de bir bu
  cihaza yazılır (public/js/taslak.js). Program açılınca "Yarım kalan belgeniz var — Devam et"; belge açılınca "Kaldığınız
  yerden devam edilsin mi?" (Devam et / sil). Kaydedilince kopya silinir. Kapatılan teklif önceden kurtarılamıyordu.
- **Telefon, İşler → Havuz:** işi sağa çekince arkasından ✎ Düzenle (doğrudan düzenleme penceresi) ve 🗑 Sil (yalnız yönetici,
  30 gün geri alınabilir). Sola çekince kapanır. Teknisyende ve bilgisayarda yok.
- Test: test/d50_testi.js

### 01.12.2026 — 49: Kârlılık istenince görünür; rol seçiminde "kârlılık görmez" yazısı kaldırıldı
- Yönetici: kâr / maliyet bilgileri (panelde Bu ay kâr, fiş / teklifte maliyet-kâr, fiş listesi, cari, ürün, iş, raporlarda
  Maliyet / Kâr sütunları ve İş kârlılığı raporu) varsayılan gizli. Üst çubukta 🙈 → 👁 ile gösterilir, tekrar basınca gizlenir.
  Telefonda Menü → "Kârlılığı göster". Program (sekme) kapatılıp açılınca yine gizli başlar.
- Gizlenmeyenler: "maliyeti girilmemiş ürün" uyarıları (iş akışı için gerekli) ve PC toplamadaki tedarikçi maliyetleri.
- Muhasebe için değişen bir şey yok (sunucu kârı hiç göndermez); yalnız rol seçimindeki "(kârlılık görmez)" yazısı silindi.
- Test: test/kar_testi.js (klavye / stoksuz testleri kârlılığı açık başlatır)

### 01.12.2026 — 48.2: İş havuzu widget'ının üstünde ＋ (kısayoldan iş ekle)
- Panelde İş havuzu widget'ının başlığında mavi **＋**: İş ekle penceresini açar; kaydedince iş havuz widget'ında görünür.
- Test: test/panel_widget_testi.js

### 01.12.2026 — 48: Panelde İş havuzu ve Notlar widget'ı, "+ Widget" ile pratik ekleme
- İlk deneme (ekranın sol / sağ boşluğunda uzunlamasına sütunlar) kullanıcı beğenmedi; kaldırıldı.
- Panelin ortasında **İş havuzu** widget'ı tüm havuz işlerini gösterir (kendi içinde kayar, acil kırmızı çizgili, 📅 Planla / ✓).
- **📝 Notlar** widget'ı: Enter ile hızlı not, kutucukla "yapıldı". Kayıtlı düzenlere havuzun hemen altına kendiliğinden eklenir.
- Sağ üstte **＋ Widget**: tüm widget'lar kart olarak listelenir; dokununca panele eklenir / kaldırılır (kaydedilir).
  Yer değiştirmek için ⚙ Paneli düzenle.
- Test: test/panel_widget_testi.js

### 01.12.2026 — 47: Notlar üst çubukta İş ekle'nin sağında; havuzdaki iş düzenlenince / silinince havuza dönülür
- Bilgisayarda "📝 Notlar" düğmesi "+ İş ekle"nin hemen sağında (açık not sayısıyla); İşler menüsünden kaldırıldı.
  Telefonda alt çubukta zaten İş ekle'nin sağında.
- Havuzdaki işte Düzenle → Kaydet ya da Sil sonrası İş Havuzu açılır (önceden Tüm İşler). Telefonda İşler → Havuz bölümü.
- Test: test/not_testi.js, test/havuz_don_testi.js

### 01.12.2026 — 46.1: Rehberden numara kopyalamadan
- Kullanıcı: "Kopyalama işi hiç pratik değil". "📋 Numara yapıştır" kaldırıldı; tek düğme **📇 Rehberden**.
- Android Chrome: telefonun kişi seçicisi. iPhone: açılan pencerede Ad / Telefon kutuları tarayıcının kişi otomatik
  doldurmasına açık (klavyenin üstünde "Kişiyi Otomatik Doldur" → rehberden kişi seçilir). Panoda numara varsa kendiliğinden gelir.
- iPhone'da Safari ayarlarından "Contact Picker API" deneysel özelliği açılırsa doğrudan kişi seçici kullanılır.

### 01.12.2026 — 46: Telefona bildirim (havuz, ekibe atanan, acil) ve İş ekle'de rehberden numara
- Kişisel menü → **🔔 Bildirimler**: bu cihazda aç / kapat, deneme bildirimi. Program kapalıyken de gelir (Web Push).
- Havuza iş eklenince işi ekleyen hariç herkese; ekibe atanınca (Planla) o ekibin üyelerine; acil işler 🔴 ile ve ekranda kalır.
  Ofiste tamamlanan iş bildirim göndermez. Bildirime dokununca iş açılır.
- iPhone: programın ana ekrana eklenmiş olması gerekir (iOS 16.4+); eklenmemişse pencere adımları gösterir.
- İş ekle (yönetici ve teknisyen): **📇 Rehberden** (Android Chrome, telefonun kişi seçicisi) ve **📋 Numara yapıştır**
  (iPhone: Kişiler'de numarayı kopyala). Numara 0532 111 22 33 biçimine çevrilir, kayıtlıysa cari kendiliğinden seçilir.
- Sunucu: bağımlılıksız Web Push (RFC 8291 + VAPID, lib/webpush.js; RFC test vektörüyle doğrulandı). Sunucu gizli anahtarı
  şifreli olarak `sistem_gizli` tablosunda (db/030); geçersiz abonelikler kendiliğinden silinir.
- Test: test/webpush_testi.js, test/bildirim_testi.js

### 30.11.2026 — 45: Not yazarken kamera düğmesi kaldırıldı
- Ekle'nin yanındaki 📷 kaldırıldı; not yazıyla eklenir, fotoğraf notun altındaki "📷 Fotoğraf çek" ile eklenir.
- Fotoğraf yüklenince eski "yüklenemedi" uyarısı kalkar.
- Test: test/not_testi.js

### 30.11.2026 — 44: Not fotoğrafı çekilir çekilmez kaydedilir, fotoğraf uygulama içinde açılır
- Telefonda "fotoğraf çek → yazı yaz → Ekle" ile fotoğraf kayboluyordu. Artık 📷 ile çekilen fotoğraf hemen kaydedilir: ilk fotoğrafla not açılır (o ana kadar yazılan yazıyla), sonraki fotoğraflar aynı nota eklenir; Ekle'ye basınca yazı aynı nota yazılır ("düzenlendi" sayılmaz). Kamera dönüşünde sayfa yenilense de fotoğraf kaybolmaz.
- Kaydedilemeyen fotoğraf kutuda kırmızı kalır, Ekle "Tekrar dene" olur.
- Fotoğrafa dokununca yeni sekme yerine uygulama içinde büyük açılır (not, iş ve saha fotoğrafları): ✕, boşluğa dokunma, Esc ya da telefonun geri tuşu kapatır; birden çok fotoğrafta ‹ › ya da kaydırma.
- Test: test/not_testi.js

### 30.11.2026 — 43.1: Not fotoğrafı yalnız kameradan, yükleme durumu net
- 📷 galeri sormadan doğrudan arka kamerayı açar (anlık ürün durumu); her dokunuş bir çekim. Nota "📷 Fotoğraf çek" de kameradan.
- Çekilen fotoğraflar mavi kutuda büyük önizleme: "2 fotoğraf çekildi · Ekle'ye basınca kaydedilecek"; 📷 düğmesinde sayı rozeti; hazırlanırken dönen işaret.
- Kaydederken "Kaydediliyor 1/2", her fotoğrafta ✓ ya da ! işareti. Sonuç bildirimi: "Not 2 fotoğrafla eklendi ✓"; yeni not listede sarı vurgulanır, kartta 📷 sayısı.
- Fotoğraf yüklenemezse not kaydedilir, yüklenemeyen fotoğraf kutuda kalır ve düğme "Tekrar dene" olur (aynı nota yükler).

### 30.11.2026 — 43: Not defterine fotoğraf
- Not yazarken 📷 ile fotoğraf (telefonda kamera ya da galeri), kaydetmeden önce önizleme ve çıkarma; not yalnız fotoğraftan da olabilir.
- Var olan nota "📷 Fotoğraf" ile ekleme (herkes); nota en çok 10 fotoğraf. Fotoğrafa dokununca büyük açılır.
- Silme (✕): fotoğrafı ekleyen, notu yazan ya da yönetici.
- Not iş olarak eklenince fotoğrafları işin fotoğraflarına kopyalanır; işe dönüşmüş nota sonradan eklenen fotoğraf da işe gider. (db/029)
- Test: test/not_testi.js (fotoğraf adımları).

### 30.11.2026 — 42: Not defteri (telefonda alt menüde "Not")
- Telefonda alt menüde "İş ekle" ile "Menü" arasına **Not** sekmesi; bilgisayarda İşler → Notlar, teknisyen ekranında 📝.
- Takvimden ayrı ortak not defteri: herkes (yönetici, muhasebe, teknisyen) yazar ve herkes görür. Her notta yazıldığı tarih/saat ve yazan kişi.
- Açık / Yapıldı / Tümü; notlar gün başlıklarıyla (Bugün, Dün, tarih). Kutucukla "yapıldı" (kim, ne zaman). Açık not sayısı sekmede rozet.
- **＋ İş olarak ekle:** not metniyle "İş ekle" penceresi açılır (teknisyende teknisyen iş ekleme); kaydedilen iş nota bağlanır, not yapıldı sayılır.
- Düzenleme ve silme: notu yazan ya da yönetici. (db/028) Test: test/not_testi.js.

### 30.11.2026 — 42: Cariler ve Ürünler'de küp görünümü
- Arama kutusunun yanındaki ▦ / ☰ düğmesi listeyi kutucuklara çevirir (telefonda 2, bilgisayarda ekran genişliğince sütun).
  Cari kutusu: ünvan (2 satır), bölge, bakiye. Ürün kutusu: ad, marka/model, stok, satış fiyatı. Tercih bu cihazda hatırlanır.

### 30.11.2026 — 41.1: İş ekle malzeme satırı: solda ürün adı, sağda miktar
- "Ürün / Miktar" başlıkları; seçilen ürünün adı kutu içinde solda, miktar kutusu sağda sabit sütunda, yanında birim.

### 30.11.2026 — 41: İş eklerken stokta olmayan malzeme için yeni stok kartı (barkodla)
- "+ İş ekle" → Ekibe verilecek malzeme: yazılan ürün stokta yoksa "stokta bulunamadı" penceresi açılır (benzer kartlar
  önerilir); "+ Yeni stok kartı aç" ile barkod alanlı (okutma / yazma / kamera) kart formu gelir, kaydedilen kart satıra düşer.
- Rakamdan oluşan 8-14 haneli metin barkod sayılır: yeni kartta barkod olarak hazır gelir (fiş, teklif, alışta da).
- Test: test/is_malzeme_testi.js.

### 29.11.2026 — 40: Onaylı satış fişinde "✎ Düzenle"
- Cariye işlenmiş fişte (bilgisayar ve telefon) "✎ Düzenle": fiş taslağa alınır, cari borcu ve stoktan düşülen ürünler geri
  alınır (işe bağlıysa iş "tamamlandı"ya döner), satırlar korunur; düzenlenip yeniden "Onayla ve cariye işle". (db/027)
- İptal edilmiş fiş düzenlenemez. Test: test/fis_duzenle_testi.js.

### 29.11.2026 — 39.1: pcbayi girişi Cari Kod + e-posta + şifre
- Bayi paneli penceresinde pcbayi seçilince "Cari kod" alanı çıkar (db/026). Giriş "Cari Kod ile Giriş" sekmesinden yapılır;
  alanlar etiketlerinden bulunur. Cari kod girilmemişse anlaşılır uyarı verilir. Test: test/b2b_testi.js (sahte pcbayi sayfası).

### 29.11.2026 — 39: PC toplama programın içinde (ivent / pcbayi bayi girişiyle)
- Satış → PC toplama (ve üst çubuktaki 🖥 PC toplama). Claude'a bağlı değil; seçimi program kurallarla yapar.
- Tedarikçi carisinde **Bayi paneli** butonu: panel (ivent2b.com / pcbayi.com), kullanıcı adı, şifre. Şifre AES-256-GCM ile
  şifreli saklanır (anahtar OTURUM_GIZLI ya da dosya klasöründeki anahtar dosyası), ekrana / API'ye bir daha dönmez.
- Sunucu başsız Chromium ile panele girip işlemci, soğutucu, anakart, RAM, SSD, ekran kartı, kasa ve güç kaynağı listelerini
  (stok, fiyat, üretici kodu) çeker: her gün 08:00'den sonra bir kez kendiliğinden ve "Şimdi güncelle" ile. Kur da panelden alınır.
- İstek: "i7 16 GB RAM 512 GB SSD", "1080p oyun", "60 bin TL bütçe oyun", "ryzen 7 7800x3d rtx 5070" gibi. Uyum: soket,
  DDR4/DDR5, kasa boyu, güç (kalitesiz PSU %70 sayılır), soğutucu, dahili grafik yoksa ekran kartı, stok adedi.
  Aynı ürün iki tedarikçide varsa ucuz olan. Daha ucuz / Daha güçlü / Başka seçenek (diğer marka).
- **Teklif oluştur**: cari seçilir; programda olmayan parçaların stok kartları (üretici koduyla, ana grup "Bilgisayar
  Bileşenleri", maliyet = tedarikçi fiyatı × kur) açılır; satış fiyatı = maliyet × (1 + kâr %), KDV %20.
- pcbayi: bot koruması sunucudan geçilebiliyorsa giriş yapılır; ürün listesi okuyucusu panel yapısı görülünce eklenecek
  (durum ve teşhis tedarikçi kartında / PC toplama sayfasında görünür).
- Muhasebe rolü PC toplamayı görmez. Chromium kapanırken oluşan boru hatası artık sunucuyu düşürmez (PDF gönderiminde de).
- Testler: test/pctoplama_testi.js (kurallar), test/b2b_testi.js (sahte ivent ile giriş + okuma), test/pc_sayfa_testi.js.

### 29.11.2026 — 38: Üst çubukta "🖥 PC toplama" (+ Satış fişi'nin yanında)
- Claude'daki PC toplama sayfasını yeni sekmede açar (ivent stok listesinden istenen konfigürasyonu toplar).
- Adres Ayarlar'da `pc_toplama_url` ile değiştirilebilir; varsayılan claude.ai/artifact/A9X6PJS45houjGMzQ7JH4V.
- Dar ekranda yalnız 🖥 simgesi görünür.

### 29.11.2026 — 37.1: Telefonda "WhatsApp'tan gönder" görünür
- Telefonda butonlar ⋯ menüsüne / Filtre'nin içine taşındığı için görünmüyordu; WhatsApp butonu artık teklif/proformanın
  üstünde ve Detaylı ekstrede Filtre'nin yanında yerinde duruyor (`mb-kal`).

### 29.11.2026 — 37: Teklif, proforma ve detaylı ekstre WhatsApp'tan PDF olarak gönderilir
- "WhatsApp'tan gönder" butonu: teklif/proforma sayfasında ve carinin Detaylı ekstre sekmesinde.
- Belge yazdırma görünümüyle (şablon, logo, kaşe dahil) sunucuda PDF'e çevrilir; dosya adı "PF-2026-0004 Cari Adı.pdf",
  "Ekstre - Cari Adı - 29.11.2026.pdf". Yanında kısa mesaj: "Merhaba, … numaralı proformanız ektedir. Firma".
- Telefonda (ve Windows'ta WhatsApp yüklüyse) paylaşım menüsü açılır → WhatsApp → kişi seçilir. WhatsApp dosya
  paylaşımında kişinin önceden seçilmesine izin vermez. Paylaşım menüsü olmayan tarayıcıda PDF iner ve WhatsApp carinin
  numarasıyla açılır; dosya sohbete sürüklenir.
- Sunucu konteynerine Chromium + DejaVu/Liberation yazı tipleri eklendi (ilk güncelleme birkaç dakika uzun sürer).
  PDF sayfasında betik çalışmaz, dışarıya istek atılmaz; görseller tarayıcıdan gömülü gelir. Aynı anda tek PDF üretilir.
- Test: test/whatsapp_testi.js.

### 29.11.2026 — 36: Ürün ve cari adları standart yazım; birimler tek tip
- Ürün adı ve marka: her kelimenin baş harfi büyük, gerisi küçük (Türkçe harfler doğru). İçinde rakam olan model kodları büyük
  harfle (CAT6, DS-2CD1043G0-I), sayıdan sonra gelen ölçüler kendi yazımıyla (4MP, 12V, 500 ml), karışık yazılmış markalar
  olduğu gibi (HiLook). NVR, DVR, IP, POE, HDD, USB, LED, TP-Link… gibi kısaltmalar korunur; Ayarlar → Firma'dan eklenebilir.
- Metinde hiç İ / ı yoksa büyük I, i sayılır (HIKVISION → Hikvision); İ / ı varsa Türkçe okunur (KILIF → Kılıf).
- Cari ünvanı aynı kural + şirket ekleri tek tip: Ltd. Şti., A.Ş., San. ve Tic., İnş., Taah.
- Birimler: ad/adt/ADET → Adet, mt/m/metre → Metre, pk → Paket, kt → Kutu, tk → Takım, sa → Saat… Fiş, teklif ve telefon
  fişindeki birim kutusunda seçim listesi.
- Kutudan çıkınca ekranda düzelir; sunucu da kaydederken düzeltir (ürün, cari, hızlı cari, sahadan ürün, e-Fatura ve resmi
  faturadan açılan kartlar, fiş/teklif satır birimleri).
- Güncellemeyle mevcut tüm ürün kartları (ad, marka, birim) ve cari ünvanları bir kez düzeltilir. Geçmiş belge satırlarına dokunulmaz.
- Test: test/yazim_testi.js.

### 29.11.2026 — 35.1: Yazdırmada tarayıcı üst/alt bilgisi kalktı; birim "ad" yerine "adet"
- Teklif, proforma, satış fişi ve diğer form belgelerinde kâğıt kenarı 0 verilip boşluk belgenin içinde bırakıldı; tarayıcı sayfanın
  başına ve sonuna tarih-saat, belge başlığı (ör. "PF-2026-0004 · ATAR BİLİŞİM") ve adres basmaz. Çok sayfalı belgede her sayfada aynı kenar boşluğu kalır.
- Form şablonunda "Sayfa numarası" açıksa eski düzen kullanılır (numara kâğıt kenarına basıldığı için); o durumda tarayıcının
  yazdırma penceresinde "Üstbilgi ve altbilgi" işaretini kaldırmak gerekir.
- Basılı belgelerde birim kısaltılmıyor: "1 ad" yerine "1 adet", "pk" yerine "paket" vb.

### 29.11.2026 — 35: Tutara yazılan fiyat adede bölünür
- Satış fişi, teklif/proforma ve alış faturasında Tutar hücresi yazılabilir; yazılan tutar miktara bölünüp birim fiyat olur (3 adet, 900 → 300). Miktar boşsa 1 sayılır.
- İskonto varsa tutar iskonto düşülmüş son tutar sayılır, birim fiyat ona göre geri hesaplanır.
- "Fiyatlar KDV dahil" işaretliyse Tutar sütunu KDV dahil gösterilir ve girilir, değilse KDV hariç.
- Enter sırası değişmedi (miktar → birim fiyat → alt satır); tutara tıklayarak girilir.
- Telefonda fiş kalem penceresindeki tutar da yazılabilir.
- Not: birim fiyat 2 haneye yuvarlandığından tam bölünmeyen tutarlarda (1000 / 3) kuruş farkı olabilir.

### 29.11.2026 — 34.10: "Değiştir" deyip ürün seçilmezse önceki ürün geri gelir
- Satış fişi, teklif/proforma ve alış faturasında: "değiştir"e basıp ürün seçmeden arama kutusundan çıkınca, Esc'e basınca ya da kaydedince satır boş kalmaz, önceki ürün (miktar ve fiyatıyla) geri gelir.
- Test: test/degistir_testi.js.

### 29.11.2026 — 34.9: Tek Enter yeni satır açmaz (yalnız fiyatta iki kez Enter)
- Kullanıcı: "birim fiyatı yazıp Enter'a basınca yeni satır açıyor" (daha önce işaretlenmiş "Enter ile yeni satır aç" tercihi yüzünden). Bu kutu kaldırıldı; son satırda yeni satır **yalnız birim fiyatta iki kez Enter** ile açılır (satış fişi, teklif, alış). Kısayol satırına da yazıldı.

### 29.11.2026 — 34.8: Son satırda birim fiyatta iki kez Enter → yeni satır
- Satış fişi / teklif / alış kalem tablosunda son satırın birim fiyatında Enter'a bir kez basınca "Yeni satır için tekrar Enter" ipucu çıkar; ikinci Enter yeni satır açar ve imleç ürün hücresine gelir ("Enter ile yeni satır aç" işaretsizken de). İşaretliyse tek Enter yeter.

### 29.11.2026 — 34.7: Detaylı ekstre başlığı toparlandı; kalemlerde KDV dahil fiyat
- Üst başlık tek satırda üç sütun: **solda firmamızın bilgileri**, **ortada logo** + "CARİ HESAP EKSTRESİ" + dönem, **sağda müşterinin cari bilgileri** (ekranda ve yazdırmada).
- Belge sütunu **"Satış fişi - SF-2026-000021"** biçiminde tek satır; açıklamada belge türünün tekrarı ("Satış fişi") yazılmaz.
- Kalem tablosunda KDV sütunu kalktı; **birim fiyat ve tutar KDV dahil**.

### 29.11.2026 — 34.6: Fiş onaylanınca son kontrol için detaylı ekstre
- Satış fişinde "✓ Onayla ve cariye işle" (telefonda ✓ Onayla) sonrası cari kartı **Detaylı ekstre** sekmesiyle açılır; işlenen fiş satırı (ve kalemleri) sarı vurgulu olarak ekranın ortasına kaydırılır. Yazdırmada vurgu görünmez.

### 29.11.2026 — 34.5: Fiş kalemlerinde Enter: miktar → birim fiyat → alt satırın miktarı
- Satış fişi, teklif / proforma ve alış faturası kalem tablosunda **Enter** yalnız miktar ve birim fiyat arasında gezer: miktar → Enter → birim fiyat → Enter → alttaki satırın miktarı. Birim, iskonto ve KDV atlanır; onlara tıklayarak (ya da ← → / Tab ile) girilir.
- Son satırda Enter yeni satırı yine yalnız "Enter ile yeni satır aç" işaretliyse açar.

### 28.11.2026 — 34.4: İş havuzunda üstte cari adı (büyük, kalın), altta işin açıklaması
- Havuz kartlarında (bilgisayar havuz sayfası, telefonda İşler → Havuz, teknisyenin Havuz bölümü) üstte **cari adı büyük ve kalın**, altında işin açıklaması; carisi yoksa turuncu "Cari bağlı değil".

### 28.11.2026 — 34.3: İş eklenince yalnız "İş havuza eklendi."
- Teknisyen iş eklediğinde bildirim "İş havuza eklendi; yöneticiye bildirildi." yerine yalnız **"İş havuza eklendi."**

### 28.11.2026 — 34.2: "Teslim alan / bilgilendirilen kişi"
- Saha ekranındaki 3. adımın başlığı "Kime teslim edildi?" yerine **"Teslim alan / bilgilendirilen kişi"** (kullanıcının seçtiği öneri); ofisteki Teslim et / Tamamla penceresinde de aynı etiket. (Önceki "satış fişinde 3. satır" isteği bu başlık değişikliği olarak netleşti.)

### 28.11.2026 — 34.1: Malzemede yalnız iki sabit düğme: "Servis" ve "Kurulum İşçiliği"
- "Servis Kurulum İşçiliği" tek çipi ikiye ayrıldı: **+ Servis** ve **+ Kurulum İşçiliği** (aynı adlı kart varsa o kullanılır, yoksa hizmet kartı açılır; stok tutulmaz).
- "Bu müşteride kullanılanlar" ve "Son kullandıklarınız" önerileri kaldırıldı; arama kutusunun altında yalnız bu iki sabit düğme var.
- Telefonda pencere kapanır kapanmaz başka sayfaya geçilince (ör. "havuza geri bırak" sonrası) bazen sayfanın değişmemesi düzeltildi.

### 28.11.2026 — 34. derleme: İş kapanınca satış fişi; teslim bilgisi zorunlu, imza isteğe bağlı
- **Teknisyen "İşi tamamla":** önce fiyatsız özet (iş, yapılan, malzeme / işçilik, teslim alan), düğmede yalnız **"Tamamla"**. Sonra "✓ İş tamamlandı" ekranı ve **"Ana ekrana dön"**. Teknisyen fiş görmez; iş kapanınca carisi varsa **taslak satış fişi arka planda açılır**, Telegram'a "fiş taslağı hazır" bildirimi gider.
- **Kime teslim edildi:** iş kapatılırken ad ya da telefondan en az biri zorunlu (teknisyen ve ofis); **imza isteğe bağlı** (alındıysa "✓ Onay alındı").
- **Ofis "Teslim et / Tamamla":** işe malzeme yazılmışsa kalem tablosu açılmaz; özet (cari, malzemeler, teslim bilgisi, not) + **"Tamamla ve satış fişine geç"**; ek işçilik / hizmet "+ Ek kalem" ile açılır. Malzeme yoksa kalem girişiyle açılır.
- **Malzeme önerilerinde sabit "Servis Kurulum İşçiliği"** çipi (yeşil, her zaman ilk): hizmet kartı yoksa ilk dokunuşta açılır, stok tutulmaz, fişe hizmet kalemi olarak gelir.
- Veritabanı: 023 (teslim onayında imza ve ad isteğe bağlı, ad ya da telefon zorunlu).
- Soru sorma şekli: madde madde sorularda her maddenin altında cevap kutusu (form) kullanılıyor.

### 28.11.2026 — 33. derleme: Cariye bağlanmadan iş eklenmez
- Programdan eklenen her işte **cari zorunlu**: İş ekle penceresi (bilgisayar / telefon alt menü), havuz sayfasındaki hızlı kutu, iş formu, teknisyenin İş ekle'si, "İşi ben yaptım". Sunucu da reddeder ("Cari seçin (yoksa Yeni cari ile açın)").
- Cari kendiliğinden bulunur: mesajdaki telefon kayıtlı bir cariyle eşleşirse, ya da mesajda kayıtlı bir carinin ünvanı geçiyorsa (tek eşleşme). Bulunamazsa havuz sayfasındaki hızlı kutu, yazılanı İş ekle penceresine taşır; cari orada seçilir.
- **"+ Yeni cari"**: yalnız ünvan zorunlu, telefon isteğe bağlı. Teknisyen de İş ekle'de cari arayabilir ve yeni cari açabilir (bakiye / finans bilgisi görmeden).
- İşin carisi kaldırılamaz (değiştirilebilir).
- **Telegram'dan gelen işler carisiz açılabilir** (telefon / ünvan eşleşirse bağlanır); havuzda "Cari bağlı değil" uyarısı, fiş keserken cari istenir. Eski carisiz işler olduğu gibi kaldı.
- Telefonda Menü → "Bilgisayar görünümüne geç" bazen çalışmıyordu (menü kapanışı ile sayfa yenileme yarışıyordu); düzeltildi.

### 27.11.2026 — 32.2: Cari kartında Detaylı ekstre önce; iş başlığı gösterilmez
- Cari kartı alt başlıklarında **Detaylı ekstre** ile **Ekstre** yer değiştirdi; cari kartı Detaylı ekstre ile açılır.
- Detaylı ekstrede (ekranda ve yazdırmada) işten kesilen satış fişinin açıklamasında işin başlığı ("İş #7 - …") yerine yalnız "Satış fişi" yazar; kalemler altında listelenmeye devam eder. Fişe elle yazılan farklı açıklamalar korunur.

### 27.11.2026 — 32.1: Stok kartı hareketlerinde cari
- Stok kartındaki hareketler tablosunda "Açıklama (İş #12)" yerine **Cari** sütunu: kullanılan malzemede işin carisi, satışta fişin carisi, alışta tedarikçi (iptal / iade düzeltmeleri dahil). Satıra dokununca cari kartı açılır; fiş / belge no küçük yazıyla altında.
- "İşte kullanıldı" etiketi "Kullanıldı" oldu; carisi bağlanmamış işte "Cari bağlı değil".

### 26.11.2026 — 32. derleme: Telefonda sade satış fişi
- Telefon arayüzünde satış fişi ayrı ekran: üstte cari tek satır (taslakta dokununca cari seçimi) ve bakiye; tarih / vade / açıklama "Fiş bilgileri ▾" altında.
- **Kalemler kısa kart:** ad + "3 adet × 100,00 … 300,00 ₺"; ürünün altındaki 6 kutu (miktar, birim, fiyat, isk., KDV, tutar) kalktı. Fiyatı 0 olan kalem turuncu "Fiyat girin".
- Karta dokununca **tam ekran kalem düzenleme:** miktar − / +, büyük fiyat kutusu, canlı tutar; iskonto / KDV / birim / not "Daha fazla" altında; Sil.
- **Ekleme:** ürün arama kutusu (liste kutunun altında; aynı ürün miktarı artırır; fiyatı yoksa kalem penceresi açılır), + İşçilik / Eğitim / Hizmet, 📦 Stok listesi, 📷 arka arkaya barkod.
- **Alt sabit çubuk:** genel toplam (dokununca iskonto / ara toplam / KDV oranları / maliyet-kâr dökümü) + Kaydet / ✓ Onayla; onaylı fişte 💰 Tahsilat.
- **⋯ menüsü:** fiyatları KDV dahil gir, maliyet / kâr göster, dövizli kalemleri bugünkü kurla hesapla, yazdır, iş, cari, iptal, sil. ("Enter ile yeni satır" telefonda yok.)
- Kaydetmeden başka sayfaya geçilirse taslak kendiliğinden kaydedilir. Onaylanmış fiş salt okunur özet.
- Bilgisayar görünümündeki fiş ekranı değişmedi.

### 26.11.2026 — 31.3: Havuzdan alma / bırakma, malzemede "Geri al" sadeleşti
- "🙋 Bu işi ben alıyorum" artık onay sormaz; iş dokununca hemen teknisyenin ekibine planlanır.
- Teknisyen havuzdan kendi aldığı işi **"↩ Yanlışlıkla aldım — havuza geri bırak"** ile geri koyabilir (onay sorulur). Malzeme eklenmiş ya da müşteri imzası alınmış iş bırakılamaz; başkasının işi bırakılamaz. Yöneticiye Telegram bildirimi gider; iş geçmişine yazılır.
- Malzeme eklendikten / miktar değiştikten sonra "Geri al" düğmesi çıkmaz (kısa bilgi bildirimi). Yalnız malzeme çıkarıldığında (yanlışlıkla silmeye karşı) "Geri al" kalır.
- Veritabanı: 022 (isler.havuzdan_alan_id).

### 26.11.2026 — 31.2: Stok adı yazarken ekranın her harfte zıplaması düzeltildi
- Neden: telefon arayüzünde odaklanan kutu için ayrılan üst boşluk (scroll-padding) ile listeyi açarken kutuyu yukarı alma hedefi farklıydı; tarayıcı her harfte imleci "görünür yere" kaydırıp sayfayı oynatıyordu.
- İkisi eşitlendi (üst çubuğun hemen altı); kutu liste açılırken en fazla bir kez yukarı alınır. Malzeme arama, satış fişi ürün satırı, stok / cari aramasında denendi: yazarken sayfa yerinde kalıyor.

### 26.11.2026 — 31.1: Güncellemede şifre onayı geçici olarak kapalı
- Kullanıcı isteği: "Programı güncelle" artık şifre sormaz (yalnız patron başlatabilir, yetki aynı). Kullanıcının sonraki komutuyla tekrar açılacak:
  `app/routes/guncelleme.js` ve `app/public/js/sayfa/guncelleme.js` içindeki `SIFRE_ONAYI = true`.

### 26.11.2026 — 31. derleme: Malzeme ekleme kolaylaştı, liste kutunun altında
- **Telefonda arama listesi yazılan kutunun hemen altında** açılır, klavyenin üstüne kadar uzanır; altta yer yoksa kutu yukarı kaydırılır. Tüm seçim kutularında (malzeme, stok, cari) aynı.
- **Pencere açmadan ekleme:** iş sayfası (telefon) ve saha ekranında Malzemeler bölümünün üstünde "Malzeme ara…" kutusu; sonuca dokununca 1 eklenir, kutu boşalır, sıradaki yazılabilir. Aynı ürün tekrar eklenirse yeni satır açılmaz, miktar artar.
- Her satırda **− / +**, miktara dokununca elle yazma; metre birimlerinde **5 · 10 · 20 · 50** hızlı düğmeleri. 1'de − çöp kutusu olur (çıkarır). Fark stoktan düşer / stoğa iade edilir.
- **Öneri çipleri:** "Bu müşteride kullanılanlar" ve "Son kullandıklarınız" — tek dokunuşla eklenir.
- **Hataya toleranslı arama:** "cat6" = "Cat 6", "4mp" = "4 MP", adaptor = adaptör; kod ve barkodla da bulur. Listede stok durumu ("stokta yok" / miktar).
- **Arka arkaya barkod:** 📷 düğmesi kamerayı açık tutar; her okutma eklenir (aynısı miktarı artırır), ekranda son okunanlar; "Bitti (n)". Sistemde olmayan barkodlar için Bitti'den sonra tanımlama formu (barkod dolu) açılır.
- **Geri al:** eklemede / miktar değişikliğinde onay sorusu yok; altta "… · Geri al" bildirimi (yalnız son işlem).
- Ofis, havuzdaki işe de (iş tanımlanırken) telefondan malzeme ekleyebilir.
- Veritabanı: 021 (boşluksuz arama, malzeme miktarı değiştirme).

### 26.11.2026 — 30. derleme: Teknisyen havuzu görür, işi alır, iş ekler
- Teknisyen (telefon ve bilgisayar): İşlerim sayfasında **İşlerim / Havuz** bölümleri; havuzdaki tüm işler (müşteri, adres, bekleme süresi, öncelik) ve sayısı.
- Havuzdaki işin detayı açılır (kâr / maliyet yok); **"🙋 Bu işi ben alıyorum"** → iş şimdi kendi ekibine planlanır, İşlerim'e düşer, Telegram'a "… havuzdaki işi aldı" bildirimi gider. Aynı anda iki kişi alamaz (ikincisi "artık havuzda değil" uyarısı alır).
- Telefonda teknisyen alt menüsü: İşlerim · **İş ekle** · Menü (havuza ekler ya da "bu işi ben yapıyorum" ile kendine planlar).
- Sunucu yetkisi: teknisyen havuzu ve havuzdaki iş detayını okuyabilir; düzenleyemez, iptal edemez, başka ekibe planlayamaz, havuzdaki işe malzeme ekleyemez.
- Muhasebe: havuzu görme, iş ekleme / düzenleme / planlama (27. derleme) telefonda da açık (İşler → Havuz, alt menü İş ekle).

### 26.11.2026 — 29. derleme: Telefon için ayrı arayüz (1. aşama: kabuk + İşler)
- Telefonda (ekran ≤ 860 px) bilgisayar görünümünden tamamen ayrı arayüz açılır: sabit üst çubuk (geri · başlık · ⋯), sabit alt sekmeler (Panel · İşler · Satış · Cariler · **İş ekle** · Menü), tam ekran menü. Bilgisayar görünümü değişmedi.
- Menü → "Bilgisayar görünümüne geç"; bilgisayar görünümünde kullanıcı menüsü → "Mobil görünüme dön".
- **İşler** telefona özel: Bugün / Havuz / Takvim (haftalık gün gün liste, ekip çipleri) / Tümü (arama + durum çipleri); tablo yerine kartlar, yatay taşma yok.
- **İş detayı** telefona özel: büyük işlem düğmeleri, Ara / WhatsApp / Yol tarifi / Cari kısayolları, malzeme ve fotoğraf ekleme, diğer işlemler ⋯ ile alttan açılan listede.
- Geri tuşu: önce açık pencereyi kapatır, sonra önceki sayfaya döner; listeye dönünce bölüm, filtre ve kaydırma yeri korunur (sayfa zıplamaz).
- Pencereler tam ekran; yazı kutuları 16 px (iOS yakınlaştırıp sayfayı kaydırmasın); odaklanan alan sabit çubukların altında kalmaz.
- Peş peşe açılan pencerelerde geri tuşunun yanlış sayfaya gitmesi düzeltildi.
- Teknisyen telefonda İşlerim + Menü; muhasebe kâr bilgisi görmez (aynı yetkiler).
- Henüz telefona yazılmamış sayfalar (Cariler, Satış, Stok, Finans…) bilgisayar sayfasıyla telefon kabuğunda açılır; sonraki aşamalarda yenilenecek.

### 26.11.2026 — 28.1: Cari kartında vergi ve iletişim bilgileri
- Cari kartının üstünde (ünvanın altında) vergi dairesi, vergi / TC no, yetkili, telefon, e-posta ve adres her zaman görünür; yalnız "Bilgiler" sekmesinde kalmaz.
- e-Fatura / resmi fatura yüklenirken eşleşen carinin boş vergi no, vergi dairesi, adres, il / ilçe, telefon ve e-posta alanları faturadaki bilgilerle doldurulur (dolu alanlar değişmez).

### 25.11.2026 — Test verilerini temizleme komutu
- `bash scripts/verileri_temizle.sh` (sunucuda, /opt/servis-takip içinde): "SİL" onayı ister, önce tam yedek alır, sonra siler.
- Silinenler: stok kartları, barkodlar, stok hareketleri, cariler ve hareketleri, alış / satış fişleri, resmi faturalar, teklifler, işler (geçmiş, malzeme, fotoğraf, teslim onayı), dış servis, envanter, kasa / banka hareketleri, takvim, konum, denetim, silinenler, e-Fatura eşleştirme hafızası; iş fotoğrafları, müşteri imzaları ve ürün resimleri. Belge numaraları baştan başlar.
- Kalanlar: firma bilgileri / ayarlar (kaşe, imza, logo), kullanıcılar, ekipler, belge şablonları, kasa / banka hesap tanımları.
- Geri alma: komutun sonunda yazan `bash scripts/geri_yukle.sh yedekler/veritabani_….dump`.

### 25.11.2026 — 28. derleme: Resmi fatura yüklemede daha sağlıklı stok eşleştirme
- Faturadaki model / parça kodları (DS-2CD1123G0E-I, TN-2456, WD10PURZ…) tire ve boşluktan bağımsız olarak kartın kodu, modeli ve adıyla karşılaştırılır; en güçlü işaret budur.
- Ad karşılaştırmasında Türkçe harfler sadeleşir (Adaptör = Adaptor), "4MP" = "4 MP", "CAT6" = "Cat 6"; "adet, kdv dahil, ürün" gibi sözcükler yok sayılır; yazım hatalarına karşı harf üçlüsü benzerliği; sayı farkı (2MP ↔ 4MP) ve farklı marka puanı düşürür.
- Güven: %85 ve üstü yeşil; %60–85 turuncu "kontrol edin"; %60 altı seçilmez, yalnız öneri olarak görünür.
- Her kalemin altında "Diğer öneriler" (en iyi 3 kart, yüzdeleriyle): tek tıkla seçilir.
- Öğrenme: onaylanan eşleşmede model kodu tedarikçiden bağımsız hatırlanır (başka tedarikçiden gelince de tanır); faturadaki barkod kullanılmıyorsa karta eklenir.
- Kart değiştirirken sayfa artık yukarı kaçmıyor; işlem yaptığınız satırda kalır (sekme şeridinin sayfayı kaydırması da düzeltildi).

### 25.11.2026 — 27. derleme: Muhasebe iş ekler, düzenler, planlar
- Muhasebe kullanıcısında sağ üstte **"+ İş ekle"** (telefonda + düğmesi); pencere yöneticidekiyle aynı (malzeme, "İşi ben yaptım").
- Muhasebe iş tarafında yöneticiyle aynı: iş düzenle, **planla** (ekip, tarih / saat), havuza al, iptal, sil, malzeme ekle / çıkar,
  dış servis; menüde **Havuz**, **Takvim**, **Dış servis**.
- Yine kapalı: Ayarlar, kullanıcılar, form tasarımı, güncelleme, silinenler, ekip konumları, fiyatlandırma; kârlılık bilgisi
  (iş ekranında "Maliyet ve kâr" kartı, malzeme maliyetleri) görünmez ve sunucudan gönderilmez. Malzeme stok listesinde maliyet yerine
  satış fiyatı.

### 25.11.2026 — 26.2 düzeltme: Detaylı ekstre A4
- Kullanıcı: "detaylı ekstre A5 formatında çıkıyor, A4'e göre ayarlayalım".
- Detaylı ekstre çıktısı artık **A4 dikey** (12 mm kenar), sayfa altında "Sayfa x / y"; özet kutuları tek satırda 4'lü.
- Kendi kâğıt ayarı olmayan diğer çıktılar da (liste / rapor yazdırma) varsayılan A4 dikey (yazıcının varsayılanı A5 olsa bile).

### 25.11.2026 — 26.1 düzeltme: Telefonda iç içe pencere
- Hata (kullanıcı): telefondan iş eklerken malzeme stok listesinden seçilince iş havuza düşmüyor / kaydolmuyordu.
- Neden: telefonda geri tuşu desteği için her pencere geçmişe bir kayıt ekliyor; üstteki pencere (Stok listesi) düğmeyle
  kapanınca yapılan geri adımı, alttaki **İş ekle** penceresini de kapatıyordu (yazılanlar kayboluyordu). Aynı hata telefonda
  başka iç içe pencerelerde de (ör. fişte yeni stok kartı) olabiliyordu.
- Düzeltme: düğmeyle kapanan pencerenin geri adımı artık yalnız kendisini kapatır; telefonun geri tuşu yine en üstteki pencereyi kapatır.
- Test: rol_testi.js'e telefon senaryosu eklendi.

### 25.11.2026 — 26. derleme: Muhasebe rolü, teknisyen iş ekleme, iş tanımlarken malzeme, teslim / onay ekranı
- **Muhasebe** rolü (Ayarlar → Kullanıcılar → Rol: "Muhasebe (kârlılık görmez)"): yönetici ekranlarını kullanır — Cariler, ekstre /
  detaylı ekstre, tahsilat / ödeme, Satış fişleri, Teklif / proforma, Ürünler, Alış faturaları, Kasa / banka, Resmi fatura yükleme,
  Resmi faturalar, KDV durumu, Raporlar, İşler (yalnız görür). **Göremez:** Ayarlar, kullanıcılar, form tasarımı, program güncelleme,
  silinenler, ekip konumları, fiyatlandırma, havuz / takvim planlama; "+ İş ekle" yok. Sunucu bu bölümleri reddeder.
  **Kârlılık:** maliyet, kâr, kâr oranı, ortalama maliyet, stok değeri, iş kârlılığı raporu görünmez; sunucu bu alanları yanıttan
  çıkarır (yalnız ekranda gizleme değil).
- **Teknisyen iş ekler:** İşlerim'de "+ İş ekle" (telefonda + düğmesi): ne istendi (müşteri adı / telefonu yazılırsa cari bulunur),
  öncelik, "Bu işi ben yapıyorum" → bugün kendi ekibine planlanır ve saha ekranı açılır; değilse havuza düşer, yöneticiye Telegram bildirimi.
- **İş eklerken malzeme:** İş ekle penceresinde "Ekibe verilecek malzeme" (ürün ara / stok listesi, miktar); stoktan düşer, işte
  **"verildi"** etiketiyle görünür. Teknisyenin sahada eklediği malzeme **"ilave"**. Havuzdaki işe malzeme eklenip çıkarılabilir.
- **Teslim / müşteri onay ekranı:** iş bitirilirken imza adımı; müşteri iş / adres, yapılan iş (teknisyen notu), teknisyen ve teslim
  metnini görür, ad + not + imza ile **"✓ Onaylıyorum"**. **Malzeme listesi müşteriye gösterilmez** (teslim formunda da malzeme
  bölümü varsayılan kapalı; Form tasarımından açılabilir).
- Test: yeni rol_testi.js.

### 24.11.2026 — 25. derleme: Cari detaylı ekstre, cari listesi varsayılan Müşteriler
- Cari ekranında **"Ekstre"nin yanında "Detaylı ekstre"** sekmesi: başlangıç – bitiş tarihi (Bu ay, Geçen ay, Bu yıl, Tümü),
  **Yazdır / PDF** ve Excel.
- **Kurumsal görünüm** (ekranda kâğıt gibi, çıktıda aynı): firma logosu / bilgileri, "CARİ HESAP EKSTRESİ", dönem, düzenleme tarihi;
  "Sayın" kutusunda cari ünvan, adres, VD / VN, telefon.
- Tablo: Tarih · Belge (+ no) · Açıklama · **Borç · Alacak · Bakiye** (yürüyen, B / A); **vade yok**. İlk satır devir (başlangıç
  öncesi bakiye). Satış fişlerinin (ve alış faturalarının) altında **aldığı ürün / hizmetler**: miktar, birim fiyat, iskonto, KDV,
  tutar (KDV dahil). Tahsilat / ödemede ödeme şekli ve hesap (Nakit · Merkez Kasa vb.).
- Altta özet kutuları: Devir bakiyesi · Dönem borç toplamı (aldıkları) · Dönem alacak toplamı (ödedikleri) · **Kalan bakiye**
  (cari borçlu / alacaklı). Mutabakat notu. Satıra tıklayınca fiş / alış faturası açılır.
- **Cariler listesi açılışta "Müşteriler"** seçili (müşteri + her ikisi); Tümü / Tedarikçiler elle seçilir.
- Test: yeni ekstre_testi.js.

### 24.11.2026 — 24. derleme: Ekip konumları, yükleme listesi, KDV düzeltmeleri, cari resmi faturalar
- **İşler → Ekip konumları:** teknisyen programı telefonda açtığında ve açık tuttuğu sürece (3 dk'da bir, ekran açıkken) son
  konumu kaydedilir; **yalnız son konum** tutulur (üzerine yazılır). Teknisyen ekranında bilgi / onay / işaret **yok** (telefonun kendi
  konum izni sorusu bir kez çıkar). OpenStreetMap haritası (ek kütüphane yok): her teknisyen işaretli, son görülme saati ve
  "x dk önce", 1 saatten eskiler soluk; sürükle, tekerlek / +− ile yakınlaştır, "hepsini göster". Yanda liste: son görülme,
  doğruluk, "Konum izni yok" / "Henüz programı telefonda açmadı", ekibin sahadaki / bugünkü işi ve müşterisi, Haritada göster,
  Google Haritalar bağlantısı, telefon. Sayfa açıkken dakikada bir yenilenir. Yalnız yönetici görür.
- **Resmi fatura yükleme:** taslak alış oluşturulan ve gider olarak kaydedilen faturalar üstteki listeden düşer, sıradaki açılır;
  daha önce girilmiş olanlar listede görünmez (özette sayısı). Özette "x fatura işlendi (y taslak alış, z gider)" — tıklanınca
  bağlantılar. Atlananlar listede kalır ve sonra işlenebilir. Hepsi bitince "Tüm alış faturaları işlendi" + bağlantılar.
  Satış görünümünde cariye bağlananlar alta iner (soluk), eşleşmeyenler üstte.
- **KDV durumu:** devreden KDV kutusundaki yazı siyah ve kalın; denklem satırı (Satış KDV − Alış KDV − Devreden = …) sonuç
  şeridinin hemen altına alındı.
- **Cari → Resmi faturalar** tek liste: **İşlem tipi** sütunu (Alış faturası / Satış faturası), üstte **Tümü / Alış / Satış** kutusu
  ve yıl (tüm yıllar dahil); bu cariye kesilen satışlar, bu cariden gelen gider faturaları (açık mavi) ve XML'den aktarılmış stoklu
  alışlar (yeşil, durumuyla; tıklayınca alış faturası). Ekstre ve bakiye değişmez.
- Gider faturaları tedarikçinin vergi no'su programdaki bir cariye aitse ona bağlanır (bakiye oluşmaz); eski kayıtlar bir kez eşleştirildi.
- Testler: yeni konum_testi.js; efatura_testi ve kdv_testi güncellendi.

### 24.11.2026 — 23. derleme: Resmi faturalar, tek yükleme ekranı, gider faturaları, iki sütunlu KDV
- **Finans → Resmi fatura yükleme** (tek menü; Stok altındaki "e-Fatura aktar" kalktı): alış ve satış XML'leri / zip karışık
  yüklenir, yönü program **vergi numarasından** ayırır (satıcı = firma → satış, alıcı = firma → alış, ikisi de değil → alınmaz).
  Firma vergi no yoksa ekran önce onu sorar. Dosyalar saklanmaz. Yükleme özeti + "Alış faturaları" / "Satış faturaları" görünümleri.
- **Satış faturaları = resmi faturalar:** fatura bilgileri kaydedilir (dosya değil), müşteriyle vergi no / ünvandan eşleşir;
  eşleşmeyenler listede cari ara-bağla ya da "Yeni cari aç" (aynı vergi no'lu diğer faturalar da bağlanır). Tekrar yüklenen
  sayılmaz. Cari bakiyesini, ekstreyi, stoğu, satış fişlerini, kasayı **etkilemez** — yalnız KDV durumunda kullanılır.
- **Alış faturası için seçim (renkli):** **📦 Stoklu alış (yeşil)** → ürün eşleştirme → taslak alış faturası;
  **🧾 Yalnız KDV – gider (açık mavi)** → stok / cari olmadan gider kaydı, gider türü (Akaryakıt, Telefon / internet, Kira,
  Kargo, Yemek, Elektrik / su / doğalgaz, Kırtasiye, Diğer). Seçim tedarikçinin vergi no'suna göre hatırlanır. Aynı fatura
  iki tarafta da kaydedilemez. Gider kaydı "Stoklu alışa çevir" ile silinip tedarikçi stoklu olarak işaretlenir (XML yeniden yüklenir).
- **Elle KDV kaydı:** e-Fatura olmayan belge için (alış / satış, tarih, firma, tutar, oran → KDV ve toplam hesaplanır).
- **Finans → Resmi faturalar:** Kesilen (satış) / Gider (yalnız KDV alış) sekmeleri, ay filtresi, arama, "yalnız eşleşmeyenler",
  toplam satırı; satıra tıklayınca ayrıntı (kalemler, KDV dökümü, tevkifat, cari bağla / değiştir / yeni cari, sil).
- **Cari ekranı → Resmi faturalar** sekmesi: yıl seçimi, o cariye kesilen faturalar (fatura tutarı, KDV, toplam), elle kayıt.
- **KDV durumu iki sütun:** üstte ay ve sonuç şeridi (ÇIKIYOR kırmızı / ÇIKMIYOR yeşil, devreden kutusu); **solda ALIŞ**
  (onaylı stoklu alışlar yeşil + gider kayıtları açık mavi, taslaklar soluk "sayılmadı"), **sağda SATIŞ** (resmi satış faturaları);
  her satırda fatura no + tarih, **cari adı** (bağlantılı) + vergi no, **Fatura tutarı · KDV tutarı · Toplam tutar**, alt toplam;
  "Fatura fatura / Cariye göre" görünümü (cariye tıklayınca o carinin faturaları). Altta denklem: Satış KDV − Alış KDV − Devreden
  = Ödenecek / Devreden. Telefonda kart görünümü.
- Renk açıklaması ekranlarda: ■ Stoklu ■ Stoksuz / gider.
- Test: kdv_testi.js yeniden yazıldı (yön ayrımı, eşleştirme, gider, tercih hafızası, mükerrer, elle kayıt, cari sekmesi, iki sütun).

### 24.11.2026 — 22. derleme: KDV durumu ("bu ay KDV çıkıyor mu?")
- Finans → **KDV durumu**. Dönem (ay) seçilir; büyük sonuç kartı: **"Bu ay KDV ÇIKIYOR — ödenecek ≈ X ₺"** (kırmızı) ya da
  **"Bu ay KDV ÇIKMIYOR — sonraki aya devreden ≈ Y ₺"** (yeşil).
- **Hesaplanan KDV:** kestiğiniz faturaların e-Fatura / e-Arşiv XML'leri (ya da zip) yüklenir. **Hiçbir şey kaydedilmez** —
  sunucu yalnız okuyup KDV özetini döner; özetler yalnız o sekmede bellekte durur (Temizle ile silinir, sekme kapanınca gider).
  Aynı fatura iki kez sayılmaz (ETTN); seçilen ayın dışındakiler, satıcısı firma olmayanlar (yanlışlıkla yüklenen alış XML'i)
  ve kursuz dövizli faturalar sayılmaz ve uyarılır. Tevkifatta alıcının ödeyeceği kısım düşülür; iade faturaları ayrıca belirtilir.
  Dövizli faturalar faturadaki kurla TL'ye çevrilir. Büyük yüklemeler parça parça gönderilir.
- **İndirilecek KDV:** programdaki o ayın **onaylı alış faturalarından** (fatura tarihi); taslak bekleyenler "sayılmadı" uyarısında,
  bağlantılı.
- **Önceki aydan devreden KDV** kutusu (yalnız bu tarayıcıda hatırlanır). KDV oranlarına göre açılır döküm.
- Ay değiştirilince yüklenenler yeniden yüklenmeden o aya göre hesaplanır.
- Test: yeni kdv_testi.js.

### 24.11.2026 — 21. derleme: Program içi sekmeler
- Üst çubuğun altında **sekme şeridi**: menüden ya da bağlantıdan açılan her sayfa (fiş, teklif, alış, cari, iş, ürün, listeler…)
  bir sekme olur; aynı sayfa zaten açıksa o sekmeye geçilir.
- Sekmeler arasında geçişte sayfa **yeniden yüklenmez**: yazılan ama kaydedilmeyen satırlar, arama kutuları, kaydırma yeri kalır.
- Kaydedilmemiş değişikliği olan sekmede turuncu nokta; böyle bir sekmeyi kapatırken "Kaydetmeden kapatılsın mı?" sorulur.
  Kapatınca en son kullanılan sekmeye dönülür.
- ✕ ya da **orta tık** kapatır; **Ctrl+Alt+→ / ←** sekmeler arasında gezer, **Ctrl+Alt+W** kapatır; "Diğerlerini kapat".
- Arkadaki sekme, bu bilgisayarda bir kayıt değiştiyse ya da 2 dakikadan uzun arkada kaldıysa ve içine bir şey yazılmadıysa,
  açılınca kendini yeniler (güncel bakiye / liste). Yazılmış bir şey varsa dokunulmaz.
- Yeni belge kaydedilince sekme adresi ve adı güncellenir (ör. "Yeni teklif" → "TK-2026-0003"); silinen kaydın sekmesi kapanır.
- En fazla 12 sekme; fazlası açılınca en uzun süredir kullanılmayan (değişikliği olmayan) sekme kapanır.
- Açık sekmeler hatırlanır: sayfa yenilenince / ertesi gün aynı sekmeler gelir (içerik sunucudan yeniden okunur).
- Telefonda şerit yerine üst çubukta sayaçlı **"Açık sayfalar"** düğmesi (listeden geç / kapat). Teknisyen ekranında sekme yok.
- Test: yeni sekme_testi.js.

### 24.11.2026 — 20. derleme: Alış faturası fiş düzeninde, e-Fatura XML'den alış faturası
- **Alış faturası ekranı satış fişinin düzeninde:** solda tedarikçi kutusu (adres, VD/VN, telefon, cari bakiye, cari kartı
  bağlantısı), sağda fatura no / tarih / vade / para birimi + kur / açıklama; fişteki kalem tablosu (# / Kod / Ürün / Miktar /
  Birim / Birim fiyat / KDV % / Tutar — sabit sütunlar, kayma yok), tablonun üstünde + Satır, Stok listesi, Barkod,
  "Enter ile yeni satır aç", "Fiyatlar KDV dahil"; altta "Yalnız: …", KDV dökümü ve toplam bloğu. Telefonda kart görünümü.
  Ürün seçilince doğrudan miktara geçer; "değiştir" ile satırın kartı değiştirilir.
- **e-Fatura aktar (XML)** — Stok menüsünde ve Alış faturaları listesinde:
  - .xml ya da .zip (GİB / entegratör paketi) sürükle-bırak; birden çok fatura bir kerede. **Dosya saklanmaz**, yalnız okunur.
  - Okunanlar: tedarikçi (ünvan, VKN/TCKN, vergi dairesi, adres, telefon, e-posta), fatura no, ETTN, tarih, vade, tür,
    para birimi ve kur, kalemler (ad, tedarikçi kodu, barkod, miktar, birim, liste fiyatı, iskonto, net fiyat, KDV), toplamlar.
  - Tedarikçi eşleşmesi önce vergi no, sonra ünvan; yoksa fatura bilgileriyle **yeni tedarikçi** açılır (istenirse başka cari seçilir).
    Müşteri tipindeki cari tedarikçi olarak kullanılınca "her ikisi" olur.
  - Ürün eşleşmesi: barkod → **hatırlanan eşleşme** (tedarikçinin ürün kodu / adı) → ürün kodu → ad benzerliği (%). Zayıf
    benzerlik turuncu işaretlenir. Her kalemde "değiştir" / "yeni kart aç" (ürün ya da hizmet; faturadaki barkod karta yazılır).
    Onaylanan eşleşme saklanır; aynı tedarikçinin sonraki faturasında kendiliğinden gelir.
  - Uyarılar: daha önce girilmiş fatura (ETTN ya da tedarikçi + no; aktarılamaz), İADE faturası, tevkifat, belge altı iskonto,
    alıcı vergi no'su firmanınki değil (Ayarlar → Vergi no), satır toplamı / KDV faturadaki toplamla tutmuyor.
  - "Taslak alış faturası oluştur" → taslak açılır; kontrol edip **Onayla** ile stok ve maliyet girer (otomatik onay yok).
    Birden çok faturada sıradakine geçilir, "Bu faturayı atla" var.
- Silinen alış faturasının numarası yeniden kullanılabilir (fatura no tekilliği yalnız silinmemiş kayıtlarda).
- Telefonda onaylı fiş / teklif / alış satırları düzgün kart görünümünde (etiketli).
- Testler: yeni efatura_testi.js (XML/zip okuma, eşleştirme, hafıza, USD, uyarılar, mükerrer, silinen fatura, onay → stok;
  alış ekranı düzeni, e-Fatura sayfası akışı, telefon görünümü).

### 24.11.2026 — 19. derleme: Stoksuz işçilik / eğitim / hizmet satırları, fiş düzeninde teklif
- Satış fişinde **"Tür" sütunu kaldırıldı.** "+ Satır"ın yanında **"+ İşçilik", "+ Eğitim", "+ Hizmet"** düğmeleri: basılınca
  fişe doğrudan **stok kartı gerektirmeyen** satır eklenir (açıklama hazır gelir ve seçili olur, üzerine yazılır; işçilik / eğitim
  birimi "saat"). Bu satırlar stoktan düşmez, maliyeti 0; satırda renkli küçük etiketle (İşçilik / Eğitim / Hizmet) görünür.
  Açıklaması boş stoksuz satır kaydedilmez.
- **Ürün satırları için kural aynı:** stokta olmayan ürün yazılırsa yeni stok kartı açmanız istenir; kartsız ürün satırı kaydedilmez.
- Aynı düğmeler **"Teslim et / İşi ben yaptım"** penceresinde de ("+ Ürün / + İşçilik / + Eğitim / + Hizmet"); bu pencerenin
  kalem tablosunun sütun genişlikleri düzeltildi.
- **Teklif / proforma ekranı satış fişinin düzeninde:** üstte "Sayın" cari kutusu (adres, VD/VN, telefon, **cari bakiye**) ve sağda
  belge bilgileri (no, tarih, geçerlilik / son ödeme, para birimi + kur, iç not); altında durum düğmeleri; fişteki kalem tablosu ve
  düğmeler (+ Satır, + İşçilik, + Eğitim, + Hizmet, Stok listesi, Barkod, Enter ile yeni satır, **Maliyet / kâr**, KDV dahil);
  en altta "Yalnız: …", KDV dökümü, TL karşılığı, maliyet/kâr ve toplam bloğu. Giriş / kapanış metni, kaşe-imza ve TL karşılığı
  açılır-kapanır **"Teklif metinleri ve çıktı seçenekleri"** bölümünde. Üst düğmeler: Kaydet, Satış fişine dönüştür, Yazdır,
  Kopyala, İptal, Sil.
- Teklif satırları türünü (işçilik / eğitim / hizmet) saklar; kopyalanınca ve **satış fişine dönüştürülünce korunur**.
- Düzeltme: kalem tablosunda açılan ürün listesinde Esc artık yalnız listeyi kapatıyor (bazı durumlarda pencereyi kapatıyordu).
- Testler: API (stoksuz fiş / teklif satırı, açıklamasız reddi, kartsız ürün reddi, fişe dönüşte tür korunur), yeni
  stoksuz_testi.js (fiş, teklif, İşi ben yaptım ekranları).

### 24.11.2026 — 18. derleme: Üst çubukta "+ Satış fişi"
- Sağ üstte "+ İş ekle"nin yanında aynı görünümde **"+ Satış fişi"** (yönetici). Pencere: cari (açılır liste, "+ Yeni cari") ve tarih;
  **Fişi aç** → taslak fiş açılır, ilk kalem satırı hazır, imleç ürün kutusunda. Cari kartındayken o cari seçili gelir.
  Dar ekranda düğme 🧾 simgesine dönüşür. Fiş listesindeki "+ Yeni fiş" de aynı pencereyi kullanır.
- Açılır listeler: pencere açılınca kendiliğinden odaklanan kutuda liste hemen açılır (son kullanılanlar); **Esc yalnız listeyi
  kapatır**, pencereyi kapatmaz.

### 24.11.2026 — 17. derleme: Cari / ürün açılır listeleri
- Liste artık **üst katmanda** açılıyor: kalem tablosunun ya da pencerenin içinde kesilmiyor; kutunun hemen altında (yer yoksa
  üstünde), ekrana sığan yükseklikte; sayfa / tablo kayınca kutuyla birlikte gidiyor. Tüm cari ve ürün seçimlerinde geçerli.
- **Satırlar:** cari — ünvan büyük/kalın, altında telefon · il/ilçe · kod, sağda bakiye (borç kırmızı / alacak yeşil);
  ürün — ad büyük/kalın, altında marka · model · kod · barkod, sağda stok rozeti (var yeşil / az turuncu / yok kırmızı) ve fiyat;
  hizmet kartında "hizmet" rozeti. Aranan kelime **sarı vurgulu**, seçili satır mavi şeritli; liste en az 440–520 px genişlik,
  uzun adlar kesilmeden alt satıra iner.
- Altta "↑↓ seç · Enter ekle · Esc kapat" ve sonuç sayısı; en altta sabit **"+ Yeni cari: '…'"** / **"+ Yeni stok kartı aç: '…'"**
  (↓ ile gelinip Enter ya da tıklama).
- Kutu boşken **son kullanılan 5** cari / ürün en üstte ("Son kullanılanlar").
- **Telefonda** ekranın altından açılan tam genişlik panel; yazılan kutu panelin üstünde kalacak şekilde sayfa kaydırılır.

### 24.11.2026 — 16. derleme: Kartlı kalemler, yeni satır onayı
- **Her kalem stok kartlı:** satış fişi, teklif / proforma, alış faturası, "Teslim et / Tamamla" ve "İşi ben yaptım" satırlarında
  serbest açıklama satırı kalktı. Kartsız satır ekranda kaydedilmez; sunucu ve veritabanı da reddeder (KART_YOK). Eski kayıtlara dokunulmadı.
- **Bulunamayan ürün:** yazılan ad listede yoksa Enter'da ya da kutudan çıkınca **"… stokta bulunamadı. Yeni stok kartı açılsın mı?"**
  sorulur; benzer kartlar düğme olarak gösterilir (tıklayınca o seçilir). "+ Yeni stok kartı aç" yazılan adla kart formunu açar,
  kaydedince satıra bağlanır. Vazgeç: yazı silinir. Açılır listede de en altta **"+ '…' için yeni stok kartı aç"** seçeneği var
  (↓ ile gelinip Enter). Barkod bulunamazsa aynı soru, barkod kartta hazır.
- **Hizmet kartı:** ürün kartında **Tür: Ürün (stoklu) / Hizmet - işçilik (stok tutulmaz)**. Hizmet kartı stok miktarı tutmaz,
  stok hareketi oluşmaz; alışta son alış fiyatı maliyet olur; fişte satır türü karttan gelir. Ürün listesinde "hizmet" rozeti.
  Fişteki satır türü seçimi ve "+ İşçilik / + Hizmet" düğmeleri kalktı (Tür sütunu karttan).
- **Satır notu** (seri no, garanti…) kalemin altında kalmaya devam ediyor.
- **"Enter ile yeni satır aç"** onay kutusu (satış fişi, teklif, alış — kalem tablosunun sağ üstünde). Varsayılan **kapalı**:
  son hücrede Enter yeni satır açmaz, imleç hücrede kalır; yeni satır "+ Satır" / Ctrl+Insert ile. İşaretlenirse eski davranış.
  Seçim tarayıcıda hatırlanır.
- Testler güncellendi: API (kartsız satır reddi, hizmet kartı stok tutmaz), tarayıcı (stokta olmayan ad → kart aç → hizmet kartı),
  klavye (kutu kapalı/açık Enter davranışı).

### 23.11.2026 — 15. derleme: Form tasarımında sabit yazılar
- **Belge başlığı önizlemede tıklanıp yazılır** (PROFORMA FATURA, TAHSİLAT MAKBUZU…); Enter ile biter, boş bırakılırsa varsayılana döner.
- **Sabit yazılar** ayar grubu: o belge türündeki tüm sabit yazılar listede (Sayın, Tarih, No, Vade, Geçerlilik, Tel, VD/VN, Cari bakiye,
  (B)/(A), Brüt, İndirim, Net, KDV, Toplam, TL karşılığı, Yalnız, Teslim eden/alan, Ödeme yapan / Tahsil eden, Ödeme şekli adları
  (Nakit, Havale / EFT, Kredi kartı), Belge / dekont no, Tahsilat sonrası bakiye cümlesi, (Borç)/(Alacak), ASIL/SURET,
  MÜŞTERİ/FİRMA NÜSHASI, Cihaz, Seri no, Arıza, Aksesuar, Yapılan iş, Ekip, Süre, Teknisyen notu, Malzemeler, Müşteri notu,
  Dönem, Belge, Borç/Alacak/Bakiye, ekstre bakiye cümleleri ({tutar} ile), TASLAK/İPTAL, Belge doğrulama, Sayfa).
  Boş = varsayılan (dil İngilizceyse İngilizce varsayılan). Değişkenler kullanılabilir.
- Önizlemede bu yazılar kesik altı çizili; **tıklanıp doğrudan yazılır**, panel ile eşlenir. "↺ Tümünü varsayılana döndür".
- Test: form_testi.js'e sabit yazı kontrolleri (önizlemede yazma, panelden yazma, kayıt, yazdırma çıktısı).

### 22.11.2026 — 14. derleme: Form tasarımı
- **Menü:** kişisel menüde Ayarlar'ın altında "Form tasarımı" (ve Ayarlar'da sekme). Yalnız yönetici.
- **Liste:** 7 belge türü sekmesi (sayılarıyla): Teklif, Proforma, Satış fişi, Tahsilat makbuzu, Servis teslim formu, Dış servis fişi,
  Cari ekstre. Şablon kartları küçük önizlemeli; Düzenle · Kopyala · Varsayılan yap · Sil. İçe aktar / Tümünü dışa aktar (görseller dahil).
  Her türün **Standart** şablonu var: değiştirilemez, silinemez; kopyalanıp düzenlenir. Varsayılan silinirse Standart'a dönülür.
- **Yeni şablon:** 4 hazır tema önizlemeli: Klasik, Modern (renkli şerit), Sade, Kurumsal.
- **Düzenleme ekranı:** solda A4 önizleme, sağda katlanır ayar grupları.
  - Önizlemede **doğrudan yazma**: firma adı, firma bilgileri, giriş metni, notlar/şartlar, banka bilgileri, alt bilgi. Biçim çubuğu:
    kalın/eğik/altı çizili, hizalama, yazı büyüt/küçült, **alan ekle** ({musteri} {tarih} {belge_no} {toplam} {gecerlilik} {vade} {firma}),
    "otomatiğe dön".
  - **Logo:** köşesinden sürükleyerek büyüt, sürükleyerek sol/orta/sağa taşı; şablona özel logo; antet şeridi (firma / özel / yok).
  - Şablon adı, dil (Türkçe / İngilizce), başlık, sayfa boyu (A4, A4 yatay, A5), nüsha (makbuz / dış servis), tema.
  - Ana renk (+ **logodan renk öner**), yazı tipi, yazı boyu, kenar boşluğu.
  - **Bölümler:** aç/kapa + yukarı/aşağı sıralama. **Genel ayarlar:** aç/kapa düğmeleri (logo, müşteri adresi/telefon/vergi, tarih,
    vade, geçerlilik, güncel bakiye, satır notları, açıklama, kaşe, imza kutuları, filigran, sayfa no…).
  - **Kolon ayarları:** sıra no, ürün resmi, kod, barkod, raf yeri, açıklama, miktar, liste fiyatı, birim fiyat (KDV hariç/dahil),
    indirim, KDV oranı, tutar (KDV hariç/dahil) — aç/kapa, sırala, başlığını değiştir. **Dip toplam:** brüt, indirim, net, KDV, toplam, TL karşılığı.
  - **QR kod** (belge bilgisi ya da kendi metniniz, ör. IBAN). **Filigran:** taslak satış fişinde "TASLAK", iptalde "İPTAL".
    **Sayfa numarası** (Chrome/Edge).
  - **Geri al / ileri al** (Ctrl+Z / Ctrl+Y), Ctrl+S kaydet, kaydetmeden çıkarken uyarı. **Sürümler:** her kayıtta önceki hal saklanır
    (son 10), geri yüklenebilir. **Önizleme verisi:** örnek veri ya da gerçek bir teklif / proforma / fiş / dış servis kaydı.
    **Deneme yazdır.** Telefonda Ayarlar / Önizleme sekmeleri.
- **Yazdırma:** tüm belgeler artık şablon motoruyla basılıyor (önizleme = kâğıt). Bir türde birden fazla şablon varsa yazdırırken
  seçilir (varsayılan seçili gelir).
- **Ürün kartı:** ürün resmi yükleme ve raf yeri (şablonda "ürün resmi" / "raf yeri" kolonları için).
- Güvenlik: metin kutuları hem sunucuda hem tarayıcıda temizlenir (yalnız biçim etiketleri). QR üretici standart kütüphane çıktısıyla
  birebir karşılaştırılarak doğrulandı.
- Test: form_testi.js (32 kontrol) + tüm paketler.

### 22.11.2026 — 13. derleme
- **Giriş ekranı animasyonu yenilendi:** akşam gökyüzü (yıldızlar, ay), ışıkları yanıp sönen bina cephesi. Usta merdivene
  tırmanır → kamerayı takar → vidalar (kıvılcım, kırmızı ışık) → kablo cephe boyunca switch'e iner → kamera yeşil yanar, görüş
  ışığı açılır → kablo giriş kutusuna ulaşır, kutu mavi parlar ve üstünde **"● CANLI"** kamera önizlemesi (saatli) açılır →
  usta aşağı iner. Sonra kamera yavaşça tarar, kabloda veri akar.
- **Telefonda:** sahne ekranın üst yarısında tam renkli, telefona göre kadrajlı; giriş kutusu altta kart; kablo switch'ten kutuya
  iner. Klavye açılınca sahne küçülür. Telefonda kutu kendiliğinden odaklanmaz (klavye sahneyi kapatmasın).
- Aynı gün ikinci girişte gösteri baştan oynamaz (son hali görünür). "Hareketi azalt" açıksa durağan son kare.
- Logo yüklenmemişse kutuda görünen küçük nokta kaldırıldı.

### 22.11.2026 — 12. derleme
- **Telefonda uygulama gibi görünüm** (yalnız telefon genişliğinde; bilgisayar görünümü aynı):
  - **Listeler sıkı satır:** solda ad + küçük bilgiler, sağda tutar/bakiye/stok. Cariler, fişler, işler, ürünler, teklifler, alışlar,
    kasa, envanter, dış servis… Ekrana 2–3 yerine 8–10 kayıt sığıyor. Fiş/teklif/alış listesinde KDV hariç ve maliyet telefonda gizli.
  - **Filtre:** üstte arama kutusu + "⚙ Filtre" düğmesi; diğer seçimler düğmeye basınca açılır, seçili filtre sayısı düğmede yazar.
  - **+ düğmesi:** "+ Yeni cari / satış fişi / ürün / teklif / iş…" sağ altta yuvarlak düğme.
  - **⋯ menüsü:** üst çubukta; Excel'e aktar, Yazdır, Sil, İptal gibi ikincil işler burada.
  - **Başlık tekrarı** kalktı (sayfa adı üst çubukta).
  - **Fiş / alış / teklif:** altta sabit çubuk — genel toplam, Kaydet, ✓ Onayla. Satır ekleme düğmeleri yana kayan tek satır.
  - **Pencereler tam ekran**, Kaydet/Vazgeç altta büyük düğmeler. **Geri tuşu** açık pencereyi kapatır (sayfadan çıkmaz).
  - **Aşağı çekince yenileme.** Yazı kutularında iPhone yakınlaştırması ve çift dokunma büyütmesi kapalı; düğmeler parmağa uygun boyda.
  - Kişisel menüde **"📱 Telefona uygulama olarak ekle"**: Android'de doğrudan yükleme penceresi, iPhone'da adım adım anlatım.
    Ana ekrandan açılınca tam ekran; çentik boşlukları ayarlı.
- Test: mobil_testi.js (+ düğmesi, ⋯ menüsü, filtre, tam ekran pencere, geri tuşu, fiş alt çubuğu, bilgisayarda değişiklik olmaması).

### 22.11.2026 — 11. derleme
- **Programı güncelle** (sağ üstteki kişisel menü, yalnız yönetici): kurulu sürüm, GitHub'daki yeni değişiklikler, son kontrol zamanı.
  Ekran açılınca yeni sürüm kendiliğinden kontrol edilir. **Şimdi güncelle** denince şifre tekrar sorulur; ardından yedek alınır,
  yeni sürüm indirilir ve program yeniden başlatılır. Adımlar ve ayrıntılı kayıt ekranda canlı izlenir. Program kapanıp açılırken
  sayfa bekler, bitince kendini yeniler (Ctrl+F5 gerekmez). Başarısız olursa hata kaydı görünür, program eski sürümle çalışmaya devam eder.
- **Güvenlik:** programa sunucu yetkisi verilmedi. Program yalnızca `guncelleme/` klasörüne istek dosyası bırakır; güncellemeyi
  sunucudaki `servis-takip-guncelleme` systemd servisi yapar. Bir kez `bash scripts/guncelleme_servisi_kur.sh` ile kurulur.
- Test: sahte git deposu + servis benzetimi ile uçtan uca (yanlış şifre, ilerleme, başarı sonrası "Program güncel").

### 22.11.2026 — 10. derleme
- **Kameradan barkod okuma yeniden yazıldı (iPhone ve Android):**
  - **Yerleşik okuyucu:** internet ya da dış kütüphane gerekmez, her telefonda çalışır. EAN-13, EAN-8, UPC-A ve Code 128 okur
    (ürün barkodları ve kamera/kayıt cihazı seri numaraları). Odak tam değilken bulanık görüntüyü de okuyacak şekilde ayarlandı.
    Barkod yatay, dikey, ters ya da biraz eğik tutulabilir.
  - Android'in kendi okuyucusu ve ZXing (QR vb. için) yardımcı olarak çalışmaya devam eder. ZXing artık kendi sunucumuzdan gelir
    (Docker kurulumunda indirilir), CDN yalnızca yedek.
  - Kamera 1920×1080 ve sürekli odakla açılır. Sadece çerçevenin içi alınıp büyütülerek taranır; ara sıra tüm görüntüye de bakılır.
  - **Ekrana dokununca odaklanır.** Destekleyen telefonda **🔦 fener**, **yakınlaştırma çubuğu** ve **🔄 kamera değiştir**
    (iPhone Pro'larda geniş/ultra geniş/tele) düğmeleri çıkar. Seçilen kamera hatırlanır.
  - Yanlış okumaya karşı: sağlama hanesi kontrolü, aynı kodun birden çok tarama çizgisinde ya da iki karede görülmesi.
    Okununca çerçeve sararır, bip sesi ve (Android'de) titreşim.
  - Ekranın üstünde küçük tanı yazısı: çalışan okuyucular, kamera çözünürlüğü, taranan kare sayısı.
- **Barkod arama:** UPC-A (12 hane) ile başında 0 olan EAN-13 aynı ürünü bulur. Okuyucu hangisini verirse versin ürün bulunur.
- Test: üretilen barkod görüntüleriyle (bulanık, gürültülü, küçük, eğik, dikey) ve sahte kamera görüntüsüyle uçtan uca test.
  Rastgele desenlerde yanlış okuma görülmedi.

### 22.11.2026 — 9. derleme
- **"✓ Teslim et / Tamamla":** havuz sayfasında, paneldeki havuz kartında ve iş detayında (havuz, planlı, sahada). Sahaya gitmeyen
  işi ofisten kapatır: sadece malzeme teslimi ya da hizmet + işçilik + malzeme. İşin carisi yoksa pencerede seçilir; isteğe bağlı
  teslim alan adı ve imza (teslim tutanağı). Sahada daha önce eklenen malzemeler de fişe gelir. Kaydedince iş tamamlanır, cariye
  taslak satış fişi açılır ve fişe gidilir; onaylanınca müşteri borçlanır, malzeme stoktan düşer.
- **Düzeltme:** imza ve barkod ekranları bir pencerenin içinden açılınca pencerenin arkasında kalıyordu; artık üstte açılıyor.

### 22.11.2026 — 8. derleme
- **"+ İş ekle" penceresi:** "İşi ben yaptım" seçilince ekranın büyük kısmını kaplayan iki sütunlu pencere (solda mesaj, cari,
  öncelik; sağda hizmet/malzeme satırları). Pencere ekrana sığar, sayfa kaymaz; satırlar çoğalınca sadece sağdaki liste kendi
  içinde kayar, Kaydet/Vazgeç hep görünür. Ürün öneri listesi kesilmez. Telefonda tam ekran, düğmeler altta.

### 22.11.2026 — 7. derleme
- **Üst menü:** sol kenar çubuğu kalktı; ekranın üstünde koyu çubukta gruplu açılır menü:
  Panel · İşler (İş Havuzu, Takvim, Tüm İşler, Dış Servis) · Satış (Fiyatlandırma, Satış Fişleri, Teklif/Proforma) ·
  Cariler (Cariler, Envanter) · Stok (Ürünler/Stok, Alış Faturaları) · Finans (Kasa/Banka, Raporlar) · sağda kullanıcı
  (Ayarlar, Silinenler, Şifre değiştir, Çıkış). Biri açıkken diğerinin üzerine gelince ona geçer; dışarı tıklama ve Esc kapatır;
  ← → ↓ ile klavyeden kullanılır. Sayaçlar grup başlığında da. Dar ekranda simgeler ve kur kutusu gizlenir;
  telefonda ☰ ile soldan çekmece (gruplar akordeon), alt kısayol çubuğu yerinde.
- **Menü adları:** Ayarlar → Menü sekmesinden grup ve sayfa adları değiştirilir (ör. Cariler → Müşteriler); sayfa başlıkları da
  yeni adı kullanır; "Varsayılana dön". Tüm kullanıcılar için ortak.
- **Panel düzeni:** "⚙ Paneli düzenle" → kartlar başlığından sürüklenip sütunlar arasında taşınır (telefonda ↑ ↓), ✕ ile kaldırılır,
  "Gizlenen kartlar"dan geri eklenir, "Varsayılan düzen". Düzen kullanıcıya özel, sunucuda saklanır (her cihazda aynı).
- **+ İş ekle:** Cari alanı (ara/seç/yeni cari; boşsa telefondan bulunur). "İşi ben yaptım" işaretlenince hizmet, işçilik ve
  malzeme satırları (ürün arama, barkod, isteğe bağlı fiyat) girilir; kaydedince iş tamamlanmış olarak açılır, o cariye taslak
  satış fişi kesilir ve fiş ekranı açılır. Fiş onaylanınca müşteri borçlanır, malzeme stoktan düşer.

### 22.11.2026 — 6. derleme
- **Dış servis:** müşteriden alınıp tamire gönderilen cihazlar. Menüde "Dış Servis" (sayaçlı), cari kartında "Dış servis" sekmesi.
  Alanlar: müşteri, cihaz, marka/model, seri no, arıza, yanında verilenler, gönderilen servis, gönderim tarihi, ücret (bilgi), not.
  Durum: Dış serviste → Geldi (bizde) → Müşteriye teslim edildi; tarihler kendiliğinden yazılır, geri adım alınabilir.
  Kaç gündür dışarıda / kaç gündür bizde bekliyor; 14 günü geçen kırmızı. Arama, durum sekmeleri, Excel.
  İki nüsha "cihaz teslim alındı" fişi (müşteri + firma). Silinenler'e gider, cari silinince birlikte silinir.
- **Ana panoda "Dış servis" kartı:** en uzun süredir açık olan 5 kayıt, toplam sayı ve "+ Gönder" düğmesi.
- **Düzeltme:** gece 00:00–03:00 arası girilen tahsilat/ödeme/devir/envanter tarihleri bir önceki güne yazılabiliyordu
  (sunucu UTC saatine bakıyordu); artık İstanbul saatine göre.
- **Düzeltme:** pencere açıkken başka sayfaya geçince pencere kapanıyor.

### 21.11.2026 — 5. derleme
- **Silme yetkisi (yönetici):** iş, cari, ürün, satış fişi, alış faturası, teklif/proforma, kasa/banka hareketi, envanter, takvim notu ve
  kullanıcı ekranlarında **🗑 Sil** düğmesi. Silmeden önce ne olacağı tek tek gösterilir (sunucuda deneme silmesi yapılıp geri sarılır;
  yazan etki birebir doğrudur). Etkiler otomatik geri alınır: cari borç/alacak, stok, kasa/banka; işte kullanılan malzeme stoğa döner;
  cari silinince işleri, fişleri, tahsilatları, teklifleri, envanteri ve devir bakiyesi birlikte silinir; virmanın iki bacağı birlikte gider;
  ürün silinince barkodu boşa çıkar; kullanıcı silinince oturumu kapanır. Kendi hesabınızı ve son yöneticiyi silemezsiniz.
- **Silinenler:** menüde ayrı bölüm. Silinen kayıtlar 30 gün durur, kalan gün görünür; **Geri al** ile etkileriyle birlikte geri gelir
  (onaylı fiş/fatura yeniden onaylanır). Carisi silinmiş bir belgeyi geri almak isterseniz önce cariyi geri almanız söylenir.
  **Kalıcı olarak sil** veya 30 gün dolunca geri alınamaz hale gelir. Silme ve geri almalar İşlem kayıtlarında da görünür.
- **İşler menüsü:** İş Havuzu · Takvim · Tüm İşler tek başlık altında, açılır/kapanır (durum hatırlanır); kapalıyken havuz sayısı başlıkta.
  Fiyatlandırma ayrı menüde kaldı.

### 21.11.2026 — 4. derleme
- **Fatura tarzı satış fişi:** üstte cari bloğu (unvan, adres, VD/VN, telefon, güncel bakiye) ve belge bloğu (fiş no, tarih, vade, iş, açıklama).
  Ortada sıra no ve kod sütunlu, ince çizgili kalem tablosu. Altta brüt toplam, iskonto, ara toplam, KDV ve genel toplam; KDV oranı dökümü,
  yazıyla tutar, maliyet/kâr (gizlenebilir). Masaüstünde toplamlar ekranın altında sabit duruyor. Telefonda etiketli kart görünümü.
- **Excel gibi klavye:** ↑ ↓ ← → ile hücreler arası gezinme, Enter/Tab sonraki hücre (son hücrede yeni satır), F2 düzenle, Esc geri al,
  Ctrl+Insert araya satır, Ctrl+Delete satır sil, F4 stok listesi, Ctrl+B barkod, Ctrl+S kaydet, F9 kurları güncelle.
  Ürün seçilince imleç miktara geçiyor. Aynı klavye düzeni alış faturası ve teklif/proforma kalemlerinde de var.
- **Ürün önerisi düzeltmesi:** hızlı yazıp hemen Enter'a basınca, eski listedeki ilk ürün yerine güncel arama sonucu seçiliyor.
- **Giriş ekranı sahnesi:** merdivendeki usta duvara kamera takıyor (tornavida ve kıvılcım), ağ kablosu duvardan PoE switch'e döşeniyor,
  kamera ışığı yeşile dönüp taramaya başlıyor, kablodan veri akıyor ve ikinci kablo giriş kutusuna bağlanıyor.

### 21.11.2026 — 3. derleme
- **Müşteri envanteri:** menüde "Envanter" ve cari kartında "Envanter" sekmesi. Tür, marka, model, seri no, konum, IP, kurulum tarihi,
  garanti bitişi, durum (aktif/arızalı/kaldırıldı), notlar. 🔒 Erişim bilgisi (kullanıcı adı/şifre) sadece yöneticiye görünür.
  Arama, tür/durum/garanti filtreleri ("30 gün içinde bitecek", "bitmiş"), Excel. İş detayında "İlgili cihaz" seçilir;
  teknisyen saha ekranında müşterideki cihazları görür ve kurduğu cihazı envantere ekleyebilir (şifre giremez/göremez).
- **Telegram bildirimleri:** iş tamamlandı (fiyatlandırma bekliyor), sahada tanımsız ürün, sabah planı (varsayılan 08:30),
  akşam özeti (varsayılan 19:00). Ayarlar → Telegram'dan aç/kapat, saatleri değiştir, "şimdi gönder" ile dene.
- **Dolar / Euro fiyat (seçimli):** stok kartında satış fiyatının para birimi TL/USD/EUR. Fişe eklenince günün TCMB satış kuruyla TL'ye
  çevrilir, satırda "285,00 USD × 41,9578" görünür; "Kurları güncelle" düğmesi. Alış faturası dövizli girilebilir (kur ile TL maliyet).
  Teklif/proforma her belgede TL, USD veya EUR; çıktı o para biriminde, istenirse TL karşılığı da yazılır. Fişe dönüştürürken kur sorulur.
  Fiş ve cari her zaman TL.
- **Döviz çevirici:** panelde kart + üst çubuktaki kura tıklayınca pencere. Tutar ⇄ TL/USD/EUR, KDV dahil/hariç, kur elle değiştirilebilir.

### 21.11.2026 — 2. derleme
- **Canlı giriş ekranı:** hareketli renk geçişli arka plan, süzülen ışık efektleri ve parçacıklar, logo, kutunun ve alanların sırayla belirmesi,
  hatalı şifrede sallanma. Hareket azaltma tercihi olan cihazlarda efektler kapanır.
- **Stok kartı:** marka, model, ana grup, alt grup alanları (eski kategori ana gruba taşındı).
- **"Stok listesi" düğmesi:** satış fişi, teklif/proforma ve alış faturasında "+ Kalem" yanında. Arama + marka / ana grup / alt grup
  filtreleri, "sadece stokta olanlar", çoklu seçim ve miktar ile topluca ekleme.
- **Ürün önerisi:** kalem açıklamasına yazınca ad, model, marka, kod ve gruplarda arar (Türkçe harf farkı yok sayılır, birden çok kelime
  farklı alanlarda olabilir); öneride marka/model/grup, stok ve satış fiyatı görünür.
- **Ürünler listesi:** marka / ana grup / alt grup filtreleri ve sütunları.
- **Teklif ekranı:** giriş ve kapanış metinleri yan yana, kompakt.

### 21.11.2026 — 1. derleme
- **Panel yenileme:** sağ üstte TCMB Dolar/Euro kuru (30 dk'da bir güncellenir); "+ İş ekle" düğmesi her sayfada;
  sol üstte firma logosu (giriş ekranında ve çıktılarda da); panel ekranın tamamını kullanıyor
  (bugün/yarın, sahadakiler, havuz, fiyatlandırma bekleyenler, kasa, son tahsilatlar, vadesi geçenler).
- **Fiyatlandırma menüsü:** tamamlanmış ama fişi onaylanmamış işler; menüde bekleyen sayısı rozeti; tek tıkla fiş.
- **Teklif ve proforma fatura:** örnek formatlara birebir şablonlar (TK-/PF- numaralı), isteğe bağlı kaşe/imza,
  teklif ↔ proforma kopyalama, kabul edilince satış fişine dönüştürme. Stoğu ve cariyi etkilemez.
- **Tahsilat makbuzu:** tutar yazıyla, ödeme şekli, tahsilat sonrası bakiye, isteğe bağlı kaşe/imza, tek A4'e 2 nüsha seçeneği.
  Tahsilat girerken otomatik, kasa listesinden sonradan yazdırılabilir.
- **Ayarlar → Firma bilgileri:** GSM, web, vergi dairesi/no ayrı alanlar; teklif giriş/kapanış metinleri;
  logo, kaşe/imza ve teklif başlık şeridi yükleme.

### 21.11.2026
- Telegram botu ile havuza iş ekleme.
