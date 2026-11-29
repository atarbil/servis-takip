// PC toplama konfigüratörü: istek ayrıştırma ve uyumluluk kuralları (sunucusuz)
const { topla, istekCoz, cpuOzellik, anakartOzellik, kasaOzellik } = require('../lib/pcToplama');
const rows = require('./veri/pc_katalog.json');
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };

// Ayrıştırma
const r1 = istekCoz('i7 16 GB RAM 512 GB SSD makine topla');
kontrol('i7 / 16 GB / 512 GB okunur', r1.aile === 'i7' && r1.ram === 16 && r1.ssd === 512, r1);
const r2 = istekCoz('60 bin TL bütçe 1440p oyun', 50);
kontrol('Bütçe ve çözünürlük okunur', r2.butceTl === 60000 && r2.cozunurluk === 2 && r2.oyun, r2);
const r3 = istekCoz('ryzen 7 7800x3d rtx 5070 32gb 1tb');
kontrol('Model, ekran kartı, 32 GB, 1 TB okunur', r3.model === '7800x3d' && r3.gpu === 'rtx 5070' && r3.ram === 32 && r3.ssd === 1000 && r3.oyun && !r3.tasarim, r3);
kontrol('14400f çözünürlük sanılmaz', istekCoz('i5 14400f 16gb').cozunurluk === 1);
kontrol('CPU: i5-14400F → LGA1700, grafik yok', (() => { const c = cpuOzellik('Intel Core i5-14400F LGA1700 İşlemci (Tray - Vga\'sız)'); return c.soket === 'LGA1700' && c.igpu === 0 && c.aile === 'i5'; })());
kontrol('CPU: Ryzen 5 7500F → AM5, grafik yok', (() => { const c = cpuOzellik('Amd Ryzen 5 7500F 3,7/5 GHz 32MB 65W AM5 İşlemci'); return c.soket === 'AM5' && c.igpu === 0; })());
kontrol('CPU: Ryzen 7 8700G → güçlü dahili grafik', cpuOzellik('Amd Ryzen 7 8700G 4.2/5.1GHz Radeon 780M AM5').igpu === 2);
kontrol('Anakart: B760M-R D4 → LGA1700 DDR4 mATX', (() => { const a = anakartOzellik('Asus PRIME B760M-R D4 B760 DDR4 M.2 HDMI PCI 4.0 1700p Anakart'); return a.soket === 'LGA1700' && a.ddr === 'DDR4' && a.boy === 'matx'; })());
kontrol('Anakart: B850-PLUS → AM5 DDR5 ATX', (() => { const a = anakartOzellik('Asus PRIME B850-PLUS WIFI AMD B850 DDR5 M.2 DP/HDMI PCI 5.0 AM5'); return a.soket === 'AM5' && a.ddr === 'DDR5' && a.boy === 'atx'; })());
kontrol('Kasa: PSU yok / 650W dahil', kasaOzellik('Asus A21 PLUS ATX Kasa (PSU yok)').psuYok && kasaOzellik('1ST Player ARIYA AY7 650W 80+ ATX').w === 650);

// Uyumluluk: her istek için kurulum kuralları
const uyumlu = (s) => {
  const p = (k) => s.parcalar.find((x) => x.kategori === k);
  const c = cpuOzellik(p('islemci').ad); const a = anakartOzellik(p('anakart').ad);
  const ram = p('ram'); const gpu = p('ekran_karti'); const kasa = kasaOzellik(p('kasa').ad); const guc = p('guc');
  const sorun = [];
  if (c.soket !== a.soket) sorun.push('soket');
  if (!new RegExp(a.ddr).test(ram.ad)) sorun.push('ram tipi');
  if (!c.igpu && !gpu) sorun.push('grafik yok');
  if (kasa.psuYok && !guc) sorun.push('güç kaynağı yok');
  if (a.boy === 'atx' && kasa.boy !== 'atx') sorun.push('kasa küçük');
  for (const x of s.parcalar) if (x.adet > Number(String(x.stok_metin).replace(/\D/g, ''))) sorun.push('stok ' + x.kategori);
  if (!p('ssd') || !p('kasa')) sorun.push('eksik');
  return sorun;
};
const ISTEK = ['i7 16 GB RAM 512 GB SSD makine topla', 'Ofis bilgisayarı, en uygun fiyat', 'Muhasebe için 2 monitörlü', '1080p oyun', '1440p üst seviye oyun', '4k oyun', 'Render iş istasyonu', 'ryzen 5 1080p oyun', 'intel 32gb ram 1tb ssd rtx 5060 ti', '90 bin TL bütçe ile oyun'];
for (const i of ISTEK) {
  for (const sec of [null, 'ucuz', 'guclu', 'baska']) {
    const s = topla(rows, i, { kur: 50.86, secenek: sec, onceki: { marka: 'intel' } });
    if (s.hata) { kontrol(`${i} [${sec || '-'}] kurulum var`, false, s.hata); continue; }
    const sorun = uyumlu(s);
    kontrol(`${i} [${sec || '-'}] uyumlu (${s.toplam_usd}$)`, !sorun.length, sorun);
  }
}
const s1 = topla(rows, 'i7 16 GB RAM 512 GB SSD makine topla', { kur: 50.86 });
kontrol('i7 isteği: i7, 16 GB, ~512 GB', /i7/i.test(s1.parcalar[0].ad) && s1.parcalar.filter((p) => p.kategori === 'ram').reduce((a, p) => a + Number(p.ad.match(/(\d+)GB/)[1]) * p.adet, 0) === 16 && /512/.test(s1.parcalar.find((p) => p.kategori === 'ssd').ad));
const s2 = topla(rows, '1440p oyun', { kur: 50.86 }); const s3 = topla(rows, '1440p oyun', { kur: 50.86, secenek: 'ucuz' }); const s4 = topla(rows, '1440p oyun', { kur: 50.86, secenek: 'guclu' });
kontrol('Daha ucuz < normal ≤ daha güçlü', s3.toplam_usd < s2.toplam_usd && s2.toplam_usd <= s4.toplam_usd, [s3.toplam_usd, s2.toplam_usd, s4.toplam_usd]);
const s5 = topla(rows, '90 bin TL bütçe ile oyun', { kur: 50.86 });
kontrol('Bütçe aşılmaz (90 bin TL KDV dahil)', s5.toplam_usd * 50.86 * 1.2 <= 90000, s5.toplam_usd * 50.86 * 1.2);
// Aynı ürün iki tedarikçide: ucuz olan
const ikili = [...rows, ...rows.filter((x) => x.kategori === 'islemci').map((x) => ({ ...x, kaynak: 'pcbayi', urun_no: 'p' + x.urun_no, fiyat: x.fiyat - 5 }))];
const s6 = topla(ikili, 'i7 16 GB RAM 512 GB SSD', { kur: 50.86 });
kontrol('Aynı işlemci iki tedarikçide: ucuz olan seçilir', s6.parcalar[0].kaynak === 'pcbayi' && s6.parcalar[0].digerKaynak === 'ivent', s6.parcalar[0]);
console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI');
process.exit(hata ? 1 : 0);
