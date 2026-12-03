// 50: dövizli alış maliyeti, yarım kalan belge kurtarma, telefonda havuz kartını sağa çekince Düzenle / Sil (zincir sonrası)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const { execFileSync } = require('child_process');
const T = process.argv[2] || 'http://127.0.0.1:3100';
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
const psql = (sql) => execFileSync('psql', ['-h', '/tmp', '-p', '5544', '-U', 'postgres', '-d', 'servis', '-Atc', sql]).toString().trim();
const USD = 41.9578; const EUR = 48.6387;
const yak = (a, b) => Math.abs(Number(a) - b) < 0.01;
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const oturum = async (ad, sifre, tel = false) => {
    const c = await b.newContext(tel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1500, height: 950 } });
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(T); await p.fill('[name=kullanici_adi]', ad); await p.fill('[name=sifre]', sifre); await p.click('#giris-form button');
    await p.waitForSelector(tel ? '.mk-alt' : '.ust-cubuk');
    const api = (m, yol, g) => p.evaluate(async ([m2, y2, g2]) => { const r = await fetch('/api' + y2, { method: m2, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g2 ? JSON.stringify(g2) : undefined }); const j = await r.json().catch(() => null); return r.ok ? j : { _hata: j?.hata || r.status }; }, [m, yol, g]);
    return { p, c, api };
  };
  // ---------- 1) Dövizli alış maliyeti ----------
  const { p, api } = await oturum('Patron', '12345678');
  const u = await api('POST', '/urunler', { ad: 'Dövizli Test Kamera', alis_fiyat: 10, alis_doviz: 'USD' });
  let k = await api('GET', `/urunler/${u.id}`);
  kontrol('Yeni kart: 10 USD → TL maliyet TCMB kuruyla', k.alis_doviz === 'USD' && yak(k.alis_fiyat, 10) && yak(k.ort_maliyet, 10 * USD), k);
  await api('PUT', `/urunler/${u.id}`, { alis_fiyat: 20, alis_doviz: 'EUR' });
  k = await api('GET', `/urunler/${u.id}`);
  kontrol('Düzenle: 20 EUR → TL', k.alis_doviz === 'EUR' && yak(k.ort_maliyet, 20 * EUR), k);
  await api('PUT', `/urunler/${u.id}`, { ad: 'Dövizli Test Kamera 2' });
  kontrol('Yalnız ad değişince maliyet aynı', yak((await api('GET', `/urunler/${u.id}`)).ort_maliyet, 20 * EUR));
  psql('SELECT urun_doviz_maliyet_uygula(50, 60)');
  kontrol('Kur değişince TL maliyet kendiliğinden yenilenir', yak(psql(`SELECT ort_maliyet FROM urunler WHERE id = ${u.id}`), 1200));
  const tl = await api('POST', '/urunler', { ad: 'TL Kartlı Ürün', alis_fiyat: 150, alis_doviz: 'TRY' });
  psql('SELECT urun_doviz_maliyet_uygula(99, 99)');
  kontrol('TL maliyetli kart kurdan etkilenmez', yak((await api('GET', `/urunler/${tl.id}`)).ort_maliyet, 150));
  const af = psql("SELECT f.id FROM alis_faturalari f JOIN alis_faturasi_satirlari s ON s.fatura_id = f.id WHERE f.durum = 'onaylandi' LIMIT 1");
  if (af) {
    psql(`SELECT alis_maliyet_karta_yaz(${af})`);
    const [uid, bf] = psql(`SELECT s.urun_id, s.birim_fiyat FROM alis_faturasi_satirlari s WHERE s.fatura_id = ${af} ORDER BY s.id DESC LIMIT 1`).split('|');
    kontrol('Alış faturası onayı son alış maliyetini karta yazar', yak(psql(`SELECT alis_fiyat FROM urunler WHERE id = ${uid}`), Number(bf)));
  }
  // Ürün formu
  await p.goto(`${T}/#/urunler`); await p.waitForSelector('#liste');
  await p.evaluate(() => import('/js/bilesen.js').then((m) => { m.urunFormu(null); }));
  const d = p.locator('dialog[open]').last(); await d.waitFor();
  kontrol('Yeni üründe Dolar seçili gelir', await d.locator('[name=alis_doviz][value=USD]').isChecked());
  await d.locator('[name=alis_fiyat]').fill('10');
  await p.waitForFunction(() => /419,58/.test(document.querySelector('dialog[open] [data-maliyet-tl]')?.textContent || ''), null, { timeout: 5000 }).catch(() => {});
  const on = await d.locator('[data-maliyet-tl]').textContent();
  kontrol('TL karşılığı ve TCMB kuru anında görünür; kur kutusu yok', /419,58/.test(on) && /TCMB/.test(on) && !(await d.locator('input[name*=kur]').count()), on);
  await d.locator('label:has-text("€ Euro")').click();
  await p.waitForFunction(() => /486,39/.test(document.querySelector('dialog[open] [data-maliyet-tl]')?.textContent || ''), null, { timeout: 3000 }).catch(() => {});
  kontrol('Euro seçince yeniden hesaplanır', /486,39/.test(await d.locator('[data-maliyet-tl]').textContent()));
  await d.locator('[name=ad]').fill('Formdan Euro Ürün'); await d.locator('button[type=submit]').click();
  await p.waitForTimeout(800);
  kontrol('Formdan kaydedilen kart EUR', psql("SELECT alis_doviz || ' ' || alis_fiyat FROM urunler WHERE ad = 'Formdan Euro Ürün'") === 'EUR 10.0000');
  await p.screenshot({ path: '/tmp/d50_form.png' });
  const m = await oturum('muhasebe', 'muhasebe1');
  const mk = await m.api('GET', `/urunler/${u.id}`);
  kontrol('Muhasebeye alış maliyeti gitmez', mk && !('alis_fiyat' in mk) && !('ort_maliyet' in mk), Object.keys(mk || {}));
  // ---------- 2) Yarım kalan teklif ----------
  await p.goto(`${T}/#/teklif/yeni?tur=teklif`); await p.waitForSelector('[data-ekle="iscilik"]');
  await p.click('[data-ekle="iscilik"]');
  await p.locator('tr[data-i] input[data-k=aciklama]').first().fill('Kurtarma denemesi işçilik').catch(async () => { await p.locator('tr[data-i] [data-k=aciklama]').first().fill('Kurtarma denemesi işçilik'); });
  await p.waitForTimeout(3200);
  const anahtar = await p.evaluate(() => Object.keys(localStorage).find((x) => x.startsWith('yarim:') && x.includes('teklif:yeni-teklif')));
  kontrol('Yazarken taslak bu cihaza kaydedildi', !!anahtar, anahtar);
  // "Yanlışlıkla kapat": sayfayı kapatıp yeni sayfa aç
  const p2 = await p.context().newPage(); await p.close();
  p2.on('pageerror', (e) => hatalar.push(e.message));
  await p2.goto(`${T}/#/panel`);
  const t = await p2.waitForSelector('.bildirim:has-text("Yarım kalan")', { timeout: 8000 }).catch(() => null);
  kontrol('Program açılınca "Yarım kalan belgeniz var" bildirimi', !!t);
  await p2.click('.bildirim .bildirim-eylem');
  const soru = p2.locator('dialog[open]').last(); await soru.waitFor({ timeout: 5000 });
  kontrol('Belge açılınca devam sorusu', /kaydedilmemiş/.test(await soru.innerText()));
  await soru.locator('button[type=submit]').click();
  await p2.waitForSelector('tr[data-i]');
  const deger = await p2.evaluate(() => [...document.querySelectorAll('tr[data-i] [data-k=aciklama]')].map((x) => x.value || x.textContent).join('|'));
  kontrol('Satırlar geri geldi', /Kurtarma denemesi işçilik/.test(deger), deger);
  // Kaydedince taslak silinir
  const cari = await p2.evaluate(async () => (await (await fetch('/api/cariler?limit=1', { headers: { 'x-istek': '1' } })).json())[0]);
  const ci = p2.locator('#t-cari, input[placeholder*="Cari"]').first();
  await ci.fill(cari.unvan.slice(0, 6)); await p2.waitForTimeout(700); await p2.keyboard.press('ArrowDown').catch(() => {}); await p2.keyboard.press('Enter'); await p2.waitForTimeout(400);
  await p2.click('[data-a=kaydet]'); await p2.waitForTimeout(3500);
  const kalan = await p2.evaluate(() => Object.keys(localStorage).filter((x) => x.startsWith('yarim:')));
  kontrol('Kaydedilince yarım belge silinir', kalan.length === 0, { kalan, hash: await p2.evaluate(() => location.hash) });
  // ---------- 3) Telefonda havuz kartını sağa çek ----------
  const tel = await oturum('Patron', '12345678', true);
  const tp = tel.p;
  await tp.goto(`${T}/#/isler?b=havuz`); await tp.waitForSelector('.mk-kaydir');
  const kaydir = (sira, dx) => tp.evaluate(([s, d]) => {
    const k = document.querySelectorAll('.mk-kaydir > .mk-kart')[s]; const r = k.getBoundingClientRect(); const y = r.top + r.height / 2; const x0 = r.left + 30;
    const tch = (x) => new Touch({ identifier: 1, target: k, clientX: x, clientY: y });
    k.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: [tch(x0)], changedTouches: [tch(x0)] }));
    for (let i = 1; i <= 6; i++) k.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: [tch(x0 + (d * i) / 6)], changedTouches: [tch(x0 + (d * i) / 6)] }));
    k.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], changedTouches: [tch(x0 + d)] }));
  }, [sira, dx]);
  await kaydir(0, 150); await tp.waitForTimeout(400);
  kontrol('Sağa çekince Düzenle / Sil açılır', await tp.locator('.mk-kaydir.acik').count() === 1 && await tp.locator('.mk-kaydir.acik [data-kd=duzenle]').isVisible() && await tp.locator('.mk-kaydir.acik [data-kd=sil]').isVisible());
  await tp.screenshot({ path: '/tmp/d50_kaydir.png' });
  kontrol('Sırası: solda Sil, sağda Düzenle', await tp.evaluate(() => [...document.querySelectorAll('.mk-kaydir.acik [data-kd]')].map((x) => x.dataset.kd).join()) === 'sil,duzenle');
  await kaydir(0, -150); await tp.waitForTimeout(400);
  kontrol('Sola çekince kapanır', await tp.locator('.mk-kaydir.acik').count() === 0);
  await kaydir(0, 150); await tp.waitForTimeout(400);
  const ilkId = await tp.locator('.mk-kaydir').first().getAttribute('data-kaydir');
  await tp.click('.mk-kaydir.acik [data-kd=duzenle]');
  const dz = tp.locator('dialog[open]').last(); await dz.waitFor({ timeout: 6000 });
  kontrol('Düzenle doğrudan düzenleme penceresini açar', await dz.locator('[name=baslik]').count() === 1 && (await tp.evaluate(() => location.hash)) === `#/is/${ilkId}`);
  await dz.locator('[name=baslik]').fill('Kaydırarak düzenlendi'); await dz.locator('button[type=submit]').click();
  await tp.waitForFunction(() => /havuz/.test(location.hash), null, { timeout: 6000 }).catch(() => {});
  await tp.waitForSelector('.mk-kaydir');
  kontrol('Kaydedince havuza döner, değişiklik listede', /havuz/.test(await tp.evaluate(() => location.hash)) && (await tp.textContent('.mk-kaydir-liste, #sayfa, body')).includes('Kaydırarak düzenlendi'));
  const once = await tp.locator('.mk-kaydir').count();
  await kaydir(0, 150); await tp.waitForTimeout(400);
  await tp.click('.mk-kaydir.acik [data-kd=sil]');
  const so = tp.locator('dialog[open]').last(); await so.waitFor();
  await so.locator('button[type=submit]').click();
  await tp.waitForFunction((n) => document.querySelectorAll('.mk-kaydir').length === n - 1, once, { timeout: 6000 }).catch(() => {});
  kontrol('Sil: onaylayınca listeden düşer', await tp.locator('.mk-kaydir').count() === once - 1);
  const masa = await oturum('Patron', '12345678');
  await masa.p.goto(`${T}/#/havuz`); await masa.p.waitForTimeout(1200);
  kontrol('Bilgisayarda kaydırma yok', await masa.p.locator('.mk-kaydir').count() === 0);
  kontrol('Sayfa hatası yok', !hatalar.length, hatalar);
  await b.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI'); process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
