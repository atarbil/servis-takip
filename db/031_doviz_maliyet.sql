-- 50. derleme: stok kartında dövizli alış maliyeti. Kullanıcı USD / TL / EUR seçer, kur TCMB'den gelir;
-- dövizli ürünlerin TL maliyeti (ort_maliyet) güncel kurla yeniden hesaplanır.

ALTER TABLE urunler ADD COLUMN IF NOT EXISTS alis_doviz text NOT NULL DEFAULT 'TRY' CHECK (alis_doviz IN ('TRY', 'USD', 'EUR'));
ALTER TABLE urunler ADD COLUMN IF NOT EXISTS alis_fiyat numeric(14,4);   -- son alış maliyeti, alis_doviz cinsinden, KDV hariç

-- Mevcut kartlar: TL maliyetleri alış maliyeti olarak görünsün
UPDATE urunler SET alis_fiyat = ort_maliyet WHERE alis_fiyat IS NULL AND ort_maliyet > 0;

-- Dövizli alış maliyetlerini verilen kurla TL'ye çevirip ort_maliyet'e yazar. Kaç ürün değişti döner.
CREATE OR REPLACE FUNCTION urun_doviz_maliyet_uygula(p_usd numeric, p_eur numeric, p_urun_id bigint DEFAULT NULL)
RETURNS integer LANGUAGE sql AS $$
    WITH d AS (
        UPDATE urunler u SET ort_maliyet = round(u.alis_fiyat * CASE u.alis_doviz WHEN 'USD' THEN p_usd ELSE p_eur END, 4)
        WHERE u.alis_doviz <> 'TRY' AND u.alis_fiyat IS NOT NULL
          AND (p_urun_id IS NULL OR u.id = p_urun_id)
          AND CASE u.alis_doviz WHEN 'USD' THEN p_usd ELSE p_eur END > 0
          AND u.ort_maliyet IS DISTINCT FROM round(u.alis_fiyat * CASE u.alis_doviz WHEN 'USD' THEN p_usd ELSE p_eur END, 4)
        RETURNING 1)
    SELECT count(*)::int FROM d;
$$;

-- Alış faturası onaylanınca kalemlerin alış maliyeti (fatura dövizi ve döviz fiyatıyla) karta yazılır
CREATE OR REPLACE FUNCTION alis_maliyet_karta_yaz(p_fatura_id bigint)
RETURNS void LANGUAGE sql AS $$
    UPDATE urunler u SET alis_doviz = f.doviz,
        alis_fiyat = CASE WHEN f.doviz <> 'TRY' AND s.doviz_fiyat IS NOT NULL THEN s.doviz_fiyat ELSE s.birim_fiyat END
    FROM alis_faturasi_satirlari s JOIN alis_faturalari f ON f.id = s.fatura_id
    WHERE f.id = p_fatura_id AND u.id = s.urun_id
      AND s.id = (SELECT max(s2.id) FROM alis_faturasi_satirlari s2 WHERE s2.fatura_id = f.id AND s2.urun_id = s.urun_id);
$$;
