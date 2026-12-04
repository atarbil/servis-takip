// 51.1: paneldeki uyarı kutuları telefonda en altta, bilgisayarda üstte (zincir sonrası)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const { execFileSync } = require('child_process');
const T = process.argv[2] || 'http://127.0.0.1:3100';
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
const psql = (sql) => execFileSync('psql', ['-h', '/tmp', '-p', '5544', '-U', 'postgres', '-d', 'servis', '-Atc', sql]).toString().trim();
(async () => {
  psql("UPDATE urunler SET kritik_stok = 5 WHERE id = (SELECT min(id) FROM urunler WHERE tur = 'urun')"); // en az bir uyarı olsun
  const b = await chromium.launch(); const hatalar = [];
  const ac = async (tel) => {
    const c = await b.newContext(tel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1400, height: 900 } });
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(T); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
    await p.waitForSelector(tel ? '.mk-alt' : '.ust-cubuk'); await p.goto(`${T}/#/panel`); await p.waitForSelector('.panel-izgara .uyari-kutu, #sayfa .uyari-kutu'); return p;
  };
  const sira = (p) => p.evaluate(() => { const u = document.querySelector('#sayfa .uyari-kutu'); const iz = document.querySelector('#sayfa .panel-izgara');
    return u.compareDocumentPosition(iz) & Node.DOCUMENT_POSITION_FOLLOWING ? 'once' : 'sonra'; });
  const t = await ac(true);
  kontrol('Telefonda uyarılar kartların altında', (await sira(t)) === 'sonra');
  await t.screenshot({ path: '/tmp/panel_uyari.png' });
  const m = await ac(false);
  kontrol('Bilgisayarda uyarılar üstte kalır', (await sira(m)) === 'once');
  kontrol('Sayfa hatası yok', !hatalar.length, hatalar);
  await b.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI'); process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
