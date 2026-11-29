-- 39. derleme: PC toplama — tedarikçi bayi panelleri (ivent, pcbayi) ve çekilen ürün kataloğu

-- Tedarikçi carisinin bayi paneli hesabı. Şifre uygulama tarafından AES-256-GCM ile şifrelenmiş saklanır.
CREATE TABLE IF NOT EXISTS tedarikci_b2b (
    cari_id         bigint PRIMARY KEY REFERENCES cariler(id) ON DELETE CASCADE,
    kaynak          text NOT NULL UNIQUE CHECK (kaynak IN ('ivent', 'pcbayi')),
    kullanici       text NOT NULL,
    sifre_sifreli   text NOT NULL,
    aktif           boolean NOT NULL DEFAULT true,
    son_deneme      timestamptz,
    son_basari      timestamptz,
    son_hata        text,
    urun_sayisi     integer,
    teshis          text,                -- son denemede görülen sayfa özeti (sorun giderme için)
    guncelleme      timestamptz NOT NULL DEFAULT now()
);

-- Panelden çekilen ürünler (her güncellemede kaynağın satırları yenilenir). fiyat: panelde görünen, KDV hariç.
CREATE TABLE IF NOT EXISTS pc_katalog (
    kaynak      text NOT NULL,
    urun_no     text NOT NULL,          -- tedarikçinin kendi ürün numarası
    kategori    text NOT NULL,          -- islemci, anakart, ram, ssd, ekran_karti, kasa, guc, sogutucu
    kod         text,                   -- üretici kodu (tedarikçiler arası eşleştirme)
    ad          text NOT NULL,
    stok_metin  text,
    stok        integer NOT NULL DEFAULT 0,
    fiyat       numeric(14,4) NOT NULL,
    para        text NOT NULL DEFAULT 'USD',
    url         text,
    guncelleme  timestamptz NOT NULL DEFAULT now(),
    PRIMARY KEY (kaynak, urun_no)
);
CREATE INDEX IF NOT EXISTS pc_katalog_kategori ON pc_katalog (kategori, fiyat);
