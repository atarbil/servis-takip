// İş ekle: 🎤 dokun → sesle yazma açık/kapalı; basılı tut → bırakınca biter (konuşma tanıma taklit edilir)
const { chromium, devices } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k) => { console.log(`${k ? '✓' : '✗'} ${ad}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.addInitScript(() => {
    window.__tan = [];
    window.SpeechRecognition = window.webkitSpeechRecognition = class { constructor() { window.__tan.push(this); this.acik = false; }
      start() { this.acik = true; } stop() { this.acik = false; setTimeout(() => this.onend?.(), 10); }
      soyle(m, son = true) { const r = [{ transcript: m }]; r.isFinal = son; this.onresult?.({ resultIndex: 0, results: [r] }); } };
  });
  const p = await c.newPage();
  const hatalar = []; p.on('pageerror', (e) => hatalar.push(e.message));
  await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1500);
  await p.goto(ADRES + '/kisayol/is'); await p.waitForTimeout(1500);
  kontrol('🎤 düğmesi var', await p.isVisible('dialog[open] .ses-btn'));
  const btn = await p.$('dialog[open] .ses-btn'); const kutu = await btn.boundingBox();
  const x = kutu.x + kutu.width / 2; const y = kutu.y + kutu.height / 2;
  // Kısa dokunuş
  await p.mouse.move(x, y); await p.mouse.down(); await p.waitForTimeout(80); await p.mouse.up(); await p.waitForTimeout(200);
  kontrol('dokununca dinliyor', await p.$('dialog[open] .ses-btn.dinliyor') && await p.evaluate(() => window.__tan.at(-1).acik));
  await p.evaluate(() => window.__tan.at(-1).soyle('Ahmet Bey Kadıköy'));
  await p.evaluate(() => window.__tan.at(-1).soyle('kamera görüntü yok', false));
  kontrol('konuşma yazıya döküldü (geçici dahil)', (await p.inputValue('textarea[name=mesaj]')) === 'Ahmet Bey Kadıköy kamera görüntü yok');
  await p.screenshot({ path: '/tmp/ses_acik.png' });
  await p.mouse.down(); await p.waitForTimeout(80); await p.mouse.up(); await p.waitForTimeout(200);
  kontrol('tekrar dokununca durdu', !(await p.$('dialog[open] .ses-btn.dinliyor')));
  // Basılı tut
  await p.mouse.down(); await p.waitForTimeout(500);
  kontrol('basılı tutarken dinliyor', /bırakınca/.test(await p.textContent('dialog[open] .ses-durum')));
  await p.evaluate(() => window.__tan.at(-1).soyle('acil'));
  await p.mouse.up(); await p.waitForTimeout(200);
  kontrol('bırakınca durdu', !(await p.$('dialog[open] .ses-btn.dinliyor')));
  kontrol('eklenen metin sona yazıldı', /görüntü yok acil$/.test(await p.inputValue('textarea[name=mesaj]')));
  await p.screenshot({ path: '/tmp/ses_is.png' });
  // Not ekleme: 🎤 var, kutu altta; sesle yazıp Ekle → kutu boş kalır
  await p.goto(ADRES + '/kisayol/not'); await p.waitForTimeout(1500);
  kontrol('notta 🎤 var', await p.isVisible('#not-form .ses-btn'));
  const fk = await (await p.$('#not-form')).boundingBox(); const vh = p.viewportSize().height;
  kontrol('not kutusu ekranın altında', fk.y > vh * 0.6);
  await p.click('#not-form .ses-btn'); await p.waitForTimeout(150);
  await p.evaluate(() => window.__tan.at(-1).soyle('Penta faturası ara'));
  kontrol('not sesle yazıldı', (await p.inputValue('#not-form textarea')) === 'Penta faturası ara');
  await p.click('#not-form button[type=submit]'); await p.waitForTimeout(900);
  kontrol('not eklendi, kutu boş kaldı', (await p.inputValue('#not-form textarea')) === '' && /Penta faturası ara/.test(await p.textContent('#sayfa')));
  await p.screenshot({ path: '/tmp/ses_not.png' });
  kontrol('sayfa hatası yok', !hatalar.length); if (hatalar.length) console.log(hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
