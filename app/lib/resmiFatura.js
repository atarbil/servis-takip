'use strict';
// Resmi fatura kaydı (yalnız KDV durumunda kullanılır): yükleme ekranı ve Mysoft otomatik aktarımı ortak kullanır.
const { r2, cariBilgiTamamla } = require('./efaturaEslestir');
const vknSade = (v) => String(v || '').replace(/\D/g, '');

// Faturanın TL tutarları ve oran bazında KDV dökümü
function tutarlar(f) {
  const kur = f.doviz === 'TRY' ? 1 : Number(f.kur) || 0;
  const dokum = (f.kdvDokum?.length ? f.kdvDokum
    : [...f.satirlar.reduce((m, s) => { const y = m.get(s.kdv_orani) || { oran: s.kdv_orani, matrah: 0, kdv: 0 }; y.matrah += s.tutar; y.kdv += s.tutar * s.kdv_orani / 100; return m.set(s.kdv_orani, y); }, new Map()).values()])
    .map((o) => ({ oran: o.oran, matrah: r2(o.matrah * kur), kdv: r2(o.kdv * kur) }));
  const matrah = r2(dokum.reduce((t, o) => t + o.matrah, 0));
  const kdv = r2(dokum.reduce((t, o) => t + o.kdv, 0));
  return { kur, dokum, matrah, kdv, tevkifat: r2((f.tevkifat || 0) * kur), toplam: r2(matrah + kdv) };
}
const kalemOzet = (f) => f.satirlar.map((s) => ({ ad: s.ad, miktar: s.miktar, birim: s.birim, birim_fiyat: s.birim_fiyat, iskonto_orani: s.iskonto_orani, kdv_orani: s.kdv_orani, tutar: s.tutar }));

async function cariBul(q, vkn, unvan) {
  let c = null;
  if (vkn) c = await q.bir(`SELECT id, unvan FROM cariler WHERE regexp_replace(coalesce(vergi_no, ''), '\\D', '', 'g') = $1 ORDER BY aktif DESC, id LIMIT 1`, [vkn]);
  if (!c && unvan) c = await q.bir('SELECT id, unvan FROM cariler WHERE lower(unvan) = lower($1) ORDER BY aktif DESC, id LIMIT 1', [unvan]);
  return c;
}

async function resmiEkle(q, { yon, kaynak = 'xml', f, kullanici, gider_turu = null, aciklama = null, cari_id }) {
  const t = tutarlar(f);
  const karsi = (yon === 'satis' ? f.alici : f.tedarikci) || {};
  const vkn = vknSade(karsi.vkn || karsi.tckn);
  // Satışta vergi no / ünvan, alışta (gider) yalnız vergi no ile programdaki cariye bağlanır (bakiye oluşmaz)
  const cari = cari_id !== undefined ? (cari_id ? { id: cari_id } : null) : await cariBul(q, vkn, yon === 'satis' ? karsi.unvan : null);
  const x = await q.bir(`INSERT INTO resmi_faturalar (yon, kaynak, ettn, belge_no, tarih, tip, profil, karsi_unvan, karsi_vkn, karsi_vergi_dairesi,
      karsi_adres, karsi_il, karsi_ilce, karsi_telefon, karsi_eposta, cari_id, doviz, kur, matrah, kdv, tevkifat, toplam, kdv_dokum, kalemler,
      gider_turu, aciklama, olusturan_id)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23::jsonb,$24::jsonb,$25,$26,$27) RETURNING id`,
  [yon, kaynak, f.ettn || null, f.no || null, f.tarih, f.tip || null, f.profil || null, karsi.unvan || '—', vkn || null, karsi.vergi_dairesi || null,
    karsi.adres || null, karsi.il || null, karsi.ilce || null, karsi.telefon || null, karsi.eposta || null, cari?.id || null,
    f.doviz || 'TRY', f.doviz === 'TRY' ? null : t.kur, t.matrah, t.kdv, t.tevkifat, t.toplam, JSON.stringify(t.dokum), JSON.stringify(kalemOzet(f)),
    gider_turu, aciklama, kullanici]);
  if (cari?.id) await cariBilgiTamamla(q, cari.id, { ...karsi, vergi_no: vkn });
  return { id: x.id, cari };
}


module.exports = { tutarlar, kalemOzet, cariBul, resmiEkle, vknSade };
