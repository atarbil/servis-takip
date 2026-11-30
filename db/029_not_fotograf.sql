-- 43. derleme: Not defterine fotoğraf. Not yalnız fotoğraftan da oluşabilir (metin boş olabilir).
-- Not iş olarak eklenince fotoğrafları işin fotoğraflarına da kopyalanır (aynı dosya).
ALTER TABLE notlar DROP CONSTRAINT IF EXISTS notlar_metin_check;

CREATE TABLE not_fotograflari (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    not_id          bigint NOT NULL REFERENCES notlar(id) ON DELETE CASCADE,
    dosya_yolu      text NOT NULL,
    ekleyen_id      bigint REFERENCES kullanicilar(id),
    zaman           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON not_fotograflari (not_id);

CREATE TRIGGER denetim AFTER INSERT OR UPDATE OR DELETE ON not_fotograflari
    FOR EACH ROW EXECUTE FUNCTION trg_denetim();
