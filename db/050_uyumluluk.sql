-- Teknik asistan: kendi uyumluluk listemiz. Bir cihaz (ör. "Samsung M2070") için "doğru" diye işaretlenen stok kartı
-- kaydedilir; sonraki aramalarda yapay zekâya sorulmadan anında gelir.
CREATE TABLE IF NOT EXISTS urun_uyumluluk (
    id            bigserial PRIMARY KEY,
    cihaz         text NOT NULL,                 -- ekranda görünen ad
    anahtar       text NOT NULL,                 -- arama için sıkışık hali (küçük harf, yalnız harf-rakam)
    urun_id       bigint NOT NULL REFERENCES urunler(id) ON DELETE CASCADE,
    kullanici_id  bigint REFERENCES kullanicilar(id) ON DELETE SET NULL,
    olusturma     timestamptz NOT NULL DEFAULT now(),
    UNIQUE (anahtar, urun_id)
);
CREATE INDEX IF NOT EXISTS urun_uyumluluk_urun ON urun_uyumluluk (urun_id);
DO $$ BEGIN
  CREATE INDEX IF NOT EXISTS urun_uyumluluk_anahtar_trgm ON urun_uyumluluk USING gin (anahtar gin_trgm_ops);
EXCEPTION WHEN undefined_object OR insufficient_privilege THEN NULL; END $$;
