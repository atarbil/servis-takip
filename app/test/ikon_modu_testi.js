// Çalışma modu: İkon (Windows masaüstü gibi kabuk)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ok = (k, m) => { if (!k) { console.error('HATA:', m); process.exitCode = 1; } else console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const h = [];
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } }); p.on('pageerror', (e) => h.push(e.message));
  await p.goto('http://127.0.0.1:3100/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1500);
  // Kişisel menüden İkon moduna geç
  await p.click('.ust-cubuk .um-kullanici.yalniz-masa .um-baslik', { force: true }); await p.waitForTimeout(200);
  ok(/Çalışma modu/.test(await p.textContent('.ust-cubuk .um-kullanici.yalniz-masa')), 'kişisel menüde "Çalışma modu"');
  await Promise.all([p.waitForNavigation(), p.click('.ust-cubuk .yalniz-masa [data-calisma-modu]')]); await p.waitForTimeout(2000);
  ok(await p.$('body.ikon-modu #im-masa'), 'ikon modu açıldı');
  ok(await p.$('body.im-masa-acik'), 'açılışta masaüstü görünüyor');
  ok((await p.$$('.im-simge')).length >= 15, `masaüstü simgeleri (${(await p.$$('.im-simge')).length})`);
  await p.waitForTimeout(800);
  await p.waitForSelector('#im-panel .panel-kart');
  ok((await p.$$('#im-panel .panel-kart')).length >= 3, `widget'lar masaüstüne gömülü (${(await p.$$('#im-panel .panel-kart')).length})`);
  ok(!(await p.$('.im-simge[data-yol-masa=panel]')) && !(await p.$('.im-pen-d')), 'ayrı Panel simgesi / penceresi yok');
  // Ctrl + tekerlek: simge boyutu
  const b1 = await p.$eval('.im-simge .im-kut', (x) => x.getBoundingClientRect().width);
  await p.mouse.move(300, 600); await p.keyboard.down('Control'); for (let i = 0; i < 3; i++) await p.mouse.wheel(0, -100); await p.keyboard.up('Control'); await p.waitForTimeout(200);
  const b2 = await p.$eval('.im-simge .im-kut', (x) => x.getBoundingClientRect().width);
  ok(b2 > b1 * 1.2, `Ctrl+tekerlek simgeleri büyüttü (${b1} → ${b2})`);
  await p.screenshot({ path: '/tmp/im5.png' });
  await p.keyboard.down('Control'); for (let i = 0; i < 3; i++) await p.mouse.wheel(0, 100); await p.keyboard.up('Control'); await p.waitForTimeout(200);
  // Widget ekle / kaldır
  await p.click('#im-panel #pk-menu'); await p.click('dialog[open] [data-pm="ekle"]'); await p.waitForSelector('dialog[open] .widget-liste');
  ok((await p.$$('dialog[open] [data-widget]')).length >= 8, 'widget seçme penceresi');
  await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/im1.png' });
  // Masaüstü simgeleri: sağ tık → kaldır; ayar penceresinden geri ekle + Ayarlar'ı ekle
  await p.click('.im-simge[data-yol-masa=envanter]', { button: 'right' }); await p.waitForTimeout(200);
  await p.click('.im-sag-menu button:has-text("Masaüstünden kaldır")'); await p.waitForTimeout(200);
  ok(!(await p.$('.im-simge[data-yol-masa=envanter]')), 'sağ tık: simge masaüstünden kaldırıldı');
  await p.click('#im-masa', { button: 'right', position: { x: 500, y: 700 } }); await p.waitForTimeout(200);
  await p.click('.im-sag-menu button:has-text("simgelerini seç")'); await p.waitForSelector('dialog[open] .im-sec');
  await p.check('dialog[open] [name=s_envanter]'); await p.check('dialog[open] [name=s_ayarlar]');
  await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(400);
  ok(await p.$('.im-simge[data-yol-masa=envanter]') && await p.$('.im-simge[data-yol-masa=ayarlar]'), 'ayar penceresinden Envanter geri, Ayarlar eklendi');
  // Çift tıkla Cariler
  await p.dblclick('.im-simge[data-yol-masa=cariler]'); await p.waitForTimeout(1500);
  ok(!(await p.$('body.im-masa-acik')) && /Cariler/.test(await p.textContent('#im-pb-ad')), 'çift tık: Cariler penceresi açıldı');
  ok((await p.$$('.im-pen-d')).length >= 1, 'görev çubuğunda açık pencere');
  // Normal boyut + taşı
  await p.click('#im-pencere [data-p=boyut]'); await p.waitForTimeout(300);
  const once = await p.$eval('#im-pencere', (x) => x.getBoundingClientRect().left);
  const pb = await p.$eval('#im-pb', (x) => { const r = x.getBoundingClientRect(); return { x: r.left + 200, y: r.top + 18 }; });
  await p.mouse.move(pb.x, pb.y); await p.mouse.down(); await p.mouse.move(pb.x - 100, pb.y + 35, { steps: 5 }); await p.mouse.up();
  const sonra = await p.$eval('#im-pencere', (x) => x.getBoundingClientRect().left);
  ok(Math.abs(once - sonra - 100) < 3, `normal boyutta başlıktan taşındı (${once} → ${sonra})`);
  // Kenardan / köşeden boyutlandır
  const r0 = await p.$eval('#im-pencere', (x) => { const r = x.getBoundingClientRect(); return { w: r.width, h: r.height, l: r.left }; });
  const se = await p.$eval('.im-tut-se', (x) => { const r = x.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await p.mouse.move(se.x, se.y); await p.mouse.down(); await p.mouse.move(se.x - 250, se.y - 150, { steps: 6 }); await p.mouse.up();
  const r1 = await p.$eval('#im-pencere', (x) => { const r = x.getBoundingClientRect(); return { w: r.width, h: r.height }; });
  ok(Math.abs(r0.w - r1.w - 250) < 3 && Math.abs(r0.h - r1.h - 150) < 3, `köşeden küçültüldü (${Math.round(r0.w)}×${Math.round(r0.h)} → ${Math.round(r1.w)}×${Math.round(r1.h)})`);
  const w = await p.$eval('.im-tut-w', (x) => { const r = x.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await p.mouse.move(w.x, w.y); await p.mouse.down(); await p.mouse.move(w.x - 80, w.y, { steps: 4 }); await p.mouse.up();
  const r2 = await p.$eval('#im-pencere', (x) => { const r = x.getBoundingClientRect(); return { w: r.width, l: r.left }; });
  ok(Math.abs(r2.w - r1.w - 80) < 3, `sol kenardan genişletildi (${Math.round(r1.w)} → ${Math.round(r2.w)})`);
  ok(await p.$eval('#im-govde', (x) => getComputedStyle(x).overflowY === 'auto'), 'içerik pencerenin içinde kayıyor');
  await p.screenshot({ path: '/tmp/im2.png' });
  // Küçült → masaüstü; görev çubuğundan geri
  await p.click('#im-pencere [data-p=kucult]'); await p.waitForTimeout(200);
  ok(await p.$('body.im-masa-acik'), 'küçültünce masaüstü');
  await p.click('.im-pen-d.acik'); await p.waitForTimeout(400);
  ok(!(await p.$('body.im-masa-acik')), 'görev çubuğundan pencere geri geldi');
  // Başlat menüsü + arama
  await p.click('#im-baslat-dugme'); await p.waitForTimeout(300);
  ok(await p.isVisible('#im-baslat'), 'Başlat menüsü açıldı');
  await p.screenshot({ path: '/tmp/im3.png' });
  await p.type('#im-ara', 'kdv'); await p.waitForTimeout(200);
  ok((await p.$$('#im-baslat .im-bi')).length === 1, 'başlat araması süzdü');
  await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
  ok(/#\/kdv/.test(p.url()) && await p.isHidden('#im-baslat'), 'Enter ile KDV açıldı');
  ok((await p.$$('.im-pen-d')).length >= 2, 'iki açık pencere görev çubuğunda');
  // Kapat
  await p.click('#im-pencere [data-p=kapat]'); await p.waitForTimeout(800);
  ok((await p.$$('.im-pen-d')).length === 1, 'pencere kapandı');
  await p.click('#im-pencere [data-p=kapat]'); await p.waitForTimeout(800);
  ok(await p.$('body.im-masa-acik') && !(await p.$$('.im-pen-d')).length, 'son pencere kapanınca masaüstüne dönüldü');
  // Yenileyince ikon modu kalır; menü moduna dönüş
  await p.reload(); await p.waitForTimeout(1800);
  ok(await p.$('body.ikon-modu'), 'yenileyince ikon modu hatırlandı');
  await p.click('#im-gorev .um-kullanici .um-baslik', { force: true }); await p.waitForTimeout(300);
  await p.screenshot({ path: '/tmp/im4.png' });
  await Promise.all([p.waitForNavigation(), p.click('#im-gorev [data-calisma-modu]')]); await p.waitForTimeout(1500);
  ok(!(await p.$('body.ikon-modu')) && await p.isVisible('.ust-cubuk'), 'menü moduna dönüldü');
  // Telefon etkilenmez
  const m = await b.newPage({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true }); m.on('pageerror', (e) => h.push(e.message));
  await m.context().addCookies(await p.context().cookies());
  await m.goto('http://127.0.0.1:3100/'); await m.evaluate(() => localStorage.setItem('calisma-modu-1', 'ikon')); await m.reload(); await m.waitForTimeout(1500);
  ok(!(await m.$('body.ikon-modu')), 'telefonda ikon modu yok');
  ok(!h.length, 'sayfa hatası yok ' + JSON.stringify(h));
  await b.close();
})();
