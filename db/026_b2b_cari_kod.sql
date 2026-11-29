-- 39.1: bazı bayi panelleri (pcbayi) girişte e-posta ve şifreye ek olarak "Cari Kod" ister
ALTER TABLE tedarikci_b2b ADD COLUMN IF NOT EXISTS cari_kod text;
