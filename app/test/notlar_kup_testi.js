// Notlar (130): küp küp ızgara, üzerine gelince ayrıntı, tıklayınca düzenleme balonu
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const giris = async (c, ad, sifre) => {
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', ad); await p.fill('[name=sifre]', sifre); await p.click('#giris-form button');
    await p.waitForTimeout(1500); return p;
  };
  const api = (p) => (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  const p = await giris(await b.newContext({ viewport: { width: 1400, height: 900 } }), 'patron', '12345678');
  const y = api(p);
  const uzun = 'BULANCAK KAPTAN AHMET FATOĞLU 28300 BİRİM FİYAT 452,800+KDV MİKTAR 16 ADET MASAÜSTÜ BİLGİSAYAR\nFATURA\nTeslim: ocak başı, kurulum dahil, eski kasalar geri alınacak, garanti 2 yıl, servis sözleşmesi ayrıca konuşulacak.';
  const n1 = (await y('POST', '/not-defteri', { metin: uzun, fotolar: [] })).j;
  const n2 = (await y('POST', '/not-defteri', { metin: 'HDMI EXTENDER RECEP ABİYE SOR NEREYE TAKILDI', fotolar: [] })).j;
  const n3 = (await y('POST', '/not-defteri', { metin: 'EPson yazıcı erim felek', fotolar: [] })).j;
  for (let i = 0; i < 4; i++) await y('POST', '/not-defteri', { metin: `Deneme notu ${i + 1}`, fotolar: [] });
  const veri = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 320; c.height = 240; const x = c.getContext('2d'); x.fillStyle = '#e6490a'; x.fillRect(0, 0, 320, 240); x.fillStyle = '#fff'; x.fillRect(60, 60, 200, 120); return c.toDataURL('image/jpeg', .8); });
  kontrol('fotoğraf eklendi', (await y('POST', `/not-defteri/${n2.id}/foto`, { veri })).s === 200);
  await y('POST', `/not-defteri/${n2.id}/foto`, { veri });

  // Eski tarihli notlar (gün gün ayrılmadan tarih sırasıyla dizilmeli)
  require('child_process').execSync(`psql -h /tmp -p 5544 -U postgres -d servis -qc "UPDATE notlar SET olusturma = now() - interval '2 days' WHERE id = ${n3.id}; UPDATE notlar SET olusturma = now() - interval '1 day' WHERE id = ${n2.id}"`);
  await p.goto(ADRES + '/#/notlar'); await p.waitForSelector('.not-izgara .not-kart');
  kontrol('gün başlıkları yok, tek ızgara', !(await p.$('.not-grup h4')) && (await p.$$('.not-izgara')).length === 1);
  const sira = await p.$$eval('.not-izgara .not-kart', (l) => l.map((k) => Number(k.dataset.not)));
  kontrol('tarih sırası: en yeni başta, eski sonda', sira[sira.length - 1] === n3.id && sira[sira.length - 2] === n2.id, sira);
  const etiket = await p.textContent(`[data-not="${n2.id}"] .not-bilgi`);
  kontrol('kartta tarih (Dün …)', /Dün \d{2}:\d{2}/.test(etiket), etiket);
  kontrol('eski notta gün.ay', /\d{2}\.\d{2} \d{2}:\d{2}/.test(await p.textContent(`[data-not="${n3.id}"] .not-bilgi`)));
  const kutular = await p.$$eval('.not-izgara .not-kart', (l) => l.map((k) => { const r = k.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) }; }));
  const ayniSatir = kutular.filter((k) => k.y === kutular[0].y).length;
  kontrol('küp küp: bir satırda birden fazla not', ayniSatir >= 4, kutular.slice(0, 6));
  kontrol('kartlar aynı boyda', new Set(kutular.map((k) => k.h)).size === 1, kutular.map((k) => k.h));
  kontrol('kartlarda düğme kalabalığı yok', !(await p.$('.not-izgara .not-kart [data-duzenle], .not-izgara .not-kart [data-sil], .not-izgara .not-kart [data-is]')));
  kontrol('fotoğraflı kartta kapak resmi ve +1', await p.isVisible(`[data-not="${n2.id}"] .not-kapak img`) && /\+1/.test(await p.textContent(`[data-not="${n2.id}"] .not-kapak`)));
  // Üzerine gelince ayrıntı
  await p.hover(`[data-not="${n1.id}"] .not-metin`); await p.waitForTimeout(600);
  kontrol('üzerine gelince ayrıntı balonu', await p.isVisible('.not-detay'));
  const dt = await p.textContent('.not-detay');
  kontrol('ayrıntıda tam metin, yazan ve saat', /garanti 2 yıl/.test(dt) && /Patron/.test(dt) && /\d{2}:\d{2}/.test(dt), dt);
  await p.hover(`[data-not="${n2.id}"] .not-metin`); await p.waitForTimeout(600);
  kontrol('fotoğraflı notta ayrıntıda fotoğraflar', (await p.$$('.not-detay .not-foto img')).length === 2);
  await p.mouse.move(5, 880); await p.waitForTimeout(200);
  kontrol('fare çıkınca ayrıntı kapanır', !(await p.$('.not-detay')));
  await p.hover(`[data-not="${n2.id}"] .not-metin`); await p.waitForTimeout(600);
  await p.screenshot({ path: '/tmp/not_detay.png' });
  // Tıklayınca balon (sayfa değişmez)
  const adres = p.url();
  await p.click(`[data-not="${n1.id}"] .not-metin`); await p.waitForTimeout(300);
  kontrol('tıklayınca sayfa açılmaz, düzenleme balonu açılır', p.url() === adres && await p.isVisible('.not-balon textarea') && !(await p.$('dialog[open]')));
  kontrol('balon açılınca ayrıntı kapanır', !(await p.$('.not-detay')));
  kontrol('balonda tam metin', (await p.inputValue('.not-balon textarea')) === uzun);
  const bk = await p.evaluate((id) => { const b = document.querySelector('.not-balon').getBoundingClientRect(); const k = document.querySelector(`[data-not="${id}"]`).getBoundingClientRect(); return { bTop: b.top, kAlt: k.bottom, bAlt: b.bottom, kUst: k.top }; }, n1.id);
  kontrol('balon kartın hemen altında/üstünde', (bk.bTop >= bk.kAlt && bk.bTop - bk.kAlt < 30) || (bk.bAlt <= bk.kUst && bk.kUst - bk.bAlt < 30), bk);
  await p.screenshot({ path: '/tmp/not_balon.png' });
  await p.fill('.not-balon textarea', uzun + '\nEK: fatura kesildi'); await p.click('.not-balon [data-b-kaydet]'); await p.waitForTimeout(600);
  let l = (await y('GET', '/not-defteri?durum=acik')).j.satirlar;
  kontrol('Kaydet ile kaydedildi, balon kapandı', l.find((x) => x.id === n1.id).metin.endsWith('EK: fatura kesildi') && !(await p.$('.not-balon')));
  // Dışarı tıklayınca da kaydeder
  await p.click(`[data-not="${n3.id}"] .not-metin`); await p.fill('.not-balon textarea', 'Epson yazıcı Erim Felek — toner götür');
  await p.mouse.click(1300, 40); await p.waitForTimeout(700);
  l = (await y('GET', '/not-defteri?durum=acik')).j.satirlar;
  kontrol('dışarı tıklayınca değişiklik kaydedildi', l.find((x) => x.id === n3.id).metin === 'Epson yazıcı Erim Felek — toner götür' && !(await p.$('.not-balon')));
  // Esc: vazgeç
  await p.click(`[data-not="${n3.id}"] .not-metin`); await p.fill('.not-balon textarea', 'YANLIŞ'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  l = (await y('GET', '/not-defteri?durum=acik')).j.satirlar;
  kontrol('Esc ile vazgeçildi', l.find((x) => x.id === n3.id).metin !== 'YANLIŞ' && !(await p.$('.not-balon')));
  // Başka karta tıklayınca balon oraya geçer
  await p.click(`[data-not="${n3.id}"] .not-metin`); await p.click(`[data-not="${n2.id}"] .not-metin`); await p.waitForTimeout(300);
  kontrol('başka karta tıklayınca balon ona geçer', (await p.$$('.not-balon')).length === 1 && (await p.getAttribute('.not-balon', 'data-balon')) === String(n2.id));
  // Balonda fotoğraf sil (balon açık kalır)
  await p.click('.not-balon [data-foto-sil]'); await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(800);
  kontrol('balonda fotoğraf silindi, balon açık', (await p.$$('.not-balon .not-foto')).length === 1);
  await p.click('.not-balon [data-b-kapat]'); await p.waitForTimeout(200);
  // Karttaki kutucuk balonu açmadan işaretler
  await p.click(`[data-not="${n3.id}"] [data-tik]`); await p.waitForTimeout(700);
  kontrol('karttaki kutucuk balon açmadan yapıldı yapar', !(await p.$('.not-balon')) && !(await p.$(`[data-not="${n3.id}"]`)));
  // Balondan iş olarak ekle
  await p.click(`[data-not="${n2.id}"] .not-metin`); await p.click('.not-balon [data-b-is]'); await p.waitForTimeout(600);
  kontrol('balondan İş olarak ekle penceresi', await p.isVisible('dialog[open]') && !(await p.$('.not-balon')));
  await p.click('dialog[open] .kapat');
  // Balondan sil
  const sonId = l.find((x) => /Deneme notu 4/.test(x.metin)).id;
  await p.click(`[data-not="${sonId}"] .not-metin`); await p.click('.not-balon [data-b-sil]'); await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(600);
  kontrol('balondan silindi', !(await p.$(`[data-not="${sonId}"]`)));
  // Teknisyen: başkasının notunda salt okunur balon
  const ekip = (await y('GET', '/ekipler')).j[0];
  await y('POST', '/kullanicilar', { ad_soyad: 'Mehmet Usta', kullanici_adi: 'mehmet', sifre: 'usta1234', rol: 'teknisyen', ekip_id: ekip.id });
  const t = await giris(await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), 'mehmet', 'usta1234');
  await t.goto(ADRES + '/#/notlar'); await t.waitForSelector('.not-izgara .not-kart');
  const tk = await t.$$eval('.not-izgara .not-kart', (l) => l.slice(0, 2).map((k) => Math.round(k.getBoundingClientRect().y)));
  kontrol('telefonda iki sütun', tk[0] === tk[1], tk);
  kontrol('telefonda yatay taşma yok', (await t.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1);
  await t.screenshot({ path: '/tmp/not_mobil.png' });
  await t.tap(`[data-not="${n1.id}"] .not-metin`); await t.waitForTimeout(400);
  kontrol('telefonda balon alttan açılır', await t.$eval('.not-balon', (b) => b.classList.contains('alttan') && Math.round(innerHeight - b.getBoundingClientRect().bottom) <= 1));
  kontrol('teknisyen başkasının notunu düzenleyemez (salt okunur, Sil yok)', await t.$eval('.not-balon textarea', (a) => a.readOnly) && !(await t.$('.not-balon [data-b-sil]')));
  kontrol('teknisyen fotoğraf ekleyebilir', await t.isVisible('.not-balon [data-b-foto]'));
  await t.screenshot({ path: '/tmp/not_mobil_balon.png' });
  await t.tap('.not-perde', { position: { x: 200, y: 60 } }); await t.waitForTimeout(300);
  kontrol('perdeye dokununca kapanır', !(await t.$('.not-balon')));
  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
