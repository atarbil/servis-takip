// Yüz tanıma / parmak izi ile giriş (WebAuthn) — Chromium sanal doğrulayıcısıyla (UV'li platform anahtarı)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k) => { console.log(`${k ? '✓' : '✗'} ${ad}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1300, height: 850 } });
  // Sanal doğrulayıcı "otomatik doldurma" önerisini kendiliğinden seçtiğinden açık düğme akışını sınamak için kapat
  await c.addInitScript(() => { if (window.PublicKeyCredential) PublicKeyCredential.isConditionalMediationAvailable = async () => false; });
  const p = await c.newPage();
  const hatalar = []; p.on('pageerror', (e) => hatalar.push(e.message));
  const cdp = await c.newCDPSession(p);
  await cdp.send('WebAuthn.enable');
  const { authenticatorId } = await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  await p.goto(ADRES + '/'); await p.waitForTimeout(800);
  kontrol('giriş ekranında yüz tanıma düğmesi', await p.isVisible('[data-yuz-giris]'));
  kontrol('kayıt yokken yüzle giriş açıklayıcı hata', await (async () => { await p.click('[data-yuz-giris]'); await p.waitForTimeout(1200); return /açılmamış/.test(await p.textContent('.form-hata')) && /şifrenizle girin/.test(await p.textContent('.form-hata')); })());
  await p.click('[data-yuz-yine]'); await p.waitForTimeout(1200);
  kontrol('"Daha önce açtım, dene" ile yine de denenebiliyor (kayıt yoksa açıklama)', /bulunamadı|iptal/i.test(await p.textContent('.form-hata')));
  await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button:not([type])');
  await p.waitForTimeout(2500);
  kontrol('şifreyle girince yüz tanıma teklifi', /yüz tanıma/i.test(await p.textContent('body')));
  await p.click('.bildirim button:has-text("Aç"), [class*=bildirim] button:has-text("Aç")').catch(() => {});
  await p.waitForTimeout(1500);
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  let l = (await y('GET', '/webauthn/anahtarlar')).j;
  kontrol('teklifle cihaz kaydedildi', l.length === 1 && l[0].rp_id === 'localhost');
  // Kişisel menüden pencere
  await p.evaluate(() => document.querySelector('[data-yuz-ayar]').click()); await p.waitForTimeout(800);
  kontrol('kişisel menü penceresinde kayıtlı cihaz', /Kaldır/.test(await p.textContent('dialog[open]')));
  await p.screenshot({ path: '/tmp/yuz_pencere.png' });
  await p.keyboard.press('Escape');
  // Çıkış → yüzle giriş
  await y('POST', '/cikis'); await p.goto(ADRES + '/'); await p.waitForTimeout(800);
  kontrol('kayıtlı cihazda düğme öne çıkıyor', await p.$('[data-yuz-giris].birincil'));
  await p.screenshot({ path: '/tmp/yuz_giris.png' });
  await p.click('[data-yuz-giris]'); await p.waitForTimeout(2500);
  kontrol('yüz tanımayla giriş yapıldı', (await y('GET', '/ben')).s === 200);
  const l2 = (await y('GET', '/webauthn/anahtarlar')).j;
  kontrol('son kullanım işlendi', !!l2[0].son_kullanim);
  // Kullanıcı doğrulaması olmadan (UV yok) reddedilmeli
  await y('POST', '/cikis');
  await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: false });
  await p.goto(ADRES + '/'); await p.waitForTimeout(800);
  await p.click('[data-yuz-giris]'); await p.waitForTimeout(2000);
  kontrol('yüz/parmak izi doğrulanmazsa giriş yok', (await y('GET', '/ben')).s === 401);
  await cdp.send('WebAuthn.setUserVerified', { authenticatorId, isUserVerified: true });
  // Sahte / tekrar oynatılan istek
  kontrol('meydan okuması olmayan istek reddediliyor', (await y('POST', '/webauthn/giris-bitir', { yanit: { id: 'x', response: { clientDataJSON: Buffer.from(JSON.stringify({ type: 'webauthn.get', challenge: 'yok', origin: ADRES })).toString('base64url') } } })).s === 400);
  // Kaldırınca giriş olmaz
  await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button:not([type])'); await p.waitForTimeout(2000);
  const id = (await y('GET', '/webauthn/anahtarlar')).j[0].id;
  await y('DELETE', `/webauthn/anahtarlar/${id}`); await y('POST', '/cikis');
  await p.goto(ADRES + '/'); await p.waitForTimeout(800);
  await p.click('[data-yuz-giris]'); await p.waitForTimeout(2000);
  kontrol('kaldırılan cihazla giriş yok, açıklama var', (await y('GET', '/ben')).s === 401 && /bulunamadı/.test(await p.textContent('.form-hata')));
  kontrol('şifreyle giriş hâlâ çalışıyor', (await y('POST', '/giris', { kullanici_adi: 'patron', sifre: '12345678' })).s === 200);
  // Telefon: Menü → Hesap → Yüz tanıma ile giriş
  const { devices } = require('/opt/npm-tools/node_modules/playwright');
  const ct = await b.newContext({ ...devices['iPhone 13'] });
  const pt = await ct.newPage(); pt.on('pageerror', (e) => hatalar.push(e.message));
  await pt.goto(ADRES + '/'); await pt.fill('[name=kullanici_adi]', 'patron'); await pt.fill('[name=sifre]', '12345678'); await pt.click('#giris-form button:not([type])'); await pt.waitForTimeout(2000);
  await pt.click('#mk-alt [data-menu]'); await pt.waitForTimeout(500);
  if (!(await pt.isVisible('[data-m="yuz"]'))) await pt.click('[data-grup="hesap"] .mk-grup-bas'); await pt.waitForTimeout(400);
  await pt.click('[data-m="yuz"]'); await pt.waitForTimeout(1000);
  kontrol('telefon menüsünden yüz tanıma penceresi açılıyor', /Yüz tanıma \/ parmak izi ile giriş/.test(await pt.textContent('dialog[open]')));
  await pt.screenshot({ path: '/tmp/yuz_mobil.png' });
  kontrol('sayfa hatası yok', !hatalar.length); if (hatalar.length) console.log(hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
