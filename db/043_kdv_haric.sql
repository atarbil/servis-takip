-- KDV hesabına dahil edilmeyecek faturalar (hatalı kesilen, şahsi, diğer). Fatura silinmez; yalnız KDV durumunda sayılmaz.
ALTER TABLE resmi_faturalar ADD COLUMN IF NOT EXISTS kdv_haric text;
ALTER TABLE alis_faturalari ADD COLUMN IF NOT EXISTS kdv_haric text;
