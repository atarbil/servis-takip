-- Yüz tanıma / parmak izi ile giriş (WebAuthn "geçiş anahtarı"). Cihazın biyometrisi (Face ID, Windows Hello…)
-- cihazdan çıkmaz; sunucuda yalnız açık anahtar durur. Masaüstüne eşitlenmez.
CREATE TABLE IF NOT EXISTS webauthn_anahtar (
    id            bigserial PRIMARY KEY,
    kullanici_id  bigint NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
    kimlik        text NOT NULL UNIQUE,        -- credential id (base64url)
    acik_anahtar  text NOT NULL,               -- SPKI PEM
    alg           integer NOT NULL,            -- COSE alg (-7 ES256, -8 EdDSA, -257 RS256)
    sayac         bigint NOT NULL DEFAULT 0,   -- imza sayacı (kopya anahtar tespiti)
    rp_id         text NOT NULL,               -- alan adı (servis.atarbilisim.com)
    ad            text,                        -- "iPhone", "Ofis PC"…
    olusturma     timestamptz NOT NULL DEFAULT now(),
    son_kullanim  timestamptz
);
CREATE INDEX IF NOT EXISTS webauthn_anahtar_kullanici ON webauthn_anahtar (kullanici_id);

CREATE OR REPLACE FUNCTION es_disarida(p_tablo text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
    SELECT p_tablo IN ('es_gunluk', 'sema_gecmisi', 'sistem_gizli', 'tedarikci_b2b', 'istek_kimlik', 'push_abonelik', 'telegram_kodlari', 'kullanici_konum', 'bildirim_kuyruk', 'efatura_icerik', 'webauthn_anahtar')
$$;
