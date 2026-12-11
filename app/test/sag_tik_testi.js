// Belge satırında sağ tık → stok kartını düzenle / aç
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ok = (k, m) => { if (!k) { console.error('HATA:', m); process.exitCode = 1; } else console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const h = [];
  const p = await b.newPage({ viewport: { width: 1300, height: 850 } }); p.on('pageerror', (e) => h.push(e.message));
  await p.goto('http://127.0.0.1:3100/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1500);
  const api = (yol, govde, m = 'POST') => p.evaluate(async ([yol, govde, m]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: m === 'GET' ? undefined : JSON.stringify(govde || {}) }); return r.json(); }, [yol, govde, m]);
  const c = await api('/cariler', { unvan: 'Sağ Tık Tedarik', tip: 'tedarikci' });
  const u = await api('/urunler', { ad: 'Sağ Tık Kamera' });
  const a = await api('/alislar', { cari_id: c.id, belge_no: 'ST-1', satirlar: [{ urun_id: u.id, miktar: 3, birim_fiyat: 100, kdv_orani: 20 }] });
  // Taslak (düzenlenebilir) satır
  await p.goto(`http://127.0.0.1:3100/#/alis/${a.id}`); await p.waitForTimeout(1500);
  await p.click(`tr[data-urun="${u.id}"] td.no`, { button: 'right' }); await p.waitForTimeout(300);
  ok(await p.$('.sag-menu'), 'taslak alışta sağ tık menüsü açıldı');
  await p.screenshot({ path: '/tmp/sag_tik.png' });
  await p.click('.sag-menu [data-m=duzenle]'); await p.waitForSelector('dialog[open] [name=ad]');
  ok((await p.inputValue('dialog[open] [name=ad]')) === 'Sağ Tık Kamera', 'stok kartı düzenleme penceresi doğru ürünle açıldı');
  await p.fill('dialog[open] [name=marka]', 'Hikvision'); await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(800);
  ok((await api('/urunler/' + u.id, null, 'GET')).marka === 'Hikvision', 'kart kaydedildi');
  // Onaylı (salt okunur) satır + "aç"
  await api(`/alislar/${a.id}/onayla`);
  await p.reload(); await p.waitForTimeout(1500);
  await p.click(`tr[data-urun="${u.id}"] td.no`, { button: 'right' }); await p.waitForTimeout(300);
  await p.click('.sag-menu [data-m=ac]'); await p.waitForTimeout(1200);
  ok(p.url().endsWith(`#/urun/${u.id}`), 'onaylı faturada "Stok kartını aç" ürün sayfasına gitti');
  await p.keyboard.press('Escape');
  // Satış fişi: sağ tıkla maliyet girilince kâr sayfa yenilenmeden güncellenir
  const m = await api('/cariler', { unvan: 'Sağ Tık Müşteri', tip: 'musteri' });
  const u2 = await api('/urunler', { ad: 'Sağ Tık Switch' });
  const f = await api('/fisler', { cari_id: m.id });
  await api('/fisler/' + f.id, { satirlar: [{ tip: 'urun', urun_id: u2.id, aciklama: 'Sağ Tık Switch', miktar: 2, birim: 'Adet', birim_fiyat: 500, kdv_orani: 20 }] }, 'PUT');
  await p.goto(`http://127.0.0.1:3100/#/fis/${f.id}`); await p.waitForTimeout(1500);
  const once = await p.textContent('.fatura-kar').catch(() => '');
  await p.click(`tr[data-urun="${u2.id}"] td.no`, { button: 'right' }); await p.waitForTimeout(300);
  await p.click('.sag-menu [data-m=duzenle]'); await p.waitForSelector('dialog[open] [name=alis_fiyat]');
  await p.selectOption('dialog[open] [name=alis_doviz]', 'TRY').catch(() => {});
  await p.fill('dialog[open] [name=alis_fiyat]', '300'); await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(1200);
  const sonra = await p.textContent('.fatura-kar').catch(() => '');
  ok(/Maliyet 600,00/.test(sonra) && /400,00/.test(sonra), `kâr anında güncellendi (önce: ${once.trim()} → sonra: ${sonra.trim()})`);
  ok(p.url().endsWith(`#/fis/${f.id}`), 'fiş sayfasında kalındı');
  ok(!h.length, 'sayfa hatası yok ' + JSON.stringify(h));
  await b.close();
})();
