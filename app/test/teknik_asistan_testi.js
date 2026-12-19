// Teknik asistan: ikon modunda saat yerine, panelde en üstte; stokta uyumlu kart araması; Claude / Google bağlantıları
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k) => { console.log(`${k ? '✓' : '✗'} ${ad}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1600, height: 900 } });
  const p = await c.newPage();
  const hatalar = []; p.on('pageerror', (e) => hatalar.push(e.message));
  const aiIstek = []; p.on('request', (r) => { if (/\/api\/asistan|googleapis|groq\.com/.test(r.url())) aiIstek.push(r.url()); });
  await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1200);
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  await y('POST', '/urunler', { ad: 'Samsung MLT-D111S Muadil Toner (M2020 / M2070 uyumlu)', kod: 'TNR-111S', marka: 'Samsung', onerilen_satis: 650 });
  await y('POST', '/urunler', { ad: 'Brother TN-2405 Toner', kod: 'TNR-2405', marka: 'Brother', model: 'TN-2405' });
  await y('POST', '/urunler', { ad: '8 GB DDR4 3200 MHz Notebook RAM', kod: 'RAM-8-D4', marka: 'Kingston' });
  // Panel (normal mod)
  await p.goto(ADRES + '/#/panel'); await p.waitForTimeout(1200);
  kontrol('panelde en üstte teknik asistan', await p.isVisible('#ta-panel .ta-form textarea'));
  await p.fill('#ta-panel textarea', 'Samsung M2070 hangi toner?'); await p.press('#ta-panel textarea', 'Enter'); await p.waitForTimeout(1200);
  kontrol('stokta uyumlu toner bulundu', /MLT-D111S/.test(await p.textContent('#ta-panel .ta-liste')) && !/TN-2405/.test(await p.textContent('#ta-panel .ta-liste')));
  kontrol('eşleşen kod vurgulu', /M2070/.test(await p.textContent('#ta-panel .ta-liste em')));
  const cl = await p.getAttribute('#ta-panel a:has-text("Claude")', 'href');
  kontrol('Claude bağlantısı soru hazır', cl.startsWith('https://claude.ai/new?q=') && decodeURIComponent(cl).includes('Samsung M2070 hangi toner?'));
  kontrol('Google bağlantısı', (await p.getAttribute('#ta-panel a:has-text("Google")', 'href')).startsWith('https://www.google.com/search?q='));
  await p.screenshot({ path: '/tmp/ta_panel.png' });
  await p.fill('#ta-panel textarea', 'TN-2405'); await p.click('#ta-panel [data-ta-sor]'); await p.waitForTimeout(1000);
  kontrol('kodla arama', /Brother TN-2405/.test(await p.textContent('#ta-panel .ta-liste')));
  await p.fill('#ta-panel textarea', 'Lenovo V15 G2 kaç GB RAM alır'); await p.press('#ta-panel textarea', 'Enter'); await p.waitForTimeout(1000);
  kontrol('eşleşme yoksa açıklama', /eşleşen ürün yok/.test(await p.textContent('#ta-panel .ta-sonuc')));
  // İkon modu: saat widget'ının yerinde
  await p.evaluate(() => localStorage.setItem('calisma-modu-1', 'ikon')); await p.reload(); await p.waitForTimeout(2000);
  kontrol('ikon modunda saat yerine asistan, saat sağ üstte', await p.isVisible('#im-k-saat .ta-form') && /\d{2}:\d{2}/.test(await p.textContent('#im-k-saat .ta-saat')));
  kontrol('ikon modunda panel içinde ikinci asistan yok', !(await p.$('#im-panel #ta-panel')));
  await p.fill('#im-k-saat textarea', 'M2070 toner'); await p.press('#im-k-saat textarea', 'Enter'); await p.waitForTimeout(1200);
  kontrol('ikon modunda arama', /MLT-D111S/.test(await p.textContent('#im-k-saat .ta-liste')));
  await p.screenshot({ path: '/tmp/ta_ikon.png' });
  await p.click('#im-k-saat [data-ta-buyut]'); await p.waitForTimeout(400);
  kontrol('Büyüt penceresi', /MLT-D111S/.test(await p.textContent('dialog[open] .ta-liste')));
  kontrol('hiçbir yapay zekâ servisine istek yok', !aiIstek.length);
  kontrol('asistan uç noktası kaldırıldı', (await y('GET', '/asistan/durum')).s === 404);
  kontrol('Ayarlar\'da Yapay zekâ sekmesi yok', await (async () => { await p.goto(ADRES + '/#/ayarlar'); await p.waitForTimeout(800); return !(await p.$('[data-s="yapay-zeka"]')); })());
  kontrol('sayfa hatası yok', !hatalar.length); if (hatalar.length) console.log(hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
