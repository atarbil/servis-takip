-- Alış faturasından cariye satış fişi: hangi fişin hangi alış faturasından açıldığı
ALTER TABLE satis_fisleri ADD COLUMN IF NOT EXISTS alis_id bigint REFERENCES alis_faturalari(id);
CREATE INDEX IF NOT EXISTS satis_fisleri_alis_idx ON satis_fisleri (alis_id) WHERE alis_id IS NOT NULL;
