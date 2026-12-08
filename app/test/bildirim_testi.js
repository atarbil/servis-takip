// Havuz / ekip bildirimleri (api_testi sonrası): kime gider, kime gitmez; abonelik uçları; İş ekle "numara yapıştır"
const crypto = require('crypto'); const http = require('http');
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const { execFileSync } = require('child_process');
const wp = require('../lib/webpush');
const T = process.argv[2] || 'http://127.0.0.1:3100';
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
const psql = (sql) => execFileSync('psql', ['-h', '/tmp', '-p', '5544', '-U', 'postgres', '-d', 'servis', '-Atc', sql]).toString().trim();
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  // Sahte push sunucusu: hangi aboneye ne geldi
  const gelen = [];
  const anahtarlar = {};
  const srv = http.createServer((q, s) => { const p = []; q.on('data', (d) => p.push(d)); q.on('end', () => {
    const kim = q.url.split('/').pop(); const g = Buffer.concat(p); const { ua, auth } = anahtarlar[kim];
    const h = (k, v) => crypto.createHmac('sha256', k).update(v).digest();
    const salt = g.subarray(0, 16); const as = g.subarray(21, 21 + g[20]); const veri = g.subarray(21 + g[20]);
    const prk = h(salt, h(h(auth, ua.computeSecret(as)), Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), as, Buffer.from([1])])));
    const dc = crypto.createDecipheriv('aes-128-gcm', h(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16), h(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12));
    dc.setAuthTag(veri.subarray(-16)); const a = Buffer.concat([dc.update(veri.subarray(0, -16)), dc.final()]);
    gelen.push({ kim, ...JSON.parse(a.subarray(0, a.lastIndexOf(2)).toString()) }); s.writeHead(201); s.end(); }); });
  await new Promise((r) => srv.listen(3198, '127.0.0.1', r));
  // Teknisyen 2: 1. ekip; ek teknisyen 2. ekipte
  const ab = (kid, ad) => { const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = crypto.randomBytes(16); anahtarlar[ad] = { ua, auth };
    psql(`INSERT INTO push_abonelik (kullanici_id, endpoint, p256dh, auth) VALUES (${kid}, 'http://127.0.0.1:3198/p/${ad}', '${wp.b64u(ua.getPublicKey())}', '${wp.b64u(auth)}')`); };
  psql("DELETE FROM push_abonelik; DELETE FROM kullanicilar WHERE kullanici_adi = 'ali'");
  const t3 = psql("INSERT INTO kullanicilar (kullanici_adi, ad_soyad, rol, ekip_id, sifre_hash) SELECT 'ali', 'Ali Usta', 'teknisyen', 2, sifre_hash FROM kullanicilar WHERE id = 2 RETURNING id").split('\n')[0];
  ab(1, 'patron'); ab(2, 'mehmet'); ab(t3, 'ali');
  let cerez = '';
  const y = async (m, yol, g) => { const r = await fetch(T + '/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1', cookie: cerez }, body: g ? JSON.stringify(g) : undefined }); const sc = r.headers.get('set-cookie'); if (sc) cerez = sc.split(';')[0]; const j = await r.json().catch(() => null); return r.ok ? j : { _hata: j?.hata || r.status }; };
  await y('POST', '/giris', { kullanici_adi: 'Patron', sifre: '12345678' });
  // Testler günün her saatinde çalışsın: bildirim saati tüm gün
  psql("INSERT INTO ayarlar (anahtar, deger) VALUES ('bildirim_saat_bas', '00:00'), ('bildirim_saat_bit', '23:59') ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger; DELETE FROM bildirim_kuyruk");
  await bekle(2500); gelen.length = 0;
  const cid = (await y('GET', '/cariler?limit=1'))[0].id;
  const k = await y('GET', '/bildirim/anahtar');
  kontrol('Sunucu anahtarı (65 bayt P-256)', wp.b64uCoz(k.anahtar).length === 65 && wp.b64uCoz(k.anahtar)[0] === 4, k);
  kontrol('Gizli anahtar ayarlarda değil, şifreli', !psql("SELECT count(*) FROM ayarlar WHERE anahtar LIKE 'vapid%'").startsWith('1') && psql("SELECT deger FROM sistem_gizli WHERE anahtar='vapid_ozel'").startsWith('v1.'));
  const r0 = await y('POST', '/bildirim/abone', { endpoint: 'http://kotu.example/x', keys: { p256dh: 'a', auth: 'b' } });
  kontrol('https olmayan abonelik reddedilir', !!r0._hata, r0);
  // 1) Patron havuza iş ekler → patron hariç herkes
  const i1 = await y('POST', '/isler/hizli', { mesaj: 'Kadıköy ofis 2 kamera görüntü yok', oncelik: 2, cari_id: cid });
  await bekle(2500);
  kontrol('Havuz işi: ekleyene gitmez, diğer herkese gider', gelen.map((x) => x.kim).sort().join() === 'ali,mehmet', gelen);
  kontrol('İçerik: başlık + açıklama + iş bağlantısı', /Havuza yeni iş/.test(gelen[0]?.baslik) && /kamera/.test(gelen[0]?.govde) && gelen[0]?.url === `/#/is/${i1.id}`, gelen[0]);
  // 2) Acil
  gelen.length = 0;
  await y('POST', '/isler/hizli', { mesaj: 'Acil sunucu kapandı', oncelik: 1, cari_id: cid });
  await bekle(2500);
  kontrol('Acil iş 🔴 ile gider', gelen.length === 2 && gelen.every((x) => /ACİL/.test(x.baslik) && x.acil), gelen);
  // 3) Planla → yalnız o ekip
  gelen.length = 0;
  const p = await y('POST', `/isler/${i1.id}/planla`, { ekip_id: 2, baslangic: new Date(Date.now() + 86400000).toISOString() });
  await bekle(2500);
  kontrol('Ekibe atanınca yalnız o ekip', !p._hata && gelen.map((x) => x.kim).join() === 'ali' && /Size iş atandı/.test(gelen[0]?.baslik), { p, gelen });
  // 4) Ofiste tamamlanan iş bildirim göndermez
  gelen.length = 0;
  const c = await y('GET', '/cariler?limit=1');
  await y('POST', '/isler/ofis', { mesaj: 'Ofiste toner verildi', cari_id: c[0]?.id, satirlar: [{ aciklama: 'Toner', miktar: 1, birim_fiyat: 10 }] });
  await bekle(2500);
  kontrol('Ofiste kapanan iş bildirim göndermez', gelen.length === 0, gelen);
  // Mesai dışı: bildirim gitmez, kuyrukta bekler; mesai başlayınca (zamanlayıcı ≤ 1 dk) gider; bu arada biten işin bildirimi atılır
  const ist = new Date(Date.now() + 3 * 3600e3); const dk = ist.getUTCHours() * 60 + ist.getUTCMinutes();
  const hh = (d) => `${String(Math.floor(((d % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(((d % 60) + 60) % 60).padStart(2, '0')}`;
  const sr = await y('PUT', '/bildirim/saat', { bas: hh(dk + 120), bit: hh(dk + 180) });
  kontrol('Yönetici bildirim saatini değiştirir', sr.tamam, sr);
  gelen.length = 0;
  const gece1 = await y('POST', '/isler/hizli', { mesaj: 'Gece gelen iş bir', cari_id: cid });
  const gece2 = await y('POST', '/isler/hizli', { mesaj: 'Gece gelen iş iki (sabaha kadar iptal)', cari_id: cid });
  await bekle(2500);
  kontrol('Mesai dışı: bildirim hemen gitmez', gelen.length === 0, gelen);
  kontrol('Mesai dışı: kuyruğa alındı (kişi başı)', Number(psql('SELECT count(*) FROM bildirim_kuyruk')) >= 4, psql('SELECT count(*) FROM bildirim_kuyruk'));
  const durum = await y('GET', '/bildirim/saat');
  kontrol('Bildirim penceresi bekleyen sayısını görür', durum.bekleyen >= 4 && durum.mesai === false, durum);
  psql(`UPDATE isler SET durum = 'iptal' WHERE id = ${gece2.id}`);
  await y('PUT', '/bildirim/saat', { bas: hh(dk - 60), bit: hh(dk + 60) });
  for (let i = 0; i < 40 && Number(psql('SELECT count(*) FROM bildirim_kuyruk')); i++) await bekle(2000);
  await bekle(1500);
  kontrol('Mesai başlayınca kuyruk gönderildi ve boşaldı', Number(psql('SELECT count(*) FROM bildirim_kuyruk')) === 0 && gelen.some((x) => x.url === `/#/is/${gece1.id}`), gelen);
  kontrol('Sabaha kadar iptal edilen işin bildirimi gitmedi', !gelen.some((x) => x.url === `/#/is/${gece2.id}`), gelen);
  // 5) Geçersiz abonelik silinir
  psql("UPDATE push_abonelik SET endpoint = 'http://127.0.0.1:3198/gitti/mehmet' WHERE kullanici_id = 2");
  srv.removeAllListeners('request'); srv.on('request', (q, s) => { q.resume(); q.on('end', () => { s.writeHead(q.url.includes('gitti') ? 410 : 201); s.end(); }); });
  await y('POST', '/isler/hizli', { mesaj: 'Deneme iş üç', cari_id: cid }); await bekle(2500);
  kontrol('410 dönen abonelik silinir', psql('SELECT count(*) FROM push_abonelik WHERE kullanici_id = 2') === '0');
  srv.close();
  // Arayüz: İş ekle → Numara yapıştır, kişisel menüde Bildirimler
  const tar = await chromium.launch(); const sy = await tar.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  await sy.goto(T); await sy.fill('[name=kullanici_adi]', 'Patron'); await sy.fill('[name=sifre]', '12345678'); await sy.click('#giris-form button');
  await sy.waitForSelector('[data-menu], .um-kullanici', { timeout: 8000 });
  psql("UPDATE cariler SET telefon = '0532 444 55 66' WHERE id = (SELECT min(id) FROM cariler WHERE tip <> 'tedarikci')");
  const unvan = psql("SELECT unvan FROM cariler WHERE telefon = '0532 444 55 66'");
  await sy.click('[data-hizli]'); await bekle(600);
  const dlg = sy.locator('dialog[open]').first();
  await dlg.locator('[data-rehber]').click();
  await sy.waitForFunction(() => document.querySelectorAll('dialog[open]').length === 2);
  const s2 = sy.locator('dialog[open]').last();
  kontrol('Kişi penceresi tarayıcı kişi doldurmasına açık', await s2.locator('input[name=tel][autocomplete=tel]').count() === 1 && await s2.locator('input[name=ad][autocomplete=name]').count() === 1);
  await s2.locator('input[name=ad]').fill('Hasan Bey');
  await s2.locator('input[name=tel]').fill('+90 (532) 444-55-66');
  await s2.locator('button[type=submit]').click();
  await bekle(900);
  const ta = await dlg.locator('textarea[name=mesaj]').inputValue();
  kontrol('Ad ve numara düzgün biçimle mesaja eklendi', ta.includes('Hasan Bey 0532 444 55 66'), ta);
  kontrol('Kayıtlı cari kendiliğinden seçildi', (await dlg.locator('#hi-cari').inputValue()) === unvan, await dlg.locator('#hi-cari').inputValue());
  await sy.keyboard.press('Escape'); await bekle(300); await sy.keyboard.press('Escape');
  await sy.goto(T + '/#/panel'); await bekle(800);
  await sy.click('[data-menu]'); await bekle(300);
  await (async (s) => { const g = await s.$('dialog.mk-menu .mk-grup[data-grup=hesap]:not(.acik) .mk-grup-bas'); if (g) await g.click(); })(sy);
  kontrol('Kişisel menüde 🔔 Bildirimler', await sy.locator('dialog.mk-menu [data-m=bildirim]').isVisible());
  await sy.click('dialog.mk-menu [data-m=bildirim]'); await bekle(500);
  kontrol('Bildirim penceresi açıldı', /Bildirimler/.test(await sy.locator('dialog[open]').last().innerText()));
  kontrol('Teknisyen İş ekle modülü yükleniyor', await sy.evaluate(() => import('/js/sayfa/islerim.js').then((m) => typeof m.teknisyenIsEkle === 'function').catch((e) => e.message)) === true);
  await tar.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI'); process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
