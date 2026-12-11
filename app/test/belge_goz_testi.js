// Listelerde 👁 belge önizleme: fare üzerine gelince balon, dokunmatikte dokununca balon + "Belgeyi aç"
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ok = (k, m) => { if (!k) { console.error('HATA:', m); process.exitCode = 1; } else console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const h = [];
  const p = await b.newPage({ viewport: { width: 1300, height: 850 } }); p.on('pageerror', (e) => h.push(e.message));
  await p.goto('http://127.0.0.1:3100/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1500);
  const api = (yol, govde, m = 'POST') => p.evaluate(async ([yol, govde, m]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: m === 'GET' ? undefined : JSON.stringify(govde || {}) }); return r.json(); }, [yol, govde, m]);
  const c = await api('/cariler', { unvan: 'Göz Test Müşteri', tip: 'musteri' });
  const u = await api('/urunler', { ad: 'Göz Test Kamera' });
  const al = await api('/alislar', { cari_id: c.id, belge_no: 'GZ-1', satirlar: [{ urun_id: u.id, miktar: 5, birim_fiyat: 100, kdv_orani: 20 }] });
  await api(`/alislar/${al.id}/onayla`);
  const f = await api('/fisler', { cari_id: c.id, satirlar: [{ urun_id: u.id, aciklama: 'Göz Test Kamera', miktar: 2, birim_fiyat: 250, kdv_orani: 20 }] });
  ok(f.id, 'fiş açıldı ' + (f.hata || ''));
  const t = await api('/teklifler', { cari_id: c.id, tur: 'teklif', satirlar: [{ aciklama: 'Kurulum', tip: 'hizmet', miktar: 1, birim_fiyat: 900, kdv_orani: 20 }] });
  for (const [sayfa, ad, bekle] of [['fisler', 'Satış fişleri', 'Satış fişi'], ['alislar', 'Alış faturaları', 'Alış faturası'], ['teklifler', 'Teklifler', 'Teklif']]) {
    await p.goto(`http://127.0.0.1:3100/#/${sayfa}`); await p.waitForTimeout(1200);
    const g = await p.$('[data-belge-goz]');
    ok(g, `${ad}: 👁 simgesi var`);
    if (!g) continue;
    await g.hover(); await p.waitForTimeout(1000);
    const yazi = await p.textContent('.belge-balon').catch(() => '');
    ok(yazi.includes(bekle) && /Toplam/.test(yazi) && /Göz Test/.test(yazi), `${ad}: üzerine gelince önizleme (${yazi.slice(0, 60)})`);
    if (sayfa === 'fisler') await p.screenshot({ path: '/tmp/goz_fis.png' });
    await p.mouse.move(2, 400); await p.waitForTimeout(400);
    ok(!(await p.$('.belge-balon')), `${ad}: fare çekilince kapanır`);
  }
  // Fare ile tıklama belgeyi açar
  await p.goto('http://127.0.0.1:3100/#/fisler'); await p.waitForTimeout(1000);
  await p.click('[data-belge-goz]'); await p.waitForTimeout(1000);
  ok(/#\/fis\/\d+/.test(p.url()), 'fare ile tıklayınca fiş açıldı');
  // Cari: fişler sekmesi + ekstre
  await p.goto(`http://127.0.0.1:3100/#/cari/${c.id}`); await p.waitForTimeout(1500); await p.click('[data-sekme=fisler]'); await p.waitForTimeout(1000);
  ok((await p.$$('[data-belge-goz]')).length >= 1, 'cari sayfasında 👁 var');
  // Dokunmatik
  const m = await b.newPage({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }); m.on('pageerror', (e) => h.push(e.message));
  await m.context().addCookies(await p.context().cookies());
  await m.goto('http://127.0.0.1:3100/#/alislar'); await m.waitForTimeout(1500);
  await m.tap('[data-belge-goz]'); await m.waitForTimeout(1200);
  ok(/Alış faturası/.test(await m.textContent('.belge-balon.dokunmatik').catch(() => '')) && /#\/alislar/.test(m.url()), 'telefonda dokununca önizleme açıldı, sayfa değişmedi');
  await m.screenshot({ path: '/tmp/goz_mobil.png' });
  await m.tap('[data-balon-ac]'); await m.waitForTimeout(1200);
  ok(/#\/alis\/\d+/.test(m.url()), '"Belgeyi aç" alış faturasını açtı');
  ok(!h.length, 'sayfa hatası yok ' + JSON.stringify(h));
  await b.close();
})();
