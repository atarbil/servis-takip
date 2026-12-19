// KDV dahil fiyat girişinde kuruş kayması olmamalı: 2 × 2.500 ₺ (KDV dahil, %20) = 5.000,00 (4.999,99 değil)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ok = (k, m) => { if (!k) { console.error('✗', m); process.exitCode = 1; } else console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const h = [];
  const p = await b.newPage({ viewport: { width: 1400, height: 850 } }); p.on('pageerror', (e) => h.push(e.message));
  await p.goto('http://127.0.0.1:3100/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1500);
  const api = (yol, govde, m = 'POST') => p.evaluate(async ([yol, govde, m]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: m === 'GET' ? undefined : JSON.stringify(govde || {}) }); return r.json(); }, [yol, govde, m]);
  const c = await api('/cariler', { unvan: 'Kuruş Müşteri', tip: 'musteri' });
  const u1 = await api('/urunler', { ad: 'Lande 7U Kabinet' }); const u2 = await api('/urunler', { ad: 'Kablo Kanalı' });
  const f = await api('/fisler', { cari_id: c.id });
  await api('/fisler/' + f.id, { satirlar: [
    { tip: 'urun', urun_id: u1.id, aciklama: 'Lande 7U Kabinet', miktar: 2, birim: 'Adet', birim_fiyat: 1, kdv_orani: 20 },
    { tip: 'urun', urun_id: u2.id, aciklama: 'Kablo Kanalı', miktar: 50, birim: 'Adet', birim_fiyat: 1, kdv_orani: 20 }] }, 'PUT');
  await p.evaluate(() => localStorage.setItem('kdvDahil', '1'));
  await p.goto(`http://127.0.0.1:3100/#/fis/${f.id}`); await p.waitForTimeout(1500);
  for (const [i, fiyat] of [[0, '2500'], [1, '25']]) {
    await p.click(`tr[data-i="${i}"] [data-k=birim_fiyat]`); await p.keyboard.press('Control+A'); await p.keyboard.type(fiyat); await p.waitForTimeout(150);
  }
  await p.click('tr[data-i="0"] [data-k=miktar]'); await p.waitForTimeout(200);
  ok((await p.inputValue('tr[data-i="0"] [data-k=tutar]')) === '5000', `2 × 2.500 KDV dahil = 5.000 (${await p.inputValue('tr[data-i="0"] [data-k=tutar]')})`);
  ok((await p.inputValue('tr[data-i="1"] [data-k=tutar]')) === '1250', `50 × 25 KDV dahil = 1.250 (${await p.inputValue('tr[data-i="1"] [data-k=tutar]')})`);
  await p.keyboard.press('Control+s'); await p.waitForTimeout(1500);
  const g = await api('/fisler/' + f.id, null, 'GET');
  ok(Math.abs(Number(g.genel_toplam) - 6250) < 0.001, `kaydedilen fiş genel toplamı 6.250,00 (${g.genel_toplam})`);
  ok(Number(g.satirlar[0].birim_fiyat) === 2083.3333, `KDV hariç birim fiyat 4 ondalıkla saklandı (${g.satirlar[0].birim_fiyat})`);
  ok(!h.length, 'sayfa hatası yok ' + JSON.stringify(h));
  await b.close();
})();
