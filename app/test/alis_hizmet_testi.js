// Alış faturasında hizmet / masraf (kargo) satırı + telefonda satır kaydırma
const { ornekXml } = require('./efatura_ornek');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ok = (k, m) => { if (!k) { console.error('HATA:', m); process.exitCode = 1; } else console.log('✓', m); };
(async () => {
  const b = await chromium.launch(); const h = [];
  const p = await b.newPage({ viewport: { width: 1300, height: 850 } }); p.on('pageerror', (e) => h.push(e.message));
  await p.goto('http://127.0.0.1:3100/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1500);
  const api = (yol, govde, m = 'POST') => p.evaluate(async ([yol, govde, m]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: m === 'GET' ? undefined : JSON.stringify(govde || {}) }); return r.json(); }, [yol, govde, m]);
  const ted = await api('/cariler', { unvan: 'Kargo Test Tedarik ' + Date.now(), tip: 'tedarikci' });
  const u1 = await api('/urunler', { ad: 'Hizmet Test Kamera ' + Date.now() });
  const u2 = await api('/urunler', { ad: 'Hizmet Test Kablo ' + Date.now() });
  const a = await api('/alislar', { cari_id: ted.id, belge_no: 'HZ-1', satirlar: [
    { urun_id: u1.id, miktar: 10, birim_fiyat: 100, kdv_orani: 20 },
    { urun_id: u2.id, miktar: 10, birim_fiyat: 300, kdv_orani: 20 },
    { tip: 'hizmet', aciklama: 'Kargo', miktar: 1, birim_fiyat: 200, kdv_orani: 20, maliyete_dagit: true }] });
  ok(a.id, 'hizmet satırlı alış kaydedildi');
  const g = await api('/alislar/' + a.id, null, 'GET');
  ok(g.satirlar.length === 3 && g.satirlar.some((s) => s.tip === 'hizmet' && s.ad === 'Kargo'), 'hizmet satırı "Kargo" adıyla dönüyor');
  const bos = await api('/alislar', { cari_id: ted.id, belge_no: 'HZ-0', satirlar: [{ tip: 'hizmet', aciklama: '', miktar: 1, birim_fiyat: 10 }] });
  ok(/açıklama/.test(bos.hata || ''), 'açıklamasız hizmet reddedildi');
  const o = await api(`/alislar/${a.id}/onayla`);
  ok(o.durum === 'onaylandi', 'onaylandı');
  const c = await api('/cariler/' + ted.id, null, 'GET');
  const bakiye = Math.abs(Number(c.bakiye ?? c.cari?.bakiye));
  ok(Math.abs(bakiye - 5040) < 0.01, `cari bakiyesi kargo dahil 5040 (${bakiye})`);
  const k1 = await api('/urunler/' + u1.id, null, 'GET'); const k2 = await api('/urunler/' + u2.id, null, 'GET');
  ok(Number(k1.stok_miktari) === 10 && Number(k2.stok_miktari) === 10, 'yalnız ürünler stoğa girdi');
  ok(Math.abs(Number(k1.ort_maliyet) - 105) < 0.01 && Math.abs(Number(k2.ort_maliyet) - 315) < 0.01, `kargo maliyetlere dağıtıldı (${k1.ort_maliyet} / ${k2.ort_maliyet})`);
  // Ekran: hizmet satırı görünür, + Hizmet düğmesi
  await p.goto(`http://127.0.0.1:3100/#/alis/${a.id}`); await p.waitForTimeout(1200);
  ok(await p.$('tr.hizmet-satir'), 'onaylı faturada hizmet satırı görünüyor');
  await p.goto('http://127.0.0.1:3100/#/alis/yeni'); await p.waitForTimeout(1200);
  ok(await p.$('[data-hizmet-ekle]'), '＋ Hizmet / masraf düğmesi var');
  await p.click('[data-hizmet-ekle]'); await p.waitForTimeout(300);
  ok(await p.$('tr.hizmet-satir [data-k=aciklama]'), 'yeni hizmet satırı açıldı');
  // İptal geri alır
  const ip = await api(`/alislar/${a.id}/iptal`);
  const k1b = await api('/urunler/' + u1.id, null, 'GET');
  ok(Number(k1b.stok_miktari) === 0, `iptal stoğu geri aldı (${ip.durum || ip.hata})`);
  // Telefon: satırı sola kaydır
  const m = await b.newPage({ viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true }); m.on('pageerror', (e) => h.push(e.message));
  await m.context().addCookies(await p.context().cookies());
  const a2 = await api('/alislar', { cari_id: ted.id, belge_no: 'HZ-2', satirlar: [{ urun_id: u1.id, miktar: 1, birim_fiyat: 5 }, { urun_id: u2.id, miktar: 2, birim_fiyat: 6 }] });
  if (!a2.id) console.log('a2', a2);
  await m.goto(`http://127.0.0.1:3100/#/alis/${a2.id}`); await m.waitForTimeout(1500);
  const kutu = await m.$('tr[data-i="0"]'); const bb = kutu && await kutu.boundingBox();
  if (bb) {
    const y = bb.y + 10, x0 = bb.x + bb.width - 20;
    await m.evaluate(([x0, y]) => {
      const el = document.elementFromPoint(x0, y); const t = (x) => [new Touch({ identifier: 1, target: el, clientX: x, clientY: y })];
      el.dispatchEvent(new TouchEvent('touchstart', { bubbles: true, cancelable: true, touches: t(x0), changedTouches: t(x0) }));
      for (let i = 1; i <= 10; i++) el.dispatchEvent(new TouchEvent('touchmove', { bubbles: true, cancelable: true, touches: t(x0 - i * 20), changedTouches: t(x0 - i * 20) }));
      el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, cancelable: true, touches: [], changedTouches: t(x0 - 200) }));
    }, [x0, y]);
    await m.waitForTimeout(400);
  }
  ok(await m.$('.kd-panel .kd-sil'), 'telefonda kaydırınca Düzenle / Sil çıktı');
  await m.screenshot({ path: '/tmp/kaydir.png' });
  if (await m.$('.kd-panel .kd-sil')) { await m.click('.kd-panel .kd-sil'); await m.waitForTimeout(400); ok((await m.$$('tr[data-i]')).length === 1, 'satır silindi'); }
  // e-Fatura aktarımı: kargo kalemi kendiliğinden "Hizmet / masraf (stoksuz)"
  await api('/ayarlar', { firma_vergi_no: '9876543210' }, 'PUT');
  const xml = ornekXml({ no: 'KRG2026000000001', ettn: '77777777-0000-0000-0000-000000000001', vkn: '4444444444', unvan: 'Kargolu Dağıtım Ltd.',
    satirlar: [{ ad: 'Switch 8 Port', satici: 'SW-8', miktar: 2, birim: 'C62', fiyat: 500, isk: 0, kdv: 20 },
      { ad: 'Kargo Bedeli', satici: 'KRG', miktar: 1, birim: 'C62', fiyat: 150, isk: 0, kdv: 20 }] });
  await p.goto('http://127.0.0.1:3100/#/resmi-yukle'); await p.waitForSelector('#ef-gizli', { state: 'attached' });
  await p.setInputFiles('#ef-gizli', [{ name: 'k.xml', mimeType: 'application/xml', buffer: Buffer.from(xml) }]);
  await p.waitForSelector('.ef-tablo'); await p.waitForTimeout(300);
  ok(await p.$('[data-satir="1"] .ef-kart.masraf'), 'e-Fatura: kargo kalemi stoksuz masraf olarak geldi');
  ok(!(await p.$('[data-satir="0"] .ef-kart.masraf')), 'e-Fatura: ürün kalemi masraf değil');
  await p.screenshot({ path: '/tmp/ef_masraf.png', fullPage: true });
  await p.click('[data-olustur]'); await p.waitForTimeout(1200);
  const ea = (await api('/alislar?q=KRG2026000000001', null, 'GET'))[0];
  const eg = ea && await api('/alislar/' + ea.id, null, 'GET');
  ok(eg && eg.satirlar.some((s) => s.tip === 'hizmet' && s.ad === 'Kargo Bedeli' && !s.urun_id) && eg.satirlar.filter((s) => s.urun_id).length === 1, 'e-Fatura: alışa hizmet satırı yazıldı, kargo için kart açılmadı');
  ok(!h.length, 'sayfa hatası yok ' + JSON.stringify(h));
  await b.close();
})();
