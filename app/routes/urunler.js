'use strict';
const yazim = require('../lib/yazim');
const { zorunlu, metin, sayi, sec, setIfadesi, doviz, gorselKaydet } = require('../lib/yardim');
const { kurGetir } = require('../lib/kur');
const web = require('../lib/web');

const ALANLAR = ['kod', 'ad', 'marka', 'model', 'ana_grup', 'alt_grup', 'birim', 'onerilen_satis', 'satis_doviz', 'kdv_orani', 'kritik_stok', 'aktif', 'raf_yeri', 'tur'];

const DOVIZ3 = ['TRY', 'USD', 'EUR'];
// Alış maliyeti (dövizli olabilir) → TL. Kur TCMB'den; elle girilmez.
async function maliyetTl(fiyat, dvz) {
  if (fiyat === null || fiyat === undefined) return null;
  if (dvz === 'TRY') return fiyat;
  const k = await kurGetir().catch(() => null);
  const kur = dvz === 'USD' ? k?.usd?.satis : k?.eur?.satis;
  if (!kur) throw web.hata(503, 'Merkez Bankası kuru şu an alınamadı; biraz sonra tekrar deneyin ya da TL seçin.');
  return Math.round(fiyat * kur * 10000) / 10000;
}
const alisDoviz = (d) => (DOVIZ3.includes(d) ? d : 'TRY');

