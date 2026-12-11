-- e-Fatura içerik dizini: faturadaki kalem adları / kodları (Faturalar ekranında içerikte arama için). Önbellek; masaüstüne eşitlenmez.
CREATE TABLE IF NOT EXISTS efatura_icerik (
    ettn        text PRIMARY KEY,
    yon         text NOT NULL,
    metin       text NOT NULL,          -- arama_metni() ile sadeleştirilmiş kalem adları, kodlar, notlar
    kalemler    jsonb NOT NULL DEFAULT '[]',
    olusturma   timestamptz NOT NULL DEFAULT now()
);
CREATE OR REPLACE FUNCTION es_disarida(p_tablo text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
    SELECT p_tablo IN ('es_gunluk', 'sema_gecmisi', 'sistem_gizli', 'tedarikci_b2b', 'istek_kimlik', 'push_abonelik', 'telegram_kodlari', 'kullanici_konum', 'bildirim_kuyruk', 'efatura_icerik')
$$;
