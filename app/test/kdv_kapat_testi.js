// KDV durumu: ödenecek KDV'yi kapatacak alım bilgisi
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ok = (k, m) => { if (!k) { console.error('HATA:', m); process.exitCode = 1; } else console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const h = [];
  const p = await b.newPage({ viewport: { width: 1300, height: 900 } }); p.on('pageerror', (e) => h.push(e.message));
  await p.goto('http://127.0.0.1:3100/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1500);
  const api = (yol, govde, m = 'POST') => p.evaluate(async ([yol, govde, m]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: m === 'GET' ? undefined : JSON.stringify(govde || {}) }); return r.json(); }, [yol, govde, m]);
  const bugun = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });
  const r = await api('/resmi/elle', { yon: 'satis', karsi_unvan: 'Test Müşteri', tarih: bugun, matrah: 50000, kdv_orani: 20 });
  ok(r.id, 'satış KDV kaydı (10.000 ₺ KDV)');
  await p.goto('http://127.0.0.1:3100/#/kdv'); await p.waitForSelector('.kdv-kapat');
  const t = await p.textContent('.kdv-kapat');
  ok(/60\.000,00/.test(t) && /50\.000,00/.test(t) && /10\.000,00/.test(t), `%20: KDV dahil 60.000, hariç 50.000 (${t.replace(/\s+/g, ' ').slice(0, 160)})`);
  await p.screenshot({ path: '/tmp/kdv_kapat.png' });
  await p.click('[data-kapat-oran="10"]'); await p.waitForTimeout(200);
  ok(/110\.000,00/.test(await p.textContent('.kdv-kapat')), '%10: KDV dahil 110.000');
  // Hatalı / şahsi faturayı KDV hesabından çıkar
  const r2 = await api('/resmi/elle', { yon: 'satis', karsi_unvan: 'Şahsi Fatura', tarih: bugun, matrah: 5000, kdv_orani: 20 });
  await p.reload(); await p.waitForSelector('.kdv-serit');
  ok(/11\.000,00/.test(await p.textContent('.kdv-serit')), 'iki satış: ödenecek 11.000');
  await p.click(`[data-kdv-cikar="resmi:${r2.id}"]`); await p.waitForSelector('dialog[open] [name=neden]');
  await p.check('dialog[open] [name=neden][value="Şahsi fatura"]'); await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(1200);
  ok(/10\.000,00/.test(await p.textContent('.kdv-serit')), 'çıkarınca ödenecek 10.000');
  ok(/KDV'ye sayılmadı · Şahsi fatura/.test(await p.textContent('.kdv-sutun-satis')), 'hariç fatura altta soluk, nedeniyle');
  await p.screenshot({ path: '/tmp/kdv_haric.png', fullPage: true });
  await p.click(`[data-kdv-dahil="resmi:${r2.id}"]`); await p.waitForTimeout(1200);
  ok(/11\.000,00/.test(await p.textContent('.kdv-serit')), 'geri alınca yine 11.000');
  ok(!h.length, 'sayfa hatası yok ' + JSON.stringify(h));
  await b.close();
})();
