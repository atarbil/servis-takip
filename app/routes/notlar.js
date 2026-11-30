'use strict';
// Not defteri: herkes yazar, herkes görür. Not "yapıldı" işaretlenir ya da iş olarak eklenip o işe bağlanır.
// Metni düzenleme ve silme: notu yazan ya da yönetici.
const { zorunlu, metin, gorselKaydet } = require('../lib/yardim');

const EN_COK_FOTO = 10;

const ALANLAR = `n.id, n.metin, n.yapildi, n.yapildi_zamani, n.is_id, n.olusturma, n.guncelleme, n.olusturan_id,
  ko.ad_soyad AS olusturan_ad, ky.ad_soyad AS yapan_ad, i.baslik AS is_baslik, i.durum AS is_durum,
  coalesce((SELECT json_agg(json_build_object('id', f.id, 'dosya_yolu', f.dosya_yolu, 'ekleyen_id', f.ekleyen_id) ORDER BY f.id)
            FROM not_fotograflari f WHERE f.not_id = n.id), '[]') AS fotograflar`;
const KAYNAK = `notlar n
  LEFT JOIN kullanicilar ko ON ko.id = n.olusturan_id
  LEFT JOIN kullanicilar ky ON ky.id = n.yapan_id
  LEFT JOIN isler i ON i.id = n.is_id`;

