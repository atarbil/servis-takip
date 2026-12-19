-- Hız: eksik indeksler ve ürün araması için hazır arama alanları (19.12.2026 tarama)
-- Teknisyen ürün listesi "son 90 günde çok kullanılan üstte" sıralaması her ürün için is_malzemeleri tarıyordu (8,5 sn)
CREATE INDEX IF NOT EXISTS is_malzemeleri_urun_zaman ON is_malzemeleri (urun_id, zaman);
-- Ürün geçmişi, ürün silme (yabancı anahtar) denetimi ve raporlar
CREATE INDEX IF NOT EXISTS satis_fisi_satirlari_urun ON satis_fisi_satirlari (urun_id) WHERE urun_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS teklif_satirlari_urun ON teklif_satirlari (urun_id) WHERE urun_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS alis_faturasi_satirlari_urun ON alis_faturasi_satirlari (urun_id) WHERE urun_id IS NOT NULL;

-- Ürün araması: her aramada her ürün için yeniden hesaplanan metinler artık hazır (saklı) sütun
ALTER TABLE urunler ADD COLUMN IF NOT EXISTS arama text
  GENERATED ALWAYS AS (arama_metni(coalesce(ad, '') || ' ' || coalesce(kod, '') || ' ' || coalesce(marka, '') || ' ' || coalesce(model, '') || ' ' || coalesce(ana_grup, '') || ' ' || coalesce(alt_grup, ''))) STORED;
ALTER TABLE urunler ADD COLUMN IF NOT EXISTS arama_sik text
  GENERATED ALWAYS AS (arama_sikisik(coalesce(ad, '') || ' ' || coalesce(kod, '') || ' ' || coalesce(marka, '') || ' ' || coalesce(model, ''))) STORED;
-- Trigram indeksi ('%kelime%' aramaları için); eklenti kurulamazsa sütunlar yine hızlandırır
DO $$ BEGIN
  CREATE EXTENSION IF NOT EXISTS pg_trgm;
  CREATE INDEX IF NOT EXISTS urunler_arama_trgm ON urunler USING gin (arama gin_trgm_ops);
  CREATE INDEX IF NOT EXISTS urunler_arama_sik_trgm ON urunler USING gin (arama_sik gin_trgm_ops);
EXCEPTION WHEN insufficient_privilege OR undefined_file THEN
  RAISE NOTICE 'pg_trgm kurulamadı, trigram indeksi atlandı';
END $$;

-- Groq bağlantısı kaldırıldı: kayıtlı anahtarı sil
DELETE FROM sistem_gizli WHERE anahtar LIKE 'groq\_%';
