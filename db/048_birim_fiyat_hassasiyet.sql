-- KDV dahil fiyatla girilen satırlarda kuruş kayması (ör. 2 × 2.500 ₺ KDV dahil → 4.999,99): KDV hariç birim fiyat
-- 2 yerine 4 ondalıkla saklanır (2.500 / 1,20 = 2.083,3333). Satır ve fiş toplamları yine 2 ondalığa yuvarlanır.
ALTER TABLE satis_fisi_satirlari ALTER COLUMN birim_fiyat TYPE numeric(14,4);
ALTER TABLE teklif_satirlari ALTER COLUMN birim_fiyat TYPE numeric(14,4);
