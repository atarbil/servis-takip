-- Damga vergisi ekranı: giden faturaların tahsilat eşleştirmesi ve "tahsil edilmeyecek" (açığa kesilen) işareti.
-- Anahtar: faturanın ETTN'i (küçük harf); ETTN'siz elle girilen faturalarda 'rf-<id>'.
ALTER TABLE fatura_odeme ADD COLUMN IF NOT EXISTS durum text NOT NULL DEFAULT 'odendi';
ALTER TABLE fatura_odeme ADD COLUMN IF NOT EXISTS tutar numeric(14,2);       -- hesaba gelen (bu faturaya düşen) tutar
ALTER TABLE fatura_odeme ADD COLUMN IF NOT EXISTS aciklama text;
DO $$ BEGIN
  ALTER TABLE fatura_odeme ADD CONSTRAINT fatura_odeme_durum_chk CHECK (durum IN ('odendi', 'tahsil_yok'));
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
