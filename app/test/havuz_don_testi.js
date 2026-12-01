// Havuzdaki iş düzenlenince / silinince havuza dönülür (tüm işlere değil); masa ve telefon görünümü
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const T = process.argv[2] || 'http://127.0.0.1:3100';
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  for (const [ad, ayar] of [['Masa', { viewport: { width: 1366, height: 900 } }], ['Telefon', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    const c = await b.newContext(ayar); const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(T); await p.fill('[name=kullanici_adi]', 'Patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
    await p.waitForSelector(ad === 'Masa' ? '.ust-cubuk' : '.mk-alt');
    const yeni = () => p.evaluate(async () => {
      const g = { 'content-type': 'application/json', 'x-istek': '1' };
      const c = (await (await fetch('/api/cariler?limit=1', { headers: g })).json())[0];
      return (await (await fetch('/api/isler/hizli', { method: 'POST', headers: g, body: JSON.stringify({ mesaj: 'Havuz dönüş denemesi', cari_id: c.id }) })).json()).id;
    });
    const havuzMu = () => p.evaluate(() => location.hash);
    const eylem = async (k) => {
      if (ad === 'Masa') await p.click(`[data-a="${k}"]`);
      else { await p.click('#mk-eylem button'); await p.locator('dialog[open]').last().locator(`[data-k="${k}"], button:has-text("${k === 'sil' ? 'Sil' : 'Düzenle'}")`).first().click(); }
    };
    let id = await yeni();
    await p.goto(`${T}/#/is/${id}`); await p.waitForSelector(ad === 'Masa' ? '[data-a="duzenle"]' : '#mk-eylem button');
    await eylem('duzenle');
    await p.locator('dialog[open] [name=baslik]').fill('Havuz dönüş düzenlendi');
    await p.locator('dialog[open] button[type=submit]').click();
    await p.waitForFunction(() => /havuz/.test(location.hash), null, { timeout: 8000 }).catch(() => {});
    kontrol(`${ad}: düzenleyince havuza döndü`, /havuz/.test(await havuzMu()), await havuzMu());
    id = await yeni();
    await p.goto(`${T}/#/is/${id}`); await p.waitForSelector(ad === 'Masa' ? '[data-a="sil"], [data-a="duzenle"]' : '#mk-eylem button');
    if (ad === 'Masa' && !(await p.$('[data-a="sil"]'))) { console.log('(masada Sil düğmesi yok, atlandı)'); continue; }
    await eylem('sil');
    await p.locator('dialog[open] button[type=submit]').last().click();
    await p.waitForFunction(() => /havuz/.test(location.hash), null, { timeout: 8000 }).catch(() => {});
    kontrol(`${ad}: silince havuza döndü`, /havuz/.test(await havuzMu()), await havuzMu());
  }
  kontrol('Sayfa hatası yok', !hatalar.length, hatalar);
  await b.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI'); process.exit(hata ? 1 : 0);
})();
