// Açılış ekranı (126): ⋯ menü, telefonda asistan çubuğu + hızlı işlemler + özet + Bugün akışı,
// asistan sonucundan fişe / teklife / işe ekleme, uyumluluk listesi, sipariş notu, son aramalar, müşteri cihazı
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch();
  const hatalar = [];
  const giris = async (c) => {
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
    await p.waitForTimeout(1500); return p;
  };
  // ---------- Bilgisayar ----------
  const p = await giris(await b.newContext({ viewport: { width: 1500, height: 900 } }));
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  const t1 = (await y('POST', '/urunler', { ad: 'Samsung MLT-D111S Muadil Toner', kod: 'TNR-111S', marka: 'Samsung', onerilen_satis: 650 })).j;
  const t2 = (await y('POST', '/urunler', { ad: 'HP 106A Toner', kod: 'W1106A', marka: 'HP', onerilen_satis: 900 })).j;
  const cari = (await y('POST', '/cariler', { unvan: 'Deneme Kırtasiye', tip: 'musteri' })).j;
  await y('POST', '/envanter', { cari_id: cari.id, tur: 'Yazıcı', marka: 'Samsung', model: 'Xpress M2070' });
  const fis = (await y('POST', '/fisler', { cari_id: cari.id })).j;
  const tek = (await y('POST', '/teklifler', { cari_id: cari.id, satirlar: [] })).j;
  kontrol('ürün / cari / fiş / teklif hazır', t1?.id && t2?.id && cari?.id && fis?.id && tek?.id, { t1, cari, fis, tek });

  await p.goto(ADRES + '/#/panel'); await p.waitForTimeout(1200);
  kontrol('eski iki düğme kalktı, tek ⋯ düğmesi var', !(await p.$('#pk-ekle')) && !(await p.$('#pk-duzenle')) && await p.isVisible('#pk-menu'));
  kontrol('bilgisayarda asistan ince', await p.isVisible('#ta-panel.ince .ta-form textarea'));
  kontrol('bilgisayarda özet sayılar yerinde', await p.isVisible('[data-kart="sayilar"]'));
  await p.click('#pk-menu'); await p.waitForTimeout(300);
  kontrol('⋯ menüsü: Widget / Düzenle / Görünüm', (await p.textContent('dialog[open]')).match(/Widget ekle[\s\S]*Paneli düzenle[\s\S]*Görünüm/));
  await p.click('dialog[open] [data-pm="duzenle"]'); await p.waitForTimeout(300);
  kontrol('Paneli düzenle → düzenleme modu', await p.isVisible('#pk-bitti') && await p.isVisible('.panel-izgara.duzenleniyor'));
  await p.click('#pk-bitti'); await p.waitForTimeout(200);
  await p.click('#pk-menu'); await p.click('dialog[open] [data-pm="ekle"]'); await p.waitForTimeout(300);
  kontrol('Widget ekle penceresi açılıyor', /Panele widget ekle/.test(await p.textContent('dialog[open] header')));
  await p.click('dialog[open] .kapat');

  // Asistan: arama, satır eylemleri
  await p.fill('#ta-panel textarea', 'MLT-D111S'); await p.press('#ta-panel textarea', 'Enter'); await p.waitForTimeout(1200);
  await p.click(`#ta-panel li[data-ta-urun="${t1.id}"] .ta-ad`); await p.waitForTimeout(200);
  kontrol('satıra dokununca eylemler açılıyor', /Fişe[\s\S]*İşe[\s\S]*Teklife[\s\S]*Uyumlu/.test(await p.textContent(`#ta-panel li[data-ta-urun="${t1.id}"] .ta-eylem`)));
  // Fişe ekle
  await p.click(`#ta-panel li[data-ta-urun="${t1.id}"] [data-ta-e="fis"]`); await p.waitForSelector('dialog[open] .ta-hedef');
  await p.click(`dialog[open] [data-hedef="${fis.id}"]`); await p.waitForTimeout(600);
  const f = (await y('GET', `/fisler/${fis.id}`)).j;
  kontrol('taslak fişe satır eklendi (fiyatıyla)', f.satirlar?.length === 1 && f.satirlar[0].urun_id === t1.id && Number(f.satirlar[0].birim_fiyat) === 650, f.satirlar);
  // Teklife ekle
  await p.click(`#ta-panel li[data-ta-urun="${t1.id}"] [data-ta-e="teklif"]`); await p.waitForSelector('dialog[open] .ta-hedef');
  await p.click(`dialog[open] [data-hedef="${tek.id}"]`); await p.waitForTimeout(600);
  const t = (await y('GET', `/teklifler/${tek.id}`)).j;
  kontrol('taslak teklife satır eklendi', t.satirlar?.length === 1 && t.satirlar[0].urun_id === t1.id, t.satirlar);
  // Uyumlu işaretle: önce cihazla arandı (bulunamadı), sonra parça koduyla
  await p.fill('#ta-panel textarea', 'Samsung M2070 hangi toner'); await p.press('#ta-panel textarea', 'Enter'); await p.waitForTimeout(1200);
  kontrol('cihaz adıyla stokta eşleşme yok', /eşleşen ürün yok/.test(await p.textContent('#ta-panel .ta-sonuc')));
  await p.fill('#ta-panel textarea', 'MLT-D111S'); await p.press('#ta-panel textarea', 'Enter'); await p.waitForTimeout(1200);
  await p.click(`#ta-panel li[data-ta-urun="${t1.id}"] .ta-ad`);
  await p.click(`#ta-panel li[data-ta-urun="${t1.id}"] [data-ta-e="uyumlu"]`); await p.waitForSelector('dialog[open] [name=cihaz]');
  kontrol('cihaz adı sorudan önerildi', /M2070/.test(await p.inputValue('dialog[open] [name=cihaz]')), await p.inputValue('dialog[open] [name=cihaz]'));
  await p.fill('dialog[open] [name=cihaz]', 'Samsung Xpress M2070'); await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(800);
  await p.fill('#ta-panel textarea', 'Samsung M2070 hangi toner'); await p.press('#ta-panel textarea', 'Enter'); await p.waitForTimeout(1200);
  kontrol('kayıtlı uyumlu en üstte', await p.isVisible('#ta-panel .ta-kayitli li') && /MLT-D111S/.test(await p.textContent('#ta-panel .ta-kayitli')));
  // Başka soru biçiminde de gelsin
  await p.fill('#ta-panel textarea', 'xpress m2070 toner'); await p.press('#ta-panel textarea', 'Enter'); await p.waitForTimeout(1200);
  kontrol('farklı yazımla da listemizden geliyor', /MLT-D111S/.test(await p.textContent('#ta-panel .ta-kayitli').catch(() => '')));
  const uy = (await y('GET', '/uyumluluk?q=M2070')).j;
  kontrol('uyumluluk API', uy.length === 1 && uy[0].urun_id === t1.id, uy);
  // Sipariş notu (stokta yok)
  await p.click(`#ta-panel .ta-kayitli li[data-ta-urun="${t1.id}"] .ta-ad`);
  await p.click(`#ta-panel .ta-kayitli [data-ta-e="siparis"]`); await p.waitForTimeout(600);
  const notlar = (await y('GET', '/not-defteri?durum=acik')).j.satirlar;
  kontrol('sipariş notu eklendi', notlar.some((n) => /^Sipariş: TNR-111S/.test(n.metin)), notlar.map((n) => n.metin));
  // Listeden çıkar
  await p.click(`#ta-panel .ta-kayitli li[data-ta-urun="${t1.id}"] .ta-ad`).catch(() => {});
  if (!(await p.$('#ta-panel .ta-kayitli [data-ta-e="kaldir"]'))) await p.click(`#ta-panel .ta-kayitli li[data-ta-urun="${t1.id}"] .ta-ad`);
  await p.click('#ta-panel .ta-kayitli [data-ta-e="kaldir"]'); await p.waitForTimeout(600);
  kontrol('listeden çıkarıldı', !(await p.$('#ta-panel .ta-kayitli li')) && (await y('GET', '/uyumluluk?q=M2070')).j.length === 0);
  // Son aramalar
  await p.click('#ta-panel [data-ta-kapat]'); await p.waitForTimeout(200);
  kontrol('son aramalar görünür', /xpress m2070 toner/.test(await p.textContent('#ta-panel .ta-son')));
  // Teknisyen uyumluluk ekleyebilir ama fişe ekleyemez (sunucu)
  const tek_ = (await y('POST', '/asistan/fise-ekle', { fis_id: 999999, urun_id: t1.id })).s;
  kontrol('olmayan fiş 404', tek_ === 404);

  await y('POST', '/uyumluluk', { cihaz: 'Samsung Xpress M2070', urun_id: t1.id });
  // İş detayı: Parça bul (müşteri cihazı + bu işe ekle)
  const is = (await y('POST', '/isler', { baslik: 'Yazıcı toner değişimi', cari_id: cari.id })).j;
  await p.goto(ADRES + `/#/is/${is.id}`); await p.waitForTimeout(1200);
  if (await p.$('[data-parca-bul]')) {
    await p.click('[data-parca-bul]'); await p.waitForTimeout(1000);
    kontrol('Parça bul: müşterinin cihazları çip olarak', /Xpress M2070/.test(await p.textContent('dialog[open] .ta-pencere')));
    await p.click('dialog[open] .ta-cip.cihaz'); await p.waitForTimeout(1200);
    await p.click(`dialog[open] li[data-ta-urun="${t1.id}"] .ta-ad`).catch(() => {});
    const bu = await p.$('dialog[open] [data-ta-e="is"]');
    kontrol('“Bu işe” düğmesi', bu && /Bu işe/.test(await bu.textContent()));
    if (bu) { await bu.click(); await p.waitForTimeout(700); }
    const isd = (await y('GET', `/isler/${is.id}`)).j;
    kontrol('işe malzeme eklendi', isd.malzemeler?.some((m) => m.urun_id === t1.id), isd.malzemeler);
    await p.click('dialog[open] .kapat'); await p.waitForTimeout(800);
  } else kontrol('İş detayında Parça bul düğmesi', false);

  // ---------- Telefon ----------
  const m = await giris(await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'tr-TR' }));
  await m.goto(ADRES + '/#/panel'); await m.waitForTimeout(1500);
  kontrol('telefonda tek satır asistan çubuğu', await m.isVisible('#ta-panel .ta-cubuk') && !(await m.isVisible('#ta-panel textarea')));
  kontrol('hızlı işlemler: İş ekle · Satış fişi · Tahsilat · Not', (await m.$$eval('.mh-btn', (x) => x.map((e) => e.textContent.trim()).join('|'))) === 'İş ekle|Satış fişi|Tahsilat|Not');
  kontrol('özet kartları 3\'lü (6 adet)', (await m.$$('.mh-ozet-k')).length === 6 && (await m.$eval('.mh-ozet', (e) => getComputedStyle(e).gridTemplateColumns.split(' ').length)) === 3);
  kontrol('Bugün akışı var', await m.isVisible('.mh-akis'));
  kontrol('telefonda büyük özet kartı tekrar yok', !(await m.$('[data-kart="sayilar"]')));
  kontrol('Bugünkü işler / sahada widget tekrar yok', !(await m.$('[data-kart="bugun"]')) && !(await m.$('[data-kart="sahada"]')));
  kontrol('telefonda yatay taşma yok', (await m.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1);
  await m.screenshot({ path: '/tmp/acilis_mobil.png', fullPage: false });
  // Asistan tam ekran
  await m.tap('#ta-panel .ta-cubuk-metin'); await m.waitForTimeout(500);
  kontrol('çubuğa dokununca tam ekran asistan', await m.isVisible('dialog.ta-tam[open] textarea'));
  await m.fill('dialog.ta-tam[open] textarea', 'HP 106A'); await m.press('dialog.ta-tam[open] textarea', 'Enter'); await m.waitForTimeout(1200);
  kontrol('tam ekranda sonuç kartları', /HP 106A Toner/i.test(await m.textContent('dialog.ta-tam[open] .ta-liste')));
  await m.screenshot({ path: '/tmp/acilis_asistan.png' });
  await m.click('dialog.ta-tam[open] [data-ta-kapat]'); await m.waitForTimeout(300);
  kontrol('temizleyince son aramalar', /Son aramalar[\s\S]*HP 106A/.test(await m.textContent('dialog.ta-tam[open]')));
  await m.fill('dialog.ta-tam[open] textarea', 'HP 106A'); await m.press('dialog.ta-tam[open] textarea', 'Enter'); await m.waitForTimeout(1000);
  await m.click('dialog.ta-tam[open] .kapat'); await m.waitForTimeout(400);
  kontrol('kapatınca çubukta son soru', /HP 106A/.test(await m.textContent('#ta-panel .ta-cubuk')));
  // ⋯ alttan açılan pencere
  await m.tap('#pk-menu'); await m.waitForTimeout(400);
  const kutu = await m.$eval('dialog[open]', (d) => { const r = d.getBoundingClientRect(); return { alt: Math.round(innerHeight - r.bottom), y: r.top }; });
  kontrol('⋯ menüsü telefonda alttan açılıyor', kutu.alt <= 1 && kutu.y > 200, kutu);
  await m.screenshot({ path: '/tmp/acilis_menu.png' });
  await m.click('dialog[open] .kapat');
  // Not hızlı işlemi
  await m.tap('#mh-not'); await m.waitForSelector('dialog[open] textarea');
  await m.fill('dialog[open] textarea', 'Telefondan hızlı not'); await m.click('dialog[open] button[type=submit]'); await m.waitForTimeout(600);
  kontrol('Not düğmesiyle not eklendi', (await y('GET', '/not-defteri?durum=acik')).j.satirlar.some((n) => n.metin === 'Telefondan hızlı not'));
  await m.tap('#mh-is'); await m.waitForTimeout(500);
  kontrol('İş ekle penceresi açılıyor', await m.isVisible('dialog[open]'));

  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
