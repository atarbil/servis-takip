'use strict';
// Not defteri: herkes yazar, herkes görür. Not "yapıldı" işaretlenir ya da iş olarak eklenip o işe bağlanır.
// Metni düzenleme ve silme: notu yazan ya da yönetici.
const { zorunlu, metin } = require('../lib/yardim');

const ALANLAR = `n.id, n.metin, n.yapildi, n.yapildi_zamani, n.is_id, n.olusturma, n.guncelleme, n.olusturan_id,
  ko.ad_soyad AS olusturan_ad, ky.ad_soyad AS yapan_ad, i.baslik AS is_baslik, i.durum AS is_durum`;
const KAYNAK = `notlar n
  LEFT JOIN kullanicilar ko ON ko.id = n.olusturan_id
  LEFT JOIN kullanicilar ky ON ky.id = n.yapan_id
  LEFT JOIN isler i ON i.id = n.is_id`;

module.exports = (r, { db, web, G }) => {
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

  r.post('/not-defteri', G, async (req) => {
    zorunlu(req.body, { metin: 'Not' });
    return db.islem(req.kullanici.id, (q) => q.bir(
      'INSERT INTO notlar (metin, olusturan_id) VALUES ($1, $2) RETURNING id', [metin(req.body.metin), req.kullanici.id]));
  });

  // { metin } düzenleme (yazan / yönetici) · { yapildi } herkes · { is_id } iş olarak eklenince bağlanır (yapıldı sayılır)
  r.put('/not-defteri/:id', G, async (req) => {
    const n = await notBul(req.params.id);
    const b = req.body;
    if ('metin' in b) {
      if (!yetkili(req, n)) throw web.hata(403, 'Bu notu sadece yazan kişi ya da yönetici değiştirebilir.');
      zorunlu(b, { metin: 'Not' });
    }
    let isId = null;
    if (b.is_id != null) {
      isId = (await db.query('SELECT id FROM isler WHERE id = $1', [b.is_id])).rows[0]?.id;
      if (!isId) throw web.hata(400, 'Bağlanacak iş bulunamadı.');
    }
    const yapildi = isId ? true : (typeof b.yapildi === 'boolean' ? b.yapildi : null);
    await db.islem(req.kullanici.id, (q) => q(`
      UPDATE notlar SET
        metin = coalesce($2, metin),
        guncelleme = CASE WHEN $2::text IS NOT NULL THEN now() ELSE guncelleme END,
        is_id = coalesce($3, is_id),
        yapildi = coalesce($4, yapildi),
        yapildi_zamani = CASE WHEN $4::boolean IS NULL THEN yapildi_zamani WHEN $4 THEN coalesce(yapildi_zamani, now()) ELSE NULL END,
        yapan_id = CASE WHEN $4::boolean IS NULL THEN yapan_id WHEN $4 THEN coalesce(yapan_id, $5) ELSE NULL END
      WHERE id = $1`,
    [n.id, 'metin' in b ? metin(b.metin) : null, isId, yapildi, req.kullanici.id]));
    return { tamam: true };
  });

  r.delete('/not-defteri/:id', G, async (req) => {
    const n = await notBul(req.params.id);
    if (!yetkili(req, n)) throw web.hata(403, 'Bu notu sadece yazan kişi ya da yönetici silebilir.');
    await db.islem(req.kullanici.id, (q) => q('DELETE FROM notlar WHERE id = $1', [n.id]));
    return { tamam: true };
  });
};
