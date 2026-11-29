'use strict';
// PC toplama: tedarikçi bayi panelleri (ivent, pcbayi) + kurallı konfigüratör + teklife aktarma
const b2b = require('../lib/b2b');
const { topla } = require('../lib/pcToplama');
const { sifrele } = require('../lib/sifre');
const yazim = require('../lib/yazim');
const { metin, sayi } = require('../lib/yardim');
const { kurGetir } = require('../lib/kur');

const KAYNAKLAR = { ivent: 'ivent2b.com', pcbayi: 'pcbayi.com' };

module.exports = (r, { db, web, AYAR, Y }) => {
  const kurAl = async () => {
    const a = (await db.query("SELECT anahtar, deger FROM ayarlar WHERE anahtar IN ('pc_kur')")).rows[0];
    let k = sayi(a?.deger);
    if (!k) { try { k = Number((await kurGetir())?.usd?.satis) || null; } catch { k = null; } }
    return k || 50;
  };

  r.get('/pc-toplama/durum', Y, async () => {
    const hesap = (await db.query(`SELECT b.cari_id, b.kaynak, b.kullanici, b.aktif, b.son_deneme, b.son_basari, b.son_hata, b.urun_sayisi, c.unvan
      FROM tedarikci_b2b b JOIN cariler c ON c.id = b.cari_id ORDER BY b.kaynak`)).rows;
    const katalog = (await db.query(`SELECT kaynak, count(*)::int AS adet, count(*) FILTER (WHERE stok > 0)::int AS stoklu, max(guncelleme) AS guncelleme FROM pc_katalog GROUP BY kaynak`)).rows;
    return { hesap, katalog, kur: await kurAl(), calisiyor: b2b.calisiyor(), kaynaklar: KAYNAKLAR };
  });

  r.post('/pc-toplama/guncelle', Y, async (req) => {
    const n = (await db.query('SELECT count(*)::int AS n FROM tedarikci_b2b WHERE aktif')).rows[0].n;
    if (!n) throw web.hata(400, 'Önce bir tedarikçi carisine bayi paneli girişi ekleyin (Cariler → tedarikçi → Bayi paneli).');
    if (!b2b.calisiyor()) b2b.guncelle(db, { kaynak: req.body?.kaynak || null, log: (m) => console.log('[pc-toplama]', m) }).catch((e) => console.error('[pc-toplama]', e.message));
    return { basladi: true };
  });

  r.post('/pc-toplama/topla', Y, async (req) => {
    const istek = metin(req.body?.istek);
    if (!istek) throw web.hata(400, 'Ne toplanacağını yazın.');
    const satirlar = (await db.query('SELECT * FROM pc_katalog WHERE stok > 0')).rows.map((x) => ({ ...x, fiyat: Number(x.fiyat) }));
    if (!satirlar.length) throw web.hata(400, 'Tedarikçi listesi boş. "Şimdi güncelle" ile listeyi çekin.');
    const kur = sayi(req.body?.kur) || await kurAl();
    const s = topla(satirlar, istek, { kur, secenek: req.body?.secenek || null, onceki: req.body?.onceki || null });
    if (s.hata) throw web.hata(400, s.hata);
    return { ...s, kur };
  });

  // Seçilen parçalar için stok kartı bulur ya da açar (üretici koduyla); teklif satırları bu kartlara bağlanır
  r.post('/pc-toplama/kartlar', Y, async (req) => {
    const parcalar = Array.isArray(req.body?.parcalar) ? req.body.parcalar.slice(0, 20) : [];
    const kur = sayi(req.body?.kur) || await kurAl();
    if (!parcalar.length) throw web.hata(400, 'Parça yok.');
    return db.islem(req.kullanici.id, async (q) => {
      const sonuc = [];
      for (const p of parcalar) {
        const k = (await q.bir('SELECT kaynak, urun_no, kod, ad, fiyat, para FROM pc_katalog WHERE kaynak = $1 AND urun_no = $2', [p.kaynak, String(p.urun_no)]));
        if (!k) throw web.hata(400, `"${p.ad || p.urun_no}" tedarikçi listesinde artık yok; yeniden toplayın.`);
        const kod = metin(k.kod);
        let u = kod ? await q.bir('SELECT id, ad FROM urunler WHERE lower(kod) = lower($1)', [kod]) : null;
        if (!u && kod) u = await q.bir('SELECT u.id, u.ad FROM urun_barkodlari b JOIN urunler u ON u.id = b.urun_id WHERE lower(b.barkod) = lower($1)', [kod]);
        const maliyet = Math.round((k.para === 'TRY' ? Number(k.fiyat) : Number(k.fiyat) * kur) * 100) / 100;
        if (!u) {
          u = await q.bir(`INSERT INTO urunler (kod, ad, birim, kdv_orani, tur, ana_grup, ort_maliyet, olusturan_id)
            VALUES ($1, $2, 'Adet', 20, 'urun', 'Bilgisayar Bileşenleri', $3, $4) RETURNING id, ad`,
          [kod || null, await yazim.urunAdi(db, k.ad), maliyet, req.kullanici.id]);
        }
        sonuc.push({ urun_id: u.id, ad: u.ad, maliyet });
      }
      return { kartlar: sonuc };
    });
  });

  // ---------- Tedarikçi carisinin bayi paneli hesabı ----------
  r.get('/cariler/:id/b2b', Y, async (req) => {
    const b = (await db.query('SELECT kaynak, kullanici, cari_kod, aktif, son_deneme, son_basari, son_hata, urun_sayisi FROM tedarikci_b2b WHERE cari_id = $1', [req.params.id])).rows[0];
    return { hesap: b || null, kaynaklar: KAYNAKLAR };
  });
  r.put('/cariler/:id/b2b', Y, async (req) => {
    const kaynak = req.body?.kaynak; const kullanici = metin(req.body?.kullanici); const cariKod = metin(req.body?.cari_kod); const sifre = req.body?.sifre ? String(req.body.sifre) : null;
    if (!KAYNAKLAR[kaynak]) throw web.hata(400, 'Bayi paneli seçin.');
    if (!kullanici) throw web.hata(400, 'Kullanıcı adı / e-posta boş olamaz.');
    const var_ = (await db.query('SELECT cari_id FROM tedarikci_b2b WHERE cari_id = $1', [req.params.id])).rows[0];
    const baska = (await db.query('SELECT cari_id FROM tedarikci_b2b WHERE kaynak = $1 AND cari_id <> $2', [kaynak, req.params.id])).rows[0];
    if (baska) throw web.hata(400, `${KAYNAKLAR[kaynak]} başka bir tedarikçi carisine bağlı.`);
    if (!var_ && !sifre) throw web.hata(400, 'Şifre boş olamaz.');
    await db.islem(req.kullanici.id, async (q) => {
      if (var_) await q(`UPDATE tedarikci_b2b SET kaynak = $2, kullanici = $3, sifre_sifreli = coalesce($4, sifre_sifreli), aktif = $5, cari_kod = $6, guncelleme = now(), son_hata = NULL WHERE cari_id = $1`,
        [req.params.id, kaynak, kullanici, sifre ? sifrele(sifre, AYAR.dosyaKlasor) : null, req.body?.aktif !== false, cariKod]);
      else await q('INSERT INTO tedarikci_b2b (cari_id, kaynak, kullanici, sifre_sifreli, aktif, cari_kod) VALUES ($1, $2, $3, $4, $5, $6)',
        [req.params.id, kaynak, kullanici, sifrele(sifre, AYAR.dosyaKlasor), req.body?.aktif !== false, cariKod]);
    });
    return { tamam: true };
  });
  r.delete('/cariler/:id/b2b', Y, async (req) => {
    await db.islem(req.kullanici.id, async (q) => {
      const b = await q.bir('DELETE FROM tedarikci_b2b WHERE cari_id = $1 RETURNING kaynak', [req.params.id]);
      if (b) await q('DELETE FROM pc_katalog WHERE kaynak = $1', [b.kaynak]);
    });
    return { tamam: true };
  });
};
