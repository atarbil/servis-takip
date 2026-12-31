// Fiyatsız fiş (138): fiyatı 0 satır varken satış fişi onaylanmaz; böyle taslaklar "Fiyat bekleyen"de listelenir
const { execSync } = require('child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
const psql = (sql) => execSync(`psql -h /tmp -p 5544 -U postgres -d servis -qAtc "${sql}"`).toString().trim();
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const giris = async (c) => {
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
    await p.waitForTimeout(1500); return p;
  };
  const p = await giris(await b.newContext({ viewport: { width: 1440, height: 900 } }));
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  const c = (await y('POST', '/cariler', { unvan: 'Deneme Kırtasiye', tip: 'musteri' })).j;
  const u1 = (await y('POST', '/urunler', { ad: 'HP 106A Toner', birim: 'Adet', onerilen_satis: 900, acilis_stok: 10, alis_fiyat: 500 })).j;
  const u2 = (await y('POST', '/urunler', { ad: 'Cat6 Kablo', birim: 'Metre', acilis_stok: 100, alis_fiyat: 5 })).j;
  const f = (await y('POST', '/fisler', { cari_id: c.id })).j;
  await y('PUT', `/fisler/${f.id}`, { satirlar: [
    { tip: 'urun', urun_id: u1.id, aciklama: u1.ad, miktar: 1, birim: 'Adet', birim_fiyat: 900, kdv_orani: 20 },
    { tip: 'urun', urun_id: u2.id, aciklama: u2.ad, miktar: 20, birim: 'Metre', birim_fiyat: 0, kdv_orani: 20 }] });
  // Sunucu kuralı
  const r = await y('POST', `/fisler/${f.id}/onayla`, {});
  kontrol('fiyatı 0 satır varken onay reddedilir', r.s === 400 && /Fiyatı girilmemiş 1 satır var: Cat6 Kablo/i.test(r.j?.hata), r);
  kontrol('fiş taslak kaldı, cariye işlenmedi', (await y('GET', `/fisler/${f.id}`)).j.durum === 'taslak' && psql(`SELECT count(*) FROM cari_hareketler WHERE cari_id = ${c.id}`) === '0');
  // Fiyat bekleyen listesi ve sayaçlar
  const fy = (await y('GET', '/fiyatlandirma?sayfali=1')).j;
  kontrol('fiyat bekleyende listeleniyor', fy.fisler.length === 1 && fy.fisler[0].id === f.id && fy.fisler[0].fiyatsiz === 1, fy.fisler);
  kontrol('menü sayacı ve panel özeti sayıyor', (await y('GET', '/sayaclar')).j.fiyatlandirma === 1 && (await y('GET', '/ozet')).j.fis_bekleyen === 1);
  // Ekran: fiş
  await p.goto(ADRES + `/#/fis/${f.id}`); await p.waitForSelector('tr[data-i="1"]');
  kontrol('fiyatsız satır kırmızı işaretli', await p.$eval('tr[data-i="1"]', (tr) => tr.classList.contains('fiyatsiz')) && !(await p.$eval('tr[data-i="0"]', (tr) => tr.classList.contains('fiyatsiz'))));
  await p.click('[data-a="onayla"]'); await p.waitForTimeout(900);
  kontrol('Onayla: uyarı, ilk fiyatsız satıra gider, fiş kapanmaz', (await p.evaluate(() => document.activeElement?.closest('tr')?.dataset.i)) === '1'
    && /Tüm satırlara fiyat girilmeden fiş kapanmaz/.test(await p.textContent('body')) && (await y('GET', `/fisler/${f.id}`)).j.durum === 'taslak');
  kontrol('"yine de onayla" sorusu yok', !(await p.$('dialog[open]')));
  await p.screenshot({ path: '/tmp/fiyatsiz_fis.png' });
  // Ekran: fiyatlandırma
  await p.goto(ADRES + '/#/fiyatlandirma'); await p.waitForSelector('.fy-fisler');
  kontrol('Fiyatlandırma sayfasında "Fiyatı girilmemiş satış fişleri"', /Deneme Kırtasiye/.test(await p.textContent('.fy-fisler')) && /1 \/ 2/.test(await p.textContent('.fy-fisler')));
  await p.screenshot({ path: '/tmp/fiyatsiz_liste.png' });
  await p.click('.fy-fisler [data-fis-ac] button, .fy-fisler button[data-fis-ac]'); await p.waitForTimeout(900);
  kontrol('Fiyat gir → fiş açılır', new RegExp(`#/fis/${f.id}`).test(p.url()), p.url());
  // Fiyat girince kapanır ve listeden düşer
  await p.fill('tr[data-i="1"] [data-k=birim_fiyat]', '12'); await p.keyboard.press('Tab'); await p.waitForTimeout(200);
  await p.click('[data-a="onayla"]'); await p.waitForTimeout(1500);
  kontrol('tüm fiyatlar girilince onaylanır', (await y('GET', `/fisler/${f.id}`)).j.durum === 'onaylandi');
  kontrol('listeden ve sayaçtan düştü', (await y('GET', '/fiyatlandirma?sayfali=1')).j.fisler.length === 0 && (await y('GET', '/sayaclar')).j.fiyatlandirma === 0);
  // İşten gelen fiş: iş olarak listelenir, fiş olarak tekrar etmez
  const is1 = (await y('POST', '/isler', { baslik: 'Yazıcı bakımı', cari_id: c.id })).j;
  psql(`UPDATE isler SET durum = 'tamamlandi', plan_baslangic = now() - interval '2 hours', baslama_zamani = now() - interval '1 hour', bitis_zamani = now() WHERE id = ${is1.id}`);
  const isf = (await y('POST', `/isler/${is1.id}/fis`, {})).j;
  await y('PUT', `/fisler/${isf.id}`, { satirlar: [{ tip: 'iscilik', aciklama: 'İşçilik', miktar: 1, birim: 'Saat', birim_fiyat: 0, kdv_orani: 20 }] });
  const fy2 = (await y('GET', '/fiyatlandirma?sayfali=1')).j;
  kontrol('işten gelen fiyatsız fiş iş olarak listelenir, tekrar etmez', fy2.toplam === 1 && fy2.fisler.length === 0 && (await y('GET', '/sayaclar')).j.fiyatlandirma === 1, [fy2.toplam, fy2.fisler.length]);
  kontrol('işten gelen fiş de fiyatsız onaylanmaz', (await y('POST', `/fisler/${isf.id}/onayla`, {})).s === 400 && psql(`SELECT durum FROM isler WHERE id = ${is1.id}`) === 'tamamlandi');
  // Telefon
  const f3 = (await y('POST', '/fisler', { cari_id: c.id })).j;
  await y('PUT', `/fisler/${f3.id}`, { satirlar: [{ tip: 'urun', urun_id: u2.id, aciklama: u2.ad, miktar: 5, birim: 'Metre', birim_fiyat: 0, kdv_orani: 20 }] });
  const m = await giris(await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }));
  await m.goto(ADRES + `/#/fis/${f3.id}`); await m.waitForSelector('[data-kalem="0"]');
  await m.click('[data-a="onayla"]'); await m.waitForTimeout(900);
  kontrol('telefonda da onaylanmaz, fiyatsız kalem açılır', (await y('GET', `/fisler/${f3.id}`)).j.durum === 'taslak' && await m.isVisible('dialog[open] [name=birim_fiyat]'));
  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
