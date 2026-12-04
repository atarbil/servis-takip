// 51: telefonda hız — ETag/304, hizmet çalışanı önbelleği, uzun listelerin parça parça çizilmesi (zincir sonrası)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const { execFileSync } = require('child_process');
const T = process.argv[2] || 'http://127.0.0.1:3100';
const YEREL = T.replace('127.0.0.1', 'localhost'); // hizmet çalışanı yalnız https / localhost
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
const psql = (sql) => execFileSync('psql', ['-h', '/tmp', '-p', '5544', '-U', 'postgres', '-d', 'servis', '-Atc', sql]).toString().trim();
(async () => {
  const r1 = await fetch(`${T}/js/app.js`); const etag = r1.headers.get('etag'); await r1.text();
  const r2 = await fetch(`${T}/js/app.js`, { headers: { 'if-none-match': etag } });
  kontrol('Değişmeyen dosya için 304 (gövde yok)', !!etag && r2.status === 304 && (await r2.text()) === '', { etag, durum: r2.status });
  const r3 = await fetch(`${T}/`, { headers: { 'if-none-match': (await fetch(`${T}/`)).headers.get('etag') } });
  kontrol('Ana sayfa da 304', r3.status === 304);
  if (Number(psql("SELECT count(*) FROM urunler WHERE ad LIKE 'Hız Deneme %'")) === 0) psql("INSERT INTO urunler (ad, tur, birim, onerilen_satis, kdv_orani) SELECT 'Hız Deneme ' || lpad(g::text, 4, '0'), 'urun', 'Adet', 100, 20 FROM generate_series(1, 700) g");
  const b = await chromium.launch(); const hatalar = [];
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'allow' });
  const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
  await p.goto(YEREL); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForSelector('.mk-alt');
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.reload(); await p.waitForSelector('.mk-alt');
  const swdan = [];
  p.on('response', (r) => { if (/\/js\/.*\.js$/.test(r.url()) && r.fromServiceWorker()) swdan.push(r.url()); });
  await p.reload(); await p.waitForSelector('.mk-alt'); await p.waitForTimeout(800);
  kontrol('Yeniden açılışta program dosyaları telefondaki önbellekten', swdan.some((u) => u.endsWith('/js/app.js')) && swdan.length >= 5, swdan.length);
  await p.evaluate(() => { location.hash = '#/urunler'; }); await p.waitForSelector('#liste tbody tr');
  const ilk = await p.locator('#liste tbody tr').count(); const toplam = Number(psql('SELECT count(*) FROM urunler WHERE aktif AND silindi IS NULL')) ;
  kontrol('Uzun listede önce ilk satırlar çizilir', ilk <= 60 && ilk > 0, { ilk, toplam });
  for (let i = 0; i < 25 && (await p.locator('#liste tbody tr').count()) < Math.min(toplam, 2000); i++) { await p.mouse.wheel(0, 6000); await p.waitForTimeout(150); }
  const son = await p.locator('#liste tbody tr').count();
  kontrol('Aşağı kaydırdıkça tamamı gelir', son === Math.min(toplam, 2000) && (await p.textContent('#liste tfoot')).includes(`${son} ürün`), { son, toplam });
  // Telefon sayfa geçişinde eski sayfa "kapandı" işaretlenir (zamanlayıcılar durur)
  await p.evaluate(() => { window.__eski = document.querySelector('#sayfa'); location.hash = '#/cariler'; });
  await p.waitForSelector('#liste tbody tr');
  kontrol('Telefonda ayrılan sayfa kapandı işaretlenir', await p.evaluate(() => window.__eski.kapandi === true));
  kontrol('Sayfa hatası yok', !hatalar.length, hatalar);
  await b.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI'); process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
