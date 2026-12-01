'use strict';
// Telefon bildirimi aboneliği (Web Push)
const bildirim = require('../lib/bildirim');
const { metin } = require('../lib/yardim');

module.exports = (r, { db, web, G }) => {
  r.get('/bildirim/anahtar', G, async (req) => ({
    anahtar: (await bildirim.vapidAl(db)).acik,
    abonelik: (await db.query('SELECT count(*)::int AS n FROM push_abonelik WHERE kullanici_id = $1', [req.kullanici.id])).rows[0].n,
  }));
  r.post('/bildirim/abone', G, async (req) => {
    const b = req.body || {}; const k = b.keys || {};
    const endpoint = metin(b.endpoint);
    if (!endpoint || !/^https:\/\//.test(endpoint) || !k.p256dh || !k.auth) throw web.hata(400, 'Geçersiz bildirim aboneliği.');
    await db.query(`INSERT INTO push_abonelik (kullanici_id, endpoint, p256dh, auth, cihaz) VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (endpoint) DO UPDATE SET kullanici_id = EXCLUDED.kullanici_id, p256dh = EXCLUDED.p256dh, auth = EXCLUDED.auth, cihaz = EXCLUDED.cihaz, son_hata = NULL`,
    [req.kullanici.id, endpoint, String(k.p256dh), String(k.auth), metin(b.cihaz)?.slice(0, 120) || null]);
    return { tamam: true };
  });
  r.post('/bildirim/abone-sil', G, async (req) => {
    const endpoint = metin(req.body?.endpoint);
    if (endpoint) await db.query('DELETE FROM push_abonelik WHERE endpoint = $1 AND kullanici_id = $2', [endpoint, req.kullanici.id]);
    return { tamam: true };
  });
  r.post('/bildirim/dene', G, async (req) => {
    const n = await bildirim.gonder(db, [req.kullanici.id], { baslik: '🔔 Deneme bildirimi', govde: 'Bildirimler bu cihazda çalışıyor.', url: '/#/', etiket: 'deneme' });
    if (!n) throw web.hata(400, 'Bildirim gönderilemedi. Bu cihazda bildirimleri yeniden açmayı deneyin.');
    return { gonderilen: n };
  });
};
