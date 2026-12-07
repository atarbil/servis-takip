-- Aramada büyük/küçük harf ve Türkçe karakter farkı olmasın (şapkalı harfler de: â î û)
CREATE OR REPLACE FUNCTION arama_metni(t text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
    SELECT lower(translate(coalesce(t, ''), 'İIıŞşĞğÜüÖöÇçÂâÎîÛû', 'iiissgguuooccaaiiuu'))
$$;
