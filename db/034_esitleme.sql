-- 55. derleme: masaüstü uygulaması için eşitleme. Her tablodaki ekleme / değişiklik / silme es_gunluk'e yazılır;
-- masaüstü uygulaması "şu sıradan sonra ne değişti" diye sorup bilgisayardaki kopyasını güncel tutar.
CREATE TABLE IF NOT EXISTS es_gunluk (
    sira     bigserial PRIMARY KEY,
    tablo    text NOT NULL,
    anahtar  jsonb NOT NULL,
    zaman    timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX IF NOT EXISTS es_gunluk_zaman ON es_gunluk (zaman);

-- Eşitlenmeyen tablolar: sunucu sırları, cihaz / oturum dışı geçici kayıtlar
CREATE OR REPLACE FUNCTION es_disarida(p_tablo text) RETURNS boolean LANGUAGE sql IMMUTABLE AS $$
    SELECT p_tablo IN ('es_gunluk', 'sema_gecmisi', 'sistem_gizli', 'tedarikci_b2b', 'istek_kimlik', 'push_abonelik', 'telegram_kodlari', 'kullanici_konum')
$$;

CREATE OR REPLACE FUNCTION es_kaydet() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE v_satir jsonb; v_anahtar jsonb := '{}'::jsonb; k text;
BEGIN
    v_satir := to_jsonb(CASE WHEN TG_OP = 'DELETE' THEN OLD ELSE NEW END);
    FOREACH k IN ARRAY TG_ARGV LOOP v_anahtar := v_anahtar || jsonb_build_object(k, v_satir -> k); END LOOP;
    INSERT INTO es_gunluk (tablo, anahtar) VALUES (TG_TABLE_NAME, v_anahtar);
    -- Anahtar değiştiyse eski anahtar da (silinmiş sayılır)
    IF TG_OP = 'UPDATE' THEN
        DECLARE v_eski jsonb := '{}'::jsonb; e jsonb := to_jsonb(OLD);
        BEGIN
            FOREACH k IN ARRAY TG_ARGV LOOP v_eski := v_eski || jsonb_build_object(k, e -> k); END LOOP;
            IF v_eski <> v_anahtar THEN INSERT INTO es_gunluk (tablo, anahtar) VALUES (TG_TABLE_NAME, v_eski); END IF;
        END;
    END IF;
    RETURN NULL;
END $$;

-- Birincil anahtarı olan tüm tablolara eşitleme tetikleyicisi kurar (yeni tablolar için her güncellemede yeniden çağrılır)
CREATE OR REPLACE FUNCTION es_tetik_kur() RETURNS integer LANGUAGE plpgsql AS $$
DECLARE r record; n int := 0;
BEGIN
    FOR r IN
        SELECT c.relname AS tablo, array_agg(a.attname::text ORDER BY array_position(i.indkey::int2[], a.attnum)) AS pk
        FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace AND s.nspname = 'public'
        JOIN pg_index i ON i.indrelid = c.oid AND i.indisprimary
        JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = ANY(i.indkey)
        WHERE c.relkind = 'r' AND NOT es_disarida(c.relname)
          AND NOT EXISTS (SELECT 1 FROM pg_trigger t WHERE t.tgrelid = c.oid AND t.tgname = 'es_kaydet')
        GROUP BY c.relname
    LOOP
        EXECUTE format('CREATE TRIGGER es_kaydet AFTER INSERT OR UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION es_kaydet(%s)',
            r.tablo, (SELECT string_agg(quote_literal(x), ', ') FROM unnest(r.pk) x));
        n := n + 1;
    END LOOP;
    RETURN n;
END $$;

SELECT es_tetik_kur();
