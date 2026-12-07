-- 54. derleme: çevrimdışı kuyruk. Telefonda / bilgisayarda bağlantı yokken bekletilen işlemler sonra gönderilir;
-- aynı istek (aynı kimlik) iki kez gelirse ikinci kez işlenmez, ilk yanıt döner.
CREATE TABLE IF NOT EXISTS istek_kimlik (
    kimlik        text PRIMARY KEY,
    kullanici_id  bigint NOT NULL,
    durum         text NOT NULL DEFAULT 'isleniyor',   -- isleniyor | tamam
    yanit         jsonb,
    zaman         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS istek_kimlik_zaman ON istek_kimlik (zaman);
