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
  { id: 20, ad: 'Callıgraph CRG-069 Chıpli Sarı Muadil Toner', marka: 'Calligraph', kod: 'T-069S' },
  { id: 21, ad: 'Callıgraph CRG-069 Chıpli Mavi Muadil Toner', marka: 'Calligraph', kod: 'T-069M' },
  { id: 22, ad: 'Callıgraph CRG-069 Chıpli Kırmızı Muadil Toner', marka: 'Calligraph', kod: 'T-069K' },
  { id: 23, ad: 'Callıgraph CRG-069 Chıpli Siyah Muadil Toner', marka: 'Calligraph', kod: 'T-069B' },
  { id: 24, ad: 'Premium Mavi TK5370 Kırmızı Muadil Toner', marka: 'Premium Mavi', kod: 'PM-5370K' },
  { id: 25, ad: 'Premium Mavi MLT-101 Muadil Toner', marka: 'Premium Mavi', kod: 'PM-101' },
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
  // Renk sürümleri (CRG-069): her renk kendi kartına; yanlış eski hafıza (Kırmızı → Sarı) yok sayılır
  for (const [ad, kod, bek] of [['CALLIGRAPH CRG-069 CHIPLİ KIRMIZI MUADİL TONER', 'CAN.CRG069MG', 22], ['CALLIGRAPH CRG-069 CHIPLİ MAVİ MUADİL TONER', 'CAN.CRG069CY', 21],
    ['CALLIGRAPH CRG-069 CHIPLİ SARI MUADİL TONER', 'CAN.CRG069YL', 20], ['CALLIGRAPH CRG-069 CHIPLİ SİYAH MUADİL TONER', 'CAN.CRG069BK', 23]]) {
    x = bak(ad, null, new Map([[`kod:${kod.replace(/[^A-Z0-9]/g, '')}`, 20]]), { satici_kodu: kod });
    ok(x.id === bek, `${ad.split(' ')[3]} → doğru renk kartı (${x.id}, ${x.r.oneri?.neden})`);
    ok(!x.r.adaylar.some((a) => a.urun_id === 24 || a.urun_id === 25), `${ad.split(' ')[3]}: başka marka (Premium Mavi) önerilmiyor`);
  }
  x = bak('Lenovo ThinkPad Adaptör'); ok(true, `yakın iki aday: ${x.id ?? 'seçim size'}`);
})();
