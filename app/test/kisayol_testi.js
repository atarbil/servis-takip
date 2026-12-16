// Ana ekran kısayolları: /kisayol/is → hızlı iş ekle, /kisayol/not → not yazma; ayrı manifest + simge
const { chromium, devices } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k) => { console.log(`${k ? '✓' : '✗'} ${ad}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ ...devices['iPhone 13'] });
  const p = await c.newPage();
  const hatalar = []; p.on('pageerror', (e) => hatalar.push(e.message));
  await p.goto(ADRES + '/');
  await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1500);
  await p.goto(ADRES + '/kisayol/is'); await p.waitForTimeout(1800);
  kontrol('manifest kısayola ait', (await p.getAttribute('link[rel=manifest]', 'href')) === '/kisayol-is.webmanifest');
  kontrol('ana ekran adı "İş ekle"', (await p.getAttribute('meta[name=apple-mobile-web-app-title]', 'content')) === 'İş ekle');
  const mf = await (await p.request.get(ADRES + '/kisayol-is.webmanifest')).json();
  kontrol('manifest start_url', mf.start_url === '/kisayol/is');
  kontrol('iş ekle penceresi açıldı', await p.isVisible('dialog[open], .pencere'));
  await p.screenshot({ path: '/tmp/kisayol_is.png' });
  await p.goto(ADRES + '/kisayol/not'); await p.waitForTimeout(1800);
  kontrol('notlar açıldı', /#\/notlar/.test(p.url()));
  kontrol('not alanına odaklandı', await p.evaluate(() => document.activeElement?.name === 'metin'));
  await p.screenshot({ path: '/tmp/kisayol_not.png' });
  kontrol('simge dosyaları', (await p.request.get(ADRES + '/ikon/kisayol-not-180.png')).ok());
  kontrol('sayfa hatası yok', !hatalar.length); if (hatalar.length) console.log(hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
