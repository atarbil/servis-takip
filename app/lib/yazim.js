'use strict';
// Sunucu tarafı standart yazım: ortak kurallar public/js/yazim.js'de (tarayıcı da aynı dosyayı kullanır)
const y = require('../public/js/yazim.js');

// Ayarlar → Yazım'daki ek kısaltmalar (kısa süreli önbellek; ayar kaydedilince sıfırlanır)
let onbellek = null; let zaman = 0;
async function harita(db) {
  if (onbellek && Date.now() - zaman < 60000) return onbellek;
  let ek = '';
  try { ek = (await db.query("SELECT deger FROM ayarlar WHERE anahtar = 'yazim_kisaltmalar'")).rows[0]?.deger || ''; } catch { /* */ }
  onbellek = y.kisaltmaHaritasi(ek); zaman = Date.now();
  return onbellek;
}
const sifirla = () => { onbellek = null; };
const bos = (s) => s == null || String(s).trim() === '';

// db: sorgu yapabilen nesne (db ya da işlem içindeki q). Boş değer olduğu gibi döner.
async function urunAdi(db, s) { return bos(s) ? s : y.urunAdi(s, await harita(db)); }
async function cariUnvan(db, s) { return bos(s) ? s : y.cariUnvan(s, await harita(db)); }
const birim = (s) => (bos(s) ? s : y.birim(s));

// Güncellemeyle bir kez: mevcut ürün kartları (ad, marka, birim) ve cari ünvanları standart yazıma çevrilir.
// Geçmiş belge satırlarına dokunulmaz. Güncelleme öncesi yedek, güncelleme akışında zaten alınır.
async function mevcutDuzelt(db) {
  const ANAHTAR = 'yazim_duzeltme_1';
  if ((await db.query('SELECT 1 FROM ayarlar WHERE anahtar = $1', [ANAHTAR])).rows.length) return null;
  const h = await harita(db);
  const sayac = { urun: 0, cari: 0 };
  await db.islem(null, async (q) => {
    for (const u of (await q('SELECT id, ad, marka, birim FROM urunler')).rows) {
      const ad = bos(u.ad) ? u.ad : y.urunAdi(u.ad, h);
      const marka = bos(u.marka) ? u.marka : y.urunAdi(u.marka, h);
      const br = bos(u.birim) ? 'Adet' : y.birim(u.birim);
      if (ad !== u.ad || marka !== u.marka || br !== u.birim) {
        await q('UPDATE urunler SET ad = $2, marka = $3, birim = $4 WHERE id = $1', [u.id, ad, marka, br]); sayac.urun++;
      }
    }
    for (const c of (await q('SELECT id, unvan FROM cariler')).rows) {
      const un = bos(c.unvan) ? c.unvan : y.cariUnvan(c.unvan, h);
      if (un !== c.unvan) { await q('UPDATE cariler SET unvan = $2 WHERE id = $1', [c.id, un]); sayac.cari++; }
    }
    await q('INSERT INTO ayarlar (anahtar, deger) VALUES ($1, $2) ON CONFLICT (anahtar) DO NOTHING', [ANAHTAR, new Date().toISOString()]);
  });
  return sayac;
}

module.exports = { urunAdi, cariUnvan, birim, sifirla, harita, mevcutDuzelt };
