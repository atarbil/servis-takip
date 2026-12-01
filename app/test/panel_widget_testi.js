// Panel widget'ları: İş havuzu (tümü) ve Notlar ortada; "+ Widget" ile ekle / kaldır (zincir sonrası)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const T = process.argv[2] || 'http://127.0.0.1:3100';
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const gir = async (ad, sifre) => {
    const c = await b.newContext({ viewport: { width: 1600, height: 1000 } }); const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(T); await p.fill('[name=kullanici_adi]', ad); await p.fill('[name=sifre]', sifre); await p.click('#giris-form button');
    await p.waitForSelector('.ust-cubuk'); await p.goto(T + '/#/panel'); await p.waitForSelector('.panel-izgara'); return p;
  };
  const p = await gir('Patron', '12345678');
  await p.evaluate(() => fetch('/api/ben/panel', { method: 'PUT', headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: JSON.stringify({ sutunlar: [['bugun', 'yarin', 'sahada'], ['havuz', 'dis_servis', 'fiyat'], ['doviz', 'kasa', 'tahsilat', 'vade']], gizli: [] }) }));
  await p.reload(); await p.waitForSelector('.panel-izgara');
  const orta = await p.$$eval('[data-sutun="1"] [data-kart]', (l) => l.map((x) => x.dataset.kart));
  kontrol('Kayıtlı düzene Notlar havuzun hemen altına geldi', orta[0] === 'havuz' && orta[1] === 'notlar', orta);
  const havuzSayi = await p.$$eval('[data-kart="havuz"] .mini-liste li', (l) => l.length);
  const apiSayi = await p.evaluate(async () => (await (await fetch('/api/havuz', { headers: { 'x-istek': '1' } })).json()).length);
  kontrol('Havuz widget\'ında tüm havuz işleri', havuzSayi === apiSayi && apiSayi > 6, { havuzSayi, apiSayi });
  await p.fill('#py-not-form input', 'Widgettan hızlı not'); await p.press('#py-not-form input', 'Enter');
  await p.waitForFunction(() => document.querySelector('[data-kart="notlar"]')?.textContent.includes('Widgettan hızlı not'));
  kontrol('Not widget\'ından not eklendi, kutu odakta', await p.evaluate(() => document.activeElement?.closest('#py-not-form') !== null));
  const once = await p.$$eval('[data-kart="notlar"] .py-liste li', (l) => l.length);
  await p.locator('[data-kart="notlar"] li', { hasText: 'Widgettan hızlı not' }).locator('[data-not-tik]').check();
  await p.waitForFunction((n) => document.querySelectorAll('[data-kart="notlar"] .py-liste li').length === n - 1, once, { timeout: 6000 }).catch(() => {});
  kontrol('Tik atılan not düştü', (await p.$$eval('[data-kart="notlar"] .py-liste li', (l) => l.length)) === once - 1);
  // + Widget: kaldır ve geri ekle
  await p.click('#pk-ekle'); const d = p.locator('dialog[open]').last();
  kontrol('+ Widget penceresi tüm widget\'ları listeler', await d.locator('[data-widget]').count() >= 12);
  await d.locator('[data-widget="notlar"]').click();
  kontrol('Kaldırınca panelden gider', !(await p.$('[data-kart="notlar"]')));
  await d.locator('[data-widget="notlar"]').click();
  kontrol('Ekleyince panele gelir', !!(await p.$('[data-kart="notlar"]')));
  await d.locator('button[type=submit]').click();
  await p.screenshot({ path: '/tmp/panel_widget.png' });
  await p.reload(); await p.waitForSelector('.panel-izgara');
  kontrol('Düzen kaydedildi', !!(await p.$('[data-kart="notlar"]')));
  await p.locator('[data-kart="havuz"] [data-planla]').first().click();
  kontrol('Havuz widget\'ından Planla açılır', await p.waitForSelector('dialog[open]', { timeout: 5000 }).then(() => true).catch(() => false));
  const m = await gir('muhasebe', 'muhasebe1');
  kontrol('Muhasebe de notlar ve havuz widget\'ını görür', !!(await m.$('[data-kart="notlar"]')) && !!(await m.$('[data-kart="havuz"]')) && !!(await m.$('#pk-ekle')));
  kontrol('Sayfa hatası yok', !hatalar.length, hatalar);
  await b.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI'); process.exit(hata ? 1 : 0);
})();
