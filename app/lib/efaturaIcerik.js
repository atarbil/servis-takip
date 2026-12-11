'use strict';
// e-Fatura içerik dizini: okunan her faturanın kalemleri saklanır; Faturalar ekranında "içerikte ara" bunu kullanır.
const kalemOzet = (f) => (f.satirlar || []).map((s) => ({ ad: s.ad, miktar: s.miktar, birim: s.birim, tutar: s.tutar,
  kod: [s.satici_kodu, s.uretici_kodu, s.alici_kodu, s.model].filter(Boolean).join(' ') }));

async function icerikKaydet(db, ettn, yon, f) {
  const e = String(ettn || f?.ettn || '').trim().toLowerCase();
  if (!e || !f) return;
  const kalemler = kalemOzet(f);
  const ham = [...kalemler.map((k) => `${k.ad} ${k.kod}`), ...(f.notlar || [])].join(' \n ');
  await db.query(`INSERT INTO efatura_icerik (ettn, yon, metin, kalemler) VALUES ($1, $2, arama_metni($3), $4)
    ON CONFLICT (ettn) DO UPDATE SET metin = excluded.metin, kalemler = excluded.kalemler, yon = excluded.yon`, [e, yon, ham, JSON.stringify(kalemler)]).catch(() => {});
}

// Programda olup dizinde olmayan faturalar (dosyadan yüklenenler): kayıtlı kalemlerinden doldur
async function yereldenDoldur(db, ettnler) {
  if (!ettnler.length) return;
  const l = ettnler.join(',');
  await db.query(`INSERT INTO efatura_icerik (ettn, yon, metin, kalemler)
      SELECT lower(r.ettn), CASE WHEN r.yon = 'alis' THEN 'gelen' ELSE 'giden' END,
             arama_metni(coalesce((SELECT string_agg(coalesce(k ->> 'ad', '') || ' ' || coalesce(k ->> 'kod', ''), ' \n ') FROM jsonb_array_elements(r.kalemler) k), '')), r.kalemler
      FROM resmi_faturalar r WHERE lower(r.ettn) = ANY(string_to_array($1, ',')) AND jsonb_array_length(r.kalemler) > 0
    ON CONFLICT (ettn) DO NOTHING`, [l]);
  await db.query(`INSERT INTO efatura_icerik (ettn, yon, metin, kalemler)
      SELECT lower(a.ettn), 'gelen', arama_metni(string_agg(coalesce(u.ad, s.aciklama, '') || ' ' || coalesce(u.kod, ''), ' \n ')),
             jsonb_agg(jsonb_build_object('ad', coalesce(u.ad, s.aciklama), 'miktar', s.miktar, 'tutar', round(s.miktar * s.birim_fiyat, 2)))
      FROM alis_faturalari a JOIN alis_faturasi_satirlari s ON s.fatura_id = a.id LEFT JOIN urunler u ON u.id = s.urun_id
      WHERE lower(a.ettn) = ANY(string_to_array($1, ',')) GROUP BY a.ettn
    ON CONFLICT (ettn) DO NOTHING`, [l]);
}

module.exports = { icerikKaydet, yereldenDoldur };
