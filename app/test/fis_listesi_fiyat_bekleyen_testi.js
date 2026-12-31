// Satış fişleri listesinde "Fiyat bekleyen" (139): süzgeç, rozet, uyarı şeridi
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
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
  const u = (await y('POST', '/urunler', { ad: 'HP 106A Toner', birim: 'Adet', acilis_stok: 10, alis_fiyat: 500 })).j;
  const yeni = async (fiyat, tarih) => { const f = (await y('POST', '/fisler', { cari_id: c.id, tarih })).j;
    await y('PUT', `/fisler/${f.id}`, { satirlar: [{ tip: 'urun', urun_id: u.id, aciklama: u.ad, miktar: 1, birim: 'Adet', birim_fiyat: fiyat, kdv_orani: 20 }] }); return f; };
  const f0 = await yeni(0); const fEski = await yeni(0, '2026-10-05'); const fTam = await yeni(900); const fOn = await yeni(900);
  await y('POST', `/fisler/${fOn.id}/onayla`, {});
  const l = (await y('GET', '/fisler?durum=fiyat_bekleyen')).j;
  kontrol('API: fiyat bekleyen süzgeci (tarihten bağımsız)', l.length === 2 && l.every((x) => [f0.id, fEski.id].includes(x.id)), l.map((x) => x.id));
  kontrol('API: fiyatsız satır sayısı', l.every((x) => x.fiyatsiz === 1));
  await p.goto(ADRES + '/#/fisler'); await p.waitForSelector('#liste table');
  kontrol('uyarı şeridi: 2 fiş fiyat bekliyor', /2 satış fişinde fiyatı girilmemiş/.test(await p.textContent('#fb-serit')));
  kontrol('listede "Fiyat bekliyor" rozeti', /Fiyat bekliyor/.test(await p.textContent(`tr[data-git="fis/${f0.id}"]`)) && !/Fiyat bekliyor/.test(await p.textContent(`tr[data-git="fis/${fTam.id}"]`)));
  await p.screenshot({ path: '/tmp/fis_liste_fb.png' });
  await p.click('[data-fb-goster]'); await p.waitForTimeout(700);
  const satirlar = await p.$$eval('#liste tbody tr[data-git]', (l) => l.map((t) => t.dataset.git));
  kontrol('Göster: yalnız fiyat bekleyenler (eski tarihli dahil)', satirlar.length === 2 && satirlar.includes(`fis/${fEski.id}`), satirlar);
  kontrol('süzgeç kutusu "Fiyat bekleyen"', (await p.inputValue('#durum')) === 'fiyat_bekleyen');
  await p.click(`tr[data-git="fis/${f0.id}"]`); await p.waitForTimeout(900);
  await p.fill('tr[data-i="0"] [data-k=birim_fiyat]', '950'); await p.keyboard.press('Tab');
  await p.click('[data-a="onayla"]'); await p.waitForTimeout(1500);
  kontrol('fiyat girilip kapanınca listeden düşer', (await y('GET', '/fisler?durum=fiyat_bekleyen')).j.length === 1);
  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
