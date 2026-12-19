-- Ekip mesajları: herkese giden kısa mesaj, kimin ne zaman okuduğu tutulur.
CREATE TABLE IF NOT EXISTS ekip_mesaj (
    id          bigserial PRIMARY KEY,
    gonderen_id bigint NOT NULL REFERENCES kullanicilar(id),
    metin       text NOT NULL CHECK (length(metin) BETWEEN 1 AND 2000),
    olusturma   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ekip_mesaj_zaman ON ekip_mesaj (id DESC);
CREATE TABLE IF NOT EXISTS ekip_mesaj_okuma (
    mesaj_id     bigint NOT NULL REFERENCES ekip_mesaj(id) ON DELETE CASCADE,
    kullanici_id bigint NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
    zaman        timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (mesaj_id, kullanici_id)
);
