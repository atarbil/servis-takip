'use strict';
// Teknik asistan (Gemini). Ayar: yönetici. Soru: tüm kullanıcılar.
const gm = require('../lib/gemini');

module.exports = (r, { db, web, G, Y }) => {
  const cevir = (e) => { if (e instanceof gm.AsistanHata) throw web.hata(400, e.message, 'ASISTAN'); throw e; };
  r.get('/asistan/durum', G, async (req) => {
    const a = await gm.ayarlar(db);
    const yon = ['yonetici', 'muhasebe'].includes(req.kullanici.rol);
    return { hazir: a.tanimli, ...(yon ? { model: a.model, arama: a.arama, varsayilan_model: gm.VARSAYILAN_MODEL, ...gm.sayacBilgi() } : {}) };
  });
  r.post('/asistan/ayar', Y, async (req) => {
    const b = req.body || {};
    if (b.sil) { await gm.ayarKaydet(db, { sil: true }); return { tamam: true }; }
    const a = await gm.ayarlar(db);
    if (!a.tanimli && !b.anahtar) throw web.hata(400, 'API anahtarını girin.');
    if (b.anahtar && !/^[A-Za-z0-9_\-]{20,120}$/.test(String(b.anahtar).trim())) throw web.hata(400, 'Anahtar biçimi hatalı (AI Studio → Get API key ekranındaki anahtarı kopyalayın).');
    await gm.ayarKaydet(db, { anahtar: b.anahtar, model: b.model });
    return { tamam: true };
  });
  r.post('/asistan/sor', G, async (req) => {
    const soru = String(req.body?.soru || '').trim().slice(0, 500);
    if (soru.length < 3) throw web.hata(400, 'Soruyu yazın.');
    try { return await gm.sor(db, soru); } catch (e) { return cevir(e); }
  });
};
