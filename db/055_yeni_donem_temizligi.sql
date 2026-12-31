-- Eski programdan geçiş: 2027'ye temiz başlangıç (31.12.2026, kullanıcı isteği). Düğme yok; bu dosya
-- "Programı güncelle" ile sunucuda BİR KEZ çalışır (sema_gecmisi) ve bir daha asla çalışmaz.
-- KALANLAR: cari kartlar (hareketsiz → bakiye 0), Notlar ve fotoğrafları (iş bağlantıları kalkar), takvim notları,
--           kullanıcılar, ekipler, ayarlar / kaşe / logo, belge şablonları, kasa-banka hesap tanımları (hareketsiz),
--           ekip mesajları, Mysoft ve bayi (B2B) ayarları, işlem kayıtları.
-- SİLİNENLER: stok kartları ve hareketleri, tüm cari hareketler, işler (havuz, dış servis, malzeme, fotoğraf kaydı,
--           teslim imzası), satış fişleri, alış faturaları, teklif / proforma, kasa-banka hareketleri, e-Fatura listesi
--           (ödendi işaretleriyle), müşteri cihazları, teklif çalışma, uyumluluk listesi, silinenler kutusu.
--           Fiş / teklif / proforma numaraları 1'den başlar.
-- GÜVENLİK: silinen her satır önce aynı veritabanında "arsiv_2026" şemasına kopyalanır (program bu şemayı görmez).
--           Güncelleme 3 Ocak 2027'den sonra uygulanırsa (o tarihe kadar yeni veri girilmiş olabilir) HİÇBİR ŞEY
--           silinmez. Masaüstü uygulamasının yerel kopyasında çalışmaz; o, sunucudan baştan kopyalanır.
DO $$
DECLARE
    t text; kalan text[]; sonraki text[]; tur int;
    tablolar text[] := ARRAY['fatura_odeme', 'efatura_icerik', 'resmi_faturalar', 'teklif_satirlari', 'teklifler',
        'satis_fisi_satirlari', 'alis_faturasi_satirlari', 'is_malzemeleri', 'is_fotograflari', 'teslim_onaylari',
        'is_gecmisi', 'dis_servis', 'stok_hareketleri', 'finans_hareketleri', 'cari_hareketler', 'satis_fisleri',
        'alis_faturalari', 'isler', 'envanter', 'urun_uyumluluk', 'urun_barkodlari', 'tedarikci_urun_eslesme',
        'tedarikci_tercih', 'urunler', 'cari_fis_sayac', 'teklif_calisma', 'silinenler'];
BEGIN
    IF to_regclass('masaustu_durum') IS NOT NULL THEN RETURN; END IF;               -- masaüstü yerel kopyası
    IF (now() AT TIME ZONE 'Europe/Istanbul') >= '2027-01-03' THEN
        RAISE NOTICE 'Yeni dönem temizliği atlandı: tarih geçti, veri silinmedi.';
        RETURN;
    END IF;
    -- Yalnız var olan tablolar (eski kurulumlarda bazıları olmayabilir)
    tablolar := ARRAY(SELECT x FROM unnest(tablolar) x WHERE to_regclass(x) IS NOT NULL);

    -- 1) Arşiv
    CREATE SCHEMA IF NOT EXISTS arsiv_2026;
    FOREACH t IN ARRAY tablolar LOOP
        EXECUTE format('DROP TABLE IF EXISTS arsiv_2026.%I', t);
        EXECUTE format('CREATE TABLE arsiv_2026.%I AS SELECT * FROM public.%I', t, t);
    END LOOP;
    DROP TABLE IF EXISTS arsiv_2026.notlar_is_baglari;
    CREATE TABLE arsiv_2026.notlar_is_baglari AS SELECT id, is_id FROM notlar WHERE is_id IS NOT NULL;

    -- 2) Kural tetikleyicileri (silme engeli, kilitli fiş…) yalnız bu işlem için kapalı
    FOREACH t IN ARRAY tablolar LOOP EXECUTE format('ALTER TABLE public.%I DISABLE TRIGGER USER', t); END LOOP;
    UPDATE notlar SET is_id = NULL WHERE is_id IS NOT NULL;

    -- 3) Silme: yabancı anahtar sırasını kendisi bulur (bağlı kayıt kalan tablo sona bırakılır)
    kalan := tablolar;
    FOR tur IN 1..12 LOOP
        EXIT WHEN cardinality(kalan) = 0;
        sonraki := ARRAY[]::text[];
        FOREACH t IN ARRAY kalan LOOP
            BEGIN
                EXECUTE format('DELETE FROM public.%I', t);
            EXCEPTION WHEN foreign_key_violation THEN
                sonraki := sonraki || t;
            END;
        END LOOP;
        IF cardinality(sonraki) = cardinality(kalan) THEN
            RAISE EXCEPTION 'Yeni dönem temizliği: silinemeyen tablolar %', sonraki;   -- işlem tümüyle geri alınır
        END IF;
        kalan := sonraki;
    END LOOP;

    FOREACH t IN ARRAY tablolar LOOP EXECUTE format('ALTER TABLE public.%I ENABLE TRIGGER USER', t); END LOOP;

    -- 4) Belge numaraları baştan
    PERFORM setval('satis_fis_no_seq', 1, false);
    PERFORM setval('teklif_no_seq', 1, false);
    PERFORM setval('proforma_no_seq', 1, false);

    -- 5) Masaüstü kopyası baştan alınsın (eşitleme günlüğü sıfırlanır, sıra ileri atılır)
    TRUNCATE es_gunluk;
    PERFORM setval('es_gunluk_sira_seq', (SELECT last_value FROM es_gunluk_sira_seq) + 1000);
    INSERT INTO es_gunluk (tablo, anahtar) SELECT 'kullanicilar', jsonb_build_object('id', min(id)) FROM kullanicilar HAVING count(*) > 0;

    INSERT INTO ayarlar (anahtar, deger) VALUES ('yeni_donem_2027', to_jsonb(now())::text)
        ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger;
END $$;
