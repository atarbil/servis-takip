'use strict';
// Servis Takip - uygulama sunucusu (bağımlılıksız Node.js)
const http = require('node:http');
const path = require('node:path');
const fs = require('node:fs');
const { Havuz } = require('./lib/pg');
const { semaGuncelle, uygulamaRolu } = require('./lib/sema');
const web = require('./lib/web');
const oturum = require('./lib/oturum');

const AYAR = {
  port: Number(process.env.PORT || 3000),
  dbUrl: process.env.DATABASE_URL || 'postgres://servis:servis@127.0.0.1:5432/servis',
  dbKlasor: process.env.DB_KLASOR || path.join(__dirname, '..', 'db'),
  dosyaKlasor: process.env.DOSYA_KLASOR || '/data/dosyalar',
  public: path.join(__dirname, 'public'),
  guvenliCerez: process.env.GUVENLI_CEREZ !== '0',
  govdeSiniri: 20 * 1024 * 1024,
};

const db = new Havuz(AYAR.dbUrl, 10);
// Masaüstü (Windows) uygulaması içinde mi? (MASAUSTU_UZAK = ana sunucu adresi)
const MASAUSTU = !!process.env.MASAUSTU_UZAK;
let masaustu = null;
const r = new web.Yonlendirici();

// ---------- Yetki ----------

// Muhasebe rolü yönetici ekranlarını kullanır; şu bölümler hariç (her yöntem ya da yalnız değiştirme)
const MUHASEBE_YASAK = /^\/(kullanicilar|guncelleme|telegram|konumlar|silinenler|denetim|fiyatlandirma)(\/|$)/;
// İş tarafı (ekle / düzenle / planla / havuz / takvim / dış servis) muhasebeye açık
const MUHASEBE_SALT_OKUMA = /^\/(ayarlar|ekipler|sablonlar|hesaplar)(\/|$)/;
const girisGerekli = (req) => {
  if (!req.kullanici) throw web.hata(401, 'Oturum açmanız gerekiyor.');
  if (req.kullanici.rol === 'muhasebe' && (MUHASEBE_YASAK.test(req.yol || '') || (req.method !== 'GET' && MUHASEBE_SALT_OKUMA.test(req.yol || '')))) {
    throw web.hata(403, 'Bu işlem için yetkiniz yok.');
  }
};
const yonetici = (req) => {
  girisGerekli(req);
  if (req.kullanici.rol === 'yonetici') return;
  if (req.kullanici.rol === 'muhasebe' && !MUHASEBE_YASAK.test(req.yol) && !(req.method !== 'GET' && MUHASEBE_SALT_OKUMA.test(req.yol))) return;
  throw web.hata(403, 'Bu işlem için yetkiniz yok.');
};
// Muhasebe kârlılık bilgisi görmez: maliyet / kâr alanları yanıttan çıkarılır (ekranda gizlemekle kalınmaz)
const KAR_ALANI = (k) => k === 'alis_fiyat' || k.split('_').some((p) => ['maliyet', 'maliyeti', 'maliyetsiz', 'kar', 'marj'].includes(p));
function karsiz(v) {
  if (Array.isArray(v)) return v.map(karsiz);
  if (v && typeof v === 'object' && !(v instanceof Date) && !Buffer.isBuffer(v)) {
    const o = {};
    for (const [k, x] of Object.entries(v)) if (!KAR_ALANI(k)) o[k] = karsiz(x);
    return o;
  }
  return v;
}

// Telegram botu (TELEGRAM_TOKEN ayarlıysa)
const { TelegramBot } = require('./lib/telegram');
const telegram = process.env.TELEGRAM_TOKEN
  ? new TelegramBot({
    token: process.env.TELEGRAM_TOKEN.trim(),
    db,
    apiUrl: process.env.TELEGRAM_API,
    uygulamaUrl: process.env.ALAN_ADI ? `https://${process.env.ALAN_ADI}` : null,
  })
  : null;

const ctx = { db, AYAR, web, oturum, telegram, G: girisGerekli, Y: yonetici };
for (const modul of ['giris', 'isler', 'takvim', 'cariler', 'urunler', 'fisler', 'alis', 'finans', 'raporlar', 'ayarlar', 'telegram', 'teklifler', 'envanter', 'silme', 'disservis', 'guncelleme', 'sablonlar', 'efatura', 'kdv', 'resmi', 'konum', 'pdf', 'pctoplama', 'notlar', 'bildirim', 'esitleme', 'mysoft', 'belge', 'damga', 'webauthn', 'asistan', 'mesaj', 'teklifCalisma']) {
  require(`./routes/${modul}`)(r, ctx);
}