module.exports = (r, { db, web, G, AYAR }) => {
  const yetkili = (req, n) => n.olusturan_id === Number(req.kullanici.id) || ['yonetici', 'muhasebe'].includes(req.kullanici.rol);
  async function notBul(id) {
    const n = (await db.query('SELECT id, olusturan_id::int AS olusturan_id, yapildi FROM notlar WHERE id = $1', [id])).rows[0];
    if (!n) throw web.hata(404, 'Not bulunamadı.');
    return n;
  }

  // ?durum=acik (varsayılan) | yapildi | hepsi
  r.get('/not-defteri', G, async (req) => {
    const durum = req.query.durum || 'acik';
    const kosul = durum === 'yapildi' ? 'WHERE n.yapildi' : durum === 'hepsi' ? '' : 'WHERE NOT n.yapildi';
    const sira = durum === 'yapildi' ? 'n.yapildi_zamani DESC NULLS LAST, n.id DESC' : 'n.olusturma DESC, n.id DESC';
    const satirlar = (await db.query(`SELECT ${ALANLAR} FROM ${KAYNAK} ${kosul} ORDER BY ${sira} LIMIT 300`)).rows;
    const sayi = (await db.query('SELECT count(*) FILTER (WHERE NOT yapildi)::int AS acik, count(*) FILTER (WHERE yapildi)::int AS yapildi FROM notlar')).rows[0];
    return { satirlar, sayi };
  });

  r.get('/not-defteri/sayi', G, async () => (await db.query('SELECT count(*)::int AS acik FROM notlar WHERE NOT yapildi')).rows[0]);

  // { metin, fotolar: [dataURL] } — metin ya da en az bir fotoğraf gerekli
  r.post('/not-defteri', G, async (req) => {
    const fotolar = Array.isArray(req.body.fotolar) ? req.body.fotolar : [];
    if (fotolar.length > EN_COK_FOTO) throw web.hata(400, `Bir nota en çok ${EN_COK_FOTO} fotoğraf eklenebilir.`);
    if (!metin(req.body.metin) && !fotolar.length) throw web.hata(400, 'Not yazın ya da fotoğraf ekleyin.', 'EKSIK');
    const yollar = fotolar.map((v) => gorselKaydet(AYAR.dosyaKlasor, v, 'notlar'));
    return db.islem(req.kullanici.id, async (q) => {
      const n = await q.bir('INSERT INTO notlar (metin, olusturan_id) VALUES ($1, $2) RETURNING id', [metin(req.body.metin) || '', req.kullanici.id]);
      for (const y of yollar) await q('INSERT INTO not_fotograflari (not_id, dosya_yolu, ekleyen_id) VALUES ($1, $2, $3)', [n.id, y, req.kullanici.id]);
      return { ...n, foto: yollar.length };
    });
  });

  // Var olan nota fotoğraf ekleme (herkes)
  r.post('/not-defteri/:id/foto', G, async (req) => {
    const n = await notBul(req.params.id);
    const say = (await db.query('SELECT count(*)::int AS s FROM not_fotograflari WHERE not_id = $1', [n.id])).rows[0].s;
    if (say >= EN_COK_FOTO) throw web.hata(400, `Bir nota en çok ${EN_COK_FOTO} fotoğraf eklenebilir.`);
    const yol = gorselKaydet(AYAR.dosyaKlasor, req.body.veri, 'notlar');
    return db.islem(req.kullanici.id, async (q) => {
      const f = await q.bir('INSERT INTO not_fotograflari (not_id, dosya_yolu, ekleyen_id) VALUES ($1, $2, $3) RETURNING id, dosya_yolu', [n.id, yol, req.kullanici.id]);
      // Not daha önce işe dönüştüyse fotoğraf işe de gider
      const isId = (await q.bir('SELECT is_id FROM notlar WHERE id = $1', [n.id]))?.is_id;
      if (isId) await q('INSERT INTO is_fotograflari (is_id, dosya_yolu, aciklama, ekleyen_id) VALUES ($1, $2, $3, $4)', [isId, yol, 'Nottan', req.kullanici.id]);
      return f;
    });
  });

  // Fotoğrafı silme: ekleyen, notu yazan ya da yönetici
  r.delete('/not-defteri/foto/:id', G, async (req) => {
    const f = (await db.query('SELECT f.id, f.ekleyen_id::int AS ekleyen_id, n.olusturan_id::int AS olusturan_id FROM not_fotograflari f JOIN notlar n ON n.id = f.not_id WHERE f.id = $1', [req.params.id])).rows[0];
    if (!f) throw web.hata(404, 'Fotoğraf bulunamadı.');
    if (f.ekleyen_id !== Number(req.kullanici.id) && !yetkili(req, f)) throw web.hata(403, 'Bu fotoğrafı silme yetkiniz yok.');
    await db.islem(req.kullanici.id, (q) => q('DELETE FROM not_fotograflari WHERE id = $1', [f.id]));
    return { tamam: true };
  });

  // { metin, ilk } düzenleme (yazan / yönetici); ilk: fotoğrafla açılan notun yazısı Ekle'de yazılıyor, "düzenlendi" sayılmaz
  // { metin } düzenleme (yazan / yönetici) · { yapildi } herkes · { is_id } iş olarak eklenince bağlanır (yapıldı sayılır)
  r.put('/not-defteri/:id', G, async (req) => {
    const n = await notBul(req.params.id);
    const b = req.body;
    if ('metin' in b) {
      if (!yetkili(req, n)) throw web.hata(403, 'Bu notu sadece yazan kişi ya da yönetici değiştirebilir.');
      const fotoVar = (await db.query('SELECT 1 FROM not_fotograflari WHERE not_id = $1 LIMIT 1', [n.id])).rows.length;
      if (!fotoVar) zorunlu(b, { metin: 'Not' });
    }
    let isId = null;
    if (b.is_id != null) {
      isId = (await db.query('SELECT id FROM isler WHERE id = $1', [b.is_id])).rows[0]?.id;
      if (!isId) throw web.hata(400, 'Bağlanacak iş bulunamadı.');
    }
    const yapildi = isId ? true : (typeof b.yapildi === 'boolean' ? b.yapildi : null);
    await db.islem(req.kullanici.id, async (q) => {
      // İşe bağlanınca notun fotoğrafları işin fotoğraflarına kopyalanır (aynı dosya, bir kez)
      if (isId) {
        await q(`INSERT INTO is_fotograflari (is_id, dosya_yolu, aciklama, ekleyen_id)
          SELECT $2, f.dosya_yolu, 'Nottan', f.ekleyen_id FROM not_fotograflari f
          WHERE f.not_id = $1 AND NOT EXISTS (SELECT 1 FROM is_fotograflari x WHERE x.is_id = $2 AND x.dosya_yolu = f.dosya_yolu)`, [n.id, isId]);
      }
      await q(`
      UPDATE notlar SET
        metin = coalesce($2, metin),
        guncelleme = CASE WHEN $2::text IS NOT NULL AND NOT $6 THEN now() ELSE guncelleme END,
        is_id = coalesce($3, is_id),
        yapildi = coalesce($4, yapildi),
        yapildi_zamani = CASE WHEN $4::boolean IS NULL THEN yapildi_zamani WHEN $4 THEN coalesce(yapildi_zamani, now()) ELSE NULL END,
        yapan_id = CASE WHEN $4::boolean IS NULL THEN yapan_id WHEN $4 THEN coalesce(yapan_id, $5) ELSE NULL END
      WHERE id = $1`,
    [n.id, 'metin' in b ? (metin(b.metin) || '') : null, isId, yapildi, req.kullanici.id, b.ilk === true && Number(n.olusturan_id) === Number(req.kullanici.id)]);
    });
    return { tamam: true };
  });

  r.delete('/not-defteri/:id', G, async (req) => {
    const n = await notBul(req.params.id);
    if (!yetkili(req, n)) throw web.hata(403, 'Bu notu sadece yazan kişi ya da yönetici silebilir.');
    await db.islem(req.kullanici.id, (q) => q('DELETE FROM notlar WHERE id = $1', [n.id]));
    return { tamam: true };
  });
};
