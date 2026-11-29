// PC toplama sayfası: bayi paneli hesabı (şifre şifreli), toplama, teklif oluşturma (api_testi sonrası)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const { execFileSync } = require('child_process');
const T = process.argv[2] || 'http://127.0.0.1:3100';
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
const psql = (sql) => execFileSync('psql', ['-h', process.env.PGHOST || '/tmp', '-p', process.env.PGPORT || '5544', '-U', process.env.PGUSER || 'postgres', '-d', process.env.PGDATABASE || 'servis', '-Atc', sql]).toString().trim();
(async () => {
  let cerez = '';
  const y = async (m, yol, g) => { const r = await fetch(T + '/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1', cookie: cerez }, body: g ? JSON.stringify(g) : undefined }); const sc = r.headers.get('set-cookie'); if (sc) cerez = sc.split(';')[0]; const j = await r.json().catch(() => null); return r.ok ? j : { _hata: j?.hata || r.status }; };
  await y('POST', '/giris', { kullanici_adi: 'Patron', sifre: '12345678' });
  // Katalog: kayıtlı örnek ivent listesi
  const rows = require('./veri/pc_katalog.json');
  const sql = rows.map((x) => `('ivent','${x.urun_no}','${x.kategori}',${x.kod ? `'${x.kod.replace(/'/g, "''")}'` : 'NULL'},'${x.ad.replace(/'/g, "''")}','${x.stok_metin}',${x.stok},${x.fiyat},'USD')`).join(',');
  psql(`DELETE FROM pc_katalog; INSERT INTO pc_katalog (kaynak, urun_no, kategori, kod, ad, stok_metin, stok, fiyat, para) VALUES ${sql}`);
  // Tedarikçi + bayi paneli
  await y('POST', '/cariler', { unvan: 'Pc Müşteri Ltd', tip: 'musteri' });
  const ted = await y('POST', '/cariler', { unvan: 'İvent Bilgisayar', tip: 'tedarikci' });
  const r0 = await y('PUT', `/cariler/${ted.id}/b2b`, { kaynak: 'ivent', kullanici: 'bayi@ornek.com', sifre: 'CokGizli-123' });
  kontrol('Bayi paneli kaydedildi', r0.tamam, r0);
  const ham = psql(`SELECT sifre_sifreli FROM tedarikci_b2b WHERE cari_id = ${ted.id}`);
  kontrol('Şifre veritabanında açık metin değil', ham && !ham.includes('CokGizli') && ham.startsWith('v1.'), ham.slice(0, 20));
  const b = await y('GET', `/cariler/${ted.id}/b2b`);
  kontrol('Hesap okunurken şifre dönmez', b.hesap && b.hesap.kullanici === 'bayi@ornek.com' && !JSON.stringify(b).includes('sifre_sifreli') && !JSON.stringify(b).includes('CokGizli'), b);
  const ted2 = await y('POST', '/cariler', { unvan: 'Başka Tedarikçi', tip: 'tedarikci' });
  const r1 = await y('PUT', `/cariler/${ted2.id}/b2b`, { kaynak: 'ivent', kullanici: 'x', sifre: 'y' });
  kontrol('Aynı panel iki cariye bağlanamaz', !!r1._hata, r1);
  const d = await y('GET', '/pc-toplama/durum');
  kontrol('Durum: hesap ve katalog', d.hesap.length === 1 && d.katalog[0].stoklu === rows.length, d);
  const s = await y('POST', '/pc-toplama/topla', { istek: 'i7 16 GB RAM 512 GB SSD' });
  kontrol('API: toplama sonucu', s.parcalar?.length >= 6 && /i7/i.test(s.parcalar[0].ad), s._hata || s.baslik);

  const br = await chromium.launch(); const p = await (await br.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  const hatalar = []; p.on('pageerror', (e) => hatalar.push(e.message));
  await p.goto(T); await p.fill('[name=kullanici_adi]', 'Patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button'); await p.waitForTimeout(800);
  await p.click('#btn-pc'); await p.waitForSelector('#pc-istek');
  kontrol('Üst çubuktaki PC toplama sayfayı açar', /#\/pc-toplama/.test(p.url()));
  await p.waitForFunction(() => /stoklu ürün/.test(document.querySelector('#pc-durum')?.textContent || ''));
  await p.click('[data-ornek="1080p oyun"]'); await p.click('#pc-topla');
  await p.waitForSelector('.pc-sonuc tbody tr');
  const n = await p.$$eval('.pc-sonuc tbody tr', (l) => l.length);
  const kartVar = await p.$$eval('.pc-sonuc tbody td:first-child', (l) => l.map((x) => x.textContent.trim()));
  kontrol('Oyun isteği: ekran kartı dahil parça listesi', n >= 7 && kartVar.includes('Ekran kartı'), kartVar);
  const once = await p.textContent('.pc-rakam b');
  await p.fill('#pc-kar', '30'); await p.waitForTimeout(200);
  kontrol('Kâr oranı satış fiyatını değiştirir', (await p.textContent('.pc-rakam b')) !== once);
  await p.click('[data-pc="ucuz"]'); await p.waitForTimeout(800);
  kontrol('"Daha ucuz" yeni sonuç verir', (await p.$$('.pc-sonuc tbody tr')).length >= 6);
  // Teklif oluştur
  await p.click('[data-pc="teklif"]'); await p.waitForSelector('dialog[open] #c');
  await p.fill('dialog[open] #c', 'Pc Müşteri');
  await p.waitForSelector('.secici-liste .secici-oge:has-text("Pc Müşteri Ltd")'); await p.click('.secici-liste .secici-oge:has-text("Pc Müşteri Ltd")');
  await p.waitForTimeout(200);
  await p.$eval('dialog[open] form', (f) => f.requestSubmit());
  await p.waitForURL(/#\/teklif\/\d+/, { timeout: 15000 }).catch(() => {});
  const tid = (p.url().match(/teklif\/(\d+)/) || [])[1];
  kontrol('Teklif oluşturuldu ve açıldı', !!tid, p.url());
  if (tid) {
    const t = await y('GET', `/teklifler/${tid}`);
    kontrol('Teklif satırları stok kartlarına bağlı', t.satirlar.length >= 6 && t.satirlar.every((x) => x.urun_id), t.satirlar.map((x) => x.urun_id));
    const kod = psql(`SELECT count(*) FROM urunler WHERE ana_grup = 'Bilgisayar Bileşenleri'`);
    kontrol('Eksik parçaların stok kartları açıldı', Number(kod) >= 6, kod);
  }
  // İkinci kez: aynı kartlar yeniden kullanılır
  const k1 = await y('POST', '/pc-toplama/kartlar', { parcalar: s.parcalar }); const k2 = await y('POST', '/pc-toplama/kartlar', { parcalar: s.parcalar });
  kontrol('Stok kartları üretici koduyla tekrar kullanılır', JSON.stringify(k1.kartlar.map((x) => x.urun_id)) === JSON.stringify(k2.kartlar.map((x) => x.urun_id)));
  kontrol('Sayfa hatası yok', !hatalar.length, hatalar);
  // Muhasebe göremez
  await br.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI');
  process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
