-- 46. derleme: telefonlara bildirim (Web Push). Abonelikler ve sunucunun gizli anahtarları.

CREATE TABLE IF NOT EXISTS push_abonelik (
    id            bigserial PRIMARY KEY,
    kullanici_id  bigint NOT NULL REFERENCES kullanicilar(id) ON DELETE CASCADE,
    endpoint      text NOT NULL UNIQUE,
    p256dh        text NOT NULL,
    auth          text NOT NULL,
    cihaz         text,
    olusturma     timestamptz NOT NULL DEFAULT now(),
    son_basari    timestamptz,
    son_hata      text
);
CREATE INDEX IF NOT EXISTS push_abonelik_kullanici ON push_abonelik (kullanici_id);

-- API'ye hiç dönmeyen sunucu sırları (ayarlar tablosu tarayıcıya gönderildiği için ayrı)
CREATE TABLE IF NOT EXISTS sistem_gizli (
    anahtar  text PRIMARY KEY,
    deger    text NOT NULL
);
