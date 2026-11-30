-- 42. derleme: Not defteri (telefonda alt menüde "Not").
-- Takvimden ayrı, herkesin yazıp herkesin gördüğü ortak not listesi. Not yazıldığı tarih ve yazan kişiyle görünür;
-- "yapıldı" diye işaretlenir ya da iş olarak (havuza) eklenir, eklenen işe bağlanır.
CREATE TABLE notlar (
    id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    metin           text NOT NULL CHECK (btrim(metin) <> ''),
    yapildi         boolean NOT NULL DEFAULT false,
    yapildi_zamani  timestamptz,
    yapan_id        bigint REFERENCES kullanicilar(id),
    is_id           bigint REFERENCES isler(id) ON DELETE SET NULL,
    olusturan_id    bigint REFERENCES kullanicilar(id),
    olusturma       timestamptz NOT NULL DEFAULT now(),
    guncelleme      timestamptz
);
CREATE INDEX ON notlar (yapildi, olusturma DESC);

CREATE TRIGGER denetim AFTER INSERT OR UPDATE OR DELETE ON notlar
    FOR EACH ROW EXECUTE FUNCTION trg_denetim();
