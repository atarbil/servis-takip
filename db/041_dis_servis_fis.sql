-- Dış servis kaydından cariye satış fişi (yapılan iş cari bakiyesine işlenir)
ALTER TABLE satis_fisleri ADD COLUMN IF NOT EXISTS dis_servis_id bigint REFERENCES dis_servis(id);
-- Bir dış servis kaydına en fazla bir geçerli (iptal olmayan) fiş
CREATE UNIQUE INDEX IF NOT EXISTS satis_fisleri_dis_servis_tekil ON satis_fisleri (dis_servis_id) WHERE dis_servis_id IS NOT NULL AND durum <> 'iptal';
