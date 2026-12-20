'use strict';
// Teklif çalışma (iç hesap): stoktan bağımsız ürün listesi, A / B / C fiyat sütunları.
// A elle girilir; B ve C, A'nın üzerine ayardaki aralıkta (varsayılan %3–15) rastgele oranla konur.
const { sayi, metin, r2 } = require('../lib/yardim');

const VARSAYILAN = { a: 'A Firma', b: 'B Firma', c: 'C Firma', min: 3, max: 15 };

module.exports = (r, { db, web, Y }) => {
  async function ayarOku() {
    const s = (await db.query("SELECT deger FROM ayarlar WHERE anahtar = 'teklif_calisma'")).rows[0];
    try { return { ...VARSAYILAN, ...JSON.parse(s?.deger || '{}') }; } catch { return { ...VARSAYILAN }; }
  }
  // A'nın üzerine rastgele: B ve C birbirinden en az 1 puan farklı oranla
  function karistir(a, ayar, digerOran = null) {
    if (a == null || Number(a) <= 0) return { fiyat: null, oran: null };
    const min = Number(ayar.min); const max = Math.max(min, Number(ayar.max));
    let oran;
    for (let i = 0; i < 8; i++) { oran = min + Math.random() * (max - min); if (digerOran == null || Math.abs(oran - digerOran) >= Math.min(1, (max - min) / 3)) break; }
    let f = Number(a) * (1 + oran / 100);
    f = f >= 1000 ? Math.round(f) : f >= 100 ? Math.round(f * 2) / 2 : r2(f); // fiyat doğal görünsün
    if (f <= Number(a)) f = r2(Number(a) + 0.01);
    return { fiyat: f, oran };
  }
  const oranOf = (a, x) => (a > 0 && x != null ? (x / a - 1) * 100 : null);
  function yeniFiyatlar(s, ayar, hepsi = false) {
    const a = s.a_fiyat == null ? null : Number(s.a_fiyat);
    const out = {};
    if (!s.b_elle || hepsi) { out.b_fiyat = karistir(a, ayar, oranOf(a, s.c_elle && !hepsi ? Number(s.c_fiyat) : null)).fiyat; out.b_elle = false; }
    const bSon = out.b_fiyat !== undefined ? out.b_fiyat : s.b_fiyat;
    if (!s.c_elle || hepsi) { out.c_fiyat = karistir(a, ayar, oranOf(a, bSon == null ? null : Number(bSon))).fiyat; out.c_elle = false; }
    return out;
  }

  r.get('/teklif-calisma', Y, async () => ({
    ayar: await ayarOku(),
    satirlar: (await db.query('SELECT * FROM teklif_calisma ORDER BY sira, id')).rows,
  }));

  r.put('/teklif-calisma/ayar', Y, async (req) => {
    const b = req.body || {}; const ayar = await ayarOku();
    for (const k of ['a', 'b', 'c']) if (b[k] !== undefined) ayar[k] = metin(b[k]) || VARSAYILAN[k];
    if (b.min !== undefined) ayar.min = sayi(b.min, 'En az oran');
    if (b.max !== undefined) ayar.max = sayi(b.max, 'En çok oran');
    if (!(ayar.min >= 0) || !(ayar.max >= ayar.min) || ayar.max > 500) throw web.hata(400, 'Oran aralığı geçersiz (0 ≤ en az ≤ en çok ≤ 500).');
    await db.query("INSERT INTO ayarlar (anahtar, deger) VALUES ('teklif_calisma', $1) ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger", [JSON.stringify(ayar)]);
    return ayar;
  });

  r.post('/teklif-calisma', Y, async (req) => {
    const b = req.body || {}; const ayar = await ayarOku();
    const ad = metin(b.ad); if (!ad) throw web.hata(400, 'Ürün adı boş olamaz.');
    const s = { a_fiyat: b.a_fiyat === '' || b.a_fiyat == null ? null : sayi(b.a_fiyat, 'Fiyat'), b_elle: false, c_elle: false };
    const f = yeniFiyatlar(s, ayar);
    return (await db.query(`INSERT INTO teklif_calisma (ad, birim, miktar, a_fiyat, b_fiyat, c_fiyat, aciklama, sira)
      VALUES ($1, $2, $3, $4, $5, $6, $7, (SELECT coalesce(max(sira), 0) + 1 FROM teklif_calisma)) RETURNING *`,
    [ad, metin(b.birim) || 'Adet', b.miktar ? sayi(b.miktar, 'Miktar') : 1, s.a_fiyat, f.b_fiyat, f.c_fiyat, metin(b.aciklama) || null])).rows[0];
  });

  r.put('/teklif-calisma/:id', Y, async (req) => {
    const b = req.body || {}; const ayar = await ayarOku();
    const s = (await db.query('SELECT * FROM teklif_calisma WHERE id = $1', [req.params.id])).rows[0];
    if (!s) throw web.hata(404, 'Satır bulunamadı.');
    if (b.ad !== undefined) { s.ad = metin(b.ad); if (!s.ad) throw web.hata(400, 'Ürün adı boş olamaz.'); }
    if (b.birim !== undefined) s.birim = metin(b.birim) || 'Adet';
    if (b.miktar !== undefined) { s.miktar = sayi(b.miktar, 'Miktar'); if (!(s.miktar > 0)) throw web.hata(400, 'Miktar sıfırdan büyük olmalı.'); }
    if (b.aciklama !== undefined) s.aciklama = metin(b.aciklama) || null;
    const bos = (x) => x === '' || x == null;
    // B / C elle: boş bırakılırsa yeniden otomatik olur
    for (const k of ['b', 'c']) if (b[`${k}_fiyat`] !== undefined) {
      if (bos(b[`${k}_fiyat`])) { s[`${k}_elle`] = false; } else { s[`${k}_fiyat`] = sayi(b[`${k}_fiyat`], 'Fiyat'); s[`${k}_elle`] = true; }
    }
    let yenile = false;
    if (b.a_fiyat !== undefined) { const y = bos(b.a_fiyat) ? null : sayi(b.a_fiyat, 'Fiyat'); yenile = String(y) !== String(s.a_fiyat == null ? null : Number(s.a_fiyat)); s.a_fiyat = y; }
    if (b.b_fiyat !== undefined && bos(b.b_fiyat)) yenile = true;
    if (b.c_fiyat !== undefined && bos(b.c_fiyat)) yenile = true;
    if (yenile) Object.assign(s, yeniFiyatlar(s, ayar));
    return (await db.query(`UPDATE teklif_calisma SET ad = $2, birim = $3, miktar = $4, a_fiyat = $5, b_fiyat = $6, c_fiyat = $7, b_elle = $8, c_elle = $9, aciklama = $10
      WHERE id = $1 RETURNING *`, [s.id, s.ad, s.birim, s.miktar, s.a_fiyat, s.b_fiyat, s.c_fiyat, s.b_elle, s.c_elle, s.aciklama])).rows[0];
  });

  // Yeniden karıştır: tek satır ya da hepsi. elleDahil=true ise elle girilenler de yeniden hesaplanır.
  r.post('/teklif-calisma/karistir', Y, async (req) => {
    const ayar = await ayarOku(); const id = Number(req.body?.id) || null; const hepsi = !!req.body?.elleDahil;
    const liste = (await db.query(`SELECT * FROM teklif_calisma ${id ? 'WHERE id = $1' : ''}`, id ? [id] : [])).rows;
    await db.islem(req.kullanici.id, async (q) => {
      for (const s of liste) {
        const f = { b_fiyat: s.b_fiyat, c_fiyat: s.c_fiyat, b_elle: s.b_elle, c_elle: s.c_elle, ...yeniFiyatlar(s, ayar, hepsi) };
        await q('UPDATE teklif_calisma SET b_fiyat = $2, c_fiyat = $3, b_elle = $4, c_elle = $5 WHERE id = $1', [s.id, f.b_fiyat, f.c_fiyat, f.b_elle, f.c_elle]);
      }
    });
    return { guncellenen: liste.length };
  });

  r.delete('/teklif-calisma/:id', Y, async (req) => {
    await db.query('DELETE FROM teklif_calisma WHERE id = $1', [req.params.id]);
    return { tamam: true };
  });
  r.post('/teklif-calisma/temizle', Y, async () => ({ silinen: (await db.query('DELETE FROM teklif_calisma')).rowCount }));
};
