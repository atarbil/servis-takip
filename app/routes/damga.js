'use strict';
// Damga vergisi ekranı: giden (satış) resmi faturaların tahsilat durumu.
// Bekleyen / tahsil edildi (hesaba gelen tutarla eşleştirildi) / tahsil edilmeyecek (açığa kesilen).
// İşaret fatura_odeme tablosunda tutulur (Faturalar ekranındaki ✓ ile aynı işaret). Cari bakiyesine ve KDV'ye dokunmaz.
module.exports = (r, { db, web, Y }) => {
  const ANAHTAR = "coalesce(lower(r.ettn), 'rf-' || r.id)";

  r.get('/damga/faturalar', Y, async (req) => {
    const tarihMi = (x) => /^\d{4}-\d{2}-\d{2}$/.test(x || '');
    const bas = tarihMi(req.query.bas) ? req.query.bas : null;
    const satirlar = (await db.query(`SELECT r.id, ${ANAHTAR} AS anahtar, to_char(r.tarih, 'YYYY-MM-DD') AS tarih, r.belge_no, r.karsi_unvan AS unvan, r.karsi_vkn AS vkn,
        r.cari_id, r.matrah, r.kdv, r.tevkifat, r.toplam, coalesce(o.durum, 'bekliyor') AS durum,
        to_char(o.odeme_tarihi, 'YYYY-MM-DD') AS odeme_tarihi, o.tutar AS gelen, o.aciklama
      FROM resmi_faturalar r LEFT JOIN fatura_odeme o ON o.ettn = ${ANAHTAR}
      WHERE r.yon = 'satis' AND r.kdv_haric IS NULL AND coalesce(r.tip, '') <> 'IADE'
        AND (o.ettn IS NULL OR $1::date IS NULL OR r.tarih >= $1::date OR o.odeme_tarihi >= $1::date)
      ORDER BY r.tarih DESC, r.id DESC`, [bas])).rows;
    for (const x of satirlar) for (const k of ['matrah', 'kdv', 'tevkifat', 'toplam', 'gelen']) x[k] = x[k] === null ? null : Number(x[k]);
    return { satirlar };
  });

  // {kalemler: [{anahtar, tutar?}], durum: 'odendi' | 'tahsil_yok' | 'bekliyor', tarih?, aciklama?}
  r.put('/damga/durum', Y, async (req) => {
    const b = req.body || {};
    const durum = ['odendi', 'tahsil_yok', 'bekliyor'].includes(b.durum) ? b.durum : null;
    if (!durum) throw web.hata(400, 'Geçersiz durum.');
    const kalemler = (Array.isArray(b.kalemler) ? b.kalemler : []).slice(0, 50)
      .map((k) => ({ anahtar: String(k?.anahtar || '').trim().toLowerCase(), tutar: Number.isFinite(Number(k?.tutar)) && k?.tutar !== null && k?.tutar !== '' ? Number(k.tutar) : null }))
      .filter((k) => /^([0-9a-f-]{32,36}|rf-\d+)$/.test(k.anahtar));
    if (!kalemler.length) throw web.hata(400, 'Fatura seçilmedi.');
    const tarih = /^\d{4}-\d{2}-\d{2}$/.test(b.tarih || '') ? b.tarih : null;
    const aciklama = b.aciklama ? String(b.aciklama).slice(0, 300) : null;
    await db.islem(req.kullanici.id, async (q) => {
      for (const k of kalemler) {
        // Yalnız giden resmi faturalar
        const var_ = await q.bir(`SELECT 1 AS v FROM resmi_faturalar r WHERE r.yon = 'satis' AND ${ANAHTAR} = $1`, [k.anahtar]);
        if (!var_) throw web.hata(404, 'Fatura bulunamadı.');
        if (durum === 'bekliyor') { await q('DELETE FROM fatura_odeme WHERE ettn = $1', [k.anahtar]); continue; }
        await q(`INSERT INTO fatura_odeme (ettn, yon, durum, odeme_tarihi, tutar, aciklama, kullanici_id)
            VALUES ($1, 'giden', $2, coalesce($3::date, current_date), $4, $5, $6)
          ON CONFLICT (ettn) DO UPDATE SET durum = excluded.durum, odeme_tarihi = excluded.odeme_tarihi, tutar = excluded.tutar,
            aciklama = excluded.aciklama, kullanici_id = excluded.kullanici_id`,
        [k.anahtar, durum, tarih, durum === 'odendi' ? k.tutar : null, aciklama, req.kullanici.id]);
      }
    });
    return { ok: true };
  });
};
