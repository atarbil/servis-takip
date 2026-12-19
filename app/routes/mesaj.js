'use strict';
// Ekip mesajları: herkese gider; her mesajda kim okudu (saatiyle), kim okumadı görünür.
const { metin } = require('../lib/yardim');
const bildirim = require('../lib/bildirim');

module.exports = (r, { db, web, G }) => {
  // Mesaj gönderildiği anda aktif olan kullanıcılar alıcıdır (sonradan açılan hesap eski mesajlarda "okumadı" sayılmaz)
  const LISTE = `SELECT m.id, m.metin, m.olusturma, m.gonderen_id, g.ad_soyad AS gonderen,
      coalesce((SELECT json_agg(json_build_object('id', k.id, 'ad', k.ad_soyad, 'zaman', o.zaman) ORDER BY o.zaman)
        FROM ekip_mesaj_okuma o JOIN kullanicilar k ON k.id = o.kullanici_id WHERE o.mesaj_id = m.id AND o.kullanici_id <> m.gonderen_id), '[]') AS okuyanlar,
      coalesce((SELECT json_agg(json_build_object('id', k.id, 'ad', k.ad_soyad) ORDER BY k.ad_soyad) FROM kullanicilar k
        WHERE k.aktif AND k.id <> m.gonderen_id AND k.olusturma <= m.olusturma
          AND NOT EXISTS (SELECT 1 FROM ekip_mesaj_okuma o WHERE o.mesaj_id = m.id AND o.kullanici_id = k.id)), '[]') AS okumayanlar,
      (m.gonderen_id = $1 OR EXISTS (SELECT 1 FROM ekip_mesaj_okuma o WHERE o.mesaj_id = m.id AND o.kullanici_id = $1)) AS okudum
    FROM ekip_mesaj m JOIN kullanicilar g ON g.id = m.gonderen_id`;

  r.get('/mesajlar', G, async (req) => {
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 20));
    const once = Number(req.query.once) || null; // daha eskiler
    const satirlar = (await db.query(`${LISTE} ${once ? 'WHERE m.id < $3' : ''} ORDER BY m.id DESC LIMIT $2`,
      once ? [req.kullanici.id, limit, once] : [req.kullanici.id, limit])).rows;
    const okunmamis = Number((await db.query(`SELECT count(*) AS n FROM ekip_mesaj m WHERE m.gonderen_id <> $1
      AND m.olusturma >= (SELECT olusturma FROM kullanicilar WHERE id = $1)
      AND NOT EXISTS (SELECT 1 FROM ekip_mesaj_okuma o WHERE o.mesaj_id = m.id AND o.kullanici_id = $1)`, [req.kullanici.id])).rows[0].n);
    return { satirlar, okunmamis };
  });

  r.post('/mesajlar', G, async (req) => {
    const m = metin(req.body?.metin);
    if (!m) throw web.hata(400, 'Mesaj boş olamaz.');
    if (m.length > 2000) throw web.hata(400, 'Mesaj en fazla 2000 karakter olabilir.');
    const y = (await db.query('INSERT INTO ekip_mesaj (gonderen_id, metin) VALUES ($1, $2) RETURNING id', [req.kullanici.id, m])).rows[0];
    // Telefon bildirimi (mesai dışında sabaha kuyruğa girer)
    const alicilar = (await db.query('SELECT id FROM kullanicilar WHERE aktif AND id <> $1', [req.kullanici.id])).rows.map((x) => x.id);
    bildirim.gonder(db, alicilar, { baslik: `💬 ${req.kullanici.ad_soyad}`, govde: m.slice(0, 180), url: '/#/', etiket: `mesaj-${y.id}` })
      .catch((e) => console.error('[mesaj] bildirim:', e.message));
    return (await db.query(`${LISTE} WHERE m.id = $2`, [req.kullanici.id, y.id])).rows[0];
  });

  // Görülen son mesaja kadar hepsi okundu
  r.post('/mesajlar/okundu', G, async (req) => {
    const son = Number(req.body?.son_id) || 0;
    const n = (await db.query(`INSERT INTO ekip_mesaj_okuma (mesaj_id, kullanici_id)
      SELECT m.id, $1 FROM ekip_mesaj m WHERE m.id <= $2 AND m.gonderen_id <> $1
        AND m.olusturma >= (SELECT olusturma FROM kullanicilar WHERE id = $1) - interval '1 second'
      ON CONFLICT DO NOTHING`, [req.kullanici.id, son])).rowCount;
    return { okundu: n };
  });

  // Silme: gönderen ya da yönetici
  r.delete('/mesajlar/:id', G, async (req) => {
    const m = (await db.query('SELECT gonderen_id FROM ekip_mesaj WHERE id = $1', [req.params.id])).rows[0];
    if (!m) throw web.hata(404, 'Mesaj bulunamadı.');
    if (String(m.gonderen_id) !== String(req.kullanici.id) && req.kullanici.rol !== 'yonetici') throw web.hata(403, 'Yalnız kendi mesajınızı silebilirsiniz.');
    await db.query('DELETE FROM ekip_mesaj WHERE id = $1', [req.params.id]);
    return { tamam: true };
  });
};
