// Küp görünüm (137): liste sayfalarında ▦ düğmesi; satırlar kart kart ızgarada; tercih sayfa başına saklanır
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const giris = async (c) => {
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
    await p.waitForTimeout(1500); return p;
  };
  const p = await giris(await b.newContext({ viewport: { width: 1440, height: 900 } }));
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  const cariler = [];
  for (const [u, tel] of [['Deneme Kırtasiye', '0532 111 22 33'], ['Bulancak Belediyesi', '0454 111 11 11'], ['Kaptan Ahmet Fatoğlu', ''], ['Erim Felek Ltd', '0544 222 33 44'], ['Namoğlu Ticaret', ''], ['Doğan Can', '0555 777 88 99']]) {
    cariler.push((await y('POST', '/cariler', { unvan: u, tip: 'musteri', telefon: tel, devir_bakiye: Math.round(Math.random() * 9000) })).j);
  }
  for (const [ad, kod] of [['HP 106A Toner', 'W1106A'], ['Cat6 Kablo', 'CAT6'], ['Logitech M185 Mouse', 'M185'], ['Kingston 8GB DDR4', 'KVR8'], ['Epson 103 Mürekkep', 'E103']]) await y('POST', '/urunler', { ad, kod, birim: 'Adet', onerilen_satis: 250 });
  for (let i = 0; i < 4; i++) await y('POST', '/fisler', { cari_id: cariler[i].id });
  await y('POST', '/isler', { baslik: 'Yazıcı bakımı', cari_id: cariler[0].id });
  await y('POST', '/isler', { baslik: 'Kamera kurulumu', cari_id: cariler[1].id });

  // Cariler: düğme, aç, ızgara, etiket, tıklama
  await p.goto(ADRES + '/#/cariler'); await p.waitForSelector('table.tablo tbody tr');
  kontrol('liste sayfasında küp düğmesi', await p.isVisible('.sayfa-ust .kup-dugme'));
  kontrol('başlangıçta liste görünümü', !(await p.$eval('#sayfa', (s) => s.classList.contains('kup'))));
  await p.click('.kup-dugme'); await p.waitForTimeout(300);
  const kutu = await p.$$eval('#sayfa table.tablo tbody tr', (l) => l.map((tr) => { const r = tr.getBoundingClientRect(); return { y: Math.round(r.y), w: Math.round(r.width) }; }));
  kontrol('küp: bir satırda birden fazla kart', kutu.filter((k) => k.y === kutu[0].y).length >= 3, kutu);
  kontrol('düğme liste simgesine döndü', (await p.getAttribute('.kup-dugme', 'aria-pressed')) === 'true');
  const kart = await p.textContent('#sayfa table.tablo tbody tr');
  kontrol('kartta etiketler (Telefon / Bakiye)', await p.$eval('#sayfa table.tablo tbody tr', (tr) => [...tr.children].some((td) => /Telefon|Bakiye/.test(td.getAttribute('data-et') || ''))), kart);
  await p.screenshot({ path: '/tmp/kup_cariler.png' });
  await p.click('#sayfa table.tablo tbody tr >> nth=1'); await p.waitForTimeout(800);
  kontrol('karta tıklayınca cari açılır', /#\/cari\//.test(p.url()), p.url());
  // Tercih sayfa başına: Ürünlerde kapalı
  await p.goto(ADRES + '/#/urunler'); await p.waitForSelector('table.tablo tbody tr');
  kontrol('başka sayfada tercih ayrı (Ürünler liste)', !(await p.$eval('#sayfa', (s) => s.classList.contains('kup'))) && await p.isVisible('.kup-dugme'));
  await p.click('.kup-dugme'); await p.waitForTimeout(300);
  kontrol('ürünlerde küp', await p.$eval('#sayfa table.tablo tbody', (t) => getComputedStyle(t).display === 'grid'));
  await p.screenshot({ path: '/tmp/kup_urunler.png' });
  // Cariler'e dönünce küp kalmış
  await p.goto(ADRES + '/#/cariler'); await p.waitForSelector('table.tablo tbody tr'); await p.waitForTimeout(300);
  kontrol('tercih hatırlanıyor (Cariler küp)', await p.$eval('#sayfa', (s) => s.classList.contains('kup')));
  await p.reload(); await p.waitForSelector('table.tablo tbody tr'); await p.waitForTimeout(400);
  kontrol('yenileyince de küp', await p.$eval('#sayfa', (s) => s.classList.contains('kup')));
  // Arama sonrası liste yeniden çizilince küp sürer
  const ara = await p.$('#sayfa input[type=search]');
  if (ara) { await ara.fill('Bul'); await p.waitForTimeout(800); kontrol('arama sonrası küp sürer', await p.$eval('#sayfa table.tablo tbody', (t) => getComputedStyle(t).display === 'grid')); }
  await p.click('.kup-dugme'); await p.waitForTimeout(300);
  kontrol('düğmeyle listeye geri döner', !(await p.$eval('#sayfa', (s) => s.classList.contains('kup'))) && await p.$eval('#sayfa table.tablo thead', (t) => getComputedStyle(t).display !== 'none'));
  // Diğer liste sayfaları
  for (const r of ['fisler', 'isler', 'teklifler', 'alislar', 'kasa', 'envanter', 'dis-servis']) {
    await p.goto(ADRES + `/#/${r}`); await p.waitForTimeout(1000);
    const var_ = await p.$('#sayfa table.tablo');
    kontrol(`${r}: küp düğmesi`, !var_ || await p.isVisible('.sayfa-ust .kup-dugme'));
  }
  await p.goto(ADRES + '/#/fisler'); await p.waitForTimeout(900); await p.click('.kup-dugme'); await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/kup_fisler.png' });
  // Liste olmayan sayfada düğme yok
  await p.goto(ADRES + `/#/cari/${cariler[0].id}`); await p.waitForTimeout(1000);
  kontrol('cari detayında (liste değil) düğme yok', !(await p.$('.kup-dugme')));
  await p.goto(ADRES + '/#/ayarlar/kullanicilar'); await p.waitForTimeout(900);
  kontrol('ayarlarda düğme yok', !(await p.$('.kup-dugme')));
  // Telefon
  const m = await giris(await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }));
  await m.goto(ADRES + '/#/cariler'); await m.waitForSelector('table.tablo tbody tr');
  kontrol('telefonda küp düğmesi', await m.isVisible('.kup-dugme'));
  await m.tap('.kup-dugme'); await m.waitForTimeout(300);
  const mk = await m.$$eval('#sayfa table.tablo tbody tr', (l) => l.slice(0, 2).map((tr) => Math.round(tr.getBoundingClientRect().y)));
  kontrol('telefonda iki sütun kart', mk[0] === mk[1], mk);
  kontrol('telefonda yatay taşma yok', (await m.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1);
  await m.screenshot({ path: '/tmp/kup_mobil.png' });
  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
