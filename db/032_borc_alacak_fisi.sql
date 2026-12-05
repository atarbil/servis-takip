-- 52. derleme: cariye ürünsüz borç / alacak fişi (tutar, isteğe bağlı KDV, açıklama). Kasa ve stok etkilenmez.
ALTER TYPE cari_belge ADD VALUE IF NOT EXISTS 'borc_fisi';
ALTER TYPE cari_belge ADD VALUE IF NOT EXISTS 'alacak_fisi';

CREATE TABLE IF NOT EXISTS cari_fis_sayac (
    yil  int  NOT NULL,
    tur  text NOT NULL,
    son  int  NOT NULL DEFAULT 0,
    PRIMARY KEY (yil, tur)
);

-- p_tur: 'borc' (cari size borçlanır) | 'alacak' (cari alacaklanır). p_kdv: KDV oranı (0 = KDV'siz). Hareket id döner.
CREATE OR REPLACE FUNCTION cari_fisi_ekle(p_cari_id bigint, p_tur text, p_tarih date, p_tutar numeric,
                                          p_kdv numeric, p_aciklama text)
RETURNS bigint LANGUAGE plpgsql AS $$
DECLARE v_toplam numeric; v_son int; v_no text; v_acik text;
BEGIN
    IF p_tur NOT IN ('borc', 'alacak') THEN RAISE EXCEPTION 'Fiş türü borç ya da alacak olmalı.'; END IF;
    IF coalesce(p_tutar, 0) <= 0 THEN RAISE EXCEPTION 'Tutar sıfırdan büyük olmalı.'; END IF;
    v_toplam := round(p_tutar * (1 + coalesce(p_kdv, 0) / 100), 2);
    INSERT INTO cari_fis_sayac (yil, tur, son) VALUES (extract(year FROM p_tarih)::int, p_tur, 1)
    ON CONFLICT (yil, tur) DO UPDATE SET son = cari_fis_sayac.son + 1 RETURNING son INTO v_son;
    v_no := CASE p_tur WHEN 'borc' THEN 'BF' ELSE 'AF' END || '-' || extract(year FROM p_tarih)::int || '-' || lpad(v_son::text, 4, '0');
    v_acik := nullif(btrim(coalesce(p_aciklama, '')), '');
    IF coalesce(p_kdv, 0) > 0 THEN
        v_acik := concat_ws(' · ', v_acik, 'KDV %' || trim(to_char(p_kdv, 'FM990.##')) || ' dahil (KDV hariç ' || trim(to_char(p_tutar, 'FM999G999G990D00')) || ')');
    END IF;
    RETURN cari_hareket_yaz(p_cari_id, p_tarih, NULL,
        (CASE p_tur WHEN 'borc' THEN 'borc_fisi' ELSE 'alacak_fisi' END)::cari_belge, NULL, v_no,
        coalesce(v_acik, CASE p_tur WHEN 'borc' THEN 'Borç fişi' ELSE 'Alacak fişi' END),
        CASE p_tur WHEN 'borc' THEN v_toplam ELSE 0 END, CASE p_tur WHEN 'alacak' THEN v_toplam ELSE 0 END);
END $$;

-- Yanlış girilen borç / alacak fişini iptal eder (yalnız bu iki tür; fiş no ile)
CREATE OR REPLACE FUNCTION cari_fisi_sil(p_cari_id bigint, p_belge_no text)
RETURNS void LANGUAGE plpgsql AS $$
BEGIN
    UPDATE cari_hareketler SET iptal = true, iptal_zamani = now()
    WHERE cari_id = p_cari_id AND belge_no = p_belge_no AND NOT iptal AND belge_tip::text IN ('borc_fisi', 'alacak_fisi');
    IF NOT FOUND THEN RAISE EXCEPTION 'Yalnız borç / alacak fişi silinebilir.'; END IF;
END $$;
