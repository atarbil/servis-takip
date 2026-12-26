// Şifremi unuttum (133): Telegram'a 6 haneli kod; bağlı değilse yöneticiye haber; kod 10 dk / 5 deneme
// Çalıştırma: sunucu TELEGRAM_TOKEN=test TELEGRAM_API=http://127.0.0.1:3199 ile açık olmalı (sahte Telegram bu testte)
const http = require('http');
const { execSync } = require('child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
const giden = [];
const sahte = http.createServer((q, s) => {
  let g = ''; q.on('data', (c) => { g += c; }); q.on('end', () => {
    const metod = q.url.split('/').pop(); let j = {}; try { j = JSON.parse(g || '{}'); } catch { /* */ }
    if (metod === 'sendMessage') giden.push(j);
    s.setHeader('content-type', 'application/json');
    s.end(JSON.stringify({ ok: true, result: metod === 'getUpdates' ? [] : metod === 'getMe' ? { id: 1, username: 'test_bot' } : { message_id: Date.now() } }));
  });
});
const psql = (sql) => execSync(`psql -h /tmp -p 5544 -U postgres -d servis -qAtc "${sql}"`).toString().trim();
(async () => {
  await new Promise((r) => sahte.listen(3199, r));
  const b = await chromium.launch(); const hatalar = [];
  const c = await b.newContext({ viewport: { width: 1280, height: 860 } });
  const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
  await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button'); await p.waitForTimeout(1500);
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  const ekip = (await y('GET', '/ekipler')).j[0];
  await y('POST', '/kullanicilar', { ad_soyad: 'Mehmet Usta', kullanici_adi: 'mehmet', sifre: 'eskisifre1', rol: 'teknisyen', ekip_id: ekip.id });
  await y('POST', '/kullanicilar', { ad_soyad: 'Ayşe Muhasebe', kullanici_adi: 'ayse', sifre: 'ayse12345', rol: 'muhasebe' });
  psql("UPDATE kullanicilar SET telegram_id = 555 WHERE kullanici_adi = 'mehmet'; UPDATE kullanicilar SET telegram_id = 777 WHERE kullanici_adi = 'patron'");
  await p.evaluate(() => fetch('/api/cikis', { method: 'POST', headers: { 'x-istek': '1' } }));

  // Giriş ekranı
  const g = await (await b.newContext({ viewport: { width: 1280, height: 860 } })).newPage(); g.on('pageerror', (e) => hatalar.push(e.message));
  await g.goto(ADRES + '/'); await g.waitForSelector('#giris-form');
  kontrol('giriş ekranında "Şifremi unuttum"', await g.isVisible('[data-sifre-unuttum]'));
  await g.screenshot({ path: '/tmp/sifre_giris.png' });
  await g.fill('#giris-form [name=kullanici_adi]', 'mehmet');
  await g.click('[data-sifre-unuttum]'); await g.waitForSelector('dialog[open] [name=kullanici_adi]');
  kontrol('kullanıcı adı formdan geldi', (await g.inputValue('dialog[open] [name=kullanici_adi]')) === 'mehmet');
  await g.click('dialog[open] button[type=submit]'); await g.waitForSelector('dialog[open] [name=kod]');
  await g.waitForTimeout(400);
  const msj = giden.find((m) => String(m.chat_id) === '555');
  const kod = msj && (msj.text.match(/(\d{6})/) || [])[1];
  kontrol('Telegram\'a 6 haneli kod gitti', !!kod, giden);
  kontrol('kod veritabanında açık yazılı değil', !psql('SELECT kod_ozet FROM sifre_sifirlama ORDER BY id DESC LIMIT 1').includes(kod));
  await g.screenshot({ path: '/tmp/sifre_kod.png' });
  // Yanlış kod
  await g.fill('dialog[open] [name=kod]', kod === '111111' ? '222222' : '111111'); await g.fill('dialog[open] [name=yeni]', 'yenisifre99'); await g.fill('dialog[open] [name=yeni2]', 'yenisifre99');
  await g.click('dialog[open] button[type=submit]'); await g.waitForTimeout(500);
  kontrol('yanlış kod reddedildi', /Kod hatalı/.test(await g.textContent('dialog[open] .pencere-hata')));
  // Şifreler farklı
  await g.fill('dialog[open] [name=kod]', kod); await g.fill('dialog[open] [name=yeni2]', 'baskasifre9');
  await g.click('dialog[open] button[type=submit]'); await g.waitForTimeout(300);
  kontrol('yeni şifreler aynı değilse uyarı', /aynı değil/.test(await g.textContent('dialog[open] .pencere-hata')));
  await g.fill('dialog[open] [name=yeni2]', 'yenisifre99');
  await g.click('dialog[open] button[type=submit]'); await g.waitForTimeout(2200);
  const ben = await g.evaluate(async () => (await fetch('/api/ben', { headers: { 'x-istek': '1' } })).json());
  kontrol('doğru kodla şifre yenilendi ve giriş yapıldı', ben?.kullanici_adi === 'mehmet', ben);
  const dene = async (ad, s) => (await g.evaluate(async ([ad, s]) => (await fetch('/api/giris', { method: 'POST', headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: JSON.stringify({ kullanici_adi: ad, sifre: s }) })).status, [ad, s]));
  kontrol('eski şifre artık geçmez', (await dene('mehmet', 'eskisifre1')) === 401);
  kontrol('yeni şifre geçer', (await dene('mehmet', 'yenisifre99')) === 200);
  // Aynı kod ikinci kez kullanılamaz
  const tekrar = await g.evaluate(async (kod) => (await fetch('/api/sifre-sifirla', { method: 'POST', headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: JSON.stringify({ kullanici_adi: 'mehmet', kod, yeni: 'ucuncusifre1' }) })).status, kod);
  kontrol('kullanılan kod ikinci kez geçmez', tekrar === 400);
  // Telegram'ı bağlı olmayan: yöneticiye haber
  const api2 = (yol, g2) => g.evaluate(async ([yol, g2]) => { const r = await fetch('/api' + yol, { method: 'POST', headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: JSON.stringify(g2) }); return { s: r.status, j: await r.json().catch(() => null) }; }, [yol, g2]);
  const once = giden.length;
  const a = await api2('/sifre-unuttum', { kullanici_adi: 'ayse' }); await g.waitForTimeout(400);
  kontrol('Telegram\'ı yok: yanıt aynı', a.s === 200 && a.j.tamam);
  kontrol('yöneticinin Telegram\'ına haber gitti', giden.slice(once).some((m) => String(m.chat_id) === '777' && /Ayşe Muhasebe/.test(m.text) && /şifresini unuttu/.test(m.text)), giden.slice(once));
  kontrol('Ayşe\'ye kod gitmedi', !giden.slice(once).some((m) => /kodunuz/.test(m.text)));
  // Olmayan kullanıcı: aynı yanıt, mesaj yok
  const once2 = giden.length;
  const yok = await api2('/sifre-unuttum', { kullanici_adi: 'olmayan' }); await g.waitForTimeout(300);
  kontrol('olmayan kullanıcıda da aynı yanıt (var/yok sızmaz)', yok.s === 200 && yok.j.tamam && giden.length === once2);
  // 5 yanlış denemeden sonra kod geçersiz
  psql("DELETE FROM sifre_sifirlama");
  await api2('/sifre-unuttum', { kullanici_adi: 'mehmet' }); await g.waitForTimeout(400);
  const kod2 = (giden.filter((m) => String(m.chat_id) === '555').pop().text.match(/(\d{6})/) || [])[1];
  for (let i = 0; i < 5; i++) await api2('/sifre-sifirla', { kullanici_adi: 'mehmet', kod: String((Number(kod2) + 1 + i) % 1000000).padStart(6, '1'), yeni: 'deneme1234' });
  const son = await api2('/sifre-sifirla', { kullanici_adi: 'mehmet', kod: kod2, yeni: 'deneme1234' });
  kontrol('5 yanlış denemeden sonra doğru kod da geçmez', son.s === 400 || son.s === 429, son);
  // Saatte en çok 3 istek
  psql("DELETE FROM sifre_sifirlama");
  const o3 = giden.length;
  for (let i = 0; i < 5; i++) await api2('/sifre-unuttum', { kullanici_adi: 'mehmet' });
  await g.waitForTimeout(500);
  kontrol('saatte en çok 3 kod', giden.slice(o3).filter((m) => String(m.chat_id) === '555').length === 3);
  kontrol('kısa şifre reddedilir', (await api2('/sifre-sifirla', { kullanici_adi: 'mehmet', kod: '123456', yeni: 'kisa' })).s === 400);
  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); sahte.close(); process.exit(hata ? 1 : 0);
})();
