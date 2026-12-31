'use strict';
const yazim = require('../lib/yazim');
const { zorunlu, metin, gorselKaydet } = require('../lib/yardim');

const GORSEL = { logo: 'firma_logo', kase: 'kase_imza', serit: 'teklif_serit' };
const GIZLI_ANAHTAR = new Set(['telegram_offset']);

// Menü adları: { "cariler": "Müşteriler", "grup:isler": "Servis" } — sadece bilinen biçimde kısa metinler
function menuAdlariTemizle(v) {
  let o = v;
  if (typeof v === 'string') { try { o = JSON.parse(v || '{}'); } catch { o = {}; } }
  const temiz = {};
  for (const [a, d] of Object.entries(o && typeof o === 'object' ? o : {})) {
    const ad = String(d ?? '').replace(/\s+/g, ' ').trim().slice(0, 30);
    if (/^(grup:)?[a-z-]{2,30}$/.test(a) && ad) temiz[a] = ad;
  }
  return JSON.stringify(temiz);
}

module.exports = (r, { db, web, oturum, G, Y, AYAR }) => {
  // Logo, kaşe/imza ve teklif başlık şeridi yükleme
  r.post('/ayarlar/gorsel', Y, async (req) => {
    const anahtar = GORSEL[req.body.tur];
    if (!anahtar) throw web.hata(400, 'Geçersiz görsel türü.');
    const yol = gorselKaydet(AYAR.dosyaKlasor, req.body.veri, 'ayarlar');
    await db.islem(req.kullanici.id, (q) => q(
      'INSERT INTO ayarlar (anahtar, deger) VALUES ($1, $2) ON CONFLICT (anahtar) DO UPDATE SET deger = excluded.deger', [anahtar, yol]));
    return { yol };
  });
  r.post('/ayarlar/gorsel-sil', Y, async (req) => {
    const anahtar = GORSEL[req.body.tur];
    if (!anahtar) throw web.hata(400, 'Geçersiz görsel türü.');
    await db.islem(req.kullanici.id, (q) => q("UPDATE ayarlar SET deger = '' WHERE anahtar = $1", [anahtar]));
    return { tamam: true };
  });

  r.get('/ayarlar', G, async () => Object.fromEntries(
    (await db.query('SELECT anahtar, deger FROM ayarlar')).rows.filter((x) => !GIZLI_ANAHTAR.has(x.anahtar)).map((x) => [x.anahtar, x.deger])));

  r.put('/ayarlar', Y, async (req) => {
    await db.islem(req.kullanici.id, async (q) => {
      for (let [k, v] of Object.entries(req.body)) {
        if (!/^[a-z_]{2,40}$/.test(k) || GIZLI_ANAHTAR.has(k) || Object.values(GORSEL).includes(k)) continue;
        if (k === 'menu_adlari') v = menuAdlariTemizle(v);
        await q('INSERT INTO ayarlar (anahtar, deger) VALUES ($1, $2) ON CONFLICT (anahtar) DO UPDATE SET deger = excluded.deger', [k, v == null ? '' : String(v)]);
      }
    });
    if ('yazim_kisaltmalar' in req.body) yazim.sifirla();
    return { tamam: true };
  });

  // ---------- Ekipler ----------
  r.get('/ekipler', G, async () => (await db.query(`
    SELECT e.*, (SELECT string_agg(ad_soyad, ', ') FROM kullanicilar k WHERE k.ekip_id = e.id AND k.aktif) AS uyeler
    FROM ekipler e ORDER BY e.id`)).rows);
  r.post('/ekipler', Y, async (req) => {
    zorunlu(req.body, { ad: 'Ekip adı' });
    return db.islem(req.kullanici.id, (q) => q.bir('INSERT INTO ekipler (ad, renk) VALUES ($1, coalesce($2, \'#2563eb\')) RETURNING id',
      [metin(req.body.ad), req.body.renk || null]));
  });
  r.put('/ekipler/:id', Y, async (req) => {
    await db.islem(req.kullanici.id, (q) => q('UPDATE ekipler SET ad = coalesce($2, ad), renk = coalesce($3, renk), aktif = coalesce($4, aktif) WHERE id = $1',
      [req.params.id, metin(req.body.ad), req.body.renk || null, req.body.aktif ?? null]));
    return { tamam: true };
  });

  // ---------- Kullanıcılar ----------
  r.get('/kullanicilar', Y, async () => (await db.query(`
    SELECT k.id, k.ad_soyad, k.kullanici_adi, k.rol, k.ekip_id, e.ad AS ekip_ad, k.telefon, k.aktif, k.son_giris, k.sifre_istegi, k.sifre_degistirmeli
    FROM kullanicilar k LEFT JOIN ekipler e ON e.id = k.ekip_id ORDER BY k.aktif DESC, k.rol, k.ad_soyad`)).rows);

  r.post('/kullanicilar', Y, async (req) => {
    const b = req.body;
    zorunlu(b, { ad_soyad: 'Ad soyad', kullanici_adi: 'Kullanıcı adı', sifre: 'Şifre' });
    if (String(b.sifre).length < 8) throw web.hata(400, 'Şifre en az 8 karakter olmalı.');
    if (b.rol === 'teknisyen' && !b.ekip_id) throw web.hata(400, 'Teknisyen için ekip seçin.');
    return db.islem(req.kullanici.id, (q) => q.bir(`
      INSERT INTO kullanicilar (ad_soyad, kullanici_adi, sifre_hash, rol, ekip_id, telefon)
      VALUES ($1, lower($2), $3, $4, $5, $6) RETURNING id`,
    [metin(b.ad_soyad), metin(b.kullanici_adi), oturum.sifreOzet(String(b.sifre)), ['yonetici', 'muhasebe'].includes(b.rol) ? b.rol : 'teknisyen',
      b.ekip_id || null, metin(b.telefon)]));
  });

  r.get('/sifre-istekleri', Y, async () => (await db.query(`SELECT id, ad_soyad, kullanici_adi, telefon, sifre_istegi FROM kullanicilar
    WHERE aktif AND sifre_istegi > now() - interval '7 days' ORDER BY sifre_istegi DESC`)).rows);
  // Geçici şifre: yönetici verir (şifremi unuttum isteğine cevap); kullanıcı ilk girişte kendi şifresini belirler
  r.post('/kullanicilar/:id/gecici-sifre', Y, async (req) => {
    const ABC = 'abcdefghjkmnpqrstuvwxyz23456789'; // karışan harfler yok (l, 1, o, 0, i)
    const parca = (n) => Array.from({ length: n }, () => ABC[require('crypto').randomInt(ABC.length)]).join('');
    const sifre = `${parca(4)}-${parca(4)}`;
    const k = (await db.query('SELECT id, ad_soyad, telefon FROM kullanicilar WHERE id = $1', [req.params.id])).rows[0];
    if (!k) throw web.hata(404, 'Kullanıcı bulunamadı.');
    await db.islem(req.kullanici.id, async (q) => {
      await q('UPDATE kullanicilar SET sifre_hash = $2, sifre_degistirmeli = true, sifre_istegi = NULL WHERE id = $1', [k.id, oturum.sifreOzet(sifre)]);
      await q('DELETE FROM oturumlar WHERE kullanici_id = $1', [k.id]);
    });
    return { sifre, ad_soyad: k.ad_soyad, telefon: k.telefon };
  });

  r.put('/kullanicilar/:id', Y, async (req) => {
    const b = req.body;
    if (Number(req.params.id) === req.kullanici.id && (b.aktif === false || b.rol === 'teknisyen')) {
      throw web.hata(400, 'Kendi yönetici hesabınızı pasif yapamaz veya teknisyene çeviremezsiniz.');
    }
    await db.islem(req.kullanici.id, async (q) => {
      await q(`UPDATE kullanicilar SET ad_soyad = coalesce($2, ad_soyad), rol = coalesce($3::kullanici_rol, rol),
               ekip_id = $4, telefon = $5, aktif = coalesce($6, aktif) WHERE id = $1`,
      [req.params.id, metin(b.ad_soyad), b.rol || null, b.ekip_id || null, metin(b.telefon), b.aktif ?? null]);
      if (metin(b.sifre)) {
        if (String(b.sifre).length < 8) throw web.hata(400, 'Şifre en az 8 karakter olmalı.');
        await q('UPDATE kullanicilar SET sifre_hash = $2, sifre_istegi = NULL WHERE id = $1', [req.params.id, oturum.sifreOzet(String(b.sifre))]);
        await q('DELETE FROM oturumlar WHERE kullanici_id = $1', [req.params.id]);
      }
      if (b.aktif === false) await q('DELETE FROM oturumlar WHERE kullanici_id = $1', [req.params.id]);
    });
    return { tamam: true };
  });

  // Denetim kaydı (son 500)
  r.get('/denetim', Y, async (req) => (await db.query(`
    SELECT d.id, d.zaman, d.tablo, d.kayit_id, d.islem, d.eski, d.yeni, k.ad_soyad
    FROM denetim_kaydi d LEFT JOIN kullanicilar k ON k.id = d.kullanici_id
    WHERE ($1::text IS NULL OR d.tablo = $1) AND ($2::bigint IS NULL OR d.kayit_id = $2)
    ORDER BY d.id DESC LIMIT 500`, [req.query.tablo || null, req.query.kayit_id || null])).rows);

  // ---------- Yeni döneme temiz başlangıç (tek seferlik) ----------
  // Kalır: cari kartlar, Notlar (+ fotoğrafları), takvim notları, kullanıcılar, ekipler, firma ayarları, şablonlar,
  //        kasa / banka hesap tanımları, tedarikçi bayi hesapları, ekip mesajları, işlem kayıtları.
  // Silinir: stok kartları ve hareketleri, cari hareketler (bakiyeler), işler / havuz / dış servis, satış fişleri,
  //          alış faturaları, teklif / proforma, kasa / banka hareketleri, e-Fatura listesi, müşteri cihazları, teklif çalışma.
  // Önce silinecek her şey JSON olarak arşivlenir (dosyalar/yedek/temiz-baslangic-*.json.gz).
  const TEMIZ_TABLOLAR = ['fatura_odeme', 'efatura_icerik', 'resmi_faturalar', 'teklif_satirlari', 'teklifler',
    'satis_fisi_satirlari', 'alis_faturasi_satirlari', 'is_malzemeleri', 'is_fotograflari', 'teslim_onaylari', 'is_gecmisi',
    'dis_servis', 'envanter', 'stok_hareketleri', 'finans_hareketleri', 'cari_hareketler', 'satis_fisleri', 'alis_faturalari',
    'isler', 'urun_uyumluluk', 'urun_barkodlari', 'tedarikci_urun_eslesme', 'tedarikci_tercih', 'urunler', 'cari_fis_sayac',
    'teklif_calisma', 'silinenler'];
  const SAYI_SQL = `SELECT (SELECT count(*) FROM urunler) AS urun, (SELECT count(*) FROM cari_hareketler) AS cari_hareket,
      (SELECT count(*) FROM isler) AS is, (SELECT count(*) FROM satis_fisleri) AS fis, (SELECT count(*) FROM alis_faturalari) AS alis,
      (SELECT count(*) FROM teklifler) AS teklif, (SELECT count(*) FROM finans_hareketleri) AS finans,
      (SELECT count(*) FROM resmi_faturalar) AS efatura, (SELECT count(*) FROM envanter) AS cihaz,
      (SELECT count(*) FROM cariler) AS cari, (SELECT count(*) FROM notlar) AS notlar`;
  const sadeceYonetici = (req) => { if (req.kullanici.rol !== 'yonetici') throw web.hata(403, 'Bu işlemi yalnız yönetici yapabilir.'); };
  async function temizDurum() {
    const a = (await db.query("SELECT deger FROM ayarlar WHERE anahtar = 'temiz_baslangic'")).rows[0];
    try { return a ? JSON.parse(a.deger) : null; } catch { return null; }
  }
  r.get('/bakim/temiz-baslangic', Y, async (req) => {
    sadeceYonetici(req);
    const s = (await db.query(SAYI_SQL)).rows[0];
    return { yapildi: await temizDurum(), sayilar: Object.fromEntries(Object.entries(s).map(([k, v]) => [k, Number(v)])) };
  });
  r.post('/bakim/temiz-baslangic', Y, async (req) => {
    sadeceYonetici(req);
    if (await temizDurum()) throw web.hata(400, 'Temiz başlangıç daha önce yapıldı.');
    const onay = String(req.body?.onay || '').trim().toLocaleUpperCase('tr');
    if (onay !== 'TEMİZLE' && onay !== 'TEMIZLE') throw web.hata(400, 'Onay için kutuya TEMİZLE yazın.');
    const k = (await db.query('SELECT sifre_hash FROM kullanicilar WHERE id = $1', [req.kullanici.id])).rows[0];
    if (!oturum.sifreDogru(String(req.body?.sifre || ''), k.sifre_hash)) throw web.hata(400, 'Şifreniz hatalı.');
    const fs = require('node:fs'); const path = require('node:path'); const zlib = require('node:zlib');
    // 1) Arşiv
    const zamanDamgasi = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
    const arsivKlasor = path.join(AYAR.dosyaKlasor, 'yedek'); fs.mkdirSync(arsivKlasor, { recursive: true });
    const arsivYol = path.join(arsivKlasor, `temiz-baslangic-${zamanDamgasi}.json.gz`);
    const arsiv = { zaman: new Date().toISOString(), kullanici: req.kullanici.ad_soyad, tablolar: {} };
    for (const t of TEMIZ_TABLOLAR) arsiv.tablolar[t] = (await db.query(`SELECT * FROM ${t}`)).rows;
    arsiv.notlar_is_id = (await db.query('SELECT id, is_id FROM notlar WHERE is_id IS NOT NULL')).rows;
    fs.writeFileSync(arsivYol, zlib.gzipSync(JSON.stringify(arsiv)));
    const dosyalar = [
      ...arsiv.tablolar.is_fotograflari.map((x) => x.dosya_yolu),
      ...arsiv.tablolar.teslim_onaylari.flatMap((x) => [x.imza_dosya, x.pdf_dosya]),
      ...arsiv.tablolar.urunler.map((x) => x.resim),
    ].filter(Boolean);
    // 2) Silme: tablo sahibi olarak, tek işlemde; silme engeli yalnız bu işlem için kapatılır (hata olursa hepsi geri alınır)
    const sayilar = {};
    const b = await db.ham();
    try {
      if (b.rol) { await b.query('RESET ROLE'); b.rol = null; }
      await b.query('BEGIN');
      await b.query("SELECT set_config('app.kullanici_id', $1, true)", [String(req.kullanici.id)]);
      // Silinen tablolardaki kural tetikleyicileri (silme engeli, kilitli fiş vb.) yalnız bu işlem için kapatılır;
      // masaüstü eşitleme tetikleyicisi (es_kaydet) açık kalır ki silmeler bilgisayardaki kopyaya da gitsin.
      const engelli = (await b.query(`SELECT c.relname, t.tgname FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid
        WHERE NOT t.tgisinternal AND t.tgenabled <> 'D' AND t.tgname <> 'es_kaydet' AND c.relname = ANY(string_to_array($1, ','))`, [TEMIZ_TABLOLAR.join(',')])).rows;
      for (const x of engelli) await b.query(`ALTER TABLE ${x.relname} DISABLE TRIGGER "${x.tgname}"`);
      await b.query('UPDATE notlar SET is_id = NULL WHERE is_id IS NOT NULL');
      // Yabancı anahtar sırasına göre: silinemeyeni sona bırak, ilerleme kalmayana kadar dene
      let kalan = [...TEMIZ_TABLOLAR];
      for (let tur = 0; kalan.length && tur < 12; tur++) {
        const sonraki = [];
        for (const t of kalan) {
          await b.query('SAVEPOINT sp');
          try { sayilar[t] = (await b.query(`DELETE FROM ${t}`)).rowCount; await b.query('RELEASE SAVEPOINT sp'); }
          catch (e) { await b.query('ROLLBACK TO SAVEPOINT sp'); if (e.code !== '23503') throw e; sonraki.push(t); }
        }
        if (sonraki.length === kalan.length) throw new Error(`Silinemedi (bağlı kayıt): ${sonraki.join(', ')}`);
        kalan = sonraki;
      }
      for (const x of engelli) await b.query(`ALTER TABLE ${x.relname} ENABLE TRIGGER "${x.tgname}"`);
      for (const sq of ['satis_fis_no_seq', 'teklif_no_seq', 'proforma_no_seq']) await b.query(`ALTER SEQUENCE IF EXISTS ${sq} RESTART`);
      await b.query("INSERT INTO ayarlar (anahtar, deger) VALUES ('temiz_baslangic', $1) ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger",
        [JSON.stringify({ zaman: new Date().toISOString(), kullanici: req.kullanici.ad_soyad, arsiv: path.basename(arsivYol), sayilar })]);
      await b.query('COMMIT');
    } catch (e) {
      try { await b.query('ROLLBACK'); } catch { b.kapat(); }
      throw web.hata(500, `Temizlik yapılamadı, hiçbir şey silinmedi: ${e.message}`);
    } finally { db.birak(b); }
    // 3) Silinen kayıtların dosyaları (not fotoğrafları, kaşe / logo kalır)
    let silinenDosya = 0;
    for (const d of dosyalar) { const h = web.guvenliYol(AYAR.dosyaKlasor, d); if (h) try { fs.unlinkSync(h); silinenDosya++; } catch { /* */ } }
    console.log(`[temiz-baslangic] ${req.kullanici.ad_soyad}: ${JSON.stringify(sayilar)} · arşiv ${arsivYol}`);
    return { tamam: true, sayilar, arsiv: path.basename(arsivYol), silinen_dosya: silinenDosya, kalan: (await db.query(SAYI_SQL)).rows[0] };
  });
};

