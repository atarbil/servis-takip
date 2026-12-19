// Ekip mesajları (127): panelde mesaj kutusu, gönderme, kim okudu / okumadı, teknisyen İşlerim'de görür, silme
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const giris = async (c, ad, sifre) => {
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', ad); await p.fill('[name=sifre]', sifre); await p.click('#giris-form button');
    await p.waitForTimeout(1500); return p;
  };
  const api = (p) => (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  // Yönetici (telefon)
  const m = await giris(await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), 'patron', '12345678');
  const y = api(m);
  const ekip = (await y('GET', '/ekipler')).j[0];
  await y('POST', '/kullanicilar', { ad_soyad: 'Mehmet Usta', kullanici_adi: 'mehmet', sifre: 'usta1234', rol: 'teknisyen', ekip_id: ekip.id });
  await y('POST', '/kullanicilar', { ad_soyad: 'Ayşe Muhasebe', kullanici_adi: 'ayse', sifre: 'ayse1234', rol: 'muhasebe' });
  await m.goto(ADRES + '/#/panel'); await m.waitForTimeout(1200);
  kontrol('telefonda asistanın altında mesaj kutusu', await m.isVisible('#em-panel .em-form textarea')
    && await m.evaluate(() => document.querySelector('#ta-panel').getBoundingClientRect().bottom <= document.querySelector('#em-panel').getBoundingClientRect().top));
  kontrol('boşken açıklama', /Henüz mesaj yok/.test(await m.textContent('#em-panel')));
  await m.fill('#em-panel textarea', 'Yarın sabah 8:30 toplantı var, herkes gelsin.'); await m.click('#em-panel .em-gonder'); await m.waitForTimeout(800);
  kontrol('mesaj gönderildi, kendi baloncuğu', /Yarın sabah 8:30/.test(await m.textContent('#em-panel .em-mesaj.ben')));
  kontrol('henüz okunmadı (2 kişi)', /Henüz okunmadı \(2\)/.test(await m.textContent('#em-panel .em-okuma')), await m.textContent('#em-panel .em-okuma'));
  // Teknisyen İşlerim'de görür, okundu olur
  const t = await giris(await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), 'mehmet', 'usta1234');
  await t.goto(ADRES + '/#/islerim'); await t.waitForSelector('#em-islerim .em-liste', { timeout: 8000 }).catch(() => {});
  kontrol('teknisyen İşlerim\'de mesajı görüyor (yeni)', /Yarın sabah 8:30/.test(await t.textContent('#em-islerim')) && /1 yeni/.test(await t.textContent('#em-islerim')));
  await t.waitForTimeout(500);
  kontrol('teknisyen için okundu kaydı', (await api(t)('GET', '/mesajlar')).j.okunmamis === 0);
  await t.fill('#em-islerim textarea', 'Tamam, geliyorum.'); await t.click('#em-islerim .em-gonder'); await t.waitForTimeout(800);
  // Yönetici: okuma durumu
  await m.reload(); await m.waitForTimeout(1800);
  const ilk = await m.$$eval('#em-panel .em-mesaj', (x) => x.map((e) => e.textContent.replace(/\s+/g, ' ')));
  kontrol('1 okudu · 1 okumadı, okuyan adı', ilk.some((x) => /Yarın sabah[\s\S]*1 okudu · 1 okumadı[\s\S]*Mehmet/.test(x)), ilk);
  kontrol('teknisyenin cevabı görünüyor', ilk.some((x) => /Mehmet Usta[\s\S]*Tamam, geliyorum/.test(x)));
  await m.click('#em-panel .em-mesaj.ben [data-em-okuma]'); await m.waitForSelector('dialog[open] .em-kisi');
  const d = await m.textContent('dialog[open]');
  kontrol('okuma penceresi: okuyan saatli, okumayan adıyla', /Okuyanlar \(1\)[\s\S]*Mehmet Usta[\s\S]*Okumayanlar \(1\)[\s\S]*Ayşe Muhasebe/.test(d), d);
  await m.screenshot({ path: '/tmp/em_okuma.png' });
  await m.click('dialog[open] .kapat');
  // Muhasebe bilgisayarda: panel widget'ı
  const a = await giris(await b.newContext({ viewport: { width: 1440, height: 900 } }), 'ayse', 'ayse1234');
  await a.goto(ADRES + '/#/panel'); await a.waitForTimeout(1500);
  kontrol('bilgisayarda mesaj widget\'ı', await a.isVisible('[data-kart="mesaj"] .em-form textarea') && /2 yeni/.test(await a.textContent('[data-kart="mesaj"]')));
  await a.waitForTimeout(500);
  await m.reload(); await m.waitForTimeout(1500);
  kontrol('herkes okuyunca "Herkes okudu"', /Herkes okudu/.test(await m.textContent('#em-panel .em-mesaj.ben .em-okuma')));
  await m.screenshot({ path: '/tmp/em_mobil.png' });
  // Silme: başkasının mesajını teknisyen silemez
  const liste = (await y('GET', '/mesajlar')).j.satirlar;
  const benim = liste.find((x) => /Yarın sabah/.test(x.metin));
  kontrol('teknisyen başkasının mesajını silemez', (await api(t)('DELETE', `/mesajlar/${benim.id}`)).s === 403);
  kontrol('boş mesaj reddedilir', (await y('POST', '/mesajlar', { metin: '   ' })).s === 400);
  await m.click(`#em-panel [data-em-sil="${benim.id}"]`); await m.click('dialog[open] button[type=submit]'); await m.waitForTimeout(800);
  kontrol('kendi mesajını sildi', !/Yarın sabah/.test(await m.textContent('#em-panel')));
  // Tümü penceresi
  await m.click('#em-panel [data-em-tumu]'); await m.waitForTimeout(800);
  kontrol('Tümü penceresi', /Tamam, geliyorum/.test(await m.textContent('dialog[open]')));
  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
