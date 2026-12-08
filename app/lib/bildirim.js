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

// ---------- Bildirim saatleri (Ayarlar: bildirim_saat_bas / bildirim_saat_bit, varsayılan 08:30–18:00, İstanbul saati) ----------
// Bu aralığın dışında oluşan bildirimler kuyrukta bekler; aralık başlayınca (sabah 08:30) gönderilir.
const SAAT = /^([01]?\d|2[0-3])[:.]([0-5]\d)$/;
const dakika = (s, v) => { const m = SAAT.exec(String(s || '').trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : v; };
function istanbulDakika(t = new Date()) {
  const p = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(t);
  return Number(p.find((x) => x.type === 'hour').value) * 60 + Number(p.find((x) => x.type === 'minute').value);
}
async function saatAraligi(db) {
  const r = Object.fromEntries((await db.query("SELECT anahtar, deger FROM ayarlar WHERE anahtar IN ('bildirim_saat_bas', 'bildirim_saat_bit')")).rows.map((x) => [x.anahtar, x.deger]));
  return { bas: dakika(r.bildirim_saat_bas, 8 * 60 + 30), bit: dakika(r.bildirim_saat_bit, 18 * 60) };
}
async function mesaideMi(db, t = new Date()) {
  const { bas, bit } = await saatAraligi(db);
  const d = istanbulDakika(t);
  return bas <= bit ? d >= bas && d <= bit : d >= bas || d <= bit;
}

// Mesai içindeyse hemen gönderir, değilse kuyruğa alır. secenek.hemen: saat kısıtına bakmadan gönder (deneme bildirimi)
async function gonder(db, kullaniciIdler, yuk, secenek = {}) {
  if (!kullaniciIdler.length) return 0;
  if (!secenek.hemen && !(await mesaideMi(db))) {
    const isId = /^is-(\d+)-/.exec(yuk.etiket || '')?.[1] || null;
    for (const k of kullaniciIdler) await db.query('INSERT INTO bildirim_kuyruk (kullanici_id, yuk, is_id) VALUES ($1, $2, $3)', [k, JSON.stringify(yuk), isId]);
    return 0;
  }
  return hemenGonder(db, kullaniciIdler, yuk);
}

// Kuyruktakiler: mesai başlayınca. Sabaha kadar biten / iptal edilen işlerin bildirimi gönderilmez.
// Bir kişiye 3'ten fazla birikmişse tek özet bildirim gider.
async function kuyruguGonder(db) {
  const bekleyen = (await db.query(`SELECT k.id, k.kullanici_id, k.yuk FROM bildirim_kuyruk k
      LEFT JOIN isler i ON i.id = k.is_id
      WHERE k.is_id IS NULL OR (i.id IS NOT NULL AND i.silindi IS NULL AND i.durum NOT IN ('tamamlandi', 'fis_kesildi', 'iptal'))
      ORDER BY k.id`)).rows;
  const enSon = (await db.query('SELECT max(id) AS m FROM bildirim_kuyruk')).rows[0]?.m;
  if (!enSon) return 0;
  const kisi = new Map();
  for (const b of bekleyen) { const y = typeof b.yuk === 'string' ? JSON.parse(b.yuk) : b.yuk; if (!kisi.has(b.kullanici_id)) kisi.set(b.kullanici_id, []); kisi.get(b.kullanici_id).push(y); }
  let n = 0;
  for (const [k, l] of kisi) {
    // Aynı iş için birden fazla bildirim (eklendi + planlandı) varsa sonuncusu yeter
    const tekil = [...new Map(l.map((y) => [y.etiket || Math.random(), y])).values()];
    if (tekil.length <= 3) { for (const y of tekil) n += await hemenGonder(db, [k], y); continue; }
    const acil = tekil.some((y) => y.acil);
    n += await hemenGonder(db, [k], {
      baslik: `${acil ? '🔴 ' : '🌅 '}Mesai dışında ${tekil.length} bildirim birikti`,
      govde: tekil.slice(0, 4).map((y) => String(y.baslik || '').replace(/^\S+\s/, '')).join(' · '),
      url: '/#/is-takip?b=havuz', etiket: 'sabah-ozet', acil,
    });
  }
  await db.query('DELETE FROM bildirim_kuyruk WHERE id <= $1', [enSon]);
  return n;
}
function kuyrukZamanlayici(db, log = () => {}) {
  const dongu = async () => {
    try { if (await mesaideMi(db)) { const n = await kuyruguGonder(db); if (n) log(`[bildirim] mesai başı: ${n} bekleyen bildirim gönderildi`); } } catch (e) { log(`[bildirim] kuyruk: ${e.message}`); }
  };
  setTimeout(dongu, 20 * 1000).unref?.();
  setInterval(dongu, 60 * 1000).unref?.();
}

// Belirli kullanıcılara hemen gönderir; geçersiz abonelikleri siler
async function hemenGonder(db, kullaniciIdler, yuk) {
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

module.exports = { vapidAl, gonder, hemenGonder, isOlayi, mesaideMi, saatAraligi, kuyruguGonder, kuyrukZamanlayici, istanbulDakika };
