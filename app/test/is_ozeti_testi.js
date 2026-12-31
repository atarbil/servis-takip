// İş özeti (141): iş detayında kim oluşturdu / kime atandı / kim gitti / ne kullanıldı / kim teslim aldı / fiş;
// iş malzemesi yoksa satış fişindeki kalemler Malzemeler'de görünür
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const giris = async (c, ad, sifre) => {
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', ad); await p.fill('[name=sifre]', sifre); await p.click('#giris-form button');
    await p.waitForTimeout(1500); return p;
  };
  const api = (p) => (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  const p = await giris(await b.newContext({ viewport: { width: 1440, height: 1000 } }), 'patron', '12345678');
  const y = api(p);
  const ekip = (await y('GET', '/ekipler')).j[0];
  await y('POST', '/kullanicilar', { ad_soyad: 'Murat Atar', kullanici_adi: 'murat', sifre: 'murat1234', rol: 'teknisyen', ekip_id: ekip.id });
  const c = (await y('POST', '/cariler', { unvan: 'Nurettin Canikli Lisesi', tip: 'musteri' })).j;
  const u = (await y('POST', '/urunler', { ad: 'Zil Butonu', birim: 'Adet', acilis_stok: 10, alis_fiyat: 100 })).j;
  const is1 = (await y('POST', '/isler', { baslik: 'Zil sıkıntısı çözülecek', cari_id: c.id })).j;
  const bas = new Date(Date.now() - 3 * 3600e3).toISOString();
  console.log('  planla', (await y('POST', `/isler/${is1.id}/planla`, { ekip_id: ekip.id, baslangic: bas })).s);
  const t = await giris(await b.newContext(), 'murat', 'murat1234'); const ty = api(t);
  console.log('  başlat', (await ty('POST', `/isler/${is1.id}/baslat`, {})).s);
  console.log('  tamamla', JSON.stringify((await ty('POST', `/isler/${is1.id}/tamamla`, { teslim_alan_ad: 'Cihan Deniz', teslim_alan_tel: '0532 000 11 22' })).j).slice(0, 120));
  let d = (await y('GET', `/isler/${is1.id}`)).j;
  const fisId = (d.fisler || []).find((f) => f.durum === 'taslak')?.id || (await y('POST', `/isler/${is1.id}/fis`, {})).j.id;
  await y('PUT', `/fisler/${fisId}`, { satirlar: [
    { tip: 'urun', urun_id: u.id, aciklama: u.ad, miktar: 2, birim: 'Adet', birim_fiyat: 750, kdv_orani: 20 },
    { tip: 'iscilik', aciklama: 'Zil sesi montaj işçiliği', miktar: 1, birim: 'Saat', birim_fiyat: 500, kdv_orani: 20 }] });
  console.log('  onay', (await y('POST', `/fisler/${fisId}/onayla`, {})).s);
  d = (await y('GET', `/isler/${is1.id}`)).j;
  kontrol('iş fişi kesildi durumunda, iş malzemesi yok', d.durum === 'fis_kesildi' && d.malzemeler.length === 0, [d.durum, d.malzemeler.length]);
  kontrol('API: fişteki kalemler (fiyatlı)', d.fis_satirlari.length === 2 && Number(d.fis_satirlari[0].tutar) === 1500, d.fis_satirlari);
  const td = (await ty('GET', `/isler/${is1.id}`)).j;
  kontrol('teknisyene fişteki kalemler fiyatsız gider', td.fis_satirlari?.length === 2 && td.fis_satirlari[0].tutar === undefined && td.fis_satirlari[0].birim_fiyat === undefined);
  await p.goto(ADRES + `/#/is/${is1.id}`); await p.waitForSelector('.is-ozet');
  const m = await p.textContent('.kart:has(h3:text("Malzemeler"))');
  kontrol('Malzemeler: "Henüz malzeme eklenmedi" yerine fişteki kalemler', !/Henüz malzeme/.test(m) && /Satış fişinde kullanılanlar/.test(m) && /Zil Butonu/.test(m) && /montaj işçiliği/.test(m) && /1\.500,00/.test(m), m);
  const o = await p.textContent('.is-ozet');
  kontrol('özet: oluşturan', /Oluşturan\s*Patron/.test(o), o);
  kontrol('özet: atanan ekip', new RegExp(`Atanan\\s*${ekip.ad}`).test(o));
  kontrol('özet: sahaya giden teknisyen', /Sahaya giden\s*Murat Atar/.test(o));
  kontrol('özet: işi bitiren + süre', /İşi bitiren\s*Murat Atar/.test(o) && /süre/.test(o));
  kontrol('özet: kullanılan 2 kalem', /Kullanılan\s*2 kalem/.test(o) && /Zil Butonu/.test(o));
  kontrol('özet: teslim alan', /Teslim alan\s*Cihan Deniz/.test(o) && /0532 000 11 22/.test(o));
  kontrol('özet: satış fişi ve kesen', /Satış fişi\s*SF-/.test(o) && /Onaylandı/.test(o) && /Patron/.test(o.split('Satış fişi')[1]));
  await p.screenshot({ path: '/tmp/is_ozeti.png', fullPage: true });
  // Havuzdaki yeni iş: adımlar boş görünür
  const is2 = (await y('POST', '/isler', { baslik: 'Yeni iş', cari_id: c.id })).j;
  await p.goto(ADRES + `/#/is/${is2.id}`); await p.waitForSelector('.is-ozet');
  kontrol('havuzdaki işte bekleyen adımlar soluk', (await p.$$('.is-ozet li.bekliyor')).length >= 5 && /Havuzda, henüz atanmadı/.test(await p.textContent('.is-ozet')));
  kontrol('malzeme ve fiş yoksa eski boş mesaj', /Henüz malzeme eklenmedi/.test(await p.textContent('.kart:has(h3:text("Malzemeler"))')));
  const mp = await giris(await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }), 'patron', '12345678');
  await mp.goto(ADRES + `/#/is/${is1.id}`); await mp.waitForTimeout(1500);
  kontrol('telefonda da fişteki kalemler', /Satış fişinde kullanılanlar/.test(await mp.textContent('body')) && /Zil Butonu/.test(await mp.textContent('.mk-fis-kalem')));
  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
