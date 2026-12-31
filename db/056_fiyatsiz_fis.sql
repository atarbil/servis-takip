-- Fiyatı 0 olan satır varken satış fişi onaylanamaz (kapanmaz); böyle taslak fişler "Fiyat bekleyen"e düşer.
CREATE OR REPLACE FUNCTION satis_fisi_onayla(p_fis_id bigint) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
    f satis_fisleri;
    s record;
    v_maliyet numeric;
    v_fiyatsiz int; v_ornek text;
BEGIN
    SELECT * INTO f FROM satis_fisleri WHERE id = p_fis_id FOR UPDATE;
    IF NOT FOUND THEN PERFORM hata('YOK', 'Fiş bulunamadı.'); END IF;
    IF f.durum <> 'taslak' THEN PERFORM hata('DURUM', 'Sadece taslak fiş onaylanabilir.'); END IF;
    IF NOT EXISTS (SELECT 1 FROM satis_fisi_satirlari WHERE fis_id = p_fis_id) THEN
        PERFORM hata('BOS_FIS', 'Fişte satır yok.');
    END IF;
    -- Fiyatı girilmemiş (0) satır varken fiş kapanmaz; fiş "Fiyat bekleyen"de kalır
    SELECT count(*), string_agg(left(coalesce(nullif(aciklama, ''), 'satır ' || sira), 40), ', ' ORDER BY sira)
      INTO v_fiyatsiz, v_ornek
      FROM satis_fisi_satirlari WHERE fis_id = p_fis_id AND coalesce(birim_fiyat, 0) <= 0;
    IF v_fiyatsiz > 0 THEN
        PERFORM hata('FIYATSIZ', format('Fiyatı girilmemiş %s satır var: %s. Tüm satırlara fiyat girilmeden fiş kapanmaz.', v_fiyatsiz, v_ornek));
    END IF;
    IF EXISTS (SELECT 1 FROM satis_fisi_satirlari sf JOIN urunler u ON u.id = sf.urun_id
               WHERE sf.fis_id = p_fis_id AND u.onay_bekliyor) THEN
        PERFORM hata('URUN_ONAYSIZ', 'Fişte onay bekleyen (maliyeti girilmemiş) ürün var.');
    END IF;

    PERFORM set_config('app.sistem', '1', true);
    -- İşe bağlı olmayan doğrudan satışlarda stok burada düşer
    FOR s IN SELECT * FROM satis_fisi_satirlari
             WHERE fis_id = p_fis_id AND tip = 'urun' AND stoktan_dus LOOP
        SELECT ort_maliyet INTO v_maliyet FROM urunler WHERE id = s.urun_id;
        PERFORM stok_hareket(s.urun_id, -s.miktar, v_maliyet, 'satis', p_fis_id, f.fis_no);
        UPDATE satis_fisi_satirlari SET birim_maliyet = v_maliyet WHERE id = s.id;
    END LOOP;
    PERFORM set_config('app.sistem', '', true);

    PERFORM satis_fisi_toplam(p_fis_id);
    SELECT * INTO f FROM satis_fisleri WHERE id = p_fis_id;

    UPDATE satis_fisleri SET durum = 'onaylandi', onay_zamani = now() WHERE id = p_fis_id;
    IF f.genel_toplam > 0 THEN
        PERFORM cari_hareket_yaz(f.cari_id, f.tarih, f.vade, 'satis_fisi', f.id, f.fis_no,
                                 coalesce(f.aciklama, 'Satış fişi'), f.genel_toplam, 0);
    END IF;
    IF f.is_id IS NOT NULL THEN
        UPDATE isler SET durum = 'fis_kesildi' WHERE id = f.is_id;
    END IF;
END $$;

-- Fiyat bekleyen satış fişleri: içinde fiyatı girilmemiş satır olan taslaklar. İşi "tamamlandı" durumunda olanlar
-- zaten iş olarak listelendiği için burada tekrar gösterilmez.
CREATE OR REPLACE VIEW v_fiyatsiz_fisler AS
SELECT f.id, f.fis_no, f.tarih, f.cari_id, c.unvan, f.is_id, f.genel_toplam, f.olusturma,
       x.fiyatsiz, x.satir
FROM satis_fisleri f
JOIN cariler c ON c.id = f.cari_id
JOIN LATERAL (SELECT count(*) FILTER (WHERE coalesce(birim_fiyat, 0) <= 0) AS fiyatsiz, count(*) AS satir
              FROM satis_fisi_satirlari WHERE fis_id = f.id) x ON x.fiyatsiz > 0
LEFT JOIN isler i ON i.id = f.is_id
WHERE f.durum = 'taslak' AND (f.is_id IS NULL OR i.durum IS DISTINCT FROM 'tamamlandi');
