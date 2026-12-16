-- Faturalar ekranı: ödemesi yapılan (gelen) / tahsil edilen (giden) faturaların işareti (ETTN ile)
CREATE TABLE IF NOT EXISTS fatura_odeme (
    ettn          text PRIMARY KEY,
    yon           text NOT NULL,
    odeme_tarihi  date NOT NULL DEFAULT current_date,
    kullanici_id  bigint REFERENCES kullanicilar(id),
    olusturma     timestamptz NOT NULL DEFAULT now()
);
