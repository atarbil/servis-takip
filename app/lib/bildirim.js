'use strict';
// Telefon bildirimleri: havuza yeni iş, ekibe atanan iş, acil iş. Web Push ile (uygulama kapalıyken de gelir).
const wp = require('./webpush');
const { sifrele, coz } = require('./sifre');

let vapid = null;
async function vapidAl(db) {
  if (vapid) return vapid;
  const r = (await db.query("SELECT anahtar, deger FROM sistem_gizli WHERE anahtar IN ('vapid_acik', 'vapid_ozel')")).rows;
  const a = Object.fromEntries(r.map((x) => [x.anahtar, x.deger]));
  if (a.vapid_acik && a.vapid_ozel) vapid = { acik: a.vapid_acik, ozel: coz(a.vapid_ozel) };
  else {
    const y = wp.vapidUret();
    await db.query("INSERT INTO sistem_gizli (anahtar, deger) VALUES ('vapid_acik', $1), ('vapid_ozel', $2) ON CONFLICT (anahtar) DO NOTHING", [y.acik, sifrele(y.ozel)]);
    vapid = null; return vapidAl(db);
  }
  const f = (await db.query("SELECT deger FROM ayarlar WHERE anahtar = 'firma_eposta'")).rows[0];
  vapid.konu = `mailto:${f?.deger || 'info@atarbilisim.com'}`;
  return vapid;
}

// Belirli kullanıcılara (ya da kosul: SQL) gönderir; geçersiz abonelikleri siler
async function gonder(db, kullaniciIdler, yuk) {
  if (!kullaniciIdler.length) return 0;
  const v = await vapidAl(db);
  const aboneler = (await db.query('SELECT * FROM push_abonelik WHERE kullanici_id = ANY(string_to_array($1, \',\')::bigint[])', [kullaniciIdler.join(',')])).rows;
  let n = 0;
  await Promise.all(aboneler.map(async (a) => {
    try {
      const r = await wp.gonder(a, yuk, v);
      if (r.gecersiz) await db.query('DELETE FROM push_abonelik WHERE id = $1', [a.id]);
      else if (r.durum >= 200 && r.durum < 300) { n++; await db.query('UPDATE push_abonelik SET son_basari = now(), son_hata = NULL WHERE id = $1', [a.id]); }
      else await db.query('UPDATE push_abonelik SET son_hata = $2 WHERE id = $1', [a.id, `${r.durum} ${r.metin}`.slice(0, 300)]);
    } catch (e) { await db.query('UPDATE push_abonelik SET son_hata = $2 WHERE id = $1', [a.id, String(e.message).slice(0, 300)]).catch(() => {}); }
  }));
  return n;
}

const kisalt = (s, n = 110) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

// İş eklendi / planlandı: işlem kaydedildikten sonra çağrılır (kısa gecikmeyle, işlem bitince okunur)
function isOlayi(db, isId, ekleyenId, { olay = 'yeni' } = {}) {
  if (process.env.BILDIRIM_KAPALI === '1') return;
  setTimeout(async () => {
    try {
      const is = (await db.query(`SELECT i.id, i.baslik, i.aciklama, i.ham_mesaj, i.durum, i.ekip_id, i.oncelik, c.unvan
        FROM isler i LEFT JOIN cariler c ON c.id = i.cari_id WHERE i.id = $1`, [isId])).rows[0];
      if (!is || ['tamamlandi', 'fis_kesildi', 'iptal'].includes(is.durum)) return;
      const acil = Number(is.oncelik) === 1;
      const ne = kisalt(is.aciklama || is.ham_mesaj || is.baslik);
      let kime; let baslik;
      if (is.durum === 'havuz') {
        kime = (await db.query('SELECT id FROM kullanicilar WHERE aktif AND id <> coalesce($1, 0)', [ekleyenId || null])).rows.map((x) => x.id);
        baslik = acil ? '🔴 ACİL iş havuzda' : '🆕 Havuza yeni iş';
      } else if (is.ekip_id) {
        kime = (await db.query('SELECT id FROM kullanicilar WHERE aktif AND ekip_id = $1 AND id <> coalesce($2, 0)', [is.ekip_id, ekleyenId || null])).rows.map((x) => x.id);
        baslik = acil ? '🔴 Size ACİL iş atandı' : '📋 Size iş atandı';
      } else return;
      await gonder(db, kime, { baslik: `${baslik}${is.unvan ? ` — ${is.unvan}` : ''}`, govde: ne, url: `/#/is/${is.id}`, etiket: `is-${is.id}-${olay}`, acil });
    } catch (e) { console.error('[bildirim]', e.message); }
  }, 1200).unref?.();
}

module.exports = { vapidAl, gonder, isOlayi };
