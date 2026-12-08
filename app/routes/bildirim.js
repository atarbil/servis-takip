'use strict';
// Telefon bildirimi aboneliği (Web Push)
const bildirim = require('../lib/bildirim');
const { metin } = require('../lib/yardim');

module.exports = (r, { db, web, G, Y }) => {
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
  // Bildirim saatleri (mesai dışı bildirimler sabaha bekler)
  const hhmm = (d) => `${String(Math.floor(d / 60)).padStart(2, '0')}:${String(d % 60).padStart(2, '0')}`;
  r.get('/bildirim/saat', G, async (req) => {
    const a = await bildirim.saatAraligi(db);
    return { bas: hhmm(a.bas), bit: hhmm(a.bit), duzenleyebilir: req.kullanici.rol === 'yonetici', mesai: await bildirim.mesaideMi(db), bekleyen: Number((await db.query('SELECT count(*) AS n FROM bildirim_kuyruk')).rows[0].n) };
  });
  r.put('/bildirim/saat', Y, async (req) => {
    const ok = (s) => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(s || ''));
    if (!ok(req.body?.bas) || !ok(req.body?.bit)) throw web.hata(400, 'Saatleri SS:DD biçiminde girin (ör. 08:30).');
    if (req.body.bas === req.body.bit) throw web.hata(400, 'Başlangıç ve bitiş aynı olamaz.');
    for (const [k, v] of [['bildirim_saat_bas', req.body.bas], ['bildirim_saat_bit', req.body.bit]]) {
      await db.query('INSERT INTO ayarlar (anahtar, deger) VALUES ($1, $2) ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger', [k, v]);
    }
    return { tamam: true };
  });

  r.post('/bildirim/dene', G, async (req) => {
    const n = await bildirim.gonder(db, [req.kullanici.id], { baslik: '🔔 Deneme bildirimi', govde: 'Bildirimler bu cihazda çalışıyor.', url: '/#/', etiket: 'deneme' }, { hemen: true });
    if (!n) throw web.hata(400, 'Bildirim gönderilemedi. Bu cihazda bildirimleri yeniden açmayı deneyin.');
    return { gonderilen: n };
  });
};
