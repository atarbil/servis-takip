'use strict';
const yazim = require('../lib/yazim');
const { zorunlu, metin, sayi, tarih, doviz } = require('../lib/yardim');

// Satırın döviz kaynağı (bilgi amaçlı; fiş her zaman TL)
function dovizSatir(s) {
  const d = doviz(s.doviz, null);
  if (!d || d === 'TRY') return [null, null, null];
  return [d, sayi(s.doviz_fiyat, 'Döviz fiyatı'), sayi(s.kur, 'Kur')];
}

const STOKSUZ = ['iscilik', 'egitim', 'hizmet'];

module.exports = (r, { db, web, Y }) => {
  r.get('/fisler', Y, async (req) => {
    const p = []; const k = [];
    const ekle = (sql, v) => { p.push(v); k.push(sql.replaceAll('?', '$' + p.length)); };
    const FIYATSIZ = "(SELECT count(*) FROM satis_fisi_satirlari s WHERE s.fis_id = f.id AND coalesce(s.birim_fiyat, 0) <= 0)";
    // "Fiyat bekleyen": fiyatı girilmemiş satırı olan taslaklar (tarih süzgeci uygulanmaz, hepsi görünsün)
    const fiyatBekleyen = req.query.durum === 'fiyat_bekleyen';
    if (fiyatBekleyen) k.push(`f.durum = 'taslak' AND ${FIYATSIZ} > 0`);
    else if (req.query.durum) ekle('f.durum = ?::belge_durum', req.query.durum);
    if (req.query.cari_id) ekle('f.cari_id = ?', req.query.cari_id);
    if (req.query.bas && !fiyatBekleyen) ekle('f.tarih >= ?::date', req.query.bas);
    if (req.query.bit && !fiyatBekleyen) ekle('f.tarih <= ?::date', req.query.bit);
    if (req.query.q) ekle(`(f.fis_no ILIKE '%' || ? || '%' OR arama_metni(c.unvan) LIKE '%' || arama_metni(?) || '%')`, req.query.q);
    return (await db.query(`
      SELECT f.id, f.fis_no, f.tarih, f.vade, f.durum, f.ara_toplam, f.kdv_toplam, f.genel_toplam, f.maliyet_toplam,
             f.ara_toplam - f.maliyet_toplam AS kar, f.is_id, f.cari_id, c.unvan, f.aciklama,
             CASE WHEN f.durum = 'taslak' THEN ${FIYATSIZ} ELSE 0 END::int AS fiyatsiz
      FROM satis_fisleri f JOIN cariler c ON c.id = f.cari_id
      ${k.length ? 'WHERE ' + k.join(' AND ') : ''}
      ORDER BY f.tarih DESC, f.id DESC LIMIT 500`, p)).rows;
  });

  async function fisGetir(id) {
    const f = (await db.query(`
      SELECT f.*, f.ara_toplam - f.maliyet_toplam AS kar, c.unvan, c.adres AS cari_adres, c.telefon AS cari_telefon,
             c.vergi_dairesi, c.vergi_no, c.il AS cari_il, c.ilce AS cari_ilce, c.kod AS cari_kod, i.baslik AS is_baslik,
             (SELECT bakiye FROM v_cari_bakiye b WHERE b.id = f.cari_id) AS cari_bakiye
      FROM satis_fisleri f JOIN cariler c ON c.id = f.cari_id LEFT JOIN isler i ON i.id = f.is_id WHERE f.id = $1`, [id])).rows[0];
    if (!f) throw web.hata(404, 'Fiş bulunamadı.');
    f.satirlar = (await db.query(`
      SELECT s.*, round(s.miktar * s.birim_fiyat * (1 - s.iskonto_orani / 100), 2) AS tutar,
             round(s.miktar * s.birim_maliyet, 2) AS maliyet, u.kod AS urun_kod, u.onay_bekliyor, u.ort_maliyet AS urun_maliyet,
             u.resim AS urun_resim, u.raf_yeri, u.onerilen_satis AS liste_fiyati, (SELECT min(b.barkod) FROM urun_barkodlari b WHERE b.urun_id = u.id) AS barkod
      FROM satis_fisi_satirlari s LEFT JOIN urunler u ON u.id = s.urun_id WHERE s.fis_id = $1 ORDER BY s.sira, s.id`, [id])).rows;
    return f;
  }

  r.get('/fisler/:id', Y, async (req) => fisGetir(req.params.id));

  // İşe bağlı olmayan doğrudan satış fişi
  r.post('/fisler', Y, async (req) => {
    zorunlu(req.body, { cari_id: 'Cari' });
    return db.islem(req.kullanici.id, (q) => q.bir(`
      INSERT INTO satis_fisleri (cari_id, tarih, vade, aciklama, olusturan_id)
      VALUES ($1, coalesce($2::date, current_date), $3, $4, $5) RETURNING id`,
    [req.body.cari_id, tarih(req.body.tarih), tarih(req.body.vade), metin(req.body.aciklama), req.kullanici.id]));
  });

  // Taslak fişi kaydet: başlık + tüm satırlar
  r.put('/fisler/:id', Y, async (req) => {
    const b = req.body;
    await db.islem(req.kullanici.id, async (q) => {
      const f = await q.bir('SELECT * FROM satis_fisleri WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!f) throw web.hata(404, 'Fiş bulunamadı.');
      if (f.durum !== 'taslak') throw web.hata(400, 'Sadece taslak fiş düzenlenebilir.', 'FIS_KILITLI');
      await q(`UPDATE satis_fisleri SET cari_id = coalesce($2, cari_id), tarih = coalesce($3::date, tarih), vade = $4, aciklama = $5
               WHERE id = $1`, [f.id, b.cari_id || null, tarih(b.tarih), tarih(b.vade), metin(b.aciklama)]);
      if (Array.isArray(b.satirlar)) {
        // Var olan satırların maliyet ve stok bilgisini sunucudan koru
        const eski = new Map((await q.hepsi('SELECT id, birim_maliyet, stoktan_dus, urun_id FROM satis_fisi_satirlari WHERE fis_id = $1', [f.id]))
          .map((s) => [s.id, s]));
        await q('DELETE FROM satis_fisi_satirlari WHERE fis_id = $1', [f.id]);
        let sira = 0;
        for (const s of b.satirlar) {
          // Ürün satırı stok kartlı olmak zorunda; stoksuz satır yalnız işçilik / eğitim / hizmet (veritabanı da zorlar)
          const urunId = s.urun_id || null;
          const stoksuz = !urunId && STOKSUZ.includes(s.tip);
          if (!urunId && !stoksuz) throw web.hata(400, `"${metin(s.aciklama) || 'Boş satır'}" bir stok kartına bağlı değil. Listeden ürün seçin ya da yeni stok kartı açın.`, 'KART_YOK');
          const tip = stoksuz ? s.tip : 'urun';
          const aciklama = metin(s.aciklama) || (stoksuz ? '' : '-');
          if (stoksuz && !aciklama) throw web.hata(400, 'İşçilik / eğitim / hizmet satırının açıklaması boş olamaz.');
          const onceki = s.id ? eski.get(Number(s.id)) : null;
          const ayniUrun = onceki && onceki.urun_id === (urunId ? Number(urunId) : null);
          await q(`INSERT INTO satis_fisi_satirlari (fis_id, sira, tip, urun_id, aciklama, miktar, birim, birim_fiyat, iskonto_orani,
                     kdv_orani, birim_maliyet, stoktan_dus, notu, doviz, doviz_fiyat, kur)
                   VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
          [f.id, sira++, tip, urunId, aciklama, sayi(s.miktar, 'Miktar') || 1, yazim.birim(metin(s.birim) || 'Adet'),
            sayi(s.birim_fiyat, 'Fiyat') || 0, sayi(s.iskonto_orani, 'İskonto') || 0, sayi(s.kdv_orani, 'KDV') ?? 20,
            ayniUrun ? onceki.birim_maliyet : 0, ayniUrun ? onceki.stoktan_dus : true, metin(s.notu),
            ...dovizSatir(s)]);
        }
      }
    });
    return fisGetir(req.params.id);
  });

  r.post('/fisler/:id/onayla', Y, async (req) => {
    await db.islem(req.kullanici.id, (q) => q('SELECT satis_fisi_onayla($1)', [req.params.id]));
    return fisGetir(req.params.id);
  });

  // Onaylı fişi düzenlemek için taslağa alır (cari ve stok etkileri geri alınır; yeniden onaylanınca tekrar işlenir)
  r.post('/fisler/:id/duzenle', Y, async (req) => {
    await db.islem(req.kullanici.id, (q) => q('SELECT satis_fisi_taslaga_al($1)', [req.params.id]));
    return fisGetir(req.params.id);
  });

  r.post('/fisler/:id/iptal', Y, async (req) => {
    await db.islem(req.kullanici.id, (q) => q('SELECT satis_fisi_iptal($1)', [req.params.id]));
    return fisGetir(req.params.id);
  });
};
