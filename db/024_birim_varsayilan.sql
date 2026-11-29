-- 36. derleme: birimler baş harfi büyük yazılır ("adet" → "Adet")
ALTER TABLE urunler ALTER COLUMN birim SET DEFAULT 'Adet';
ALTER TABLE satis_fisi_satirlari ALTER COLUMN birim SET DEFAULT 'Adet';
ALTER TABLE teklif_satirlari ALTER COLUMN birim SET DEFAULT 'Adet';
