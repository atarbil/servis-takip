// Devir düzelt / sil (143): Cari → Devir / düzeltme penceresinde girilmiş devirler; düzeltmede eskisi iptal, yenisi yazılır
const { execSync } = require('child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
const psql = (sql) => execSync(`psql -h /tmp -p 5544 -U postgres -d servis -qAtc "${sql}"`).toString().trim();
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const giris = async (c, ad, sifre) => {
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', ad); await p.fill('[name=sifre]', sifre); await p.click('#giris-form button');
    await p.waitForTimeout(1500); return p;
  };
  const p = await giris(await b.newContext({ viewport: { width: 1300, height: 900 } }), 'patron', '12345678');
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  const c = (await y('POST', '/cariler', { unvan: 'Deneme Kırtasiye', tip: 'musteri' })).j;
  await y('POST', `/cariler/${c.id}/devir`, { tutar: 15000, tarih: '2026-12-31', aciklama: 'Devir bakiyesi' });
  const bakiye = async () => Number((await y('GET', `/cariler/${c.id}`)).j.bakiye ?? (await y('GET', `/cariler/${c.id}`)).j.cari?.bakiye);
  kontrol('yanlış devir girildi (15.000)', (await bakiye()) === 15000, await bakiye());
  await p.goto(ADRES + `/#/cari/${c.id}`); await p.waitForTimeout(1200);
  await p.click('[data-a="devir"]'); await p.waitForSelector('dialog[open] .devir-satir');
  kontrol('pencerede girilmiş devir listeleniyor', /31\.12\.2026[\s\S]*\+15\.000,00/.test(await p.textContent('dialog[open] .devir-liste')));
  await p.click('dialog[open] [data-dv-duz]'); await p.waitForTimeout(200);
  kontrol('Düzelt: tutar kutusunda eski değer', /15\.?000/.test(await p.inputValue('dialog[open] [name=tutar]')));
  await p.screenshot({ path: '/tmp/devir_duzelt.png' });
  await p.fill('dialog[open] [name=tutar]', '1.500'); await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(1200);
  kontrol('düzeltildi: bakiye 1.500', (await bakiye()) === 1500, await bakiye());
  kontrol('tek aktif devir kaldı, eskisi iptal (iz duruyor)', psql(`SELECT count(*) FILTER (WHERE NOT iptal) || '/' || count(*) FILTER (WHERE iptal) FROM cari_hareketler WHERE cari_id = ${c.id} AND belge_tip = 'devir'`) === '1/1');
  kontrol('tarih korundu', psql(`SELECT tarih FROM cari_hareketler WHERE cari_id = ${c.id} AND belge_tip = 'devir' AND NOT iptal`) === '2026-12-31');
  // Sil
  await y('POST', `/cariler/${c.id}/devir`, { tutar: -300, tarih: '2026-12-31', aciklama: 'Yanlışlıkla' });
  await p.reload(); await p.waitForTimeout(1200);
  await p.click('[data-a="devir"]'); await p.waitForSelector('dialog[open] .devir-satir');
  kontrol('iki devir listede (eksi kırmızı)', (await p.$$('dialog[open] .devir-satir')).length === 2 && await p.isVisible('dialog[open] .devir-satir b.negatif'));
  await p.click('dialog[open] .devir-satir:nth-child(3) [data-dv-sil]'); await p.click('dialog[open]:last-of-type button[type=submit]'); await p.waitForTimeout(900);
  kontrol('silinince listeden düştü', (await p.$$('dialog[open] .devir-satir')).length === 1);
  await p.click('dialog[open] .kapat'); await p.waitForTimeout(800);
  kontrol('silinen devir bakiyeden çıktı', (await bakiye()) === 1500);
  // Ekstrede "düzelt" bağlantısı
  await p.click('[data-s="ekstre"], [data-sekme="ekstre"]').catch(() => {});
  await p.waitForTimeout(800);
  const dz = await p.$('[data-devir-duz]');
  if (dz) { await dz.click(); await p.waitForSelector('dialog[open] .devir-liste'); kontrol('ekstredeki "düzelt" pencereyi açar', true); await p.click('dialog[open] .kapat'); }
  else kontrol('ekstredeki "düzelt" bağlantısı', false);
  // Yetki ve güvenlik
  const ekip = (await y('GET', '/ekipler')).j[0];
  await y('POST', '/kullanicilar', { ad_soyad: 'Mehmet Usta', kullanici_adi: 'mehmet', sifre: 'usta1234', rol: 'teknisyen', ekip_id: ekip.id });
  const t = await giris(await b.newContext(), 'mehmet', 'usta1234');
  const hid = psql(`SELECT id FROM cari_hareketler WHERE cari_id = ${c.id} AND belge_tip = 'devir' AND NOT iptal`);
  kontrol('teknisyen devir düzeltemez', (await t.evaluate(async ([c, h]) => (await fetch(`/api/cariler/${c}/devir/${h}`, { method: 'DELETE', headers: { 'x-istek': '1' } })).status, [c.id, hid])) === 403);
  const fis = psql(`SELECT id FROM cari_hareketler WHERE cari_id = ${c.id} LIMIT 1`);
  const c2 = (await y('POST', '/cariler', { unvan: 'Başka Cari', tip: 'musteri' })).j;
  kontrol('başka carinin devri bu adresten silinemez', (await y('DELETE', `/cariler/${c2.id}/devir/${hid}`)).s === 404);
  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
