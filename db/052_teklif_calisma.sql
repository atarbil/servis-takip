-- Teklif çalışma (iç hesap): stoktan bağımsız ürün listesi, A (bizim firma) fiyatı elle;
-- B ve C fiyatları A'nın üzerine rastgele oranla sistemce konur (istenirse elle değiştirilir).
CREATE TABLE IF NOT EXISTS teklif_calisma (
    id          bigserial PRIMARY KEY,
    ad          text NOT NULL CHECK (length(ad) BETWEEN 1 AND 300),
    birim       text NOT NULL DEFAULT 'Adet',
    miktar      numeric(14,3) NOT NULL DEFAULT 1 CHECK (miktar > 0),
    a_fiyat     numeric(14,2) CHECK (a_fiyat >= 0),
    b_fiyat     numeric(14,2) CHECK (b_fiyat >= 0),
    c_fiyat     numeric(14,2) CHECK (c_fiyat >= 0),
    b_elle      boolean NOT NULL DEFAULT false,   -- elle girildiyse yeniden karıştırmada değişmez
    c_elle      boolean NOT NULL DEFAULT false,
    aciklama    text,
    sira        integer NOT NULL DEFAULT 0,
    olusturma   timestamptz NOT NULL DEFAULT now()
);
INSERT INTO ayarlar (anahtar, deger) VALUES ('teklif_calisma', '{"a":"A Firma","b":"B Firma","c":"C Firma","min":3,"max":15}')
ON CONFLICT (anahtar) DO NOTHING;
