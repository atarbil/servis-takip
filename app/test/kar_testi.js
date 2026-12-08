// Kârlılık yönetici için varsayılan gizli, 🙈/👁 ile istenince görünür; rol seçiminde "kârlılık görmez" yazmaz (zincir sonrası)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const T = process.argv[2] || 'http://127.0.0.1:3100';
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const gir = async (ad, sifre, tel = false) => {
    const c = await b.newContext(tel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1600, height: 1000 } });
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(T); await p.fill('[name=kullanici_adi]', ad); await p.fill('[name=sifre]', sifre); await p.click('#giris-form button');
    await p.waitForSelector(tel ? '.mk-alt' : '.ust-cubuk'); await p.goto(T + '/#/panel'); await p.waitForSelector('.istatistik'); return p;
  };
  const p = await gir('Patron', '12345678');
  kontrol('Açılışta kâr gizli', !(await p.isVisible('.ist.kar-bilgi')));
  await p.goto(T + '/#/raporlar/aylik'); await p.waitForSelector('#r table');
  kontrol('Gizliyken raporda Kâr sütunu ve İş kârlılığı yok', !/Kâr/.test(await p.textContent('#r thead')) && !(await p.$('[data-r="is-karlilik"]')));
  await p.click('#btn-kar'); await p.waitForSelector('[data-r="is-karlilik"]', { timeout: 5000 }).catch(() => {});
  kontrol('👁 ile raporda Kâr sütunu ve İş kârlılığı geldi', /Kâr/.test(await p.textContent('#r thead')) && !!(await p.$('[data-r="is-karlilik"]')));
  await p.goto(T + '/#/panel'); await p.waitForSelector('.istatistik');
  kontrol('Panelde Bu ay kâr görünür', await p.isVisible('.ist.kar-bilgi'));
  await p.click('#btn-kar');
  kontrol('Tekrar basınca gizlenir', !(await p.isVisible('.ist.kar-bilgi')));
  await p.goto(T + '/#/ayarlar/kullanicilar'); await p.waitForTimeout(800);
  const secenek = await p.evaluate(async () => { const m = await import('/js/sayfa/ayarlar.js'); void m; return [...document.querySelectorAll('option[value=muhasebe]')].map((o) => o.textContent); });
  const kaynak = await (await fetch(T + '/js/sayfa/ayarlar.js')).text();
  kontrol('Rol seçiminde "kârlılık görmez" yazısı yok', !/kârlılık görmez/.test(kaynak), secenek);
  const m = await gir('muhasebe', 'muhasebe1');
  kontrol('Muhasebede düğme yok, kâr gizli', !(await m.$('#btn-kar')) && !(await m.isVisible('.ist.kar-bilgi')));
  const t = await gir('Patron', '12345678', true);
  kontrol('Telefonda da açılışta gizli', !(await t.isVisible('.ist.kar-bilgi')));
  await t.click('[data-menu]'); await t.waitForSelector('dialog.mk-menu[open]'); await (async (s) => { const g = await s.$('dialog.mk-menu .mk-grup[data-grup=hesap]:not(.acik) .mk-grup-bas'); if (g) await g.click(); })(t);
  kontrol('Telefon menüsünde "Kârlılığı göster"', /Kârlılığı göster/.test(await t.textContent('dialog.mk-menu [data-m=kar]')));
  await t.click('dialog.mk-menu [data-m=kar]'); await t.waitForTimeout(400);
  kontrol('Telefonda göster deyince görünür', await t.isVisible('.ist.kar-bilgi'));
  kontrol('Sayfa hatası yok', !hatalar.length, hatalar);
  await b.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI'); process.exit(hata ? 1 : 0);
})();
