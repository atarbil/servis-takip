-- Aramada harf biçimi farkı olmasın: "Ş" bazı kayıtlarda (yapıştırma, e-fatura, iPhone) S + birleşik çengel olarak saklanabiliyor.
-- NFKD ile ayrıştırılır, tüm aksan / çengel / nokta işaretleri atılır (ş→s, ç→c, ğ→g, ö→o, ü→u, İ→i, â→a); ı/I → i.
-- Nokta, tire, eğik çizgi boşluk sayılır ("Ş.Karahisar", "Fen-Lisesi").
CREATE OR REPLACE FUNCTION arama_metni(t text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
    SELECT lower(translate(
        regexp_replace(regexp_replace(normalize(coalesce(t, ''), NFKD), '[̀-ͯ]', '', 'g'), '[.,;:_/\\-]+', ' ', 'g'),
        'Iı', 'ii'))
$$;

-- Ayrışık yazılmış harfleri olan mevcut kayıtları düzelt (ör. "Şebi̇nkarahi̇sar" → "Şebinkarahisar")
UPDATE cariler SET unvan = replace(replace(normalize(unvan, NFC), E'i̇', 'i'), E'ı̇', 'i')
 WHERE unvan IS NOT NULL AND (unvan <> normalize(unvan, NFC) OR unvan LIKE E'%̇%');
UPDATE urunler SET ad = replace(replace(normalize(ad, NFC), E'i̇', 'i'), E'ı̇', 'i')
 WHERE ad IS NOT NULL AND (ad <> normalize(ad, NFC) OR ad LIKE E'%̇%');
