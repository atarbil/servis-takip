// Damga vergisi ekranı: kurum faturaları, hesaba gelen tutarla eşleştirme, tahsil edilmeyecek, kurum bazında bakiye
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k) => { console.log(`${k ? '✓' : '✗'} ${ad}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ viewport: { width: 1300, height: 900 } });
  const p = await c.newPage();
  const hatalar = []; p.on('pageerror', (e) => hatalar.push(e.message));
  await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1200);
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  const bugun = new Date().toISOString().slice(0, 10);
  // Kurum: matrah 10.000 → toplam 12.000, damga 94,80 → net 11.905,20
  await y('POST', '/resmi/elle', { yon: 'satis', karsi_unvan: 'KADIKÖY KAYMAKAMLIĞI', tarih: bugun, matrah: 10000, kdv_orani: 20, belge_no: 'ATR2026000000101' });
  // Aynı kurum iki fatura: 1000 → 1190,52 ; 2000 → 2381,04
  await y('POST', '/resmi/elle', { yon: 'satis', karsi_unvan: 'İSTANBUL İL SAĞLIK MÜDÜRLÜĞÜ', tarih: bugun, matrah: 1000, kdv_orani: 20, belge_no: 'ATR2026000000102' });
  await y('POST', '/resmi/elle', { yon: 'satis', karsi_unvan: 'İSTANBUL İL SAĞLIK MÜDÜRLÜĞÜ', tarih: bugun, matrah: 2000, kdv_orani: 20, belge_no: 'ATR2026000000103' });
  // Özel firma (damgasız) ve açığa kesilen
  await y('POST', '/resmi/elle', { yon: 'satis', karsi_unvan: 'Örnek Bilgisayar Ltd', tarih: bugun, matrah: 500, kdv_orani: 20, belge_no: 'ATR2026000000104' });
  await y('POST', '/resmi/elle', { yon: 'satis', karsi_unvan: 'ÜSKÜDAR BELEDİYESİ', tarih: bugun, matrah: 300, kdv_orani: 20, belge_no: 'ATR2026000000105' });
  await p.goto(ADRES + '/#/damga-vergisi'); await p.waitForTimeout(1500);
  kontrol('bekleyen kurum faturaları listelendi (özel firma süzgeçte gizli)', (await p.$$('.dv-liste tbody tr')).length === 4);
  kontrol('gelecek net toplam doğru', /15\.833,92/.test(await p.textContent('.dv-ozet .bekle')));
  kontrol('ay seçici bu ayda', (await p.inputValue('[name=ay]')) === bugun.slice(0, 7));
  await p.click('[data-sekme=gelmeyen]'); await p.waitForTimeout(150);
  await p.fill('[name=tutar]', '11905,20'); await p.waitForTimeout(300);
  kontrol('tek fatura eşleşti', /KADIKÖY KAYMAKAMLIĞI/.test(await p.textContent('.dv-es-satir.ilk')) && /tam tutuyor/.test(await p.textContent('.dv-es-satir.ilk')));
  await p.screenshot({ path: '/tmp/damga_es.png', fullPage: true });
  await p.click('.dv-es-satir.ilk [data-esle]'); await p.waitForTimeout(800);
  kontrol('eşleşen fatura bekleyenlerden çıktı', !/KADIKÖY/.test(await p.textContent('.dv-liste')));
  await p.fill('[name=tutar]', '3571,56'); await p.waitForTimeout(300);
  kontrol('iki faturanın toplamı eşleşti', (await p.$$('.dv-es-satir.ilk .dv-es-bilgi > div')).length === 2);
  await p.click('.dv-es-satir.ilk [data-esle]'); await p.waitForTimeout(800);
  await p.fill('[name=tutar]', ''); await p.waitForTimeout(200);
  await p.click('tr:has-text("ÜSKÜDAR") [data-yok]'); await p.waitForTimeout(800);
  kontrol('tahsil edilmeyecek: ödemesi gelmeyenlerden çıktı', !(await p.$('tr:has-text("ÜSKÜDAR")')));
  await p.click('[data-sekme=tumu]'); await p.waitForTimeout(200);
  kontrol('Tümü\'nde "Tahsil edilmeyecek" rozetiyle görünüyor', /Tahsil edilmeyecek/.test(await p.textContent('tr:has-text("ÜSKÜDAR") .dv-durum')));
  await p.screenshot({ path: '/tmp/damga_tumu.png', fullPage: true });
  await p.click('[data-sekme=gelen]'); await p.waitForTimeout(200);
  const od = await p.textContent('.dv-liste');
  kontrol('Ödemesi gelen: 3 fatura, gelen tutarlar kayıtlı', (await p.$$('.dv-liste tbody tr')).length === 3 && /11\.905,20/.test(od));
  const ms = await y('GET', '/damga/faturalar');
  const iki = ms.j.satirlar.filter((x) => x.unvan.includes('SAĞLIK'));
  kontrol('iki faturaya dağıtılan tutar toplamı = gelen', Math.abs(iki.reduce((t, x) => t + x.gelen, 0) - 3571.56) < 0.001);
  // Geri al
  await p.click('tr:has-text("KADIKÖY") [data-geri]'); await p.waitForTimeout(800);
  await p.click('[data-sekme=gelmeyen]'); await p.waitForTimeout(200);
  kontrol('geri alınan yeniden ödemesi gelmeyende', /KADIKÖY/.test(await p.textContent('.dv-liste')));
  // Elle seçip eşleştir
  await p.click('[data-kamu]'); await p.waitForTimeout(200);
  kontrol('süzgeç kapalıyken özel firma da görünüyor (damgasız net)', /Örnek Bilgisayar/.test(await p.textContent('.dv-liste')));
  await p.click('tr:has-text("Örnek Bilgisayar") [data-sec]'); await p.waitForTimeout(150);
  kontrol('seçim çubuğu', /1<\/b> fatura|1 fatura/.test(await p.innerHTML('.dv-secim')) && /600,00/.test(await p.textContent('.dv-secim')));
  await p.click('[data-sec-esle]'); await p.waitForTimeout(800);
  kontrol('elle tahsil edildi', !/Örnek Bilgisayar/.test(await p.textContent('.dv-liste')));
  await p.selectOption('[name=ay]', ''); await p.waitForTimeout(200);
  kontrol('Tüm aylar seçilebiliyor', /Tüm aylar/.test(await p.textContent('.dv-ozet')));
  // Faturalar ekranı lookup: tahsil_yok olanı ödendi saymaz
  kontrol('muhasebe dışı yetkisiz çağrı yok / sayfa hatası yok', !hatalar.length); if (hatalar.length) console.log(hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
