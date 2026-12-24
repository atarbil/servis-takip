// Birim (132): stok kartında birim yalnız listeden seçilir (＋ ile yeni birim); belgelerde stoklu kalemin birimi
// değiştirilemez (sağ tık → stok kartını düzenle); miktar + Enter → birim fiyat
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const giris = async (c) => {
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
    await p.waitForTimeout(1500); return p;
  };
  const p = await giris(await b.newContext({ viewport: { width: 1440, height: 900 } }));
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  // API
  const l = (await y('GET', '/birimler')).j;
  kontrol('birim listesi', Array.isArray(l) && l.includes('Adet') && l.includes('Metre'), l);
  kontrol('listede olmayan birimle kart açılamaz', (await y('POST', '/urunler', { ad: 'Deneme', birim: 'Uydurma' })).s === 400);
  const u = (await y('POST', '/urunler', { ad: 'Cat6 Kablo', kod: 'CAT6', birim: 'Adet', onerilen_satis: 12 })).j;
  kontrol('listedeki birimle kart açılır', u?.id > 0);
  // Stok kartı formu
  await p.goto(ADRES + `/#/urunler`); await p.waitForTimeout(800);
  await p.evaluate(async () => { const { urunFormu } = await import('/js/bilesen.js'); window.__f = urunFormu(null); });
  await p.waitForSelector('dialog[open] .birim-sec select[name=birim]');
  kontrol('stok kartında birim seçim kutusu (yazılamaz)', !(await p.$('dialog[open] input[name=birim]')) && await p.isVisible('dialog[open] .birim-sec .birim-ekle'));
  await p.click('dialog[open] .birim-ekle'); await p.waitForSelector('dialog[open] [name=ad][maxlength="20"]');
  await p.fill('dialog[open] [name=ad][maxlength="20"]', 'koli'); await p.click('dialog[open]:last-of-type button[type=submit]'); await p.waitForTimeout(600);
  kontrol('＋ ile yeni birim eklendi ve seçildi (standart yazım)', (await p.inputValue('dialog[open] select[name=birim]')) === 'Koli');
  await p.fill('dialog[open] [name=ad]', 'Koli Bandı'); await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(800);
  const kb = (await y('GET', '/urunler?q=Koli')).j; const kbu = (kb.satirlar || kb).find((x) => /Koli Band/.test(x.ad));
  kontrol('kart "Koli" birimiyle kaydedildi', kbu?.birim === 'Koli', kbu);
  kontrol('yeni birim listede', (await y('GET', '/birimler')).j.includes('Koli'));
  // Satış fişi
  const c = (await y('POST', '/cariler', { unvan: 'Deneme Ltd', tip: 'musteri' })).j;
  const f = (await y('POST', '/fisler', { cari_id: c.id })).j;
  await y('PUT', `/fisler/${f.id}`, { satirlar: [{ tip: 'urun', urun_id: u.id, aciklama: u.ad, miktar: 1, birim: 'Adet', birim_fiyat: 12, kdv_orani: 20 }] });
  await p.goto(ADRES + `/#/fis/${f.id}`); await p.waitForSelector('tr[data-i="0"] [data-k=miktar]');
  kontrol('fişte stoklu kalemin birimi yazı (değiştirilemez)', !(await p.$('tr[data-i="0"] [data-k=birim]')) && (await p.textContent('tr[data-i="0"] td.brm')).trim() === 'Adet');
  await p.click('tr[data-i="0"] [data-k=miktar]'); await p.keyboard.press('Control+A'); await p.keyboard.type('5'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
  kontrol('fiş: miktar + Enter → birim fiyat', (await p.evaluate(() => document.activeElement?.dataset?.k)) === 'birim_fiyat');
  // Sağ tık → stok kartını düzenle → birim Metre
  await p.click('tr[data-i="0"] td.kod', { button: 'right' }); await p.waitForSelector('.sag-menu');
  await p.click('.sag-menu [data-m="duzenle"]'); await p.waitForSelector('dialog[open] select[name=birim]');
  await p.selectOption('dialog[open] select[name=birim]', 'Metre'); await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(900);
  kontrol('sağ tık ile stok kartında birim değişti, fişe yansıdı', (await p.textContent('tr[data-i="0"] td.brm')).trim() === 'Metre');
  // Stoksuz satır: birim listeden
  await p.click('[data-ekle="iscilik"]'); await p.waitForTimeout(400);
  const son = await p.$$eval('tr[data-i]', (l) => l.length - 1);
  kontrol('stoksuz satırda birim listeden seçilir', await p.$eval(`tr[data-i="${son}"] td.brm`, (td) => !!td.querySelector('select[data-k=birim]') && !td.querySelector('input')));
  await p.selectOption(`tr[data-i="${son}"] select[data-k=birim]`, 'Saat');
  await p.fill(`tr[data-i="${son}"] [data-k=aciklama]`, 'Kamera montaj işçiliği');
  await p.keyboard.press('Control+s'); await p.waitForTimeout(900);
  const fk = (await y('GET', `/fisler/${f.id}`)).j;
  kontrol('kaydedildi: stoklu Metre, işçilik Saat', fk.satirlar[0].birim === 'Metre' && fk.satirlar.some((s) => s.tip === 'iscilik' && s.birim === 'Saat'), fk.satirlar.map((s) => [s.tip, s.birim]));
  // Teklif / proforma
  for (const tur of ['teklif', 'proforma']) {
    const t = (await y('POST', '/teklifler', { cari_id: c.id, tur, satirlar: [{ tip: 'urun', urun_id: u.id, aciklama: u.ad, miktar: 1, birim: 'Metre', birim_fiyat: 12, kdv_orani: 20 }] })).j;
    await p.goto(ADRES + `/#/teklif/${t.id}`); await p.waitForSelector('tr[data-i="0"] [data-k=miktar]');
    kontrol(`${tur}: birim yazı`, !(await p.$('tr[data-i="0"] [data-k=birim]')) && (await p.textContent('tr[data-i="0"] td.brm')).trim() === 'Metre');
    await p.click('tr[data-i="0"] [data-k=miktar]'); await p.keyboard.press('Control+A'); await p.keyboard.type('3'); await p.keyboard.press('Enter'); await p.waitForTimeout(200);
    kontrol(`${tur}: miktar + Enter → birim fiyat`, (await p.evaluate(() => document.activeElement?.dataset?.k)) === 'birim_fiyat');
  }
  await p.goto(ADRES + `/#/fis/${f.id}`); await p.waitForSelector('tr[data-i="0"]');
  await p.screenshot({ path: '/tmp/birim_fis.png' });
  // Telefon fişi
  const m = await giris(await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }));
  await m.goto(ADRES + `/#/fis/${f.id}`); await m.waitForSelector('[data-kalem="0"]');
  await m.tap('[data-kalem="0"]'); await m.waitForSelector('dialog[open] [name=miktar]');
  await m.fill('dialog[open] [name=miktar]', '7'); await m.press('dialog[open] [name=miktar]', 'Enter'); await m.waitForTimeout(300);
  kontrol('telefon: miktar + Enter → birim fiyat, pencere açık', (await m.evaluate(() => document.activeElement?.name)) === 'birim_fiyat' && await m.isVisible('dialog[open]'));
  await m.click('dialog[open] summary');
  kontrol('telefon: stoklu kalemde birim sabit', !(await m.$('dialog[open] [name=birim]')) && /Metre/.test(await m.textContent('dialog[open] .brm-sabit')));
  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
