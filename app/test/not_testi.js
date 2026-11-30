// Not defteri (42. derleme): telefonda alt menüde "Not" (İş ekle ile Menü arasında), herkes yazar / herkes görür,
// yazıldığı tarih görünür, yapıldı işareti, iş olarak ekleme (havuza) ve nota bağlanma. (api_testi sonrası)
//   node test/not_testi.js http://127.0.0.1:3100
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const T = process.argv[2] || 'http://127.0.0.1:3100';
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };

(async () => {
  const b = await chromium.launch();
  const hatalar = [];
  const telefon = async (ad, sifre) => {
    const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'tr-TR', timezoneId: 'Europe/Istanbul' });
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(T); await p.fill('[name=kullanici_adi]', ad); await p.fill('[name=sifre]', sifre); await p.click('#giris-form button');
    await p.waitForSelector('.mk-alt'); return p;
  };
  const api = (p, yontem, yol, govde) => p.evaluate(async ([y, u, g]) => {
    const r = await fetch('/api' + u, { method: y, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined });
    return { durum: r.status, veri: await r.json().catch(() => null) };
  }, [yontem, yol, govde]);

  // ---- Yönetici telefonda ----
  const s = await telefon('Patron', '12345678');
  const sekmeler = await s.$$eval('#mk-alt > a span, #mk-alt > button span', (x) => x.map((e) => e.textContent));
  kontrol('"Not" sekmesi İş ekle ile Menü arasında', sekmeler.indexOf('Not') === sekmeler.indexOf('İş ekle') + 1 && sekmeler.indexOf('Menü') === sekmeler.indexOf('Not') + 1, sekmeler);
  await s.click('#mk-alt [data-sekme="notlar"]');
  await s.waitForSelector('#not-form'); await s.waitForSelector('#not-liste :is(.not-kart, .bos-durum)');
  kontrol('Not sekmesi seçili ve geri düğmesi yok', await s.$eval('#mk-alt [data-sekme="notlar"]', (a) => a.classList.contains('aktif')) && !(await s.isVisible('#mk-geri')));
  kontrol('Üst başlık "Notlar"', (await s.textContent('#ust-baslik')) === 'Notlar');
  await s.fill('#not-form textarea', 'Ahmet Bey\'e toner fiyatı dönülecek\nKadıköy');
  await s.click('#not-form button[type=submit]');
  await s.waitForSelector('.not-kart');
  const kart = await s.textContent('.not-kart');
  kontrol('Not listede, yazan ve yazıldığı tarih görünüyor', kart.includes('toner fiyatı') && /\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}/.test(kart) && kart.includes('Patron'), kart);
  kontrol('Bugün başlığı altında', (await s.textContent('.not-grup h4')) === 'Bugün');
  await s.waitForFunction(() => document.querySelector('[data-sayac="notlar"]')?.textContent === '1', null, { timeout: 4000 }).catch(() => {});
  kontrol('Alt menüde açık not sayısı', (await s.textContent('[data-sayac="notlar"]')) === '1');
  const tasma = await s.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  kontrol('Not sayfası yatay taşmıyor', tasma <= 1, tasma);
  await s.screenshot({ path: '/tmp/not_telefon.png' });

  // ---- Teknisyen de görür ve yazar; yöneticinin notunu silemez ----
  const t = await telefon('mobilusta', 'usta1234');
  const tSekme = await t.$$eval('#mk-alt > a span, #mk-alt > button span', (x) => x.map((e) => e.textContent).join(' '));
  kontrol('Teknisyen alt menüsünde de Not var', tSekme === 'İşlerim İş ekle Not Menü', tSekme);
  await t.click('#mk-alt [data-sekme="notlar"]'); await t.waitForSelector('.not-kart');
  kontrol('Teknisyen yöneticinin notunu görüyor', (await t.textContent('#not-liste')).includes('toner fiyatı'));
  kontrol('Teknisyen başkasının notunda Sil görmez', !(await t.$('.not-kart [data-sil]')));
  const yid = await s.$eval('.not-kart', (k) => k.dataset.not);
  kontrol('Teknisyen başkasının notunu API ile de silemez', (await api(t, 'DELETE', `/not-defteri/${yid}`)).durum === 403);
  await t.fill('#not-form textarea', 'Depoya kablo kanalı alınacak'); await t.click('#not-form button[type=submit]');
  await t.waitForFunction(() => document.querySelectorAll('.not-kart').length === 2);
  await s.click('#mk-alt [data-sekme="notlar"]'); await s.reload(); await s.waitForSelector('.not-kart');
  await s.waitForFunction(() => document.querySelectorAll('.not-kart').length === 2);
  kontrol('Yönetici teknisyenin notunu görüyor', (await s.textContent('#not-liste')).includes('kablo kanalı'));

  // ---- Yapıldı işareti ----
  const tKart = s.locator('.not-kart', { hasText: 'kablo kanalı' });
  await tKart.locator('[data-tik]').check();
  await s.waitForFunction(() => document.querySelectorAll('.not-kart').length === 1);
  kontrol('Yapıldı işaretlenen not Açık listesinden çıktı', !(await s.textContent('#not-liste')).includes('kablo kanalı'));
  await s.click('[data-bolum="yapildi"]'); await s.waitForSelector('.not-kart.yapildi');
  kontrol('Yapıldı listesinde, yapan kişiyle', /Yapıldı · .*Patron/.test(await s.textContent('.not-kart.yapildi')), await s.textContent('.not-kart.yapildi'));
  await s.click('[data-bolum="acik"]'); await s.waitForSelector('.not-kart');

  // ---- İş olarak ekle → havuz ----
  await s.click('.not-kart [data-is]');
  await s.waitForSelector('dialog[open] textarea[name=mesaj]');
  kontrol('İş ekle penceresi not metniyle açıldı', (await s.inputValue('dialog[open] textarea[name=mesaj]')).includes('toner fiyatı'));
  await s.fill('dialog[open] #hi-cari', 'Mobil');
  await s.waitForTimeout(700);
  const oneri = await s.$('.secici-liste [data-i], .secici-oneri [data-i], .secici li');
  if (oneri) await oneri.click(); else await s.keyboard.press('Enter');
  await s.waitForTimeout(300);
  await s.locator('dialog[open] button[type=submit]').click();
  await s.waitForSelector('dialog[open]', { state: 'detached', timeout: 6000 }).catch(() => {});
  await s.waitForTimeout(800);
  const liste = await api(s, 'GET', '/not-defteri?durum=hepsi');
  const not = liste.veri.satirlar.find((n) => n.metin.includes('toner'));
  kontrol('Not iş olarak eklendi ve işe bağlandı', !!not?.is_id && not.yapildi, not);
  const is = not?.is_id ? await api(s, 'GET', `/isler/${not.is_id}`) : null;
  kontrol('İş havuzda, metni nottan', is?.veri && /toner/.test(JSON.stringify(is.veri)), is?.durum);
  await s.click('[data-bolum="hepsi"]'); await s.waitForSelector('.not-is');
  kontrol('Notta "İş olarak eklendi" bağlantısı', !!(await s.$(`.not-is a[href="#/is/${not?.is_id}"]`)));

  // ---- Fotoğraf: yalnız fotoğraflı not, var olan nota foto, iş olarak eklenince işe kopyalanır ----
  const fs = require('node:fs'); const path = require('node:path'); const os = require('node:os');
  const resim = path.join(os.tmpdir(), 'not_foto_testi.png');
  fs.writeFileSync(resim, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR42mP8z8DwnwEIGBkZGRgYAAAYBgH/YbL5WQAAAABJRU5ErkJggg==', 'base64'));
  await s.click('[data-bolum="acik"]'); await s.waitForSelector('#not-liste :is(.not-kart, .bos-durum)');
  const cek = async (tikla) => {
    const [fc] = await Promise.all([s.waitForEvent('filechooser'), tikla()]);
    kontrol('Yalnız kamera (galeri yok, tek çekim)', !fc.isMultiple() && (await fc.element().getAttribute('capture')) === 'environment');
    await fc.setFiles(resim);
  };
  // 44: çekilen fotoğraf hemen kaydedilir (ilk fotoğrafla not açılır), Ekle'de yazı aynı nota yazılır
  const kartSay = async () => (await s.$$('.not-kart')).length;
  const kartOnce = await kartSay();
  await cek(() => s.click('#not-foto'));
  await s.waitForSelector('#not-onizleme .not-foto.tamam');
  kontrol('Çekilen fotoğraf Ekle beklemeden kaydedildi, not listede', (await kartSay()) === kartOnce + 1 && (await s.$$('.not-kart .not-fotolar img')).length === 1, { kart: await kartSay(), once: kartOnce });
  kontrol('Önizlemede "nota kaydedildi" yazıyor', (await s.textContent('#not-onizleme-baslik')).includes('1 fotoğraf nota kaydedildi'), await s.textContent('#not-onizleme-baslik'));
  // 2. fotoğraf kaydedilemesin: kutuda kalır, "Tekrar dene"
  let boz = true;
  await s.route('**/api/not-defteri/*/foto', (r) => (boz ? r.fulfill({ status: 500, contentType: 'application/json', body: '{"hata":"Ağ hatası"}' }) : r.continue()));
  await cek(() => s.click('#not-foto'));
  await s.waitForSelector('#not-onizleme .not-foto.hata');
  kontrol('Kaydedilemeyen fotoğraf işaretli, düğme "Tekrar dene"', (await s.textContent('#not-form button[type=submit]')) === 'Tekrar dene' && (await s.textContent('#not-onizleme-baslik')).includes('kaydedilemedi'));
  kontrol('📷 düğmesinde sayı rozeti', (await s.textContent('#not-foto .not-rozet')) === '2');
  boz = false;
  await s.fill('#not-form textarea', 'Kameradan sonra yazılan');
  await s.click('#not-form button[type=submit]');
  await s.waitForSelector('#not-onizleme-kutu', { state: 'hidden' });
  const yk = s.locator('.not-kart', { hasText: 'Kameradan sonra yazılan' });
  await yk.waitFor();
  kontrol('Tekrar dene ile fotoğraf ve yazı aynı nota kaydedildi', (await kartSay()) === kartOnce + 1 && (await yk.locator('.not-fotolar img').count()) === 2 && !(await yk.textContent()).includes('düzenlendi'),
    { kart: await kartSay(), once: kartOnce, foto: await yk.locator('.not-fotolar img').count(), metin: await yk.textContent() });
  kontrol('Kartta fotoğraf sayısı', (await yk.locator('.not-foto-sayi').textContent()).includes('2'));
  // Fotoğraf uygulama içinde büyür; ✕ ve geri tuşu kapatır
  await yk.locator('.not-fotolar a').first().click();
  await s.waitForSelector('.foto-gor img');
  kontrol('Fotoğraf uygulama içinde açılıyor', (await s.textContent('.foto-gor-sayi')) === '1 / 2');
  await s.click('.foto-gor-kapat'); await s.waitForSelector('.foto-gor', { state: 'detached' });
  await yk.locator('.not-fotolar a').first().click(); await s.waitForSelector('.foto-gor');
  await s.goBack(); await s.waitForSelector('.foto-gor', { state: 'detached' });
  kontrol('Geri tuşu fotoğrafı kapatır, Notlar\'da kalır', (await s.evaluate(() => location.hash)).includes('notlar') && !!(await s.$('#not-form')));
  await s.unroute('**/api/not-defteri/*/foto');
  const fkart = s.locator('.not-kart', { has: s.locator('.not-fotolar') }).first();
  const src = await fkart.locator('img').first().getAttribute('src');
  kontrol('Fotoğraf sunucudan açılıyor', (await s.evaluate(async (u) => (await fetch(u)).status, src)) === 200, src);
  await cek(() => fkart.locator('[data-foto-ekle]').click());
  await s.waitForFunction(() => [...document.querySelectorAll('.not-kart')].some((k) => k.querySelectorAll('.not-fotolar img').length === 3));
  kontrol('Var olan nota fotoğraf eklendi', true);
  // teknisyen de fotoğrafı görür
  await t.reload(); await t.waitForSelector('.not-fotolar img');
  kontrol('Teknisyen fotoğraflı notu görüyor', (await t.$$('.not-fotolar img')).length >= 3);
  // İş olarak ekle → fotoğraflar işe
  const fNot = (await api(s, 'GET', '/not-defteri')).veri.satirlar.find((n) => n.fotograflar.length === 3);
  const yeniIs = await api(s, 'POST', '/isler/hizli', { mesaj: 'Fotoğraflı nottan iş 0532 000 00 00', cari_id: not.is_id ? (await api(s, 'GET', `/isler/${not.is_id}`)).veri.cari_id : null });
  await api(s, 'PUT', `/not-defteri/${fNot.id}`, { is_id: yeniIs.veri.id });
  const isF = await api(s, 'GET', `/isler/${yeniIs.veri.id}`);
  kontrol('Not iş olarak eklenince fotoğrafları işe kopyalandı', isF.veri.fotograflar?.length === 3, isF.veri.fotograflar?.length);
  // fotoğraf silme
  await s.click('[data-bolum="hepsi"]'); await s.waitForSelector('[data-foto-sil]');
  const once = (await s.$$('.not-fotolar img')).length;
  await s.click('[data-foto-sil]'); await s.locator('dialog[open] button[type=submit]').click();
  await s.waitForFunction((n) => document.querySelectorAll('.not-fotolar img').length === n - 1, once);
  kontrol('Fotoğraf silindi', true);
  await s.screenshot({ path: '/tmp/not_foto.png' });

  // ---- Bilgisayar görünümü ----
  const c = await b.newContext({ viewport: { width: 1366, height: 900 } }); const m = await c.newPage(); m.on('pageerror', (e) => hatalar.push(e.message));
  await m.goto(T); await m.fill('[name=kullanici_adi]', 'Patron'); await m.fill('[name=sifre]', '12345678'); await m.click('#giris-form button');
  await m.waitForSelector('.ust-cubuk');
  kontrol('Bilgisayarda İşler menüsünde "Notlar"', !!(await m.$('.ust-menu a[data-yol="notlar"]')));
  await m.goto(T + '/#/notlar'); await m.waitForSelector('#not-liste :is(.not-kart, .bos-durum)');
  kontrol('Bilgisayarda Notlar sayfası açılıyor', (await m.textContent('.sayfa-ust h2')) === 'Notlar');

  kontrol('Sayfa hatası yok', !hatalar.length, hatalar);
  await b.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI');
  process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
