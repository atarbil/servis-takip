// Teklif çalışma (128): stoktan bağımsız liste; A elle, B / C A'nın üzerine rastgele; elle değiştirme, karıştırma, ayar, CSV
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const c = await b.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
  await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button'); await p.waitForTimeout(1500);
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  const urunOnce = (await y('GET', '/urunler')).j.length ?? (await y('GET', '/urunler')).j.satirlar?.length;
  // Menü
  kontrol('Finans menüsünde "Teklif çalışma"', await p.evaluate(() => [...document.querySelectorAll('a[href="#/teklif-calisma"]')].length > 0));
  await p.goto(ADRES + '/#/teklif-calisma'); await p.waitForTimeout(800);
  kontrol('boş liste açıklaması', /Henüz ürün yok/.test(await p.textContent('#sayfa, main').catch(() => p.textContent('body'))));
  const ekle = async (ad, m, f) => { await p.fill('#tc-ekle [name=ad]', ad); await p.fill('#tc-ekle [name=miktar]', m); await p.fill('#tc-ekle [name=a_fiyat]', f); await p.press('#tc-ekle [name=a_fiyat]', 'Enter'); await p.waitForTimeout(400); };
  await ekle('Lenovo V15 dizüstü', '2', '25.000');
  await ekle('Kablosuz mouse', '10', '249,90');
  await ekle('Kurulum hizmeti', '1', '1500');
  let v = (await y('GET', '/teklif-calisma')).j;
  kontrol('3 satır eklendi', v.satirlar.length === 3);
  const ust = v.satirlar.every((s) => { const a = +s.a_fiyat; return +s.b_fiyat > a && +s.c_fiyat > a && +s.b_fiyat <= a * 1.15 + 1 && +s.c_fiyat <= a * 1.15 + 1 && +s.b_fiyat >= a * 1.03 - 1; });
  kontrol('B ve C, A\'nın %3–15 üzerinde', ust, v.satirlar.map((s) => [s.a_fiyat, s.b_fiyat, s.c_fiyat]));
  kontrol('B ile C farklı', v.satirlar.every((s) => s.b_fiyat !== s.c_fiyat));
  kontrol('Türkçe sayı biçimi (25.000 / 249,90)', +v.satirlar[0].a_fiyat === 25000 && +v.satirlar[1].a_fiyat === 249.9);
  kontrol('stok listesine dokunulmadı', ((await y('GET', '/urunler')).j.length ?? (await y('GET', '/urunler')).j.satirlar?.length) === urunOnce);
  // Toplam
  kontrol('A toplamı', (await p.textContent('.tc-top-a')).includes('53.999,00'), await p.textContent('.tc-top-a'));
  v = (await y('GET', '/teklif-calisma')).j;
  const T = (k) => v.satirlar.reduce((t, s) => t + +s[k + '_fiyat'] * +s.miktar, 0);
  const ort = Math.round((T('a') + T('b') + T('c')) / 3 * 100) / 100;
  kontrol('en altta 3 firmanın ortalaması', /3 firmanın ortalaması/.test(await p.textContent('.tc-ort'))
    && (await p.textContent('.tc-ort')).includes(ort.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })), [await p.textContent('.tc-ort'), ort]);
  // B elle
  const id0 = v.satirlar[0].id;
  await p.fill(`tr[data-id="${id0}"] [data-alan="b_fiyat"]`, '26.900'); await p.press(`tr[data-id="${id0}"] [data-alan="b_fiyat"]`, 'Enter'); await p.waitForTimeout(500);
  v = (await y('GET', '/teklif-calisma')).j; let s0 = v.satirlar[0];
  kontrol('B elle girildi, işaretli', +s0.b_fiyat === 26900 && s0.b_elle && await p.isVisible(`tr[data-id="${id0}"] .tc-giris.elle`));
  // A değişince: C yeniden, elle B korunur
  const cOnce = s0.c_fiyat;
  await p.fill(`tr[data-id="${id0}"] [data-alan="a_fiyat"]`, '24000'); await p.press(`tr[data-id="${id0}"] [data-alan="a_fiyat"]`, 'Enter'); await p.waitForTimeout(500);
  s0 = (await y('GET', '/teklif-calisma')).j.satirlar[0];
  kontrol('A değişti → otomatik C yeniden, elle B korundu', +s0.a_fiyat === 24000 && +s0.b_fiyat === 26900 && +s0.c_fiyat > 24000 && +s0.c_fiyat <= 24000 * 1.15 + 1, [s0, cOnce]);
  // Yeniden karıştır (elle hariç)
  const once = (await y('GET', '/teklif-calisma')).j.satirlar.map((s) => s.c_fiyat).join();
  await p.click('#tc-karistir'); await p.click('dialog[open] .iptal, dialog[open] button[value=iptal], dialog[open] footer .ikincil').catch(() => {}); await p.waitForTimeout(800);
  v = (await y('GET', '/teklif-calisma')).j;
  kontrol('karıştır: elle B korundu', +v.satirlar[0].b_fiyat === 26900 && v.satirlar[0].b_elle);
  kontrol('karıştır: otomatikler değişti, yine üstte', v.satirlar.map((s) => s.c_fiyat).join() !== once && v.satirlar.every((s) => +s.c_fiyat > +s.a_fiyat));
  // B silinince yeniden otomatik
  await p.fill(`tr[data-id="${id0}"] [data-alan="b_fiyat"]`, ''); await p.press(`tr[data-id="${id0}"] [data-alan="b_fiyat"]`, 'Enter'); await p.waitForTimeout(500);
  s0 = (await y('GET', '/teklif-calisma')).j.satirlar[0];
  kontrol('B silinince sistem yeniden verdi', !s0.b_elle && +s0.b_fiyat > 24000 && +s0.b_fiyat !== 26900);
  // Ayar: oran 20–30, firma adları
  const r = await y('PUT', '/teklif-calisma/ayar', { a: 'Atar Bilişim', b: 'Rakip 1', c: 'Rakip 2', min: 20, max: 30 });
  kontrol('ayar kaydedildi', r.s === 200 && r.j.min === 20);
  kontrol('geçersiz oran reddedilir', (await y('PUT', '/teklif-calisma/ayar', { min: 40, max: 10 })).s === 400);
  await y('POST', '/teklif-calisma/karistir', { elleDahil: true });
  v = (await y('GET', '/teklif-calisma')).j;
  kontrol('yeni aralık uygulandı (%20–30)', v.satirlar.every((s) => +s.b_fiyat >= +s.a_fiyat * 1.2 - 1 && +s.b_fiyat <= +s.a_fiyat * 1.3 + 1 && +s.c_fiyat >= +s.a_fiyat * 1.2 - 1), v.satirlar.map((s) => [s.a_fiyat, s.b_fiyat, s.c_fiyat]));
  await p.reload(); await p.waitForTimeout(1000);
  kontrol('başlıklarda firma adları', /Atar Bilişim[\s\S]*Rakip 1[\s\S]*Rakip 2/.test(await p.textContent('.tc-tablo thead')));
  // A fiyatsız satır
  await ekle('Fiyatı sonra', '1', '');
  v = (await y('GET', '/teklif-calisma')).j;
  kontrol('A boşsa B / C boş', v.satirlar[3].a_fiyat == null && v.satirlar[3].b_fiyat == null);
  await p.screenshot({ path: '/tmp/tc_masaustu.png' });
  // CSV
  const [ind] = await Promise.all([p.waitForEvent('download'), p.click('#tc-csv')]);
  const csv = require('fs').readFileSync(await ind.path(), 'utf8');
  kontrol('CSV başlık ve satırlar', /Atar Bilişim birim/.test(csv) && /Kablosuz mouse;10;Adet;249,9/.test(csv) && /3 firmanın ortalaması/.test(csv), csv.slice(0, 200));
  // Sil
  await p.click(`[data-tc-sil="${v.satirlar[3].id}"]`); await p.waitForTimeout(400);
  kontrol('satır silindi', (await y('GET', '/teklif-calisma')).j.satirlar.length === 3);
  // Telefon görünümü
  const m = await (await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
  m.on('pageerror', (e) => hatalar.push(e.message));
  await m.goto(ADRES + '/'); await m.fill('[name=kullanici_adi]', 'patron'); await m.fill('[name=sifre]', '12345678'); await m.click('#giris-form button'); await m.waitForTimeout(1500);
  await m.goto(ADRES + '/#/teklif-calisma'); await m.waitForTimeout(1000);
  kontrol('telefonda yatay taşma yok', (await m.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 1);
  await m.screenshot({ path: '/tmp/tc_mobil.png', fullPage: true });
  // Teknisyen erişemez
  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