// ---------- Hata çevirisi ----------
function hataYaz(res, e) {
  if (e instanceof web.IstekHatasi) return web.json(res, e.durum, { hata: e.message, kod: e.kod });
  if (e.pg) {
    if (e.ipucu) return web.json(res, 400, { hata: e.message, kod: e.ipucu });           // bizim iş kuralları
    if (e.kod === '23505') return web.json(res, 409, { hata: 'Bu kayıt zaten var (aynı kod/numara kullanılmış).', kod: 'TEKRAR' });
    if (e.kod === '23503') return web.json(res, 400, { hata: 'Bağlı kayıt bulunamadı veya kayıt başka yerde kullanılıyor.', kod: 'BAGLANTI' });
    if (e.kod === '23514' || e.kod === '22P02' || e.kod === '22007' || e.kod === '22008' || e.kod === '23502') {
      return web.json(res, 400, { hata: 'Girilen bilgiler geçersiz veya eksik.', kod: 'GECERSIZ', detay: e.message });
    }
  }
  console.error(new Date().toISOString(), e);
  web.json(res, 500, { hata: 'Beklenmeyen bir hata oluştu. Tekrar deneyin.' });
}

// ---------- İstek işleme ----------
async function isle(req, res) {
  const url = new URL(req.url, 'http://x');
  const yol = url.pathname;
  req.ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const cerez = web.cerezler(req);
  req.token = cerez.oturum;
  // Masaüstü uygulaması: önce ana sunucu, ulaşılamazsa bilgisayardaki kopya
  if (masaustu && yol !== '/saglik' && await masaustu.isle(req, res, yol)) return;

  if (yol === '/saglik') {
    await db.query('SELECT 1');
    return web.json(res, 200, { durum: 'ok' });
  }

  if (yol.startsWith('/api/')) {
    const bulunan = r.bul(req.method, yol.slice(4));
    if (!bulunan) throw web.hata(404, 'Bulunamadı');
    if (bulunan === 'yontem') throw web.hata(405, 'Yöntem desteklenmiyor');
    // CSRF koruması: değiştiren istekler sadece kendi arayüzümüzden (özel başlıkla) gelebilir
    if (req.method !== 'GET' && req.headers['x-istek'] !== '1') throw web.hata(403, 'Geçersiz istek kaynağı.');
    req.kullanici = await oturum.oturumBul(db, req.token);
    req.yol = yol.slice(4);
    req.params = bulunan.params;
    req.query = Object.fromEntries(url.searchParams);
    req.body = req.method === 'GET' ? {} : await web.govdeOku(req, AYAR.govdeSiniri);
    if (req.method !== 'GET') web.yazmaOldu(); // panel özeti gibi kısa ön bellekler geçersizlensin
    // Çevrimdışı kuyruk: aynı işlem kimliği ikinci kez gelirse yeniden işlenmez, ilk yanıt döner
    const kimlik = req.method !== 'GET' && req.kullanici ? String(req.headers['x-istek-kimligi'] || '').slice(0, 80) : '';
    if (kimlik) {
      if (Math.random() < 0.02) db.query("DELETE FROM istek_kimlik WHERE zaman < now() - interval '21 days'").catch(() => {});
      const yeni = await db.query('INSERT INTO istek_kimlik (kimlik, kullanici_id) VALUES ($1, $2) ON CONFLICT (kimlik) DO NOTHING RETURNING kimlik', [kimlik, req.kullanici.id]);
      if (!yeni.rows.length) {
        const o = (await db.query('SELECT durum, yanit FROM istek_kimlik WHERE kimlik = $1 AND kullanici_id = $2', [kimlik, req.kullanici.id])).rows[0];
        if (o?.durum === 'tamam') return web.json(res, 200, o.yanit ?? { tamam: true });
        throw web.hata(409, 'Bu işlem şu an işleniyor; birazdan yeniden denenecek.');
      }
    }
    let sonuc;
    try {
      for (const f of bulunan.y.isleyiciler) sonuc = await f(req, res);
    } catch (e) {
      if (kimlik) await db.query('DELETE FROM istek_kimlik WHERE kimlik = $1', [kimlik]).catch(() => {});
      throw e;
    }
    if (req.kullanici?.rol === 'muhasebe') sonuc = karsiz(sonuc);
    if (kimlik) await db.query("UPDATE istek_kimlik SET durum = 'tamam', yanit = $2 WHERE kimlik = $1", [kimlik, JSON.stringify(sonuc === undefined ? { tamam: true } : sonuc)]).catch(() => {});
    if (!res.headersSent) web.json(res, 200, sonuc === undefined ? { tamam: true } : sonuc);
    return;
  }

  // Hizmet çalışanı kurulurken tüm arayüz dosyalarını önceden alır (kesintide hiç açılmamış sayfa da açılsın)
  if (yol === '/varlik-listesi') {
    const liste = [];
    const gez = (kok, onek) => { for (const d of fs.readdirSync(kok, { withFileTypes: true })) {
      if (d.isDirectory()) gez(path.join(kok, d.name), `${onek}${d.name}/`);
      else if (/\.(js|css|png|svg|webmanifest|woff2?)$/.test(d.name)) liste.push(`${onek}${d.name}`);
    } };
    for (const k of ['js', 'css', 'ikon']) { const yolK = path.join(AYAR.public, k); if (fs.existsSync(yolK)) gez(yolK, `/${k}/`); }
    return web.json(res, 200, liste);
  }

  // Firma logosu herkese açık (giriş ekranında görünür)
  if (yol === '/logo') {
    const l = (await db.query("SELECT deger FROM ayarlar WHERE anahtar = 'firma_logo'")).rows[0]?.deger;
    const dosya = l ? web.guvenliYol(AYAR.dosyaKlasor, l) : null;
    if (!dosya || !fs.existsSync(dosya)) { res.writeHead(404); return res.end(); }
    return web.dosyaGonder(res, dosya, 'public, max-age=300', req);
  }

  // Yüklenen dosyalar (imza, fotoğraf) sadece giriş yapmış kullanıcılara
  if (yol.startsWith('/dosya/')) {
    const k = await oturum.oturumBul(db, req.token);
    if (!k) { res.writeHead(401); return res.end('Yetkisiz'); }
    const istenen = decodeURIComponent(yol.slice(7));
    // Gizli dosyalar (.gizli-anahtar vb.) ve arşivler (yedek/) web'den verilmez
    if (/(^|\/)\./.test(istenen) || /^\/?yedek\//.test(istenen)) { res.writeHead(404); return res.end(); }
    const dosya = web.guvenliYol(AYAR.dosyaKlasor, istenen);
    if (!dosya) { res.writeHead(404); return res.end(); }
    return web.dosyaGonder(res, dosya, 'private, max-age=86400', req);
  }

  // Arayüz dosyaları
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  const dosya = web.guvenliYol(AYAR.public, yol === '/' ? '/index.html' : yol);
  if (dosya && fs.existsSync(dosya) && fs.statSync(dosya).isFile()) {
    const uzun = /\.(png|svg|ico|webp)$/.test(dosya) ? 'public, max-age=604800' : 'no-cache';
    return web.dosyaGonder(res, dosya, uzun, req);
  }
  // Eksik dosya (ör. .js) için 404: tarayıcı yedeğe (CDN) geçebilsin
  if (/\.[a-z0-9]{1,5}$/i.test(yol)) { res.writeHead(404); return res.end(); }
  // Ana ekran kısayolu (/kisayol/is, /kisayol/not): iPhone "Ana Ekrana Ekle" doğru manifesti, adı ve simgeyi
  // JavaScript çalışmadan da görsün diye sayfa sunucuda hazırlanır
  const ks = yol.match(/^\/kisayol\/(is|not)\/?$/);
  if (ks) {
    const k = ks[1]; const ad = k === 'is' ? 'İş ekle' : 'Not';
    const govde = fs.readFileSync(path.join(AYAR.public, 'index.html'), 'utf8')
      .replace('<link rel="manifest" href="/manifest.webmanifest">\n', '') // manifest yok: iPhone başlangıç adresi olarak bu sayfayı alır
      .replace(/href="\/ikon\/apple-touch-icon\.png[^"]*"/, `href="/ikon/kisayol-${k}-180.png"`)
      // Tam ekran web uygulaması değil, Safari'de açılsın: iPhone ana ekran web uygulamalarında mikrofon iznini
      // hatırlamıyor (her açılışta soruyor); Safari'de "Web Sitesi Ayarları → Mikrofon → İzin Ver" kalıcı
      .replace('<meta name="apple-mobile-web-app-capable" content="yes">\n', '')
      .replace('<meta name="mobile-web-app-capable" content="yes">\n', '')
      .replace('content="Servis Takip">', `content="${ad}">`)
      .replace('<title>Servis Takip</title>', `<title>${ad}</title>`);
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' });
    return res.end(req.method === 'HEAD' ? undefined : govde);
  }
  // Tek sayfa uygulama: bilinmeyen yollar index.html'e
  return web.dosyaGonder(res, path.join(AYAR.public, 'index.html'), 'no-cache', req);
}

const sunucu = http.createServer((req, res) => {
  isle(req, res).catch((e) => { if (!res.headersSent) hataYaz(res, e); else res.end(); });
});

async function basla() {
  fs.mkdirSync(AYAR.dosyaKlasor, { recursive: true });
  // Veritabanı hazır olana kadar bekle (ilk açılışta birkaç saniye sürebilir)
  for (let deneme = 1; ; deneme++) {
    try { await db.query('SELECT 1'); break; } catch (e) {
      if (deneme >= 30) throw e;
      console.log(`Veritabanı bekleniyor (${deneme})... ${e.message}`);
      await new Promise((c) => setTimeout(c, 2000));
    }
  }
  await semaGuncelle(db, AYAR.dbKlasor);
  await uygulamaRolu(db);
  if (MASAUSTU) {
    // Bilgisayardaki kopya: yalnız ana sunucudan eşitlenir, kendi zamanlayıcıları çalışmaz
    masaustu = require('./lib/masaustu').masaustuKur({ db, AYAR, web });
    await masaustu.hazirla();
    sunucu.listen(AYAR.port, '127.0.0.1', () => console.log(`Servis Takip masaüstü ${AYAR.port} (ana sunucu: ${process.env.MASAUSTU_UZAK})`));
    masaustu.dongu();
    return;
  }
  // Ürün / cari adlarını ve birimleri bir kez standart yazıma çevir (36. derleme)
  // PC toplama: tedarikçi listeleri her gün 08:00'den sonra bir kez güncellenir
  require('./lib/kur').maliyetZamanlayici(db); // dövizli alış maliyetleri güncel kurla TL'ye
  // PC toplama menüsü gizli olduğundan bayi listelerinin her sabah (arka planda Chrome ile) çekilmesi kapalı; açmak için PC_ZAMANLAYICI=1
  if (process.env.PC_ZAMANLAYICI === '1') require('./lib/b2b').zamanlayiciBaslat(db, (m) => console.log(m));
  require('./lib/bildirim').kuyrukZamanlayici(db, (m) => console.log(m)); // mesai dışı bildirimler sabah gönderilir
  if (process.env.MYSOFT_ZAMANLAYICI !== '0') require('./lib/mysoft').zamanlayiciBaslat(db, (m) => console.log(m)); // yeni gelen e-fatura bildirimi
  await require('./lib/yazim').mevcutDuzelt(db)
    .then((s) => { if (s) console.log(`[yazım] ${s.urun} ürün kartı, ${s.cari} cari standart yazıma çevrildi`); })
    .catch((e) => console.error('[yazım]', e.message));
  // 30 günü dolan silinenler kalıcı olur
  const temizle = () => db.query('SELECT silinenleri_temizle() AS n').then((x) => { if (x.rows[0].n) console.log(`[silinenler] ${x.rows[0].n} kayıt kalıcı oldu`); }).catch((e) => console.error('[silinenler]', e.message));
  temizle(); setInterval(temizle, 6 * 3600 * 1000).unref();
  // Masaüstü eşitleme günlüğü 45 günden eskiyse silinir (o kadar kapalı kalan bilgisayar baştan kopyalar)
  const gunlukTemizle = () => db.query("DELETE FROM es_gunluk WHERE zaman < now() - interval '45 days'").catch(() => {});
  gunlukTemizle(); setInterval(gunlukTemizle, 24 * 3600 * 1000).unref();
  sunucu.listen(AYAR.port, () => console.log(`Servis Takip ${AYAR.port} portunda çalışıyor`));
  if (telegram) telegram.basla();
}

process.on('SIGTERM', () => { telegram?.durdur(); sunucu.close(() => db.kapat().then(() => process.exit(0))); setTimeout(() => process.exit(0), 5000).unref(); });
basla().catch((e) => { console.error('Başlatılamadı:', e); process.exit(1); });

module.exports = { sunucu, db };
