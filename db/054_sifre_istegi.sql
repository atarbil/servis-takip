-- Şifremi unuttum (Telegram'sız): istek yöneticiye düşer, yönetici geçici şifre verir; ilk girişte yeni şifre zorunlu.
ALTER TABLE kullanicilar ADD COLUMN IF NOT EXISTS sifre_istegi timestamptz;
ALTER TABLE kullanicilar ADD COLUMN IF NOT EXISTS sifre_degistirmeli boolean NOT NULL DEFAULT false;
DROP TABLE IF EXISTS sifre_sifirlama;  -- 133'teki Telegram kodlu yöntem kaldırıldı
