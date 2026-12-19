'use strict';
// Teknik asistan (Gemini). Ayar: yönetici. Soru: tüm kullanıcılar.
const gm = require('../lib/gemini');
const { kurGetir } = require('../lib/kur');
const { sayi, metin, r2 } = require('../lib/yardim');
// Cihaz adı → arama anahtarı ("Samsung Xpress M2070" → "samsungxpressm2070")
const sikistir = (t) => String(t || '').toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');

module.exports = (r, { db, web, G, Y }) => {
  const cevir = (e) => { if (e instanceof gm.AsistanHata) throw web.hata(400, e.message, 'ASISTAN'); throw e; };
  r.get('/asistan/durum', G, async (req) => {
    const a = await gm.ayarlar(db);
    const yon = ['yonetici', 'muhasebe'].includes(req.kullanici.rol);
    return { hazir: a.tanimli,
      ...(yon ? { model: a.model, arama: a.arama, varsayilan_model: gm.VARSAYILAN_MODEL, ...gm.sayacBilgi() } : {}) };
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

  // ---- Sonuçtan tek dokunuşla ekleme ----
  // Ürünün satış fiyatı (dövizliyse güncel TCMB kuruyla TL karşılığı + döviz bilgisi)
  async function satirFiyati(u) {
    const d = u.satis_doviz && u.satis_doviz !== 'TRY' ? u.satis_doviz : null;
    if (!d || u.onerilen_satis == null) return { birim_fiyat: Number(u.onerilen_satis) || 0, doviz: null, doviz_fiyat: null, kur: null };
    const k = await kurGetir().catch(() => null); const kur = d === 'USD' ? k?.usd?.satis : d === 'EUR' ? k?.eur?.satis : null;
    if (!kur) return { birim_fiyat: 0, doviz: null, doviz_fiyat: null, kur: null };
    return { birim_fiyat: r2(Number(u.onerilen_satis) * kur), doviz: d, doviz_fiyat: Number(u.onerilen_satis), kur };
  }
  r.get('/asistan/hedefler', G, async (req) => {
    const yon_ = ['yonetici', 'muhasebe'].includes(req.kullanici.rol);
    const [fis, teklif, is] = await Promise.all([
      yon_ ? db.query(`SELECT f.id, f.fis_no, c.unvan, f.genel_toplam FROM satis_fisleri f JOIN cariler c ON c.id = f.cari_id
        WHERE f.durum = 'taslak' ORDER BY f.id DESC LIMIT 6`) : { rows: [] },
      yon_ ? db.query(`SELECT t.id, t.belge_no, t.tur, c.unvan FROM teklifler t JOIN cariler c ON c.id = t.cari_id
        WHERE t.durum = 'taslak' AND t.fis_id IS NULL ORDER BY t.id DESC LIMIT 6`) : { rows: [] },
      db.query(`SELECT i.id, i.baslik, c.unvan, i.durum FROM isler i LEFT JOIN cariler c ON c.id = i.cari_id
        WHERE i.durum IN ('planlandi', 'sahada') AND ($1::boolean OR i.ekip_id = $2) ORDER BY (i.durum = 'sahada') DESC, i.plan_baslangic LIMIT 8`,
      [yon_, req.kullanici.ekip_id || 0]),
    ]);
    return { fisler: fis.rows, teklifler: teklif.rows, isler: is.rows };
  });
  r.post('/asistan/fise-ekle', Y, async (req) => {
    const miktar = sayi(req.body?.miktar, 'Miktar') || 1;
    return db.islem(req.kullanici.id, async (q) => {
      const f = await q.bir('SELECT id, durum FROM satis_fisleri WHERE id = $1 FOR UPDATE', [req.body?.fis_id]);
      if (!f) throw web.hata(404, 'Fiş bulunamadı.');
      if (f.durum !== 'taslak') throw web.hata(400, 'Sadece taslak fişe eklenebilir.');
      const u = await q.bir('SELECT id, ad, birim, kdv_orani, onerilen_satis, satis_doviz FROM urunler WHERE id = $1', [req.body?.urun_id]);
      if (!u) throw web.hata(404, 'Ürün bulunamadı.');
      const p = await satirFiyati(u);
      await q(`INSERT INTO satis_fisi_satirlari (fis_id, sira, tip, urun_id, aciklama, miktar, birim, birim_fiyat, kdv_orani, birim_maliyet, stoktan_dus, doviz, doviz_fiyat, kur)
        VALUES ($1, (SELECT coalesce(max(sira), -1) + 1 FROM satis_fisi_satirlari WHERE fis_id = $1), 'urun', $2, $3, $4, $5, $6, $7, 0, true, $8, $9, $10)`,
      [f.id, u.id, u.ad, miktar, u.birim || 'Adet', p.birim_fiyat, u.kdv_orani ?? 20, p.doviz, p.doviz_fiyat, p.kur]);
      return { tamam: true, fis_id: f.id, fiyatsiz: !p.birim_fiyat };
    });
  });
  r.post('/asistan/teklife-ekle', Y, async (req) => {
    const miktar = sayi(req.body?.miktar, 'Miktar') || 1;
    return db.islem(req.kullanici.id, async (q) => {
      const t = await q.bir('SELECT id, durum, fis_id FROM teklifler WHERE id = $1 FOR UPDATE', [req.body?.teklif_id]);
      if (!t) throw web.hata(404, 'Teklif bulunamadı.');
      if (t.durum === 'iptal' || t.fis_id) throw web.hata(400, 'Bu teklife satır eklenemez.');
      const u = await q.bir('SELECT id, ad, birim, kdv_orani, onerilen_satis, satis_doviz FROM urunler WHERE id = $1', [req.body?.urun_id]);
      if (!u) throw web.hata(404, 'Ürün bulunamadı.');
      const p = await satirFiyati(u);
      await q(`INSERT INTO teklif_satirlari (teklif_id, sira, tip, urun_id, aciklama, miktar, birim, birim_fiyat, kdv_orani)
        VALUES ($1, (SELECT coalesce(max(sira), 0) + 1 FROM teklif_satirlari WHERE teklif_id = $1), 'urun', $2, $3, $4, $5, $6, $7)`,
      [t.id, u.id, u.ad, miktar, u.birim || 'Adet', p.birim_fiyat, u.kdv_orani ?? 20]);
      return { tamam: true, teklif_id: t.id, fiyatsiz: !p.birim_fiyat };
    });
  });

  // ---- Kendi uyumluluk listemiz ----
  r.get('/uyumluluk', G, async (req) => {
    const yon_ = ['yonetici', 'muhasebe'].includes(req.kullanici.rol);
    // Sorudaki rakam içeren parçalar (M2070, TN2405…) ve gönderilen cihaz adı
    const parca = [...String(req.query.q || '').split(/\s+/).filter((w) => /\d/.test(w)).map(sikistir), sikistir(req.query.cihaz)]
      .filter((x) => x.length >= 3).slice(0, 8);
    if (!parca.length) return [];
    return (await db.query(`SELECT y.id, y.cihaz, y.urun_id, u.ad, u.kod, u.stok_miktari, u.birim, ${yon_ ? 'u.onerilen_satis, u.satis_doviz' : 'NULL AS onerilen_satis, NULL AS satis_doviz'}
      FROM urun_uyumluluk y JOIN urunler u ON u.id = y.urun_id
      WHERE u.aktif AND EXISTS (SELECT 1 FROM unnest(string_to_array($1, ',')) t WHERE y.anahtar LIKE '%' || t || '%' OR t LIKE '%' || y.anahtar || '%')
      ORDER BY u.stok_miktari > 0 DESC, y.olusturma DESC LIMIT 20`, [parca.join(',')])).rows;
  });
  r.post('/uyumluluk', G, async (req) => {
    const cihaz = metin(req.body?.cihaz); const anahtar = sikistir(cihaz);
    if (!cihaz || anahtar.length < 3) throw web.hata(400, 'Cihaz adını yazın (ör. Samsung M2070).');
    const u = await db.query('SELECT id FROM urunler WHERE id = $1', [req.body?.urun_id]);
    if (!u.rows[0]) throw web.hata(404, 'Ürün bulunamadı.');
    await db.query(`INSERT INTO urun_uyumluluk (cihaz, anahtar, urun_id, kullanici_id) VALUES ($1, $2, $3, $4) ON CONFLICT (anahtar, urun_id) DO NOTHING`,
      [cihaz, anahtar, u.rows[0].id, req.kullanici.id]);
    return { tamam: true };
  });
  r.delete('/uyumluluk/:id', G, async (req) => {
    await db.query('DELETE FROM urun_uyumluluk WHERE id = $1', [Number(req.params.id) || 0]);
    return { tamam: true };
  });

  // Müşteri cihazları (teknisyen de görebilir; erişim bilgisi yok)
  r.get('/asistan/cihazlar', G, async (req) => (await db.query(`SELECT e.id, e.tur, e.marka, e.model, e.konum FROM envanter e
    WHERE e.cari_id = $1 AND e.durum <> 'kaldirildi' AND coalesce(e.marka, '') || coalesce(e.model, '') <> '' ORDER BY e.tur, e.marka, e.model LIMIT 200`,
  [Number(req.query.cari_id) || 0])).rows);
};

