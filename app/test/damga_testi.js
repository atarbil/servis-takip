// Damga vergisi hesapla (Finans menüsü)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ok = (k, m) => { if (!k) { console.error('HATA:', m); process.exitCode = 1; } else console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const h = [];
  const p = await b.newPage({ viewport: { width: 1300, height: 850 } }); p.on('pageerror', (e) => h.push(e.message));
  await p.goto('http://127.0.0.1:3100/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1500);
  ok(/Damga vergisi hesapla/.test(await p.content()), 'Finans menüsünde "Damga vergisi hesapla"');
  await p.goto('http://127.0.0.1:3100/#/damga-vergisi'); await p.waitForSelector('[name=tutar]');
  await p.type('[name=tutar]', '10000'); await p.waitForTimeout(200);
  const t = await p.textContent('.dv-sonuc');
  const sayi = (re) => Number((t.match(re) || [])[1]?.replace(/\./g, '').replace(',', '.'));
  const toplam = sayi(/Faturaya yazılacak tutar \(KDV dahil\)\s*([\d.,]+)/); const gelen = sayi(/Hesaba gelen\s*([\d.,]+)/);
  ok(Math.abs(gelen - 10000) < 0.005, `hesaba gelen tam 10.000,00 (${gelen})`);
  ok(toplam > 10075 && toplam < 10085, `fatura toplamı ≈ 10.079,7x (${toplam})`);
  await p.screenshot({ path: '/tmp/damga.png' });
  // Tevkifat 2/10
  await p.selectOption('[name=tev]', '0.2'); await p.waitForTimeout(200);
  ok(/KDV tevkifatı \(2\/10/.test(await p.textContent('.dv-sonuc')), 'tevkifat satırı');
  // Ters yön
  await p.click('[data-yon=fatura]'); await p.fill('[name=tutar]', '12000'); await p.selectOption('[name=tev]', '0'); await p.waitForTimeout(200);
  ok(/Hesaba gelecek tutar\s*11\.905,20/.test(await p.textContent('.dv-sonuc')), 'fatura 12.000 → hesaba 11.905,20 (12.000 − 94,80)');
  // Telefon
  const m = await b.newPage({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true }); m.on('pageerror', (e) => h.push(e.message));
  await m.context().addCookies(await p.context().cookies());
  await m.goto('http://127.0.0.1:3100/#/damga-vergisi'); await m.waitForTimeout(1500);
  await m.fill('[name=tutar]', '5000'); await m.waitForTimeout(300); await m.screenshot({ path: '/tmp/damga_m.png' });
  ok(await m.$('.dv-sonuc'), 'telefonda çalışıyor');
  ok(!h.length, 'sayfa hatası yok ' + JSON.stringify(h));
  await b.close();
})();
