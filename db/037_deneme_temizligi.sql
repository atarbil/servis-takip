-- Deneme verilerinin temizliği (07.12.2026, kullanıcı isteği): gerçek veri girişine başlanıyor.
-- KALANLAR: kullanıcılar, ekipler, ayarlar, belge şablonları, kasa/banka hesap tanımları (hareketsiz),
--           cari kartları (tüm bilgileriyle, hareketsiz → bakiye 0), notlar, takvim notları,
--           havuzdaki ve planlanmış işler (geçmişi ve fotoğraflarıyla), bayi (B2B) ayarları.
-- SİLİNENLER: stok kartları ve stok hareketleri, cari hareketleri, satış fişleri, alış faturaları,
--           teklifler, kasa/banka hareketleri, resmi faturalar, envanter, dış servis, diğer tüm işler,
--           çöp kutusu, denetim kaydı, konum geçmişi. Fiş/teklif numaraları baştan başlar.
-- Bir kez çalışır (sema_gecmisi). Masaüstü uygulamasının yerel kopyasında çalışmaz: o, sunucudan
-- baştan kopyalanır (es_gunluk sırası ileri atılır → masaüstü "ilk kopya" yapar).
DO $$
DECLARE fk_ad text; fk_tanim text;
BEGIN
    IF to_regclass('masaustu_durum') IS NOT NULL THEN
        RETURN;
    END IF;

    -- Kalacak işlerin silinecek kayıtlara bağlantısı
    UPDATE isler SET envanter_id = NULL WHERE envanter_id IS NOT NULL;

    -- Silinecek işler: havuz/planlandı dışındakiler ve çöpe atılmışlar
    CREATE TEMP TABLE _silinecek_is ON COMMIT DROP AS
        SELECT id FROM isler WHERE durum NOT IN ('havuz', 'planlandi') OR silindi IS NOT NULL;

    UPDATE notlar SET is_id = NULL WHERE is_id IN (SELECT id FROM _silinecek_is);

    -- isler → envanter bağı, envanter boşaltılırken geçici kaldırılır (TRUNCATE dış bağ kabul etmez)
    SELECT conname, pg_get_constraintdef(oid) INTO fk_ad, fk_tanim FROM pg_constraint
        WHERE conrelid = 'isler'::regclass AND confrelid = 'envanter'::regclass AND contype = 'f';
    IF fk_ad IS NOT NULL THEN EXECUTE format('ALTER TABLE isler DROP CONSTRAINT %I', fk_ad); END IF;

    -- Tamamen boşalan tablolar (TRUNCATE satır kurallarını tetiklemez; numaralar 1'den başlar)
    TRUNCATE satis_fisi_satirlari, teklif_satirlari, alis_faturasi_satirlari, is_malzemeleri,
             teslim_onaylari, teklifler, satis_fisleri, alis_faturalari, stok_hareketleri,
             urun_barkodlari, tedarikci_urun_eslesme, urunler, cari_hareketler, cari_fis_sayac,
             finans_hareketleri, resmi_faturalar, envanter, dis_servis, silinenler,
             kullanici_konum, istek_kimlik
        RESTART IDENTITY;
    IF fk_ad IS NOT NULL THEN EXECUTE format('ALTER TABLE isler ADD CONSTRAINT %I %s', fk_ad, fk_tanim); END IF;

    -- Silme engeli olan tablolardan seçerek silme
    ALTER TABLE is_gecmisi DISABLE TRIGGER silme_engeli;
    ALTER TABLE isler DISABLE TRIGGER silme_engeli;
    ALTER TABLE cariler DISABLE TRIGGER silme_engeli;

    DELETE FROM is_gecmisi WHERE is_id IN (SELECT id FROM _silinecek_is);
    DELETE FROM is_fotograflari WHERE is_id IN (SELECT id FROM _silinecek_is);
    DELETE FROM isler WHERE id IN (SELECT id FROM _silinecek_is);
    -- Çöpe atılmış cariler (kalan işlere bağlı olmayanlar)
    DELETE FROM tedarikci_b2b WHERE cari_id IN (SELECT id FROM cariler WHERE silindi IS NOT NULL)
        AND cari_id NOT IN (SELECT cari_id FROM isler WHERE cari_id IS NOT NULL);
    DELETE FROM cariler WHERE silindi IS NOT NULL
        AND id NOT IN (SELECT cari_id FROM isler WHERE cari_id IS NOT NULL);

    ALTER TABLE is_gecmisi ENABLE TRIGGER silme_engeli;
    ALTER TABLE isler ENABLE TRIGGER silme_engeli;
    ALTER TABLE cariler ENABLE TRIGGER silme_engeli;

    -- Belge numaraları baştan
    PERFORM setval('satis_fis_no_seq', 1, false);
    PERFORM setval('teklif_no_seq', 1, false);
    PERFORM setval('proforma_no_seq', 1, false);

    -- Denetim kaydı ve eşitleme günlüğü temiz başlar; masaüstü kopyası baştan alınır
    TRUNCATE denetim_kaydi RESTART IDENTITY;
    TRUNCATE es_gunluk;
    PERFORM setval('es_gunluk_sira_seq', (SELECT last_value FROM es_gunluk_sira_seq) + 1000);
    -- Zararsız bir işaret satırı: masaüstü bunu görünce boşluğu fark edip baştan kopyalar
    INSERT INTO es_gunluk (tablo, anahtar) SELECT 'kullanicilar', jsonb_build_object('id', min(id)) FROM kullanicilar HAVING count(*) > 0;
END $$;
