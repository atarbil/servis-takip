'use strict';
const yazim = require('../lib/yazim');
const { kurGetir } = require('../lib/kur');
const { zorunlu, metin, sayi, pozitif, gorselKaydet, sec, setIfadesi } = require('../lib/yardim');
const { hizliIsEkle } = require('../lib/hizliis');
const bildirim = require('../lib/bildirim');

// Pencereden girilen hizmet / işçilik / malzeme satırlarını fişin sonuna ekler (malzeme fiş onayında stoktan düşer)
async function fisSatirlariEkle(q, fisId, satirlar) {
  let sira = Number((await q.bir('SELECT coalesce(max(sira), -1) + 1 AS s FROM satis_fisi_satirlari WHERE fis_id = $1', [fisId])).s);
  for (const s of satirlar) {
    // Her kalem stok kartına bağlı olmalı (ürün ya da hizmet kartı)
    const urun = s.urun_id ? await q.bir('SELECT id, ad, birim, kdv_orani, onerilen_satis, tur FROM urunler WHERE id = $1', [s.urun_id]) : null;
    const stoksuz = !urun && ['iscilik', 'egitim', 'hizmet'].includes(s.tip) && metin(s.aciklama);
    if (!urun && !stoksuz) throw require('../lib/web').hata(400, `"${metin(s.aciklama) || 'Boş satır'}" bir stok kartına bağlı değil. Listeden ürün seçin ya da yeni stok kartı açın.`, 'KART_YOK');
    const tip = stoksuz ? s.tip : urun.tur === 'hizmet' ? 'hizmet' : 'urun';
    const fiyat = sayi(s.birim_fiyat, 'Fiyat');
    await q(`INSERT INTO satis_fisi_satirlari (fis_id, sira, tip, urun_id, aciklama, miktar, birim, birim_fiyat, iskonto_orani, kdv_orani, birim_maliyet, stoktan_dus)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 0, $9, 0, true)`,
    [fisId, sira++, tip, urun?.id || null, urun ? urun.ad : metin(s.aciklama), sayi(s.miktar, 'Miktar') || 1,
      yazim.birim(metin(s.birim) || urun?.birim || (tip === 'iscilik' || tip === 'egitim' ? 'Saat' : 'Adet')),
      fiyat ?? Number(urun?.onerilen_satis || 0),
      sayi(s.kdv_orani, 'KDV') ?? (urun ? Number(urun.kdv_orani) : 20)]);
  }
}
const doluSatirlar = (l) => (Array.isArray(l) ? l.filter((s) => s && (s.urun_id || metin(s.aciklama))) : []);

