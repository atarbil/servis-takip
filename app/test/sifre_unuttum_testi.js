// Şifremi unuttum (134, Telegram'sız): istek yöneticiye düşer → yönetici geçici şifre verir → kullanıcı ilk girişte kendi şifresini belirler
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const giris = async (c, ad, sifre) => {
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(ADRES + '/'); await p.waitForSelector('#giris-form');
    if (ad) { await p.fill('[name=kullanici_adi]', ad); await p.fill('[name=sifre]', sifre); await p.click('#giris-form button'); await p.waitForTimeout(1500); }
    return p;
  };
  const yc = await b.newContext({ viewport: { width: 1400, height: 900 } });
  const p = await giris(yc, 'patron', '12345678');
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  const ekip = (await y('GET', '/ekipler')).j[0];
  await y('POST', '/kullanicilar', { ad_soyad: 'Mehmet Usta', kullanici_adi: 'mehmet', sifre: 'eskisifre1', rol: 'teknisyen', ekip_id: ekip.id, telefon: '0532 111 22 33' });

  // Kullanıcı: Şifremi unuttum
  const g = await giris(await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }));
  kontrol('giriş ekranında "Şifremi unuttum"', await g.isVisible('[data-sifre-unuttum]'));
  await g.fill('#giris-form [name=kullanici_adi]', 'mehmet');
  await g.click('[data-sifre-unuttum]'); await g.waitForSelector('dialog[open] [name=kullanici_adi]');
  kontrol('Telegram / kod sorulmuyor', !/Telegram|kod/i.test(await g.textContent('dialog[open]')));
  kontrol('kullanıcı adı formdan geldi', (await g.inputValue('dialog[open] [name=kullanici_adi]')) === 'mehmet');
  await g.click('dialog[open] button[type=submit]'); await g.waitForTimeout(600);
  kontrol('"isteğiniz iletildi" bilgisi', /Yöneticinize bildirim gitti/.test(await g.textContent('dialog[open]')));
  await g.screenshot({ path: '/tmp/sifre_iletildi.png' });
  await g.click('dialog[open] .vazgec');
  const api2 = (yol, g2) => g.evaluate(async ([yol, g2]) => { const r = await fetch('/api' + yol, { method: 'POST', headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: JSON.stringify(g2) }); return { s: r.status, j: await r.json().catch(() => null) }; }, [yol, g2]);
  const yok = await api2('/sifre-unuttum', { kullanici_adi: 'olmayan' });
  kontrol('olmayan kullanıcıda da aynı yanıt', yok.s === 200 && yok.j.tamam);
  kontrol('eski şifre hâlâ geçerli (istek şifreyi değiştirmez)', (await api2('/giris', { kullanici_adi: 'mehmet', sifre: 'eskisifre1' })).s === 200);
  await g.evaluate(() => fetch('/api/cikis', { method: 'POST', headers: { 'x-istek': '1' } }));

  // Yönetici: panelde uyarı + Kullanıcılar rozeti
  const pm = await giris(await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), 'patron', '12345678');
  await pm.goto(ADRES + '/#/panel'); await pm.waitForTimeout(1500);
  kontrol('yönetici panelinde "şifresini unuttu" uyarısı', /Mehmet Usta[\s\S]*şifresini unuttu/.test(await pm.textContent('.sifre-uyari').catch(() => '')));
  await p.goto(ADRES + '/#/ayarlar/kullanicilar'); await p.waitForTimeout(1000);
  kontrol('Kullanıcılar listesinde rozet + düğme', await p.isVisible('.sifre-istedi') && await p.isVisible('[data-gecici]'));
  await p.click('[data-gecici]'); await p.click('dialog[open] button[type=submit]'); await p.waitForSelector('dialog[open] [data-gs]');
  const gecici = (await p.textContent('dialog[open] [data-gs]')).trim();
  kontrol('geçici şifre gösterildi (xxxx-xxxx)', /^[a-z2-9]{4}-[a-z2-9]{4}$/.test(gecici), gecici);
  const wa = await p.getAttribute('dialog[open] a[href^="https://wa.me/"]', 'href').catch(() => null);
  kontrol('WhatsApp ile gönder (telefon 90532…)', !!wa && wa.startsWith('https://wa.me/905321112233') && decodeURIComponent(wa).includes(gecici), wa);
  await p.screenshot({ path: '/tmp/sifre_gecici.png' });
  await p.click('dialog[open] .vazgec'); await p.waitForTimeout(700);
  kontrol('istek rozeti kalktı', !(await p.$('.sifre-istedi')));
  kontrol('eski şifre artık geçmez', (await api2('/giris', { kullanici_adi: 'mehmet', sifre: 'eskisifre1' })).s === 401);

  // Kullanıcı geçici şifreyle girer → yeni şifre zorunlu
  await g.goto(ADRES + '/'); await g.waitForSelector('#giris-form');
  await g.fill('[name=kullanici_adi]', 'mehmet'); await g.fill('[name=sifre]', gecici); await g.click('#giris-form button'); await g.waitForTimeout(1500);
  kontrol('geçici şifreyle girince "yeni şifrenizi belirleyin" ekranı', await g.isVisible('#zs-form'));
  await g.screenshot({ path: '/tmp/sifre_zorunlu.png' });
  const engel = await g.evaluate(async () => (await fetch('/api/ben', { headers: { 'x-istek': '1' } })).json());
  kontrol('oturumda değiştirme zorunluluğu işaretli', engel.sifre_degistirmeli === true);
  await g.fill('#zs-form [name=yeni]', gecici); await g.fill('#zs-form [name=yeni2]', gecici); await g.click('#zs-form button:not([type])'); await g.waitForTimeout(500);
  kontrol('geçici şifre yeni şifre olarak kabul edilmez', /farklı olmalı/.test(await g.textContent('#zs-form .form-hata')));
  await g.fill('#zs-form [name=yeni]', 'mehmet2027!'); await g.fill('#zs-form [name=yeni2]', 'mehmet2027?'); await g.click('#zs-form button:not([type])'); await g.waitForTimeout(300);
  kontrol('şifreler aynı değilse uyarı', /aynı değil/.test(await g.textContent('#zs-form .form-hata')));
  await g.fill('#zs-form [name=yeni2]', 'mehmet2027!'); await g.click('#zs-form button:not([type])'); await g.waitForTimeout(2500);
  kontrol('kendi şifresini belirleyince programa girdi', !(await g.$('#zs-form')) && !(await g.$('#giris-form')));
  const ben = await g.evaluate(async () => (await fetch('/api/ben', { headers: { 'x-istek': '1' } })).json());
  kontrol('zorunluluk kalktı', ben.kullanici_adi === 'mehmet' && ben.sifre_degistirmeli === false);
  kontrol('yeni şifreyle giriş', (await api2('/giris', { kullanici_adi: 'mehmet', sifre: 'mehmet2027!' })).s === 200);
  kontrol('geçici şifre artık geçmez', (await api2('/giris', { kullanici_adi: 'mehmet', sifre: gecici })).s === 401);
  kontrol('teknisyen geçici şifre veremez', (await api2(`/kullanicilar/1/gecici-sifre`, {})).s === 403);
  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
