-- 40. derleme: onaylanmış satış fişini düzenlemek için taslağa alma.
-- Onayın etkileri geri alınır (stoktan düşülen ürünler stoğa döner, cari borç kaydı silinir, işe bağlıysa iş
-- "tamamlandı"ya döner); fiş satırları korunur, düzenlenip yeniden onaylanır.
CREATE OR REPLACE FUNCTION satis_fisi_taslaga_al(p_fis_id bigint) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
    f satis_fisleri;
    s record;
BEGIN
    SELECT * INTO f FROM satis_fisleri WHERE id = p_fis_id FOR UPDATE;
    IF NOT FOUND THEN PERFORM hata('YOK', 'Fiş bulunamadı.'); END IF;
    IF f.durum = 'taslak' THEN RETURN; END IF;
    IF f.durum <> 'onaylandi' THEN PERFORM hata('DURUM', 'İptal edilmiş fiş düzenlenemez.'); END IF;

    PERFORM set_config('app.sistem', '1', true);
    FOR s IN SELECT * FROM satis_fisi_satirlari
             WHERE fis_id = p_fis_id AND tip = 'urun' AND stoktan_dus LOOP
        PERFORM stok_hareket(s.urun_id, s.miktar, s.birim_maliyet, 'duzeltme', p_fis_id, f.fis_no || ' düzenleme için geri alındı');
    END LOOP;
    PERFORM set_config('app.sistem', '', true);
    PERFORM cari_hareket_iptal('satis_fisi', p_fis_id);
    IF f.is_id IS NOT NULL THEN
        UPDATE isler SET durum = 'tamamlandi' WHERE id = f.is_id AND durum = 'fis_kesildi';
    END IF;
    UPDATE satis_fisleri SET durum = 'taslak', onay_zamani = NULL WHERE id = p_fis_id;
END $$;
