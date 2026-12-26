-- Şifremi unuttum: Telegram'a giden 6 haneli kod (özeti saklanır), 10 dk geçerli, en çok 5 deneme. Masaüstüne eşitlenmez.
CREATE TABLE IF NOT EXISTS sifre_sifirlama (
    id            bigserial PRIMARY KEY,
    kullanici_id  bigint NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
    kod_ozet      text NOT NULL,
    son_zaman     timestamptz NOT NULL,
    deneme        integer NOT NULL DEFAULT 0,
    kullanildi    boolean NOT NULL DEFAULT false,
    ip            text,
    olusturma     timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sifre_sifirlama_kul ON sifre_sifirlama (kullanici_id, olusturma DESC);
CREATE OR REPLACE FUNCTION es_disarida(p_tablo text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
    SELECT p_tablo IN ('es_gunluk', 'sema_gecmisi', 'sistem_gizli', 'tedarikci_b2b', 'istek_kimlik', 'push_abonelik', 'telegram_kodlari', 'kullanici_konum', 'bildirim_kuyruk', 'efatura_icerik', 'webauthn_anahtar', 'sifre_sifirlama')
$$;