module.exports = (r, { db, web, AYAR, G, Y, telegram }) => {
  const yon = (req) => ['yonetici', 'muhasebe'].includes(req.kullanici.rol);

  // Teknisyen sadece kendi ekibinin işlerini görebilir ve sadece planlı/sahadaki işte işlem yapabilir
  async function isErisim(req, id, islemIcin = false) {
    const is = (await db.query('SELECT id, ekip_id, durum FROM isler WHERE id = $1', [id])).rows[0];
    if (!is) throw web.hata(404, 'İş bulunamadı.');
    if (yon(req)) return is;
    // Havuzdaki işi her teknisyen görebilir (işlem yapamaz; "ben alıyorum" ayrı)
    if (!islemIcin && is.durum === 'havuz') return is;
    if (!req.kullanici.ekip_id || is.ekip_id !== req.kullanici.ekip_id) throw web.hata(403, 'Bu iş sizin ekibinize ait değil.');
    if (islemIcin && !['planlandi', 'sahada'].includes(is.durum)) throw web.hata(400, 'Bu iş üzerinde artık işlem yapılamaz.');
    return is;
  }

  const LISTE_SQL = `
    SELECT i.id, i.baslik, i.durum, i.oncelik, i.adres, i.iletisim_ad, i.iletisim_tel, i.plan_baslangic, i.plan_bitis,
           i.ekip_id, e.ad AS ekip_ad, e.renk AS ekip_renk, i.cari_id, c.unvan AS cari_unvan, c.telefon AS cari_telefon,
           i.olusturma, i.bitis_zamani, i.ham_mesaj
    FROM isler i LEFT JOIN cariler c ON c.id = i.cari_id LEFT JOIN ekipler e ON e.id = i.ekip_id`;

  // ---------- Listeler ----------
  r.get('/isler', Y, async (req) => {
    const k = []; const p = [];
    const ekle = (sql, v) => { p.push(v); k.push(sql.replace('?', '$' + p.length)); };
    if (req.query.durum) ekle('i.durum = ANY(string_to_array(?, \',\')::is_durum[])', req.query.durum);
    if (req.query.cari_id) ekle('i.cari_id = ?', req.query.cari_id);
    if (req.query.ekip_id) ekle('i.ekip_id = ?', req.query.ekip_id);
    if (req.query.bas) ekle('coalesce(i.plan_baslangic, i.olusturma) >= ?::date', req.query.bas);
    if (req.query.bit) ekle('coalesce(i.plan_baslangic, i.olusturma) < ?::date + 1', req.query.bit);
    if (req.query.q) {
      p.push(req.query.q); const n = '$' + p.length;
      k.push(`(i.baslik ILIKE '%' || ${n} || '%' OR arama_metni(c.unvan) LIKE '%' || arama_metni(${n}) || '%' OR i.adres ILIKE '%' || ${n} || '%' OR i.id::text = ${n})`);
    }
    const sql = `${LISTE_SQL} ${k.length ? 'WHERE ' + k.join(' AND ') : ''}
      ORDER BY coalesce(i.plan_baslangic, i.olusturma) DESC LIMIT ${Math.min(Number(req.query.limit) || 200, 1000)}`;
    return (await db.query(sql, p)).rows;
  });

  // Havuz: yönetici, muhasebe ve teknisyen görür
  r.get('/havuz', G, async (req) => (await db.query(`
    SELECT h.*, extract(epoch FROM h.bekleme)::int AS bekleme_sn FROM v_is_havuzu h
    ${Number(req.query.limit) > 0 ? `LIMIT ${Math.min(Math.floor(Number(req.query.limit)), 1000)}` : ''}`)).rows);

  // Teknisyen ana ekranı: ekibin planlı/sahadaki işleri + bugün tamamlananlar
  r.get('/islerim', G, async (req) => {
    const ekip = yon(req) ? (req.query.ekip_id || null) : req.kullanici.ekip_id;
    if (!ekip && !yon(req)) return [];
    return (await db.query(`${LISTE_SQL}
      WHERE ($1::bigint IS NULL OR i.ekip_id = $1)
        AND (i.durum IN ('planlandi', 'sahada')
             OR (i.durum IN ('tamamlandi', 'fis_kesildi') AND i.bitis_zamani >= current_date))
      ORDER BY (i.durum = 'sahada') DESC, i.plan_baslangic`, [ekip])).rows;
  });

  // ---------- Detay ----------
  r.get('/isler/:id', G, async (req) => {
    await isErisim(req, req.params.id);
    const id = req.params.id;
    const is = (await db.query(`
      SELECT i.*, c.unvan AS cari_unvan, c.telefon AS cari_telefon, c.adres AS cari_adres, c.yetkili AS cari_yetkili,
             e.ad AS ekip_ad, e.renk AS ekip_renk, ko.ad_soyad AS olusturan,
             CASE WHEN ev.id IS NOT NULL THEN json_build_object('id', ev.id, 'tur', ev.tur, 'marka', ev.marka, 'model', ev.model, 'seri_no', ev.seri_no,
               'konum', ev.konum, 'ip_adresi', ev.ip_adresi, 'garanti_bitis', ev.garanti_bitis) END AS cihaz
      FROM isler i LEFT JOIN cariler c ON c.id = i.cari_id LEFT JOIN ekipler e ON e.id = i.ekip_id
      LEFT JOIN envanter ev ON ev.id = i.envanter_id
      LEFT JOIN kullanicilar ko ON ko.id = i.olusturan_id WHERE i.id = $1`, [id])).rows[0];
    const maliyetAlani = yon(req) ? ', m.birim_maliyet, round(m.miktar * m.birim_maliyet, 2) AS tutar' : '';
    const [gecmis, malzemeler, fotolar, teslim] = await Promise.all([
      db.query(`SELECT g.zaman, g.eski_durum, g.yeni_durum, g.aciklama, k.ad_soyad
                FROM is_gecmisi g LEFT JOIN kullanicilar k ON k.id = g.kullanici_id WHERE g.is_id = $1 ORDER BY g.zaman`, [id]),
      db.query(`SELECT m.id, m.urun_id, u.ad, u.kod, u.birim, m.miktar, m.sahada_eklendi, m.barkodla_eklendi, u.onay_bekliyor,
                       m.zaman, k.ad_soyad AS ekleyen ${maliyetAlani}
                FROM is_malzemeleri m JOIN urunler u ON u.id = m.urun_id LEFT JOIN kullanicilar k ON k.id = m.ekleyen_id
                WHERE m.is_id = $1 ORDER BY m.zaman`, [id]),
      db.query(`SELECT f.id, f.dosya_yolu, f.aciklama, f.zaman, k.ad_soyad FROM is_fotograflari f
                LEFT JOIN kullanicilar k ON k.id = f.ekleyen_id WHERE f.is_id = $1 ORDER BY f.zaman`, [id]),
      db.query(`SELECT t.*, k.ad_soyad AS teknisyen FROM teslim_onaylari t LEFT JOIN kullanicilar k ON k.id = t.teknisyen_id
                WHERE t.is_id = $1`, [id]),
    ]);
    const sonuc = { ...is, gecmis: gecmis.rows, malzemeler: malzemeler.rows, fotograflar: fotolar.rows, teslim: teslim.rows[0] || null };
    // İşin satış fişlerindeki kalemler (iptal hariç): iş özetinde "ne kullanıldı". Fiyat yalnız yönetici / muhasebeye.
    const fiyatAlani = yon(req) ? `, s.birim_fiyat, round(s.miktar * s.birim_fiyat * (1 - coalesce(s.iskonto_orani, 0) / 100), 2) AS tutar` : '';
    sonuc.fis_satirlari = (await db.query(`SELECT f.id AS fis_id, f.fis_no, f.durum AS fis_durum, s.tip, s.urun_id, s.aciklama, s.miktar, s.birim,
        s.stoktan_dus ${fiyatAlani}
      FROM satis_fisleri f JOIN satis_fisi_satirlari s ON s.fis_id = f.id
      WHERE f.is_id = $1 AND f.durum <> 'iptal' ORDER BY f.id, s.sira, s.id`, [id])).rows;
    if (yon(req)) {
      sonuc.fisler = (await db.query(`SELECT id, fis_no, durum, genel_toplam, tarih FROM satis_fisleri WHERE is_id = $1 ORDER BY id`, [id])).rows;
      sonuc.karlilik = (await db.query('SELECT malzeme_maliyeti, satis_kdv_haric, kar, kar_orani, maliyetsiz_kalem FROM v_is_karlilik WHERE is_id = $1', [id])).rows[0];
    } else {
      delete sonuc.ham_mesaj;
    }
    return sonuc;
  });

  // ---------- Oluşturma ----------
  r.post('/isler', Y, async (req) => {
    const b = req.body;
    zorunlu(b, { baslik: 'İş başlığı' });
    if (!Number(b.cari_id)) throw web.hata(400, 'Cari seçin (yoksa "Yeni cari" ile açın).');
    if (b.plan_baslangic && !b.ekip_id) throw web.hata(400, 'Takvime eklemek için ekip seçin.');
    return db.islem(req.kullanici.id, async (q) => {
      const { id } = await q.bir(`SELECT is_olustur($1, $2, $3, $4, $5, $6, $7::smallint, $8, $9, $10, $11) AS id`, [
        metin(b.baslik), metin(b.ham_mesaj), b.cari_id || null, metin(b.adres), metin(b.iletisim_ad), metin(b.iletisim_tel),
        b.oncelik || 2, b.plan_baslangic || null, b.plan_bitis || null, b.ekip_id || null, metin(b.aciklama)]);
      bildirim.isOlayi(db, id, req.kullanici.id);
      return { id };
    });
  });

  // Telefonla gelen işi tek mesajla havuza ekleme: telefon numarasından müşteri otomatik bulunur
  // İşi tanımlarken ekibe verilecek malzeme de eklenebilir (stoktan düşer; işte "verildi" olarak görünür)
  r.post('/isler/hizli', Y, async (req) => {
    const mesaj = metin(req.body.mesaj);
    if (!mesaj) throw web.hata(400, 'Mesaj boş olamaz.');
    const malzemeler = (Array.isArray(req.body.malzemeler) ? req.body.malzemeler : []).filter((m) => m && m.urun_id);
    return db.islem(req.kullanici.id, async (q) => {
      const sonuc = await hizliIsEkle(db, req.kullanici.id, mesaj, {
        oncelik: Number(req.body.oncelik) || undefined, planBaslangic: req.body.plan_baslangic || null, ekipId: req.body.ekip_id || null,
        cariId: Number(req.body.cari_id) || null, cariZorunlu: true, q,
      });
      for (const m of malzemeler) await q('SELECT is_malzeme_ekle($1, $2, $3, false, false)', [sonuc.id, Number(m.urun_id), pozitif(m.miktar ?? 1, 'Miktar')]);
      return { ...sonuc, malzeme: malzemeler.length };
    });
  });

  // Teknisyen iş ekler: havuza düşer (yöneticiye Telegram bildirimi); "Bu işi ben yapıyorum" → bugün kendi ekibine planlanır
  r.post('/isler/teknisyen', G, async (req) => {
    if (req.kullanici.rol !== 'teknisyen') throw web.hata(403, 'Bu işlem teknisyenler içindir.');
    const mesaj = metin(req.body.mesaj);
    if (!mesaj) throw web.hata(400, 'Ne istendiğini yazın.');
    const ben = !!req.body.ben;
    if (ben && !req.kullanici.ekip_id) throw web.hata(400, 'Hesabınız bir ekibe bağlı değil; iş havuza eklensin.');
    const sonuc = await hizliIsEkle(db, req.kullanici.id, mesaj, {
      oncelik: Number(req.body.oncelik) || undefined, kaynak: 'teknisyen', cariId: Number(req.body.cari_id) || null, cariZorunlu: true,
      planBaslangic: ben ? new Date().toISOString() : null, ekipId: ben ? req.kullanici.ekip_id : null,
    });
    telegram?.bildirArkada('yeni_is', async () => `🆕 <b>${req.kullanici.ad_soyad}</b> iş ekledi${ben ? ' (kendisi yapıyor)' : ' — havuzda'}:\n${mesaj}${sonuc.cari ? `\nMüşteri: ${sonuc.cari.unvan}` : ''}`);
    return { ...sonuc, ben };
  });

  // "İşi ben yaptım": iş tamamlandı olarak açılır, verilen hizmet ve malzemelerle o cariye taslak satış fişi kesilir.
  // Fiyatlar fişte yazılır; fiş onaylanınca cari borçlanır, malzeme stoktan düşer (mevcut kurallar).
  r.post('/isler/ofis', Y, async (req) => {
    const b = req.body || {};
    const mesaj = metin(b.mesaj);
    if (!mesaj) throw web.hata(400, 'İşin açıklamasını yazın.');
    const cariId = Number(b.cari_id);
    if (!cariId) throw web.hata(400, 'Cari seçin.');
    const satirlar = doluSatirlar(b.satirlar);
    if (!satirlar.length) throw web.hata(400, 'En az bir hizmet veya malzeme satırı girin.');
    const kur = await kurGetir().catch(() => null);
    return db.islem(req.kullanici.id, async (q) => {
      const is = await hizliIsEkle(db, req.kullanici.id, mesaj, { oncelik: Number(b.oncelik) || undefined, cariId, cariZorunlu: true, q });
      await q("SELECT set_config('app.gecmis_notu', 'Ofiste tamamlandı (hizmet/malzeme girildi)', true)");
      await q(`UPDATE isler SET durum = 'tamamlandi', plan_baslangic = coalesce(plan_baslangic, now() - interval '1 minute'), plan_bitis = NULL,
                 baslama_zamani = coalesce(baslama_zamani, now()), bitis_zamani = now(),
                 teknisyen_notu = coalesce(teknisyen_notu, $2) WHERE id = $1`, [is.id, metin(b.not)]);
      await q("SELECT set_config('app.gecmis_notu', '', true)");
      const f = await q.bir(`INSERT INTO satis_fisleri (cari_id, is_id, tarih, aciklama, olusturan_id)
        VALUES ($1, $2, current_date, $3, $4) RETURNING id`, [cariId, is.id, is.baslik, req.kullanici.id]);
      await fisSatirlariEkle(q, f.id, satirlar);
      // Dövizli ürünler (fiyatı elle girilmediyse) günün kuruyla TL'ye çevrilir
      await q('SELECT fis_doviz_uygula($1, $2, $3)', [f.id, kur?.usd?.satis || null, kur?.eur?.satis || null]);
      return { is_id: is.id, fis_id: f.id, cari: is.cari, baslik: is.baslik };
    });
  });

  r.put('/isler/:id', Y, async (req) => {
    const alanlar = sec(req.body, ['baslik', 'aciklama', 'adres', 'iletisim_ad', 'iletisim_tel', 'oncelik', 'cari_id', 'ham_mesaj', 'plan_bitis', 'teknisyen_notu', 'envanter_id']);
    if ('baslik' in alanlar && !metin(alanlar.baslik)) throw web.hata(400, 'İş başlığı boş olamaz.');
    if ('cari_id' in alanlar && !Number(alanlar.cari_id)) throw web.hata(400, 'İşin carisi kaldırılamaz; başka bir cari seçin.');
    if (!Object.keys(alanlar).length) return { tamam: true };
    await db.islem(req.kullanici.id, async (q) => {
      const { ifade, degerler } = setIfadesi(alanlar, 2);
      const s = await q(`UPDATE isler SET ${ifade} WHERE id = $1 AND durum NOT IN ('fis_kesildi')`, [req.params.id, ...degerler]);
      if (!s.rowCount) throw web.hata(400, 'Fişi kesilmiş iş düzenlenemez.');
    });
    return { tamam: true };
  });

  // ---------- Durum geçişleri ----------
  const fonk = (ad, ...argF) => async (req) => {
    await db.islem(req.kullanici.id, async (q) => {
      const args = [req.params.id, ...argF.map((f) => f(req.body))];
      await q(`SELECT ${ad}(${args.map((_, i) => '$' + (i + 1)).join(', ')})`, args);
    });
    return { tamam: true };
  };

  r.post('/isler/:id/planla', Y, async (req, res) => {
    zorunlu(req.body, { ekip_id: 'Ekip', baslangic: 'Başlangıç' });
    const once = (await db.query('SELECT ekip_id FROM isler WHERE id = $1', [req.params.id])).rows[0];
    const sonuc = await fonk('is_planla', (b) => b.ekip_id, (b) => b.baslangic, (b) => b.bitis || null)(req, res);
    if (String(once?.ekip_id || '') !== String(req.body.ekip_id)) bildirim.isOlayi(db, req.params.id, req.kullanici.id, { olay: 'atandi' });
    return sonuc;
  });
  // Teknisyen havuzdaki işi kendi ekibine alır: hemen (şimdi) planlanır, İşlerim'e düşer
  r.post('/isler/:id/ben-aliyorum', G, async (req) => {
    if (req.kullanici.rol === 'muhasebe') throw web.hata(403, 'Bu işlem muhasebe için değildir.');
    // Teknisyen kendi ekibine; yönetici kendi ekibine ya da (ekibi yoksa) seçtiği ekibe alır
    const ekipId = req.kullanici.ekip_id || (req.kullanici.rol === 'yonetici' ? Number(req.body?.ekip_id) || null : null);
    if (!ekipId) throw web.hata(400, 'Hesabınız bir ekibe bağlı değil.');
    const is = await db.islem(req.kullanici.id, async (q) => {
      const x = await q.bir('SELECT id, baslik, durum FROM isler WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!x) throw web.hata(404, 'İş bulunamadı.');
      if (x.durum !== 'havuz') throw web.hata(409, 'Bu iş artık havuzda değil (başka biri almış ya da planlanmış olabilir).');
      await q("SELECT set_config('app.gecmis_notu', $1, true)", [`${req.kullanici.ad_soyad} havuzdan aldı`]);
      await q('SELECT is_planla($1, $2, now(), NULL)', [x.id, ekipId]);
      await q("SELECT set_config('app.gecmis_notu', '', true)");
      await q('UPDATE isler SET havuzdan_alan_id = $2 WHERE id = $1', [x.id, req.kullanici.id]);
      return x;
    });
    telegram?.bildirArkada('yeni_is', async () => `🙋 <b>${req.kullanici.ad_soyad}</b> havuzdaki işi aldı:\n#${is.id} ${is.baslik}`);
    return { tamam: true, id: is.id };
  });
  // Teknisyen havuzdan aldığı işi (yanlışlıkla aldıysa) geri bırakır: malzeme / imza yoksa havuza döner
  r.post('/isler/:id/birak', G, async (req) => {
    if (req.kullanici.rol !== 'teknisyen') throw web.hata(403, 'Bu işlem teknisyenler içindir.');
    const is = await db.islem(req.kullanici.id, async (q) => {
      const x = await q.bir('SELECT id, baslik, durum, havuzdan_alan_id FROM isler WHERE id = $1 FOR UPDATE', [req.params.id]);
      if (!x) throw web.hata(404, 'İş bulunamadı.');
      if (String(x.havuzdan_alan_id) !== String(req.kullanici.id)) throw web.hata(403, 'Yalnız havuzdan kendi aldığınız işi bırakabilirsiniz.');
      if (!['planlandi', 'sahada'].includes(x.durum)) throw web.hata(409, 'Bu iş artık bırakılamaz.');
      if (await q.bir('SELECT 1 AS v FROM is_malzemeleri WHERE is_id = $1 LIMIT 1', [x.id])) throw web.hata(409, 'İşe malzeme eklenmiş; bırakmadan önce malzemeleri çıkarın.');
      if (await q.bir('SELECT 1 AS v FROM teslim_onaylari WHERE is_id = $1', [x.id])) throw web.hata(409, 'Müşteri imzası alınmış iş bırakılamaz.');
      await q('SELECT is_havuza_al($1, $2)', [x.id, `${req.kullanici.ad_soyad} bıraktı (yanlışlıkla almış)`]);
      await q('UPDATE isler SET havuzdan_alan_id = NULL WHERE id = $1', [x.id]);
      return x;
    });
    telegram?.bildirArkada('yeni_is', async () => `↩ <b>${req.kullanici.ad_soyad}</b> aldığı işi havuza geri bıraktı:\n#${is.id} ${is.baslik}`);
    return { tamam: true };
  });
  r.post('/isler/:id/havuza-al', Y, fonk('is_havuza_al', (b) => metin(b.neden)));
  r.post('/isler/:id/iptal', Y, async (req, res) => {
    zorunlu(req.body, { neden: 'İptal nedeni' });
    return fonk('is_iptal', (b) => metin(b.neden))(req, res);
  });
  r.post('/isler/:id/baslat', G, async (req, res) => { await isErisim(req, req.params.id, true); return fonk('is_baslat')(req, res); });
  // Sahadaki işi tamamla: teslim bilgisi (ad ya da telefon; imza isteğe bağlı) yoksa bu istekle yazılır.
  // İş kapanınca carisi varsa taslak satış fişi arka planda açılır (teknisyen fişi görmez; ofis fiyatlayıp onaylar).
  r.post('/isler/:id/tamamla', G, async (req) => {
    const is = await isErisim(req, req.params.id, true);
    const b = req.body || {};
    const kur = await kurGetir().catch(() => null);
    const sonuc = await db.islem(req.kullanici.id, async (q) => {
      if (!(await q.bir('SELECT 1 AS v FROM teslim_onaylari WHERE is_id = $1', [is.id]))) {
        const ad = metin(b.teslim_alan_ad); const tel = metin(b.teslim_alan_tel);
        if (!ad && !tel) throw web.hata(400, 'Kime teslim edildiğini / kime bilgi verildiğini yazın (ad ya da telefon).');
        await q(`INSERT INTO teslim_onaylari (is_id, teslim_alan_ad, teslim_alan_tel, musteri_notu, teknisyen_id) VALUES ($1, $2, $3, $4, $5)`,
          [is.id, ad, tel, metin(b.not), req.kullanici.id]);
      }
      await q('SELECT is_tamamla($1, $2)', [is.id, metin(b.not)]);
      const cari = (await q.bir('SELECT cari_id FROM isler WHERE id = $1', [is.id]))?.cari_id;
      let fisId = null;
      if (cari) {
        fisId = (await q.bir('SELECT satis_fisi_isten_olustur($1) AS id', [is.id])).id;
        await q('SELECT fis_doviz_uygula($1, $2, $3)', [fisId, kur?.usd?.satis || null, kur?.eur?.satis || null]);
      }
      return { tamam: true, fis_id: fisId };
    });
    telegram?.bildirArkada('is_tamamlandi', async () => `${await telegram.isTamamlandiMetni(req.params.id)}${sonuc.fis_id ? '\n🧾 Satış fişi taslağı hazır; fiyatları girip onaylayın.' : ''}`);
    return sonuc;
  });

  // ---------- Saha: malzeme ----------
  r.post('/isler/:id/malzeme', G, async (req) => {
    const is = await isErisim(req, req.params.id, true);
    const miktar = pozitif(req.body.miktar ?? 1, 'Miktar');
    const sahada = !yon(req); // ofisin eklediği "verildi", teknisyenin eklediği "ilave"
    return db.islem(req.kullanici.id, async (q) => {
      const barkod = metin(req.body.barkod);
      let urunId = req.body.urun_id ? Number(req.body.urun_id) : null;
      if (barkod) {
        const b = await q.bir('SELECT barkod_bul($1) AS urun_id', [barkod]);
        if (!b?.urun_id) return q.bir('SELECT is_malzeme_ekle_barkod($1, $2, $3) AS id', [is.id, barkod, miktar]); // tanımsız barkod hatası
        urunId = Number(b.urun_id);
      }
      // Sabit çipler ("Servis", "Kurulum İşçiliği"): aynı adlı kart varsa o (önce hizmet kartı), yoksa hizmet kartı açılır (stok tutulmaz)
      const sabitAd = SABIT_KALEM[req.body.sabit];
      if (!urunId && sabitAd) {
        const h = await q.bir(`SELECT id FROM urunler WHERE aktif AND arama_metni(ad) = arama_metni($1)
          ORDER BY (tur = 'hizmet') DESC, id LIMIT 1`, [sabitAd]);
        urunId = Number(h ? h.id : (await q.bir("INSERT INTO urunler (ad, birim, tur, kdv_orani) VALUES ($1, 'Adet', 'hizmet', 20) RETURNING id", [sabitAd])).id);
      }
      if (!urunId) zorunlu(req.body, { urun_id: 'Ürün' });
      const urun = await q.bir('SELECT ad, birim FROM urunler WHERE id = $1', [urunId]);
      // birlestir: aynı ürün bu işte zaten varsa yeni satır açılmaz, miktarı artar
      if (req.body.birlestir) {
        const v = await q.bir(`SELECT id, miktar FROM is_malzemeleri WHERE is_id = $1 AND urun_id = $2 AND sahada_eklendi = $3
          ORDER BY id DESC LIMIT 1 FOR UPDATE`, [is.id, urunId, sahada]);
        if (v) {
          await q('SELECT is_malzeme_miktar($1, $2)', [v.id, Number(v.miktar) + miktar]);
          return { id: v.id, birlesti: true, onceki: Number(v.miktar), miktar: Number(v.miktar) + miktar, ad: urun?.ad, birim: urun?.birim };
        }
      }
      const x = barkod
        ? await q.bir('SELECT is_malzeme_ekle($1, $2, $3, true, $4) AS id', [is.id, urunId, miktar, sahada])
        : await q.bir('SELECT is_malzeme_ekle($1, $2, $3, false, $4) AS id', [is.id, urunId, miktar, sahada]);
      return { id: x.id, birlesti: false, miktar, ad: urun?.ad, birim: urun?.birim };
    });
  });

  const SABIT_KALEM = { servis: 'Servis', kurulum: 'Kurulum İşçiliği' };
  // Malzeme miktarı (− / + düğmeleri, geri al)
  r.put('/malzeme/:id', G, async (req) => {
    const m = (await db.query('SELECT is_id FROM is_malzemeleri WHERE id = $1', [req.params.id])).rows[0];
    if (!m) throw web.hata(404, 'Malzeme bulunamadı.');
    await isErisim(req, m.is_id, !yon(req));
    const miktar = Number(req.body.miktar);
    if (!Number.isFinite(miktar) || miktar < 0) throw web.hata(400, 'Geçerli bir miktar girin.');
    await db.islem(req.kullanici.id, (q) => q('SELECT is_malzeme_miktar($1, $2)', [req.params.id, miktar]));
    return { tamam: true };
  });

  // Hızlı ekleme önerileri: bu kullanıcının son kullandıkları + bu müşteride daha önce kullanılanlar
  r.get('/isler/:id/malzeme-onerileri', G, async (req) => {
    const is = await isErisim(req, req.params.id);
    const alan = 'u.id, u.kod, u.ad, u.birim, u.tur, u.stok_miktari, u.onay_bekliyor';
    const son = (await db.query(`SELECT ${alan} FROM urunler u JOIN (
        SELECT urun_id, max(zaman) AS z FROM is_malzemeleri WHERE ekleyen_id = $1 AND zaman > now() - interval '60 days' GROUP BY urun_id
      ) x ON x.urun_id = u.id WHERE u.aktif ORDER BY x.z DESC LIMIT 8`, [req.kullanici.id])).rows;
    const cari = (await db.query('SELECT cari_id FROM isler WHERE id = $1', [is.id])).rows[0]?.cari_id;
    const musteri = cari ? (await db.query(`SELECT ${alan} FROM urunler u JOIN (
        SELECT m.urun_id, count(*) AS n, max(m.zaman) AS z FROM is_malzemeleri m JOIN isler i ON i.id = m.is_id
        WHERE i.cari_id = $1 AND i.id <> $2 GROUP BY m.urun_id
      ) x ON x.urun_id = u.id WHERE u.aktif ORDER BY x.n DESC, x.z DESC LIMIT 8`, [cari, is.id])).rows : [];
    return { son, musteri };
  });

  r.post('/isler/:id/tanimsiz-urun', G, async (req) => {
    const is = await isErisim(req, req.params.id, true);
    zorunlu(req.body, { ad: 'Ürün açıklaması' });
    const miktar = pozitif(req.body.miktar ?? 1, 'Miktar');
    const ad = await yazim.urunAdi(db, metin(req.body.ad));
    const r2 = await db.islem(req.kullanici.id, (q) => q.bir(`SELECT sahada_urun_tanimla($1, $2, $3, $4, $5) AS id`,
      [is.id, ad, miktar, metin(req.body.barkod), metin(req.body.not)]));
    telegram?.bildirArkada('urun_onay', async () => {
      const m = (await db.query('SELECT urun_id FROM is_malzemeleri WHERE id = $1', [r2.id])).rows[0];
      return m ? telegram.urunOnayMetni(m.urun_id, is.id) : null;
    });
    return r2;
  });

  r.delete('/malzeme/:id', G, async (req) => {
    const m = (await db.query('SELECT is_id FROM is_malzemeleri WHERE id = $1', [req.params.id])).rows[0];
    if (!m) throw web.hata(404, 'Malzeme bulunamadı.');
    await isErisim(req, m.is_id, !yon(req));
    await db.islem(req.kullanici.id, (q) => q('SELECT is_malzeme_cikar($1)', [req.params.id]));
    return { tamam: true };
  });

  // ---------- Saha: fotoğraf ve teslim onayı ----------
  r.post('/isler/:id/foto', G, async (req) => {
    const is = await isErisim(req, req.params.id, !yon(req));
    const yol = gorselKaydet(AYAR.dosyaKlasor, req.body.veri, 'fotograflar');
    return db.islem(req.kullanici.id, (q) => q.bir(
      'INSERT INTO is_fotograflari (is_id, dosya_yolu, aciklama, ekleyen_id) VALUES ($1, $2, $3, $4) RETURNING id, dosya_yolu',
      [is.id, yol, metin(req.body.aciklama), req.kullanici.id]));
  });

  r.post('/isler/:id/teslim', G, async (req) => {
    const is = await isErisim(req, req.params.id, true);
    if (is.durum !== 'sahada') throw web.hata(400, 'Teslim onayı için önce işi başlatın.');
    if (!metin(req.body.teslim_alan_ad) && !metin(req.body.teslim_alan_tel)) throw web.hata(400, 'Teslim alan kişinin adını ya da telefonunu yazın.');
    const yol = req.body.imza ? gorselKaydet(AYAR.dosyaKlasor, req.body.imza, 'imzalar') : null;
    await db.islem(req.kullanici.id, async (q) => {
      const var_ = await q.bir('SELECT 1 FROM teslim_onaylari WHERE is_id = $1', [is.id]);
      if (var_) throw web.hata(400, 'Bu iş için teslim onayı zaten alınmış.');
      await q(`INSERT INTO teslim_onaylari (is_id, teslim_alan_ad, teslim_alan_tel, imza_dosya, musteri_notu, enlem, boylam, teknisyen_id)
               VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [is.id, metin(req.body.teslim_alan_ad), metin(req.body.teslim_alan_tel), yol, metin(req.body.musteri_notu),
          sayi(req.body.enlem), sayi(req.body.boylam), req.kullanici.id]);
    });
    return { tamam: true };
  });

  // Havuzdaki veya planlı işi ofisten kapatma ("Teslim et / Tamamla"): sahaya gitmeyen malzeme teslimi ya da hizmet + malzeme.
  // İş tamamlandı olur, o cariye taslak fiş açılır (işte sahada eklenmiş malzeme de fişe gelir). İmza isteğe bağlı.
  r.post('/isler/:id/teslim-et', Y, async (req) => {
    const b = req.body || {};
    const is = (await db.query('SELECT id, durum, cari_id, baslik FROM isler WHERE id = $1', [req.params.id])).rows[0];
    if (!is) throw web.hata(404, 'İş bulunamadı.');
    if (!['havuz', 'planlandi', 'sahada'].includes(is.durum)) throw web.hata(400, 'Bu iş zaten tamamlanmış veya iptal edilmiş.');
    const cariId = Number(b.cari_id) || is.cari_id;
    if (!cariId) throw web.hata(400, 'Cari seçin.');
    const satirlar = doluSatirlar(b.satirlar);
    const malzemeVar = (await db.query('SELECT 1 FROM is_malzemeleri WHERE is_id = $1 LIMIT 1', [is.id])).rows.length > 0;
    if (!satirlar.length && !malzemeVar) throw web.hata(400, 'En az bir hizmet veya malzeme satırı girin.');
    const teslimAlan = metin(b.teslim_alan_ad); const teslimTel = metin(b.teslim_alan_tel);
    const teslimVar = (await db.query('SELECT 1 FROM teslim_onaylari WHERE is_id = $1', [is.id])).rows.length > 0;
    if (!teslimVar && !teslimAlan && !teslimTel) throw web.hata(400, 'Kime teslim edildiğini / kime bilgi verildiğini yazın (ad ya da telefon).');
    if (b.imza && !teslimAlan) throw web.hata(400, 'İmza için teslim alan kişinin adını yazın.');
    const imzaYol = b.imza ? gorselKaydet(AYAR.dosyaKlasor, b.imza, 'imzalar') : null;
    const kur = await kurGetir().catch(() => null);
    return db.islem(req.kullanici.id, async (q) => {
      if (cariId !== is.cari_id) {
        if (!(await q.bir('SELECT 1 FROM cariler WHERE id = $1', [cariId]))) throw web.hata(400, 'Cari bulunamadı.');
        await q('UPDATE isler SET cari_id = $2 WHERE id = $1', [is.id, cariId]);
      }
      await q("SELECT set_config('app.gecmis_notu', $1, true)", [`Ofisten tamamlandı${teslimAlan ? ' · teslim alan: ' + teslimAlan : ''}`]);
      await q(`UPDATE isler SET durum = 'tamamlandi', plan_baslangic = coalesce(plan_baslangic, now() - interval '1 minute'),
                 baslama_zamani = coalesce(baslama_zamani, now()), bitis_zamani = now(),
                 teknisyen_notu = coalesce(teknisyen_notu, $2) WHERE id = $1`, [is.id, metin(b.not)]);
      await q("SELECT set_config('app.gecmis_notu', '', true)");
      if (!teslimVar) {
        await q(`INSERT INTO teslim_onaylari (is_id, teslim_alan_ad, teslim_alan_tel, imza_dosya, musteri_notu, teknisyen_id) VALUES ($1, $2, $3, $4, $5, $6)`,
          [is.id, teslimAlan, teslimTel, imzaYol, metin(b.not), req.kullanici.id]);
      }
      const f = await q.bir('SELECT satis_fisi_isten_olustur($1) AS id', [is.id]);
      await fisSatirlariEkle(q, f.id, satirlar);
      await q('SELECT fis_doviz_uygula($1, $2, $3)', [f.id, kur?.usd?.satis || null, kur?.eur?.satis || null]);
      return { is_id: is.id, fis_id: f.id, imza: !!imzaYol };
    });
  });

  // ---------- Fiş ----------
  r.post('/isler/:id/fis', Y, async (req) => {
    const kur = await kurGetir().catch(() => null);
    return db.islem(req.kullanici.id, async (q) => {
      const f = await q.bir('SELECT satis_fisi_isten_olustur($1) AS id', [req.params.id]);
      // Dövizli ürünler güncel TCMB satış kuruyla TL'ye çevrilir
      await q('SELECT fis_doviz_uygula($1, $2, $3)', [f.id, kur?.usd?.satis || null, kur?.eur?.satis || null]);
      return f;
    });
  });
};
