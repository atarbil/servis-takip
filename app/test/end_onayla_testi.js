// Belgelerde End tuşu = Kaydet (satış fişi, teklif / proforma, alış)
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ok = (k, m) => { if (!k) { console.error('HATA:', m); process.exitCode = 1; } else console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const h = [];
  const p = await b.newPage({ viewport: { width: 1300, height: 850 } }); p.on('pageerror', (e) => h.push(e.message));
  await p.goto('http://127.0.0.1:3100/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1500);
  const api = (yol, govde, m = 'POST') => p.evaluate(async ([yol, govde, m]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: m === 'GET' ? undefined : JSON.stringify(govde || {}) }); return r.json(); }, [yol, govde, m]);
  const c = await api('/cariler', { unvan: 'End Müşteri', tip: 'musteri' });
  const u = await api('/urunler', { ad: 'End Ürün' });
  const f = await api('/fisler', { cari_id: c.id });
  await api('/fisler/' + f.id, { satirlar: [{ tip: 'urun', urun_id: u.id, aciklama: 'End Ürün', miktar: 1, birim: 'Adet', birim_fiyat: 100, kdv_orani: 20 }] }, 'PUT');
  await p.goto(`http://127.0.0.1:3100/#/fis/${f.id}`); await p.waitForTimeout(1500);
  await p.click('tr[data-i="0"] [data-k=miktar]'); await p.keyboard.press('Control+A'); await p.keyboard.type('7');
  await p.keyboard.press('End'); await p.waitForTimeout(2000);
  const g = await api('/fisler/' + f.id, null, 'GET');
  ok(g.durum === 'onaylandi' && Number(g.satirlar[0].miktar) === 7, `satış fişi: End değişikliği kaydedip onayladı (${g.durum})`);
  ok(/#\/cari\//.test(p.url()), 'onaydan sonra cari ekstresine gidildi');
  // Alış: hiçbir kutu seçili değilken End
  const td = await api('/cariler', { unvan: 'End Tedarik', tip: 'tedarikci' });
  const a = await api('/alislar', { cari_id: td.id, belge_no: 'END-1', satirlar: [{ urun_id: u.id, miktar: 2, birim_fiyat: 50, kdv_orani: 20 }] });
  await p.goto(`http://127.0.0.1:3100/#/alis/${a.id}`); await p.waitForTimeout(1500);
  await p.evaluate(() => document.activeElement?.blur()); await p.keyboard.press('End'); await p.waitForTimeout(1500);
  ok((await api('/alislar/' + a.id, null, 'GET')).durum === 'onaylandi', 'alış faturası: End onayladı');
  // Teklif: End bir şey yapmaz (onay yok)
  const t = await api('/teklifler', { cari_id: c.id, tur: 'proforma', satirlar: [{ tip: 'urun', urun_id: u.id, aciklama: 'End Ürün', miktar: 1, birim: 'Adet', birim_fiyat: 100, kdv_orani: 20 }] });
  await p.goto(`http://127.0.0.1:3100/#/teklif/${t.id}`); await p.waitForTimeout(1500);
  ok(!/End onayla/.test(await p.textContent('body')), 'proformada "End onayla" ipucu yok');
  ok(!h.length, 'sayfa hatası yok ' + JSON.stringify(h));
  await b.close();
})();
