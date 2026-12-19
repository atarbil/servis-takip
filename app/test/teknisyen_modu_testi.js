// Yönetici → teknisyen modu → yönetici
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ok = (k, m) => { if (!k) { console.error('HATA:', m); process.exitCode = 1; } else console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const h = [];
  const p = await b.newPage({ viewport: { width: 1300, height: 850 } }); p.on('pageerror', (e) => h.push(e.message));
  await p.goto('http://127.0.0.1:3100/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1500);
  await p.click('.ust-cubuk .um-kullanici.yalniz-masa .um-baslik', { force: true }); await p.waitForTimeout(200);
  await Promise.all([p.waitForNavigation(), p.click('.ust-cubuk .yalniz-masa [data-rol-modu]')]); await p.waitForTimeout(1800);
  ok(await p.$('.kabuk.teknisyen'), 'teknisyen görünümü açıldı');
  ok(/#\/islerim/.test(p.url()) || /İşlerim|Bugün|sahada/i.test(await p.textContent('#sayfa')), 'İşlerim ekranı');
  await p.screenshot({ path: '/tmp/tek_mod.png' });
  await p.reload(); await p.waitForTimeout(1500);
  ok(await p.$('.kabuk.teknisyen'), 'yenileyince teknisyen modu kalıyor');
  await Promise.all([p.waitForNavigation(), p.click('.tm-don')]); await p.waitForTimeout(1800);
  ok(await p.$('.kabuk.ust-duzen'), 'yönetici moduna dönüldü');
  ok(!h.length, 'sayfa hatası yok ' + JSON.stringify(h));
  await b.close();
})();
