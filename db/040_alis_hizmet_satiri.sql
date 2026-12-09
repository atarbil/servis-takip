-- Alış faturasında stoksuz hizmet / masraf satırı (kargo, nakliye, montaj…):
-- cariye (tedarikçiye borç) ve KDV'ye işlenir, stoğa girmez. maliyete_dagit: bedel faturadaki ürünlere tutarları oranında
-- paylaştırılıp alış maliyetine (ortalama maliyet) eklenir.
ALTER TABLE alis_faturasi_satirlari ALTER COLUMN urun_id DROP NOT NULL;
ALTER TABLE alis_faturasi_satirlari ADD COLUMN IF NOT EXISTS tip text NOT NULL DEFAULT 'urun';
ALTER TABLE alis_faturasi_satirlari ADD COLUMN IF NOT EXISTS aciklama text;
ALTER TABLE alis_faturasi_satirlari ADD COLUMN IF NOT EXISTS maliyete_dagit boolean NOT NULL DEFAULT false;
ALTER TABLE alis_faturasi_satirlari DROP CONSTRAINT IF EXISTS alis_satir_tip_kontrol;
ALTER TABLE alis_faturasi_satirlari ADD CONSTRAINT alis_satir_tip_kontrol CHECK (
    (tip = 'urun' AND urun_id IS NOT NULL) OR (tip = 'hizmet' AND urun_id IS NULL AND coalesce(btrim(aciklama), '') <> ''));

-- Ürün satırının birim maliyeti: alış fiyatı + maliyete dağıtılan hizmet payı (satır net tutarı oranında)
CREATE OR REPLACE FUNCTION alis_satir_maliyet(p_satir_id bigint) RETURNS numeric
LANGUAGE sql STABLE AS $$
    WITH s AS (SELECT * FROM alis_faturasi_satirlari WHERE id = p_satir_id),
    t AS (
        SELECT coalesce(sum(round(x.miktar * x.birim_fiyat, 2)) FILTER (WHERE x.tip = 'hizmet' AND x.maliyete_dagit), 0) AS dagit,
               coalesce(sum(round(x.miktar * x.birim_fiyat, 2)) FILTER (WHERE x.tip = 'urun'), 0) AS urun_net
        FROM alis_faturasi_satirlari x WHERE x.fatura_id = (SELECT fatura_id FROM s))
    SELECT s.birim_fiyat + CASE WHEN t.dagit > 0 AND t.urun_net > 0
        THEN round(t.dagit * (s.miktar * s.birim_fiyat / t.urun_net) / s.miktar, 4) ELSE 0 END
    FROM s, t
$$;

CREATE OR REPLACE FUNCTION alis_faturasi_onayla(p_id bigint) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
    a alis_faturalari;
    s record;
BEGIN
    SELECT * INTO a FROM alis_faturalari WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN PERFORM hata('YOK', 'Fatura bulunamadı.'); END IF;
    IF a.durum <> 'taslak' THEN PERFORM hata('DURUM', 'Sadece taslak fatura onaylanabilir.'); END IF;
    IF NOT EXISTS (SELECT 1 FROM alis_faturasi_satirlari WHERE fatura_id = p_id) THEN
        PERFORM hata('BOS_FATURA', 'Faturada satır yok.');
    END IF;

    -- Yalnız ürün satırları stoğa girer (hizmet / masraf satırı stoksuz)
    FOR s IN SELECT * FROM alis_faturasi_satirlari WHERE fatura_id = p_id AND tip = 'urun' ORDER BY id LOOP
        PERFORM stok_hareket(s.urun_id, s.miktar, alis_satir_maliyet(s.id), 'alis', p_id, a.belge_no);
        UPDATE urunler SET onay_bekliyor = false WHERE id = s.urun_id AND onay_bekliyor;
    END LOOP;

    PERFORM alis_faturasi_toplam(p_id);
    SELECT * INTO a FROM alis_faturalari WHERE id = p_id;
    UPDATE alis_faturalari SET durum = 'onaylandi', onay_zamani = now() WHERE id = p_id;
    PERFORM cari_hareket_yaz(a.cari_id, a.tarih, a.vade, 'alis_faturasi', a.id, a.belge_no,
                             coalesce(a.aciklama, 'Alış faturası'), 0, a.genel_toplam);
END $$;

CREATE OR REPLACE FUNCTION alis_faturasi_iptal(p_id bigint) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
    a alis_faturalari;
    s record;
    u urunler;
    kalan numeric;
    m numeric;
BEGIN
    SELECT * INTO a FROM alis_faturalari WHERE id = p_id FOR UPDATE;
    IF NOT FOUND THEN PERFORM hata('YOK', 'Fatura bulunamadı.'); END IF;
    IF a.durum = 'iptal' THEN RETURN; END IF;

    IF a.durum = 'onaylandi' THEN
        FOR s IN SELECT * FROM alis_faturasi_satirlari WHERE fatura_id = p_id AND tip = 'urun' LOOP
            m := alis_satir_maliyet(s.id);
            SELECT * INTO u FROM urunler WHERE id = s.urun_id FOR UPDATE;
            kalan := u.stok_miktari - s.miktar;
            IF kalan > 0 THEN
                UPDATE urunler SET ort_maliyet =
                    greatest(round((u.stok_miktari * u.ort_maliyet - s.miktar * m) / kalan, 4), 0)
                WHERE id = s.urun_id;
            END IF;
            PERFORM stok_hareket(s.urun_id, -s.miktar, m, 'duzeltme', p_id, a.belge_no || ' iptal');
        END LOOP;
        PERFORM cari_hareket_iptal('alis_faturasi', p_id);
    END IF;
    UPDATE alis_faturalari SET durum = 'iptal', iptal_zamani = now() WHERE id = p_id;
END $$;

-- e-Fatura eşleştirme hafızası: tedarikçinin bir kalemi "hizmet / masraf (stoksuz)" diye de hatırlanabilir
ALTER TABLE tedarikci_urun_eslesme ALTER COLUMN urun_id DROP NOT NULL;
ALTER TABLE tedarikci_urun_eslesme ADD COLUMN IF NOT EXISTS hizmet boolean NOT NULL DEFAULT false;
