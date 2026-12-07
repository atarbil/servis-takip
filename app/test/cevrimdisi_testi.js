// 54: çevrimdışı çalışma — bağlantı yokken son veriler, işlem kuyruğu, bağlantı gelince bir kez gönderme (zincir sonrası)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const { execFileSync } = require('child_process');
const T = (process.argv[2] || 'http://127.0.0.1:3100').replace('127.0.0.1', 'localhost'); // hizmet çalışanı yalnız https / localhost
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
const psql = (sql) => execFileSync('psql', ['-h', '/tmp', '-p', '5544', '-U', 'postgres', '-d', 'servis', '-Atc', sql]).toString().trim();
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  // Sunucu: aynı işlem kimliği iki kez → bir kez işlenir
  const g = await fetch(`${T}/api/giris`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: JSON.stringify({ kullanici_adi: 'patron', sifre: '12345678' }) });
  const cerez = g.headers.get('set-cookie').split(';')[0];
  const ikiKez = async () => { const h = { 'content-type': 'application/json', 'x-istek': '1', cookie: cerez, 'x-istek-kimligi': 'deneme-kimlik-123' };
    const a = await (await fetch(`${T}/api/not-defteri`, { method: 'POST', headers: h, body: JSON.stringify({ metin: 'Kimlik denemesi', fotolar: [] }) })).json();
    const b2 = await (await fetch(`${T}/api/not-defteri`, { method: 'POST', headers: h, body: JSON.stringify({ metin: 'Kimlik denemesi', fotolar: [] }) })).json(); return [a, b2]; };
  const [n1, n2] = await ikiKez();
  kontrol('Aynı kimlikle iki istek → tek kayıt, aynı yanıt', n1.id && n1.id === n2.id && psql("SELECT count(*) FROM notlar WHERE metin = 'Kimlik denemesi'") === '1', { n1, n2 });

  const b = await chromium.launch(); const hatalar = [];
  const c = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, serviceWorkers: 'allow' });
  const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
  await p.goto(T); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForSelector('.mk-alt');
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await p.waitForSelector('.mk-alt');
  // Çevrimiçiyken birkaç sayfa gezilir (veriler bu cihazda kalır)
  const cid = Number(psql("SELECT min(id) FROM cariler WHERE tip = 'musteri'"));
  for (const [y, s] of [['panel', '.panel-izgara'], ['cariler', '#liste tbody tr'], [`cari/${cid}`, '.mk-sekme-dugme'], ['isler?b=havuz', '.mk-kart, .mk-bos'], ['notlar', '#not-liste']]) {
    await p.evaluate((h) => { location.hash = `#/${h}`; }, y); await p.waitForSelector(s, { timeout: 10000 }); await bekle(400);
  }
  const unvan = psql(`SELECT unvan FROM cariler WHERE id = ${cid}`);
  // ---- Bağlantı kesilir ----
  await c.setOffline(true);
  await p.reload(); await p.waitForSelector('.mk-alt', { timeout: 15000 });
  await p.waitForSelector('#baglanti-serit:not([hidden])', { timeout: 8000 }).catch(() => {});
  kontrol('Bağlantı yokken program açılır, "Bağlantı yok" şeridi', /Bağlantı yok/.test(await p.textContent('#baglanti-serit').catch(() => '')));
  await p.evaluate(() => { location.hash = '#/cariler'; }); await p.waitForSelector('#liste tbody tr', { timeout: 10000 }).catch(() => {});
  kontrol('Cariler listesi son haliyle görünür', (await p.locator('#liste tbody tr').count()) > 0);
  await p.evaluate((id) => { location.hash = `#/cari/${id}`; }, cid); await p.waitForSelector('.mk-sekme-dugme', { timeout: 10000 }).catch(() => {});
  kontrol('Cari ekranı açılır', (await p.textContent('#sayfa').catch(() => '')).includes(unvan.slice(0, 10)));
  await p.evaluate(() => { location.hash = '#/kasa'; }); await bekle(2500);
  kontrol('Hiç açılmamış sayfa çökmez (açıklama gösterir)', !hatalar.length && (await p.textContent('#sayfa').catch(() => '')).length > 0, hatalar);
  // Kesintide not ve iş ekle
  await p.evaluate(() => { location.hash = '#/notlar'; }); await p.waitForSelector('#not-liste', { timeout: 10000 });
  await p.fill('textarea', 'Kesintide yazılan not'); await p.locator('button:has-text("Ekle"), [data-not-ekle], #not-ekle').first().click(); await bekle(800);
  await p.click('[data-hizli]'); const d = p.locator('dialog[open]').last(); await d.waitFor();
  await d.locator('textarea[name=mesaj]').fill('Kesintide eklenen iş kamera arızası');
  await d.locator('#hi-cari').fill(unvan.slice(0, 5));
  const sec = await p.waitForSelector('.secici-satir', { timeout: 6000 }).catch(() => null);
  kontrol('Kesintide cari arama son listeden çalışır', !!sec);
  if (sec) { await sec.click(); await bekle(300); }
  await d.locator('button[type=submit]').click(); await bekle(1200);
  const bekleyen = await p.evaluate(() => JSON.parse(localStorage.getItem('cevrimdisi-kuyruk') || '[]').length);
  const seritYazi = await p.textContent('#baglanti-serit');
  kontrol('İşlemler kuyrukta, şeritte "bekleyen" sayısı', bekleyen >= 1 && /bekleyen/.test(seritYazi), { bekleyen, seritYazi });
  await p.screenshot({ path: '/tmp/cevrimdisi.png' });
  await p.click('#baglanti-serit [data-kuyruk-ac]'); const kp = p.locator('dialog[open]').last(); await kp.waitFor();
  kontrol('Bekleyenler listesi okunur adlarla', /Not: Kesintide yazılan not/.test(await kp.innerText()), await kp.innerText());
  await p.screenshot({ path: '/tmp/cevrimdisi_liste.png' });
  await p.keyboard.press('Escape');
  kontrol('Sunucuya henüz gitmedi', psql("SELECT count(*) FROM notlar WHERE metin = 'Kesintide yazılan not'") === '0');
  // ---- Bağlantı gelir ----
  await c.setOffline(false);
  await p.evaluate(() => dispatchEvent(new Event('online')));
  await p.waitForFunction(() => JSON.parse(localStorage.getItem('cevrimdisi-kuyruk') || '[]').length === 0, null, { timeout: 15000 }).catch(() => {});
  await bekle(1000);
  kontrol('Bağlantı gelince gönderildi, kuyruk boş', await p.evaluate(() => JSON.parse(localStorage.getItem('cevrimdisi-kuyruk') || '[]').length) === 0);
  kontrol('Not sunucuda bir kez', psql("SELECT count(*) FROM notlar WHERE metin = 'Kesintide yazılan not'") === '1');
  kontrol('İş havuzda bir kez', psql("SELECT count(*) FROM isler WHERE ham_mesaj LIKE 'Kesintide eklenen iş%' OR aciklama LIKE 'Kesintide eklenen iş%' OR baslik LIKE 'Kesintide eklenen iş%'") === '1');
  await p.evaluate(() => { location.hash = '#/panel'; }); await bekle(1500);
  kontrol('Şerit kapandı', await p.locator('#baglanti-serit').isHidden());
  // Çıkışta bu cihazdaki veriler silinir
  await p.evaluate(async () => { const m = await import('/js/api.js'); await m.cevrimdisiVeriSil(); });
  kontrol('Veri önbelleği silinebilir', !(await p.evaluate(() => caches.has('api-veri'))));
  kontrol('Sayfa hatası yok', !hatalar.length, hatalar);
  await b.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI'); process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
