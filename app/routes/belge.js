'use strict';
// Belge önizleme özeti: listelerdeki 👁 simgesi (üzerine gelince küçük önizleme). Kâr / maliyet bilgisi içermez.
module.exports = (r, { db, web, Y }) => {
  const sayi = (x) => (x === null || x === undefined ? null : Number(x));
  r.get('/belge-onizle/:tur/:id', Y, async (req) => {
    const { tur } = req.params; const id = String(req.params.id);
    const tek = async (sql, p) => (await db.query(sql, p)).rows[0];
    const coklu = async (sql, p) => (await db.query(sql, p)).rows;
    let b; let kalemler = [];
    if (tur === 'fis' || tur === 'fisno') {
      b = await tek(`SELECT f.id, 'Satış fişi' AS tur_ad, f.fis_no AS no, f.tarih, f.durum::text AS durum, c.unvan, f.ara_toplam AS ara, f.kdv_toplam AS kdv, f.genel_toplam AS genel, 'TRY' AS doviz, f.aciklama
        FROM satis_fisleri f JOIN cariler c ON c.id = f.cari_id WHERE ${tur === 'fis' ? 'f.id = $1::bigint' : 'f.fis_no = $1'}`, [id]);
      if (b) kalemler = await coklu(`SELECT aciklama AS ad, miktar, birim, birim_fiyat, round(miktar * birim_fiyat * (1 - iskonto_orani / 100), 2) AS tutar
        FROM satis_fisi_satirlari WHERE fis_id = $1 ORDER BY sira, id`, [b.id]);
      if (b) b.git = `fis/${b.id}`;
    } else if (tur === 'alis') {
      b = await tek(`SELECT a.id, 'Alış faturası' AS tur_ad, a.belge_no AS no, a.tarih, a.durum::text AS durum, c.unvan, a.ara_toplam AS ara, a.kdv_toplam AS kdv, a.genel_toplam AS genel, 'TRY' AS doviz, a.aciklama
        FROM alis_faturalari a JOIN cariler c ON c.id = a.cari_id WHERE a.id = $1::bigint`, [id]);
      if (b) kalemler = await coklu(`SELECT coalesce(u.ad, s.aciklama) AS ad, s.miktar, coalesce(u.birim, '') AS birim, s.birim_fiyat, round(s.miktar * s.birim_fiyat, 2) AS tutar
        FROM alis_faturasi_satirlari s LEFT JOIN urunler u ON u.id = s.urun_id WHERE s.fatura_id = $1 ORDER BY s.id`, [b.id]);
      if (b) b.git = `alis/${b.id}`;
    } else if (tur === 'teklif') {
      b = await tek(`SELECT t.id, CASE WHEN t.tur::text = 'proforma' THEN 'Proforma' ELSE 'Teklif' END AS tur_ad, t.belge_no AS no, t.tarih, t.durum::text AS durum, c.unvan,
          t.ara_toplam AS ara, t.kdv_toplam AS kdv, t.genel_toplam AS genel, coalesce(t.doviz, 'TRY') AS doviz, t.aciklama
        FROM teklifler t JOIN cariler c ON c.id = t.cari_id WHERE t.id = $1::bigint`, [id]);
      if (b) kalemler = await coklu(`SELECT aciklama AS ad, miktar, birim, birim_fiyat, round(miktar * birim_fiyat * (1 - iskonto_orani / 100), 2) AS tutar
        FROM teklif_satirlari WHERE teklif_id = $1 ORDER BY sira, id`, [b.id]);
      if (b) b.git = `teklif/${b.id}`;
    } else if (tur === 'resmi') {
      b = await tek(`SELECT r.id, CASE WHEN r.yon = 'satis' THEN 'Satış faturası' ELSE 'Alış faturası (resmi)' END AS tur_ad, r.belge_no AS no, r.tarih, coalesce(r.gider_turu, '') AS durum,
          coalesce(c.unvan, r.karsi_unvan) AS unvan, r.matrah AS ara, r.kdv, r.toplam AS genel, coalesce(r.doviz, 'TRY') AS doviz, r.aciklama, r.kalemler
        FROM resmi_faturalar r LEFT JOIN cariler c ON c.id = r.cari_id WHERE r.id = $1::bigint`, [id]);
      if (b) { kalemler = (b.kalemler || []).map((k) => ({ ad: k.ad, miktar: k.miktar, birim: k.birim, birim_fiyat: k.birim_fiyat, tutar: k.tutar })); delete b.kalemler; b.git = null; }
    } else throw web.hata(400, 'Belge türü hatalı.');
    if (!b) throw web.hata(404, 'Belge bulunamadı.');
    return { ...b, ara: sayi(b.ara), kdv: sayi(b.kdv), genel: sayi(b.genel),
      kalemler: kalemler.map((k) => ({ ad: k.ad, miktar: sayi(k.miktar), birim: k.birim || '', birim_fiyat: sayi(k.birim_fiyat), tutar: sayi(k.tutar) })) };
  });
};
