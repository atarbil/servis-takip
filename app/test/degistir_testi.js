// Fiş / teklif / alış: "değiştir" deyip ürün seçmeden çıkınca önceki ürün geri gelir (api_testi sonrası)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const T = process.argv[2] || 'http://127.0.0.1:3100';
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
(async () => {
  let cerez = '';
  const y = async (m, yol, g) => { const r = await fetch(T + '/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1', cookie: cerez }, body: g ? JSON.stringify(g) : undefined }); const sc = r.headers.get('set-cookie'); if (sc) cerez = sc.split(';')[0]; return r.json().catch(() => null); };
  await y('POST', '/giris', { kullanici_adi: 'Patron', sifre: '12345678' });
  const cari = await y('POST', '/cariler', { unvan: 'Değiştir Testi', tip: 'musteri' });
  const u = await y('POST', '/urunler', { ad: 'Değiştir Deneme Kamera', birim: 'adet', kdv_orani: 20, onerilen_satis: 100 });
  const fis = await y('POST', '/fisler', { cari_id: cari.id });
  await y('PUT', `/fisler/${fis.id}`, { cari_id: cari.id, tarih: fis.tarih, satirlar: [{ tip: 'urun', urun_id: u.id, aciklama: u.ad, miktar: 2, birim: 'adet', birim_fiyat: 100, iskonto_orani: 0, kdv_orani: 20 }] });
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1366, height: 860 } })).newPage();
  const hatalar = []; p.on('pageerror', (e) => hatalar.push(e.message));
  await p.goto(T); await p.fill('[name=kullanici_adi]', 'Patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(700); await p.goto(`${T}/#/fis/${fis.id}`); await p.waitForSelector('[data-urun-degistir="0"]');
  // 1) değiştir → başka yere tıkla → önceki ürün
  await p.click('[data-urun-degistir="0"]'); await p.waitForSelector('tr[data-i="0"] .urun-ara');
  await p.click('#f-aciklama'); await p.waitForTimeout(500);
  kontrol('Fiş: değiştir → ürün seçmeden çıkınca önceki ürün geri geldi', (await p.textContent('tr[data-i="0"] .urun-adi')).includes('Değiştir Deneme Kamera'));
  // 2) değiştir → Esc → önceki ürün
  await p.click('[data-urun-degistir="0"]'); await p.waitForSelector('tr[data-i="0"] .urun-ara');
  await p.keyboard.type('xyz'); await p.waitForTimeout(300); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(400);
  const t2 = await p.$('tr[data-i="0"] .urun-adi');
  kontrol('Fiş: değiştir → Esc → önceki ürün', !!t2 && (await t2.textContent()).includes('Değiştir Deneme Kamera'));
  // 3) değiştir → kaydet (Ctrl+S) → ürün kaybolmaz
  await p.click('[data-urun-degistir="0"]'); await p.waitForSelector('tr[data-i="0"] .urun-ara');
  await p.click('[data-a=kaydet]'); await p.waitForTimeout(700);
  const k = await y('GET', `/fisler/${fis.id}`);
  kontrol('Fiş: değiştir sonrası kaydet → ürün korunur', k.satirlar.length === 1 && k.satirlar[0].urun_id === u.id, k.satirlar);
  // 4) Tutar hücresine yazılan tutar miktara bölünür (2 adet, 500 → 250)
  await p.goto(`${T}/#/fis/${fis.id}`); await p.waitForSelector('tr[data-i="0"] [data-k=tutar]');
  await p.click('tr[data-i="0"] [data-k=tutar]'); await p.fill('tr[data-i="0"] [data-k=tutar]', '500'); await p.waitForTimeout(200);
  kontrol('Fiş: tutar 500 → birim fiyat 250', /^250(,00)?$/.test(await p.inputValue('tr[data-i="0"] [data-k=birim_fiyat]')), await p.inputValue('tr[data-i="0"] [data-k=birim_fiyat]'));
  await p.fill('tr[data-i="0"] [data-k=iskonto_orani]', '10'); await p.waitForTimeout(150);
  kontrol('Fiş: iskonto değişince tutar güncellenir (450)', (await p.inputValue('tr[data-i="0"] [data-k=tutar]')).startsWith('450'), await p.inputValue('tr[data-i="0"] [data-k=tutar]'));
  await p.fill('tr[data-i="0"] [data-k=tutar]', '900'); await p.waitForTimeout(150);
  kontrol('Fiş: iskontolu tutar 900 → birim fiyat 500', /^500(,00)?$/.test(await p.inputValue('tr[data-i="0"] [data-k=birim_fiyat]')), await p.inputValue('tr[data-i="0"] [data-k=birim_fiyat]'));
  await p.click('[data-a=kaydet]'); await p.waitForTimeout(700);
  const k2 = await y('GET', `/fisler/${fis.id}`);
  kontrol('Fiş: kaydedilen birim fiyat 500', Number(k2.satirlar[0].birim_fiyat) === 500, k2.satirlar[0]);
  // Teklif
  const tk = await y('POST', '/teklifler', { cari_id: cari.id, tur: 'teklif', satirlar: [{ tip: 'urun', urun_id: u.id, aciklama: u.ad, miktar: 4, birim: 'adet', birim_fiyat: 100, iskonto_orani: 0, kdv_orani: 20 }] });
  if (tk?.id) {
    await p.goto(`${T}/#/teklif/${tk.id}`); await p.waitForSelector('tr[data-i="0"] [data-k=tutar]');
    await p.fill('tr[data-i="0"] [data-k=tutar]', '1000'); await p.waitForTimeout(150);
    kontrol('Teklif: tutar 1000 / 4 adet → 250', /^250(,00)?$/.test(await p.inputValue('tr[data-i="0"] [data-k=birim_fiyat]')), await p.inputValue('tr[data-i="0"] [data-k=birim_fiyat]'));
  } else kontrol('Teklif oluşturuldu', false, tk);
  kontrol('Sayfa hatası yok', !hatalar.length, hatalar);
  await b.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI');
  process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