module.exports = (r, { db, web, G, Y, AYAR }) => {
  const yon = (req) => ['yonetici', 'muhasebe'].includes(req.kullanici.rol);

  // Ürün arama. Her kelime ad, kod, marka, model veya gruplardan birinde geçmeli (Türkçe harf farkı yok sayılır).
  // Barkod tam eşleşirse o ürün de gelir. Teknisyen fiyat/maliyet görmez.
  r.get('/urunler', G, async (req) => {
    const p = []; const k = ['u.aktif'];
    const q = String(req.query.q || '').trim();
    if (q) {
      const kelimeler = q.split(/\s+/).filter(Boolean).slice(0, 6);
      // Her sözcük adda / kodda / markada geçmeli; boşluk, tire, nokta farkı yok sayılır ("cat6" = "Cat 6", "4mp" = "4 MP")
      const kosul = kelimeler.map((w) => { p.push(w); const n = p.length; return `(u.arama LIKE '%' || arama_metni($${n}) || '%' OR u.arama_sik LIKE '%' || arama_sikisik($${n}) || '%')`; }); // hazır sütunlar (db/049) + trigram indeksi
      p.push(q);
      const tumu = `u.arama_sik LIKE '%' || arama_sikisik($${p.length}) || '%'`;
      k.push(`((${kosul.join(' AND ')}) OR ${tumu} OR EXISTS (SELECT 1 FROM urun_barkodlari b WHERE b.urun_id = u.id AND b.barkod = $${p.length}))`);
    }
    if (req.query.onay_bekliyor === '1') k.push('u.onay_bekliyor');
    for (const alan of ['marka', 'ana_grup', 'alt_grup']) {
      if (req.query[alan]) { p.push(req.query[alan]); k.push(`u.${alan} = $${p.length}`); }
    }
    if (req.query.kategori) { p.push(req.query.kategori); k.push(`u.ana_grup = $${p.length}`); }
    if (req.query.stokta === '1') k.push('u.stok_miktari > 0');
    // Ürünler sayfası: toplam ürün sayısı ve stok değeri (liste sayfa sayfa geldiği için ayrı)
    if (req.query.ozet === '1') {
      const o = (await db.query(`SELECT count(*)::int AS toplam, coalesce(sum(greatest(u.stok_miktari, 0) * u.ort_maliyet), 0) AS deger
        FROM urunler u WHERE ${k.join(' AND ')}`, p)).rows[0];
      return yon(req) ? { toplam: o.toplam, deger: Number(o.deger) } : { toplam: o.toplam };
    }
    const alan = yon(req)
      ? 'u.*, (SELECT string_agg(barkod, \', \') FROM urun_barkodlari b WHERE b.urun_id = u.id) AS barkodlar'
      : 'u.id, u.kod, u.ad, u.marka, u.model, u.ana_grup, u.alt_grup, u.birim, u.tur, u.stok_miktari, u.onay_bekliyor';
    // Aramada adı yazılanla başlayanlar üstte; aramasız listede teknisyen için sık kullanılanlar üstte
    let sira = 'u.ad';
    if (q) { p.push(q); sira = `(arama_metni(u.ad) LIKE arama_metni($${p.length}) || '%') DESC, u.ad`; }
    else if (!yon(req)) sira = '(SELECT count(*) FROM is_malzemeleri m WHERE m.urun_id = u.id AND m.zaman > now() - interval \'90 days\') DESC, u.ad';
    const satirlar = (await db.query(`SELECT ${alan} FROM urunler u WHERE ${k.join(' AND ')} ORDER BY ${sira}
      LIMIT ${Math.min(Number(req.query.limit) || 300, 2000)} OFFSET ${Math.max(0, Math.floor(Number(req.query.offset) || 0))}`, p)).rows;
    for (const x of satirlar) { delete x.arama; delete x.arama_sik; } // arama için hazır sütunlar istemciye gitmesin
    return satirlar;
  });

  // Filtre seçenekleri: markalar ve ana grup -> alt gruplar
  r.get('/urun-gruplari', G, async () => {
    const markalar = (await db.query("SELECT DISTINCT marka FROM urunler WHERE aktif AND coalesce(marka, '') <> '' ORDER BY 1")).rows.map((x) => x.marka);
    const satir = (await db.query(`SELECT ana_grup,
        coalesce(jsonb_agg(DISTINCT alt_grup) FILTER (WHERE coalesce(alt_grup, '') <> ''), '[]'::jsonb) AS altlar
      FROM urunler WHERE aktif AND coalesce(ana_grup, '') <> '' GROUP BY ana_grup ORDER BY ana_grup`)).rows;
    return { markalar, gruplar: satir.map((g) => ({ ana: g.ana_grup, altlar: (g.altlar || []).filter(Boolean).sort((a, b) => a.localeCompare(b, 'tr')) })) };
  });

  r.get('/urunler/barkod/:barkod', G, async (req) => {
    const u = (await db.query(`SELECT u.id, u.kod, u.ad, u.birim, u.onay_bekliyor ${yon(req) ? ', u.ort_maliyet, u.onerilen_satis, u.satis_doviz, u.kdv_orani, u.stok_miktari' : ''}
      FROM urunler u WHERE u.id = barkod_bul($1)`, [req.params.barkod])).rows[0];
    if (!u) throw web.hata(404, 'Bu barkod tanımlı değil.', 'BARKOD_TANIMSIZ');
    return u;
  });

  r.get('/urun-kategorileri', Y, async () => (await db.query(
    "SELECT DISTINCT ana_grup FROM urunler WHERE coalesce(ana_grup, '') <> '' ORDER BY 1")).rows.map((x) => x.ana_grup));

  r.get('/urunler/:id', Y, async (req) => {
    const u = (await db.query('SELECT * FROM urunler WHERE id = $1', [req.params.id])).rows[0];
    if (u) { delete u.arama; delete u.arama_sik; }
    if (!u) throw web.hata(404, 'Ürün bulunamadı.');
    const [barkodlar, hareketler] = await Promise.all([
      db.query('SELECT barkod FROM urun_barkodlari WHERE urun_id = $1 ORDER BY barkod', [u.id]),
      // Her hareketin carisi: iş malzemesi → işin carisi, satış → fişin carisi, alış → tedarikçi (iptal / iade düzeltmeleri dahil)
      db.query(`SELECT s.zaman, s.miktar, s.birim_maliyet, s.kaynak, s.kaynak_id, s.aciklama, k.ad_soyad,
                       b.cari_id, c.unvan AS cari_unvan, b.belge
                FROM stok_hareketleri s LEFT JOIN kullanicilar k ON k.id = s.kullanici_id
                LEFT JOIN LATERAL (
                  SELECT CASE
                    WHEN s.kaynak = 'is_malzeme' OR (s.kaynak = 'duzeltme' AND s.aciklama LIKE 'İş #%') THEN (SELECT i.cari_id FROM isler i WHERE i.id = s.kaynak_id)
                    WHEN s.kaynak = 'satis' OR (s.kaynak = 'duzeltme' AND f.id IS NOT NULL) THEN f.cari_id
                    WHEN s.kaynak = 'alis' OR (s.kaynak = 'duzeltme' AND a.id IS NOT NULL) THEN a.cari_id END AS cari_id,
                  CASE WHEN s.kaynak = 'is_malzeme' OR (s.kaynak = 'duzeltme' AND s.aciklama LIKE 'İş #%') THEN 'is'
                    WHEN s.kaynak = 'satis' OR f.id IS NOT NULL THEN 'fis' WHEN s.kaynak = 'alis' OR a.id IS NOT NULL THEN 'alis' END AS belge
                  FROM (SELECT 1) x
                  LEFT JOIN satis_fisleri f ON s.kaynak IN ('satis', 'duzeltme') AND f.id = s.kaynak_id AND (s.kaynak = 'satis' OR s.aciklama LIKE f.fis_no || '%')
                  LEFT JOIN alis_faturalari a ON s.kaynak IN ('alis', 'duzeltme') AND a.id = s.kaynak_id AND (s.kaynak = 'alis' OR s.aciklama LIKE a.belge_no || '%')
                ) b ON true
                LEFT JOIN cariler c ON c.id = b.cari_id
                WHERE s.urun_id = $1 ORDER BY s.zaman DESC LIMIT 200`, [u.id]),
    ]);
    return { ...u, barkodlar: barkodlar.rows.map((b) => b.barkod), hareketler: hareketler.rows };
  });

  async function barkodlariYaz(q, urunId, liste) {
    if (!Array.isArray(liste)) return;
    const temiz = [...new Set(liste.map((b) => String(b).trim()).filter(Boolean))];
    await q('DELETE FROM urun_barkodlari WHERE urun_id = $1', [urunId]);
    for (const b of temiz) {
      const var_ = await q.bir('SELECT u.ad FROM urun_barkodlari x JOIN urunler u ON u.id = x.urun_id WHERE x.barkod = $1', [b]);
      if (var_) throw web.hata(409, `"${b}" barkodu başka bir ürüne (${var_.ad}) tanımlı.`, 'BARKOD_TEKRAR');
      await q('INSERT INTO urun_barkodlari (barkod, urun_id) VALUES ($1, $2)', [b, urunId]);
    }
  }

  r.post('/urunler', Y, async (req) => {
    zorunlu(req.body, { ad: 'Ürün adı' });
    const a = sec(req.body, ALANLAR);
    if ('satis_doviz' in a) a.satis_doviz = doviz(a.satis_doviz);
    for (const s of ['onerilen_satis', 'kdv_orani', 'kritik_stok']) if (s in a) a[s] = sayi(a[s]);
    if (a.kdv_orani === null) delete a.kdv_orani;
    if (!a.birim) delete a.birim;
    a.ad = await yazim.urunAdi(db, metin(a.ad));
    if (a.marka) a.marka = await yazim.urunAdi(db, metin(a.marka));
    if (a.birim) a.birim = yazim.birim(a.birim);
    if (a.birim) await birimKontrol(a.birim);
    const alisFiyat = 'alis_fiyat' in req.body ? sayi(req.body.alis_fiyat) : null;
    const alisDvz = alisDoviz(req.body.alis_doviz);
    if (alisFiyat !== null && alisFiyat < 0) throw web.hata(400, 'Alış maliyeti eksi olamaz.');
    const maliyet = alisFiyat !== null ? await maliyetTl(alisFiyat, alisDvz) : (sayi(req.body.ort_maliyet) || 0);
    if (alisFiyat !== null) { a.alis_fiyat = alisFiyat; a.alis_doviz = alisDvz; }
    return db.islem(req.kullanici.id, async (q) => {
      const anahtarlar = Object.keys(a);
      const u = await q.bir(`INSERT INTO urunler (${anahtarlar.join(', ')}, ort_maliyet, olusturan_id)
        VALUES (${anahtarlar.map((_, i) => '$' + (i + 1)).join(', ')}, $${anahtarlar.length + 1}, $${anahtarlar.length + 2}) RETURNING id, ad`,
      [...anahtarlar.map((x) => a[x]), maliyet, req.kullanici.id]);
      await barkodlariYaz(q, u.id, req.body.barkodlar);
      const acilis = sayi(req.body.acilis_stok);
      if (acilis) await q(`SELECT stok_hareket($1, $2, $3, 'sayim', NULL, 'Açılış stoğu')`, [u.id, acilis, maliyet]);
      return u;
    });
  });

  // Ürün resmi (yazdırma şablonlarında "ürün resmi" sütunu için)
  r.post('/urunler/:id/resim', Y, async (req) => {
    const yol = req.body.veri ? gorselKaydet(AYAR.dosyaKlasor, req.body.veri, 'urunler') : null;
    await db.islem(req.kullanici.id, (q) => q('UPDATE urunler SET resim = $2 WHERE id = $1', [req.params.id, yol]));
    return { resim: yol };
  });

  r.put('/urunler/:id', Y, async (req) => {
    const a = sec(req.body, ALANLAR);
    if ('satis_doviz' in a) a.satis_doviz = doviz(a.satis_doviz);
    for (const s of ['onerilen_satis', 'kdv_orani', 'kritik_stok']) if (s in a) a[s] = sayi(a[s]);
    if ('ad' in a && !metin(a.ad)) throw web.hata(400, 'Ürün adı boş olamaz.');
    if ('ad' in a) a.ad = await yazim.urunAdi(db, metin(a.ad));
    if (a.marka) a.marka = await yazim.urunAdi(db, metin(a.marka));
    if (a.birim) a.birim = yazim.birim(a.birim);
    if ('birim' in a && !a.birim) delete a.birim;
    if (a.birim) {
      const eski = (await db.query('SELECT birim FROM urunler WHERE id = $1', [req.params.id])).rows[0];
      if (!eski || eski.birim !== a.birim) await birimKontrol(a.birim);
    }
    if (a.kdv_orani === null) delete a.kdv_orani;
    if ('alis_fiyat' in req.body) {
      const f = sayi(req.body.alis_fiyat); const dv = alisDoviz(req.body.alis_doviz);
      if (f !== null && f < 0) throw web.hata(400, 'Alış maliyeti eksi olamaz.');
      a.alis_fiyat = f; a.alis_doviz = dv;
      if (f !== null) a.ort_maliyet = await maliyetTl(f, dv);
    }
    await db.islem(req.kullanici.id, async (q) => {
      if (Object.keys(a).length) {
        const { ifade, degerler } = setIfadesi(a, 2);
        await q(`UPDATE urunler SET ${ifade} WHERE id = $1`, [req.params.id, ...degerler]);
      }
      await barkodlariYaz(q, req.params.id, req.body.barkodlar);
    });
    return { tamam: true };
  });

  // Sahadan gelen ürünü onayla (maliyet girilir)
  r.post('/urunler/:id/onayla', Y, async (req) => {
    const girilen = sayi(req.body.birim_maliyet, 'Maliyet');
    if (girilen === null || girilen < 0) throw web.hata(400, 'Birim maliyet girin.');
    const mDvz = alisDoviz(req.body.maliyet_doviz);
    const maliyet = await maliyetTl(girilen, mDvz);
    const kur = await kurGetir().catch(() => null);
    await db.islem(req.kullanici.id, async (q) => {
      if (req.body.satis_doviz) await q('UPDATE urunler SET satis_doviz = $2 WHERE id = $1', [req.params.id, doviz(req.body.satis_doviz)]);
      await q('UPDATE urunler SET alis_fiyat = $2, alis_doviz = $3 WHERE id = $1', [req.params.id, girilen, mDvz]);
      await q('SELECT urun_onayla($1, $2, $3, $4, $5)', [req.params.id, maliyet, await yazim.urunAdi(db, metin(req.body.ad)), metin(req.body.kod), sayi(req.body.onerilen_satis)]);
      if (Array.isArray(req.body.barkodlar)) await barkodlariYaz(q, req.params.id, req.body.barkodlar);
      // Dövizli fiyat girildiyse taslak fişlerdeki satırlar güncel kurla TL'ye çevrilir
      await q('SELECT fis_doviz_uygula(NULL, $1, $2, $3)', [kur?.usd?.satis || null, kur?.eur?.satis || null, req.params.id]);
    });
    return { tamam: true };
  });

  // Sahadan gelen ürün aslında var olan bir ürünse: kayıtları o ürüne aktar
  r.post('/urunler/:id/birlestir', Y, async (req) => {
    zorunlu(req.body, { hedef_id: 'Hedef ürün' });
    await db.islem(req.kullanici.id, async (q) => {
      const kaynak = await q.bir('SELECT * FROM urunler WHERE id = $1 AND onay_bekliyor', [req.params.id]);
      if (!kaynak) throw web.hata(400, 'Sadece onay bekleyen ürünler birleştirilebilir.');
      const hedef = await q.bir('SELECT * FROM urunler WHERE id = $1 AND NOT onay_bekliyor', [req.body.hedef_id]);
      if (!hedef) throw web.hata(400, 'Hedef ürün bulunamadı.');
      const acik = await q.hepsi(`SELECT m.id FROM is_malzemeleri m JOIN isler i ON i.id = m.is_id
                                  WHERE m.urun_id = $1 AND i.durum = 'fis_kesildi'`, [kaynak.id]);
      if (acik.length) throw web.hata(400, 'Bu ürün fişi kesilmiş bir işte kullanılmış, birleştirilemez.');
      // Stok: kaynağın hareketlerini tersle, hedefe yaz
      const malz = await q.hepsi('SELECT * FROM is_malzemeleri WHERE urun_id = $1', [kaynak.id]);
      for (const m of malz) {
        await q(`SELECT stok_hareket($1, $2, 0, 'duzeltme', $3, 'Birleştirme')`, [kaynak.id, m.miktar, m.is_id]);
        const h = await q.bir(`SELECT stok_hareket($1, $2, $3, 'is_malzeme', $4, $5) AS id`,
          [hedef.id, -m.miktar, hedef.ort_maliyet, m.is_id, 'İş #' + m.is_id]);
        await q('UPDATE is_malzemeleri SET urun_id = $2, birim_maliyet = $3, stok_hareket_id = $4 WHERE id = $1',
          [m.id, hedef.id, hedef.ort_maliyet, h.id]);
      }
      await q(`UPDATE satis_fisi_satirlari s SET urun_id = $2, birim_maliyet = $3, aciklama = $4
               FROM satis_fisleri f WHERE s.fis_id = f.id AND f.durum = 'taslak' AND s.urun_id = $1`,
      [kaynak.id, hedef.id, hedef.ort_maliyet, hedef.ad]);
      await q('UPDATE urun_barkodlari SET urun_id = $2 WHERE urun_id = $1', [kaynak.id, hedef.id]);
      await q('UPDATE urunler SET aktif = false, onay_bekliyor = false, ad = ad || \' (birleştirildi)\' WHERE id = $1', [kaynak.id]);
    });
    return { tamam: true };
  });

  r.post('/urunler/:id/sayim', Y, async (req) => {
    const m = sayi(req.body.miktar, 'Sayılan miktar');
    if (m === null) throw web.hata(400, 'Sayılan miktarı girin.');
    await db.islem(req.kullanici.id, (q) => q('SELECT stok_sayim($1, $2, $3)', [req.params.id, m, metin(req.body.aciklama) || 'Sayım']));
    return { tamam: true };
  });

  // ---- Birim listesi (stok kartında yalnız buradan seçilir; "＋" ile yenisi eklenir) ----
  const VARSAYILAN_BIRIM = ['Adet', 'Metre', 'Paket', 'Kutu', 'Takım', 'Saat', 'Rulo', 'Set', 'Kg', 'Litre'];
  async function birimListesi() {
    const k = (await db.query("SELECT deger FROM ayarlar WHERE anahtar = 'birimler'")).rows[0];
    let l = null; try { l = JSON.parse(k?.deger || 'null'); } catch { /* */ }
    if (!Array.isArray(l)) {
      // İlk kez: varsayılanlar + kartlarda kullanılanlar
      const kul = (await db.query("SELECT DISTINCT birim FROM urunler WHERE coalesce(birim, '') <> ''")).rows.map((x) => x.birim);
      l = [...new Set([...VARSAYILAN_BIRIM, ...kul])];
    }
    return l;
  }
  // Stok kartında birim listede olmalı (yeni birim önce "＋" ile listeye eklenir)
  async function birimKontrol(b) {
    const l = await birimListesi();
    if (!l.includes(b)) throw web.hata(400, `"${b}" birim listesinde yok. Birim kutusunun yanındaki ＋ ile ekleyin.`);
  }
  r.get('/birimler', G, async () => birimListesi());
  r.post('/birimler', Y, async (req) => {
    const ad = yazim.birim(String(req.body?.ad || '').trim().slice(0, 20));
    if (!ad) throw web.hata(400, 'Birim adını yazın (ör. Koli).');
    const l = await birimListesi();
    if (!l.some((x) => x.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr'))) l.push(ad);
    await db.query("INSERT INTO ayarlar (anahtar, deger) VALUES ('birimler', $1) ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger", [JSON.stringify(l)]);
    return { liste: l, ad: l.find((x) => x.toLocaleLowerCase('tr') === ad.toLocaleLowerCase('tr')) };
  });
};

