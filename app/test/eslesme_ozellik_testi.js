// Alış eşleştirme: aynı markanın farklı kapasite / nesil sürümleri karıştırılmamalı
const { eslestirici } = require('../lib/efaturaEslestir.js');
const ok = (k, m) => { if (!k) { console.error('HATA:', m); process.exitCode = 1; } else console.log('✓', m); };
const kartlar = [
  { id: 1, ad: 'Kingston 8GB DDR4 3200MHz Notebook Ram', marka: 'Kingston', kod: 'RAM-8' },
  { id: 2, ad: 'Kingston 16GB DDR4 3200MHz Notebook Ram', marka: 'Kingston', kod: 'RAM-16' },
  { id: 3, ad: 'Kingston 16GB DDR5 4800MHz Notebook Ram', marka: 'Kingston', kod: 'RAM-16D5' },
  { id: 4, ad: 'Hikvision 2MP Dome Kamera', marka: 'Hikvision', kod: 'K2' },
  { id: 5, ad: 'Hikvision 4MP Dome Kamera', marka: 'Hikvision', kod: 'K4' },
  { id: 6, ad: 'Samsung 870 EVO 500GB SSD', marka: 'Samsung', kod: 'S5' },
  { id: 7, ad: 'Samsung 870 EVO 1TB SSD', marka: 'Samsung', kod: 'S1' },
  { id: 8, ad: 'Lenovo ThinkPad Adaptör', marka: 'Lenovo', kod: 'AD' },
  { id: 9, ad: 'Lenovo ThinkPad Adaptör 2', marka: 'Lenovo', kod: 'AD2' },
];
const satirlar = [];
const db = { query: async (sql) => (/FROM urunler/.test(sql) ? { rows: kartlar.map((k) => ({ ...k, aktif: true, barkodlar: '', stok_miktari: 0, ort_maliyet: 0 })) } : { rows: [] }) };
(async () => {
  const { urunleriYukle, eslestir } = eslestirici(db);
  const st = await urunleriYukle();
  const sat = (ad, ek = {}) => ({ ad, marka: '', model: '', ek_kodlar: [], ...ek });
  const bak = (ad, beklenen, hafiza = new Map(), ek) => { const r = eslestir(sat(ad, ek), st, hafiza); return { r, id: r.oneri?.urun_id ?? null }; };
  let x = bak('KINGSTON 16 GB DDR4 3200 MHZ SODIMM RAM'); ok(x.id === 2, `16GB DDR4 → 16GB DDR4 kartı (${x.id})`);
  ok(x.r.adaylar.every((a) => a.urun_id !== 1 || a.celiski), '8GB kartı adaylarda "⚠ 8 GB ≠ 16 GB" işaretli');
  x = bak('Kingston 8 GB DDR4 Ram'); ok(x.id === 1, `8GB → 8GB kartı (${x.id})`);
  x = bak('Kingston 16GB DDR5 Ram'); ok(x.id === 3, `16GB DDR5 → DDR5 kartı (${x.id})`);
  x = bak('Kingston 32GB DDR4 3200MHz Ram'); ok(x.id === null, `32GB için kart yok → öneri yok (${x.id})`);
  x = bak('HIKVISION 4 MP DOME KAMERA'); ok(x.id === 5, `4MP kamera (${x.id})`);
  x = bak('Samsung 870 EVO 1000GB SSD'); ok(x.id === 7, `1000GB = 1TB (${x.id})`);
  // Eski yanlış hafıza (16GB faturası 8GB kartına bağlanmış) artık kullanılmaz
  x = bak('Kingston 16GB DDR4 3200MHz', null, new Map([['kod:KNG16', 1]]), { satici_kodu: 'KNG16' }); ok(x.id === 2, `çelişen eski hafıza yok sayıldı (${x.id})`);
  x = bak('Kingston 8GB DDR4 3200MHz', null, new Map([['kod:KNG8', 1]]), { satici_kodu: 'KNG8' }); ok(x.id === 1 && x.r.oneri.neden === 'hafiza', 'tutarlı hafıza kullanılıyor');
  x = bak('Lenovo ThinkPad Adaptör'); ok(true, `yakın iki aday: ${x.id ?? 'seçim size'}`);
})();
