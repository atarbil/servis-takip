'use strict';
// Mysoft e-Belge bağlantısı: ayar (yalnız yönetici), bağlantı denemesi, gelen/giden faturaları çekme.
// Çekilen UBL XML dosyaları istemciye verilir; istemci bunları bugünkü "resmi fatura yükleme" akışına (/resmi/yukle) gönderir.
const ms = require('../lib/mysoft');
const { icerikKaydet } = require('../lib/efaturaIcerik');
const { efaturaOku } = require('../lib/efatura');
const { zipAc } = require('../lib/zip');
const { dosyaMetni } = require('../lib/efaturaEslestir');

module.exports = (r, { db, web, Y }) => {
  const hataCevir = (e) => { if (e instanceof ms.MysoftHata) throw web.hata(400, e.message, 'MYSOFT'); throw e; };

  r.get('/mysoft/durum', Y, async () => {
    const a = await ms.ayarlar(db);
    return { tanimli: !!(a.client_id && a.secret_var), ortam: a.ortam, client_id: a.client_id, secret_var: a.secret_var,
      son_cekim: a.son_cekim, son_kontrol: a.son_kontrol, yeni_sayi: a.yeni_sayi };
  });

  r.post('/mysoft/ayar', Y, async (req) => {
    const b = req.body || {};
    if (b.sil) { await ms.ayarSil(db); return { tamam: true }; }
    if (b.client_id !== undefined && !String(b.client_id).trim()) throw web.hata(400, 'Client Id boş olamaz.');
    const a = await ms.ayarlar(db);
    if (!a.secret_var && !b.client_secret) throw web.hata(400, 'Client Secret girin.');
    await ms.ayarKaydet(db, { ortam: b.ortam, client_id: b.client_id, client_secret: b.client_secret });
    return { tamam: true };
  });

  // Fatura listesi: Mysoft'taki faturalar + programdakiler; durum: yeni / alis (stoklu aktarıldı) / kdv (yalnız KDV ya da satış KDV'ye işlendi)
  r.get('/mysoft/liste', Y, async (req) => {
    const yon = req.query.yon === 'giden' ? 'giden' : 'gelen';
    const bugun = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' }); // İstanbul günü
    const bas = /^\d{4}-\d{2}-\d{2}$/.test(req.query.bas || '') ? req.query.bas : bugun.slice(0, 8) + '01';
    const bit = /^\d{4}-\d{2}-\d{2}$/.test(req.query.bit || '') ? req.query.bit : bugun;
    // Giden: vergi no'su cariyle uyuşan yeni faturalar önce kendiliğinden kaydedilsin
    let otomatik = 0;
    if (yon === 'giden') otomatik = (await ms.gidenOtomatikAktar(db, { bas: new Date(bas), bit: new Date(bit + 'T12:00:00+03:00') }).catch(() => ({ eklenen: 0 }))).eklenen;
    const yerel = yon === 'gelen'
      ? (await db.query(`SELECT 'alis' AS durum, a.id, lower(a.ettn) AS ettn, a.belge_no AS no, a.tarih, c.unvan, c.vergi_no AS vkn, a.genel_toplam AS tutar, a.durum::text AS belge_durum
            FROM alis_faturalari a JOIN cariler c ON c.id = a.cari_id WHERE a.silindi IS NULL AND a.durum <> 'iptal' AND a.ettn IS NOT NULL AND a.tarih BETWEEN $1 AND $2
          UNION ALL SELECT 'kdv', r.id, lower(r.ettn), r.belge_no, r.tarih, r.karsi_unvan, r.karsi_vkn, r.toplam, coalesce(r.gider_turu, '')
            FROM resmi_faturalar r WHERE r.yon = 'alis' AND r.tarih BETWEEN $1 AND $2`, [bas, bit])).rows
      : (await db.query(`SELECT 'kdv' AS durum, r.id, lower(r.ettn) AS ettn, r.belge_no AS no, r.tarih, coalesce(c.unvan, r.karsi_unvan) AS unvan, r.karsi_vkn AS vkn, r.toplam AS tutar, r.tip::text AS belge_durum
            FROM resmi_faturalar r LEFT JOIN cariler c ON c.id = r.cari_id WHERE r.yon = 'satis' AND r.tarih BETWEEN $1 AND $2`, [bas, bit])).rows;
    const satirlar = yerel.map((x) => ({ ...x, tutar: Number(x.tutar), kaynak: 'program' }));
    const a = await ms.ayarlar(db);
    let mysoftHata = null;
    if (a.client_id && a.secret) {
      try {
        const l = yon === 'gelen' ? await ms.gelenler(a, bas, bit) : await ms.gidenler(a, bas, bit);
        // Mysoft'taki fatura programa başka bir tarihle kaydedilmiş olabilir: ETTN ile bul
        const eksik = l.filter((m) => !satirlar.some((x) => x.ettn === m.ettn)).map((m) => m.ettn);
        const bulunan = eksik.length ? (yon === 'gelen'
          ? await db.query(`SELECT 'alis' AS durum, a.id, lower(a.ettn) AS ettn, a.belge_no AS no, a.tarih, c.unvan, c.vergi_no AS vkn, a.genel_toplam AS tutar, a.durum::text AS belge_durum
                FROM alis_faturalari a JOIN cariler c ON c.id = a.cari_id WHERE a.silindi IS NULL AND a.durum <> 'iptal' AND lower(a.ettn) = ANY(string_to_array($1, ','))
              UNION ALL SELECT 'kdv', r.id, lower(r.ettn), r.belge_no, r.tarih, r.karsi_unvan, r.karsi_vkn, r.toplam, coalesce(r.gider_turu, '')
                FROM resmi_faturalar r WHERE r.yon = 'alis' AND lower(r.ettn) = ANY(string_to_array($1, ','))`, [eksik.join(',')])
          : await db.query(`SELECT 'kdv' AS durum, r.id, lower(r.ettn) AS ettn, r.belge_no AS no, r.tarih, coalesce(c.unvan, r.karsi_unvan) AS unvan, r.karsi_vkn AS vkn, r.toplam AS tutar, r.tip::text AS belge_durum
                FROM resmi_faturalar r LEFT JOIN cariler c ON c.id = r.cari_id WHERE r.yon = 'satis' AND lower(r.ettn) = ANY(string_to_array($1, ','))`, [eksik.join(',')])).rows : [];
        for (const b of bulunan) if (!satirlar.some((x) => x.ettn === b.ettn)) satirlar.push({ ...b, tutar: Number(b.tutar), kaynak: 'mysoft' });
        for (const m of l) {
          const y = satirlar.find((x) => x.ettn === m.ettn);
          if (y) { y.kaynak = 'mysoft'; continue; }
          satirlar.push({ durum: 'yeni', ettn: m.ettn, no: m.no, tarih: m.tarih ? String(m.tarih).slice(0, 10) : null, unvan: m.unvan, vkn: m.vkn, tutar: m.tutar, doviz: m.doviz, kaynak: 'mysoft' });
        }
      } catch (e) { mysoftHata = e.message; }
    }
    const gunStr = (t) => (t instanceof Date ? t.toISOString() : String(t || ''));
    satirlar.sort((x, y) => (y.durum === 'yeni') - (x.durum === 'yeni') || gunStr(y.tarih).localeCompare(gunStr(x.tarih)));
    // Ödeme işareti (ödendi / tahsil edildi)
    const ettnler = satirlar.map((x) => x.ettn).filter(Boolean);
    if (ettnler.length) {
      const od = new Map((await db.query("SELECT ettn, to_char(odeme_tarihi, 'YYYY-MM-DD') AS t FROM fatura_odeme WHERE durum = 'odendi' AND ettn = ANY(string_to_array($1, ','))", [ettnler.join(',')])).rows.map((x) => [x.ettn, x.t]));
      for (const x of satirlar) if (od.has(x.ettn)) x.odendi = od.get(x.ettn);
    }
    return { yon, bas, bit, satirlar, otomatik, mysoft: { tanimli: !!(a.client_id && a.secret_var), hata: mysoftHata } };
  });

  // Faturayı ödendi / tahsil edildi diye işaretle (ya da işareti kaldır)
  r.put('/mysoft/odeme', Y, async (req) => {
    const ettn = String(req.body?.ettn || '').trim().toLowerCase();
    if (!/^[0-9a-f-]{32,36}$/.test(ettn)) throw web.hata(400, 'Fatura bulunamadı.');
    const yon = req.body?.yon === 'giden' ? 'giden' : 'gelen';
    if (req.body?.odendi) {
      const t = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.tarih || '') ? req.body.tarih : null;
      await db.query(`INSERT INTO fatura_odeme (ettn, yon, odeme_tarihi, kullanici_id) VALUES ($1, $2, coalesce($3::date, current_date), $4)
        ON CONFLICT (ettn) DO UPDATE SET durum = 'odendi', odeme_tarihi = excluded.odeme_tarihi, kullanici_id = excluded.kullanici_id`, [ettn, yon, t, req.kullanici.id]);
    } else await db.query('DELETE FROM fatura_odeme WHERE ettn = $1', [ettn]);
    return { ok: true };
  });

  // Fatura içeriğinde (kalem adı, ürün kodu, not) arama. Dizinde olmayanlar önce Mysoft'tan indirilip dizine eklenir.
  r.post('/mysoft/icerik-ara', Y, async (req) => {
    const yon = req.body?.yon === 'giden' ? 'giden' : 'gelen';
    const q = String(req.body?.q || '').trim();
    const ettnler = [...new Set((Array.isArray(req.body?.ettnler) ? req.body.ettnler : []).map((e) => String(e).toLowerCase()).filter((e) => /^[0-9a-f-]{32,36}$/.test(e)))].slice(0, 1000);
    if (q.length < 2 || !ettnler.length) return { eslesen: [], taranamayan: 0 };
    const { taranamayan } = await ms.dizinTamamla(db, yon, ettnler);
    const eslesen = (await db.query(`
      WITH k AS (SELECT array_agg('%' || w || '%') AS d FROM unnest(string_to_array(arama_metni($2), ' ')) w WHERE w <> '')
      SELECT i.ettn, (SELECT x ->> 'ad' FROM jsonb_array_elements(i.kalemler) x
                      WHERE arama_metni(coalesce(x ->> 'ad', '') || ' ' || coalesce(x ->> 'kod', '')) LIKE ANY (k.d) LIMIT 1) AS kalem
      FROM efatura_icerik i, k WHERE i.ettn = ANY(string_to_array($1, ',')) AND i.metin LIKE ALL (k.d)`, [ettnler.join(','), q])).rows;
    return { eslesen, taranamayan };
  });

  // Tek faturanın XML'i (önizleme için)
  r.post('/mysoft/indir', Y, async (req) => {
    const ettn = String(req.body?.ettn || '').trim().toLowerCase();
    if (!/^[0-9a-f-]{32,36}$/.test(ettn)) throw web.hata(400, 'ETTN hatalı.');
    const a = await ms.ayarlar(db);
    const buf = await (req.body.yon === 'giden' ? ms.gidenXml(a, ettn) : ms.gelenXml(a, ettn)).catch(hataCevir);
    return { ad: `Mysoft ${req.body.no || ettn}${buf[0] === 0x50 ? '.zip' : '.xml'}`, veri: buf.toString('base64') };
  });

  // Basit önizleme: faturayı indirip özetini döndürür (dosya da gelir; "aktar" denirse yeniden indirmeye gerek kalmaz)
  r.post('/mysoft/onizle', Y, async (req) => {
    const ettn = String(req.body?.ettn || '').trim().toLowerCase();
    if (!/^[0-9a-f-]{32,36}$/.test(ettn)) throw web.hata(400, 'ETTN hatalı.');
    const a = await ms.ayarlar(db);
    const yon = req.body.yon === 'giden' ? 'giden' : 'gelen';
    const buf = await (yon === 'giden' ? ms.gidenXml(a, ettn) : ms.gelenXml(a, ettn)).catch(hataCevir);
    const xml = buf[0] === 0x50 && buf[1] === 0x4b ? zipAc(buf).find((x) => /\.xml$/i.test(x.ad))?.icerik : buf;
    if (!xml) throw web.hata(400, 'Mysoft dosyasında fatura XML\'i yok.');
    let f;
    try { f = efaturaOku(dosyaMetni(xml)); } catch (e) { throw web.hata(400, `Fatura okunamadı: ${e.message}`); }
    await icerikKaydet(db, ettn, yon, f);
    const karsi = (yon === 'gelen' ? f.tedarikci : f.alici) || {};
    return {
      fatura: { no: f.no, ettn: f.ettn, tarih: f.tarih, vade: f.vade, tip: f.tip, profil: f.profil, doviz: f.doviz, kur: f.kur,
        firma: karsi.unvan, vkn: karsi.vkn || karsi.tckn, vergi_dairesi: karsi.vergi_dairesi, adres: [karsi.adres, karsi.ilce, karsi.il].filter(Boolean).join(', '),
        satirlar: f.satirlar.map((x) => ({ ad: x.ad, miktar: x.miktar, birim: x.birim, birim_fiyat: x.birim_fiyat, iskonto_orani: x.iskonto_orani, kdv_orani: x.kdv_orani, tutar: x.tutar })),
        toplam: f.toplam, notlar: f.notlar, uyarilar: f.uyarilar },
      // ozet: üzerine gelince açılan küçük önizleme için dosya gönderilmez
      dosya: req.body.ozet ? null : { ad: `Mysoft ${f.no || ettn}${buf[0] === 0x50 ? '.zip' : '.xml'}`, veri: buf.toString('base64') },
    };
  });

  r.post('/mysoft/dene', Y, async () => ms.dene(db).catch(hataCevir));

  // Gelen + giden faturaları indir (programda zaten olanlar atlanır)
  r.post('/mysoft/cek', Y, async (req) => {
    const a = await ms.ayarlar(db);
    const simdi = new Date();
    let bas = req.body?.bas ? new Date(req.body.bas) : (a.son_cekim ? new Date(new Date(a.son_cekim).getTime() - 3 * 864e5) : new Date(simdi.getTime() - 30 * 864e5));
    const bit = req.body?.bit ? new Date(req.body.bit) : simdi;
    if (Number.isNaN(bas.getTime()) || Number.isNaN(bit.getTime()) || bas > bit) throw web.hata(400, 'Tarih aralığı hatalı.');
    if (bit - bas > 93 * 864e5) bas = new Date(bit.getTime() - 93 * 864e5);
    const [gelen, giden] = await Promise.all([ms.gelenler(a, bas, bit), ms.gidenler(a, bas, bit).catch(() => [])]).catch(hataCevir);
    const bilinen = new Set((await db.query(`SELECT lower(ettn) AS e FROM resmi_faturalar WHERE ettn IS NOT NULL
      UNION SELECT lower(ettn) FROM alis_faturalari WHERE ettn IS NOT NULL AND silindi IS NULL`)).rows.map((x) => x.e));
    const indir = [...gelen.map((x) => ({ ...x, yon: 'gelen' })), ...giden.map((x) => ({ ...x, yon: 'giden' }))]
      .filter((x, i, l) => !bilinen.has(x.ettn) && l.findIndex((y) => y.ettn === x.ettn) === i).slice(0, 300);
    const dosyalar = []; const hatalar = [];
    for (const x of indir) {
      try {
        const buf = await (x.yon === 'gelen' ? ms.gelenXml(a, x.ettn) : ms.gidenXml(a, x.ettn));
        dosyalar.push({ ad: `Mysoft ${x.yon} ${x.no || x.ettn}${buf[0] === 0x50 ? '.zip' : '.xml'}`, veri: buf.toString('base64') });
      } catch (e) { hatalar.push({ dosya: x.no || x.ettn, hata: e.message }); }
    }
    await ms.yaz(db, 'mysoft_son_cekim', bit.toISOString());
    if (!hatalar.length) await ms.yaz(db, 'mysoft_yeni_sayi', 0);
    return { dosyalar, hatalar, sayilar: { gelen: gelen.length, giden: giden.length, zaten_var: gelen.length + giden.length - indir.length, indirilen: dosyalar.length },
      aralik: { bas: bas.toISOString(), bit: bit.toISOString() } };
  });
};
