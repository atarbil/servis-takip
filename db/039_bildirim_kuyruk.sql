-- Mesai dışı (varsayılan 18:00 sonrası – 08:30 öncesi) bildirimler kuyrukta bekler, sabah 08:30'da gönderilir
CREATE TABLE IF NOT EXISTS bildirim_kuyruk (
    id          bigserial PRIMARY KEY,
    kullanici_id bigint NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
    yuk         jsonb NOT NULL,
    is_id       bigint,
    olusturma   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bildirim_kuyruk_kullanici_idx ON bildirim_kuyruk (kullanici_id);

-- Masaüstü kopyasına eşitlenmez
CREATE OR REPLACE FUNCTION es_disarida(p_tablo text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
    SELECT p_tablo IN ('es_gunluk', 'sema_gecmisi', 'sistem_gizli', 'tedarikci_b2b', 'istek_kimlik', 'push_abonelik', 'telegram_kodlari', 'kullanici_konum', 'bildirim_kuyruk')
$$;
