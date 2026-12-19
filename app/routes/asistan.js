'use strict';
// Teknik asistan (Gemini). Ayar: yönetici. Soru: tüm kullanıcılar.
const gm = require('../lib/gemini');
const gq = require('../lib/groq');

module.exports = (r, { db, web, G, Y }) => {
  const cevir = (e) => { if (e instanceof gm.AsistanHata) throw web.hata(400, e.message, 'ASISTAN'); throw e; };
  r.get('/asistan/durum', G, async (req) => {
    const a = await gm.ayarlar(db); const q = await gq.ayarlar(db);
    const yon = ['yonetici', 'muhasebe'].includes(req.kullanici.rol);
    return { hazir: a.tanimli, hizli_hazir: q.tanimli,
      ...(yon ? { model: a.model, arama: a.arama, varsayilan_model: gm.VARSAYILAN_MODEL, ...gm.sayacBilgi(), groq_model: q.model, groq_varsayilan: gq.VARSAYILAN_MODEL } : {}) };
  });
  r.post('/asistan/ayar', Y, async (req) => {
    const b = req.body || {};
    if (b.sil) { await gm.ayarKaydet(db, { sil: true }); return { tamam: true }; }
    const a = await gm.ayarlar(db);
    if (!a.tanimli && !b.anahtar) throw web.hata(400, 'API anahtarını girin.');
    // Kopyalarken araya giren boşluk / satır sonu / tırnak temizlenir; biçim katı denetlenmez
    // (Google anahtar biçimini değiştirebiliyor), geçerliliğini "Bağlantıyı dene" gösterir
    const anahtar = b.anahtar ? String(b.anahtar).replace(/[\s"'`“”‘’]/g, '') : '';
    if (b.anahtar && !/^[\x21-\x7e]{10,300}$/.test(anahtar)) throw web.hata(400, 'Anahtar okunamadı: yalnız anahtarın kendisini kopyalayıp yapıştırın (Türkçe harf / açıklama olmadan).');
    await gm.ayarKaydet(db, { anahtar, model: b.model });
    return { tamam: true };
  });
  // Groq (hızlı, aramasız) ayarı ve sorusu
  r.post('/asistan/groq-ayar', Y, async (req) => {
    const b = req.body || {};
    if (b.sil) { await gq.ayarKaydet(db, { sil: true }); return { tamam: true }; }
    const anahtar = b.anahtar ? String(b.anahtar).replace(/[\s"'`“”‘’]/g, '') : '';
    const a = await gq.ayarlar(db);
    if (!a.tanimli && !anahtar) throw web.hata(400, 'Groq API anahtarını girin.');
    if (b.anahtar && !/^[\x21-\x7e]{10,300}$/.test(anahtar)) throw web.hata(400, 'Anahtar okunamadı: yalnız anahtarın kendisini kopyalayıp yapıştırın.');
    await gq.ayarKaydet(db, { anahtar, model: b.model });
    return { tamam: true };
  });
  r.post('/asistan/sor-hizli', G, async (req) => {
    const soru = String(req.body?.soru || '').trim().slice(0, 500);
    if (soru.length < 3) throw web.hata(400, 'Soruyu yazın.');
    try { return await gq.sor(db, soru); } catch (e) { return cevir(e); }
  });
  r.post('/asistan/sor', G, async (req) => {
    let soru = String(req.body?.soru || '').trim().slice(0, 500);
    // İsteğe bağlı fotoğraf (cihaz etiketi vb.): { mime, veri(base64) }, en çok ~6 MB
    const rs = req.body?.resim;
    let resim = null;
    if (rs) {
      const mime = String(rs.mime || ''); const veri = String(rs.veri || '').replace(/^data:[^,]+,/, '');
      if (!/^image\/(jpeg|png|webp|heic|heif)$/.test(mime)) throw web.hata(400, 'Fotoğraf biçimi desteklenmiyor (JPEG / PNG / WEBP).');
      if (!/^[A-Za-z0-9+/=]+$/.test(veri) || veri.length > 8 * 1024 * 1024) throw web.hata(400, 'Fotoğraf okunamadı ya da çok büyük.');
      resim = { mime, veri };
      if (!soru) soru = 'Fotoğraftaki cihazın marka ve modeli nedir? Uyumlu sarf malzemesi / yedek parçaları öner.';
    }
    if (soru.length < 3) throw web.hata(400, 'Soruyu yazın.');
    try { return await gm.sor(db, soru, resim); } catch (e) { return cevir(e); }
  });
};
