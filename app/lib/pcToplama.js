'use strict';
// PC toplama: serbest yazılan istekten ("i7 16 GB RAM 512 GB SSD", "1080p oyun", "30 bin TL bütçe") tedarikçi
// kataloğundaki stoktaki parçalardan uyumlu konfigürasyon kurar. Kurallı çalışır; dışarıya bağlı değildir.
// Uyum: işlemci soketi ↔ anakart, anakart ↔ RAM tipi (DDR4/DDR5), kasa boyu ↔ anakart, güç ↔ işlemci + ekran kartı.
// Tercih: aynı ürün birden fazla tedarikçide varsa ucuz olan; istek karşılanırken toplam en düşük olan kurulum.

const kucuk = (s) => String(s || '').toLocaleLowerCase('tr-TR');

// ---------- Ürün adından özellik çıkarma ----------
// Bilinen işlemcilerin yaklaşık performans puanı (oyun + genel kullanım karışımı, 0-100)
const CPU_PUAN = {
  'i3-12100': 30, 'i3-13100': 32, 'i3-14100': 33, 'i5-12400': 45, 'i5-13400': 50, 'i5-14400': 52, 'i5-12600k': 58, 'i5-13600k': 66, 'i5-14600k': 68,
  'i7-12700': 62, 'i7-12700k': 66, 'i7-13700': 72, 'i7-13700k': 75, 'i7-14700': 78, 'i7-14700k': 80, 'i9-13900k': 84, 'i9-14900k': 86,
  'ultra5-225': 54, 'ultra5-245k': 66, 'ultra7-265k': 78, 'ultra9-285k': 86,
  'r5-5500': 34, 'r5-5600': 42, 'r5-5600x': 44, 'r7-5700': 46, 'r7-5700x': 50, 'r7-5800x3d': 58, 'r5-7500': 52, 'r5-7600': 54, 'r5-7600x': 56,
  'r5-7500x3d': 62, 'r5-8600g': 50, 'r7-8700g': 58, 'r7-7700x': 64, 'r7-7800x3d': 76, 'r5-9600': 60, 'r5-9600x': 61, 'r7-9700x': 68,
  'r7-9800x3d': 86, 'r9-7900x': 72, 'r9-9900x3d': 86, 'r9-9950x3d': 92,
};
const AILE_PUAN = { i3: 30, i5: 50, i7: 70, i9: 85, ultra5: 55, ultra7: 75, ultra9: 85, r3: 30, r5: 45, r7: 62, r9: 80 };

function cpuOzellik(ad) {
  const a = kucuk(ad);
  let m;
  if ((m = a.match(/core\s+ultra\s*([579])[\s-]*(\d{3})([a-z]*)/))) {
    const aile = `ultra${m[1]}`; const ek = m[3].replace(/[^fk]/g, ''); const anahtar = `${aile}-${m[2]}${ek.replace('f', '')}`;
    return { marka: 'intel', aile, model: `Ultra ${m[1]} ${m[2]}${m[3].toUpperCase()}`, soket: 'LGA1851', igpu: !ek.includes('f') ? 1 : 0,
      tdp: ek.includes('k') ? 125 : 65, guc: ek.includes('k') ? 220 : 120, puan: CPU_PUAN[anahtar] ?? AILE_PUAN[aile] };
  }
  if ((m = a.match(/\b(i[3579])[\s-]*(1[0-4])(\d{3})([a-z]*)/))) {
    const aile = m[1]; const ek = m[4]; const anahtar = `${aile}-${m[2]}${m[3]}${ek.includes('k') ? 'k' : ''}`;
    return { marka: 'intel', aile, model: `${aile}-${m[2]}${m[3]}${ek.toUpperCase()}`, soket: Number(m[2]) >= 12 ? 'LGA1700' : 'LGA1200', nesil: Number(m[2]),
      igpu: ek.includes('f') ? 0 : 1, tdp: ek.includes('k') ? 125 : 65, guc: ek.includes('k') ? 250 : { i3: 90, i5: 130, i7: 180, i9: 220 }[aile],
      puan: CPU_PUAN[anahtar] ?? AILE_PUAN[aile] };
  }
  if ((m = a.match(/ryzen\s*([3579])\s*(\d)(\d{3})([a-z0-9]*)/))) {
    const aile = `r${m[1]}`; const seri = Number(m[2]); const ek = m[4];
    const anahtar = `${aile}-${m[2]}${m[3]}${ek.replace(/f$/, '')}`;
    const g = ek.includes('g'); const am5 = seri >= 7;
    const w = a.match(/(\d{2,3})\s*w\b/);
    const tdp = w ? Number(w[1]) : /x3d/.test(ek) ? 120 : /x/.test(ek) ? 105 : 65;
    return { marka: 'amd', aile, model: `Ryzen ${m[1]} ${m[2]}${m[3]}${ek.toUpperCase()}`, soket: am5 ? 'AM5' : 'AM4',
      igpu: g ? 2 : am5 && !/f$/.test(ek) ? 1 : 0, tdp, guc: Math.round(tdp * 1.35),
      puan: CPU_PUAN[anahtar] ?? CPU_PUAN[`${aile}-${m[2]}${m[3]}`] ?? AILE_PUAN[aile] };
  }
  return null;
}

function anakartOzellik(ad) {
  const a = kucuk(ad); const A = String(ad).toUpperCase();
  const cs = (A.match(/\b([ABHXZ]\d{3}E?)(M|AM|I)?\b/) || [])[1] || '';
  let soket = null;
  if (/1851|LGA1851/.test(A) || /^(B860|H810|Z890)/.test(cs)) soket = 'LGA1851';
  else if (/1700/.test(A) || /^(H610|B660|B760|H770|Z690|Z790)/.test(cs)) soket = 'LGA1700';
  else if (/\bAM5\b/.test(A) || /^(A620|B650|B840|B850|X670|X870)/.test(cs)) soket = 'AM5';
  else if (/\bAM4\b/.test(A) || /^(A520|B450|B550|X570)/.test(cs)) soket = 'AM4';
  const ddr = /DDR5/.test(A) ? 'DDR5' : /DDR4|\bD4\b/.test(A) ? 'DDR4' : (soket === 'AM5' || soket === 'LGA1851' ? 'DDR5' : null);
  const boy = /-I\b|MINI-ITX|\bITX\b/.test(A) ? 'itx' : new RegExp(`${cs}M|${cs}AM`).test(A.replace(/\s/g, '')) || /M-[A-Z]|\bM-PLUS|MATX|MICRO/.test(A) ? 'matx' : 'atx';
  const seviye = /^(H610|A520|A620|H810)/.test(cs) ? 1 : /^(X870|Z890|Z790|X670)/.test(cs) ? 3 : 2;
  return { soket, ddr, boy, cipset: cs, seviye, wifi: /WI-?FI/.test(A) };
}

function ramOzellik(ad) {
  const A = String(ad).toUpperCase();
  const gb = Number((A.match(/(\d+)\s*GB/) || [])[1]) || 0;
  const ddr = /DDR5/.test(A) ? 'DDR5' : /DDR4/.test(A) ? 'DDR4' : /DDR3/.test(A) ? 'DDR3' : null;
  const mhz = Number((A.match(/(\d{4})\s*MHZ/) || [])[1]) || 0;
  return { gb, ddr, mhz, dizustu: /SO-?DIMM|NOTEBOOK/.test(A) };
}

function ssdOzellik(ad) {
  const A = String(ad).toUpperCase();
  const m = A.match(/(\d+(?:[.,]\d+)?)\s*(TB|GB)/);
  const gb = m ? Math.round(parseFloat(m[1].replace(',', '.')) * (m[2] === 'TB' ? 1000 : 1)) : 0;
  const nvme = /NVME|PCIE|PCLE|GEN[345]/.test(A); const harici = /TAŞINABİLİR|HARİCİ|EXTERNAL|PORTABLE|USB/.test(A);
  return { gb, nvme, harici };
}

const GPU_TABLO = [
  [/RTX\s*5090/, 140, 575], [/RTX\s*5080/, 105, 360], [/RTX\s*5070\s*TI/, 92, 300], [/RTX\s*5070/, 76, 250], [/RX\s*9070\s*XT/, 88, 304], [/RX\s*9070/, 80, 220],
  [/RTX\s*5060\s*TI.*16G|RTX\s*5060\s*TI-O16G|RTX5060TI-O16G|RTX5060TI-16G/, 63, 180], [/RTX\s*5060\s*TI/, 60, 180], [/RX\s*9060\s*XT.*16G|RX9060XT-16G/, 56, 160],
  [/RX\s*9060\s*XT/, 52, 160], [/RTX\s*5060/, 52, 145], [/RTX\s*4060\s*TI/, 56, 165], [/RTX\s*4060/, 48, 115], [/RTX\s*5050/, 42, 130],
  [/RTX\s*3060/, 40, 170], [/RTX\s*3050/, 30, 130], [/GTX\s*1650/, 18, 75], [/GT\s*1030/, 5, 30], [/GT\s*730/, 2, 25], [/GT\s*710/, 1, 20],
];
function gpuOzellik(ad) {
  const A = String(ad).toUpperCase().replace(/-/g, ' ');
  const B = String(ad).toUpperCase();
  for (const [re, puan, w] of GPU_TABLO) if (re.test(A) || re.test(B)) return { puan, w, vram: Number((A.match(/(\d+)\s*GB/) || [])[1]) || 0, cokEkran: /4H|4 ?X ?HDMI/.test(B) };
  return { puan: 10, w: 150, vram: 0 };
}

function kasaOzellik(ad) {
  const A = String(ad).toUpperCase();
  const psuYok = /PSU\s*YOK|POWERSIZ|PSU'SUZ/.test(A);
  const w = psuYok ? 0 : Number((A.match(/(\d{3,4})\s*W\b/) || [])[1]) || 0;
  const boy = /E-ATX|\bATX\b/.test(A.replace(/M-ATX|MICRO-ATX|MATX/g, '')) && !/MINI TOWER/.test(A) ? 'atx' : 'matx';
  return { w, psuYok: psuYok || !w, boy, kaliteli: /80\s*\+|80 ?PLUS|BRONZE|SILVER|GOLD/.test(A) };
}
const gucOzellik = (ad) => { const A = String(ad).toUpperCase(); return { w: Number((A.match(/(\d{3,4})\s*W\b/) || [])[1]) || 0, kaliteli: /80\s*\+|80 ?PLUS|BRONZE|SILVER|GOLD|PLATINUM/.test(A) }; };
function sogutucuOzellik(ad) {
  const A = String(ad).toUpperCase();
  const sivi = /SIVI|\bLC\b|AIO|RYUO|THUNDERSTORM|FCL-\d{3}B|240|280|360/.test(A);
  const s = new Set();
  if (/1700|1851|115X|1200/.test(A)) { if (/1700/.test(A)) s.add('LGA1700'); if (/1851/.test(A) || /1700/.test(A)) s.add('LGA1851'); }
  if (/AM4/.test(A)) s.add('AM4'); if (/AM5/.test(A)) s.add('AM5');
  return { sivi, boyut: Number((A.match(/\b(240|280|360)\b/) || [])[1]) || 0, soketler: s.size ? [...s] : null };
}

// Katalog satırını zenginleştirir; tedarikçiler arasında aynı üretici kodlu ürünlerden ucuzunu tutar
function hazirla(satirlar, kur = 50) {
  const usd = (x) => (x.para === 'TRY' ? x.fiyat / kur : x.para === 'EUR' ? x.fiyat * 1.08 : Number(x.fiyat));
  const enUcuz = new Map();
  for (const x of satirlar) {
    if (!(x.stok > 0)) continue;
    const anahtar = x.kod ? `${x.kategori}|${kucuk(x.kod).replace(/[^a-z0-9]/g, '')}` : `${x.kaynak}|${x.urun_no}`;
    const y = { ...x, usd: usd(x) };
    const v = enUcuz.get(anahtar);
    if (!v || y.usd < v.usd) enUcuz.set(anahtar, { ...y, digerKaynak: v ? v.kaynak : null });
  }
  const K = { islemci: [], anakart: [], ram: [], ssd: [], ekran_karti: [], kasa: [], guc: [], sogutucu: [] };
  for (const x of enUcuz.values()) {
    const f = { islemci: cpuOzellik, anakart: anakartOzellik, ram: ramOzellik, ssd: ssdOzellik, ekran_karti: gpuOzellik, kasa: kasaOzellik, guc: gucOzellik, sogutucu: sogutucuOzellik }[x.kategori];
    if (!f) continue;
    const o = f(x.ad);
    if (!o) continue;
    if (x.kategori === 'anakart' && (!o.soket || !o.ddr)) continue;
    if (x.kategori === 'ram' && (!o.gb || !o.ddr || o.dizustu)) continue;
    if (x.kategori === 'ssd' && (!o.gb || o.harici)) continue;
    K[x.kategori].push({ ...x, o });
  }
  for (const k of Object.keys(K)) K[k].sort((a, b) => a.usd - b.usd);
  return K;
}

// ---------- İsteği anlama ----------
function istekCoz(metin, kur = 50) {
  const t = ` ${kucuk(metin).replace(/[’'`]/g, ' ')} `;
  const r = { metin: String(metin || '').trim() };
  r.oyun = /oyun|gaming|game|fps|1080p|1440p|\b2k\b|\b4k\b|valorant|cs2|pubg|fortnite|gta/.test(t);
  r.tasarim = /render|tasarım|tasarim|autocad|solidworks|\b3d\b|3 boyut|video|kurgu|montaj|iş istasyonu|workstation|photoshop|premiere|blender/.test(t);
  r.ofis = /ofis|muhasebe|internet|e-?fatura|okul|öğrenci|ogrenci|ev kullan|kasa bilgisayar|pos|resepsiyon|sekreter/.test(t) || (!r.oyun && !r.tasarim);
  r.cozunurluk = /\b4k\b|\b2160p?\b/.test(t) ? 4 : /\b1440p?\b|\b2k\b|qhd/.test(t) ? 2 : 1;
  r.seviye = /ucuz|uygun|ekonomik|giriş|giris|en düşük|bütçe dostu/.test(t) ? -1 : /üst|ust seviye|yüksek|güçlü|guclu|en iyi|high|tepe|canavar/.test(t) ? 1 : 0;
  r.cokMonitor = /(\d|iki|üç|uc|çift|cift)\s*(monitör|monitor|ekran)/.test(t);
  r.wifi = /wi-?fi|kablosuz/.test(t);
  r.sessiz = /sessiz/.test(t);
  r.ekranKartiYok = /ekran kartı ?(yok|olmasın|istem)|dahili (grafik|ekran)/.test(t);
  r.ekranKartiIste = /ekran kartı|ekran karti|harici kart|\brtx\b|\bgtx\b|\brx ?\d/.test(t) && !r.ekranKartiYok;
  let m;
  if ((m = t.match(/\b(i[3579])\b|\bcore\s*(i[3579])\b/))) r.aile = m[1] || m[2];
  if ((m = t.match(/ultra\s*([579])/))) r.aile = `ultra${m[1]}`;
  if ((m = t.match(/ryzen\s*([3579])\b/)) || (m = t.match(/\br([3579])\b/))) r.aile = `r${m[1]}`;
  if ((m = t.match(/\b(1[2-4]\d{3}[a-z]{0,2}|[579]\d{3}x3d|[579]\d{3}[xgf]{0,2}|2[2-8]5[kf]{0,2})\b/))) r.model = m[1];
  if (/\bintel\b/.test(t)) r.marka = 'intel'; else if (/\bamd\b|ryzen/.test(t)) r.marka = 'amd';
  if (r.aile) r.marka = r.aile.startsWith('r') ? 'amd' : 'intel';
  // RAM ve SSD
  const gb = (n, b) => Math.round(parseFloat(String(n).replace(',', '.')) * (/tb/.test(b) ? 1000 : 1));
  if ((m = t.match(/(\d+)\s*(gb|g)\s*(ram|bellek|ddr\d?|memory)/)) || (m = t.match(/(ram|bellek)\s*:?\s*(\d+)\s*(gb|g)?\b/))) r.ram = Number(/\d/.test(m[1]) ? m[1] : m[2]);
  if ((m = t.match(/(\d+(?:[.,]\d+)?)\s*(gb|tb|g|t)\s*(ssd|nvme|m\.?2|disk|depolama|hdd)/)) || (m = t.match(/(ssd|nvme|disk)\s*:?\s*(\d+(?:[.,]\d+)?)\s*(gb|tb|g|t)/))) {
    r.ssd = /\d/.test(m[1]) ? gb(m[1], m[2]) : gb(m[2], m[3]); if (r.ssd < 50) r.ssd *= 1000;
  }
  if (!r.ram || !r.ssd) {
    const hepsi = [...t.matchAll(/(\d+(?:[.,]\d+)?)\s*(gb|tb)\b/g)].map((x) => gb(x[1], x[2]));
    if (!r.ram) { const k = hepsi.find((x) => x >= 4 && x <= 128 && x !== r.ssd); if (k) r.ram = k; }
    if (!r.ssd) { const k = hepsi.find((x) => x >= 120 && x !== r.ram); if (k) r.ssd = k; }
  }
  if ((m = t.match(/\b(rtx|gtx|rx)\s*(\d{4})\s*(ti|xt|super)?/))) { r.gpu = `${m[1]} ${m[2]}${m[3] ? ` ${m[3]}` : ''}`; r.ekranKartiIste = true; if (!r.tasarim && !/ofis|muhasebe/.test(t)) { r.oyun = true; r.ofis = false; } }
  // Bütçe: "30.000 TL", "30 bin", "1500$"
  if ((m = t.match(/(\d[\d.,]*)\s*(bin)?\s*(tl|₺|lira|bin\b)/)) || (m = t.match(/bütçe\D{0,12}(\d[\d.,]*)\s*(bin)?/))) {
    let n = parseFloat(m[1].replace(/\./g, '').replace(',', '.')); if (m[2] === 'bin' || m[3] === 'bin' || n < 1000) n *= 1000;
    r.butceTl = n; r.butceUsd = n / kur / 1.2; // KDV dahil sayılır
  } else if ((m = t.match(/(\d[\d.,]*)\s*(\$|usd|dolar)/))) r.butceUsd = parseFloat(m[1].replace(/\./g, '').replace(',', '.'));
  return r;
}

// İstekten hedefler: en az işlemci puanı, ekran kartı puanı, RAM, SSD
function hedef(r, secenek) {
  let sev = r.seviye + (secenek === 'guclu' ? 1 : secenek === 'ucuz' ? -1 : 0);
  sev = Math.max(-1, Math.min(2, sev));
  const h = { cpu: 28, gpu: 0, ram: 16, ssd: 512, nvme: true, seviye: 1, profil: 'Ofis' };
  if (r.tasarim) Object.assign(h, { cpu: [62, 70, 78, 86][sev + 1], gpu: [42, 55, 62, 76][sev + 1], ram: sev < 0 ? 16 : 32, ssd: 1000, seviye: 2, profil: 'Tasarım / iş istasyonu', vram: 12 });
  else if (r.oyun) {
    const tab = { 1: [[38, 30], [42, 42], [52, 56], [60, 62]], 2: [[50, 52], [55, 70], [62, 80], [72, 88]], 4: [[62, 76], [70, 88], [80, 100], [86, 120]] }[r.cozunurluk];
    const [c, g] = tab[sev + 1];
    Object.assign(h, { cpu: c, gpu: g, ram: sev >= 1 || r.cozunurluk > 1 ? 32 : 16, ssd: 1000, seviye: 2, profil: `Oyun ${r.cozunurluk === 1 ? '1080p' : r.cozunurluk === 2 ? '1440p' : '4K'}` });
  } else if (sev >= 1 || r.cokMonitor || /muhasebe/.test(kucuk(r.metin))) Object.assign(h, { cpu: sev >= 1 ? 52 : 44, profil: 'Güçlü ofis / iş' });
  else if (sev < 0) Object.assign(h, { cpu: 28, ram: 16, ssd: 256, profil: 'Ekonomik ofis' });
  if (r.ram) h.ram = r.ram;
  if (r.ssd) h.ssd = r.ssd;
  if (r.ekranKartiIste && !h.gpu) h.gpu = 30;
  if (r.ekranKartiYok) h.gpu = 0;
  return h;
}

// ---------- Kurulum ----------
function topla(satirlar, metin, { kur = 50, secenek = null, onceki = null } = {}) {
  const K = hazirla(satirlar, kur);
  const r = istekCoz(metin, kur);
  const h = hedef(r, secenek);
  const uyari = [];
  if (!K.islemci.length || !K.anakart.length || !K.ram.length || !K.ssd.length || !K.kasa.length) {
    return { hata: 'Katalog boş ya da eksik. Önce tedarikçi listesini güncelleyin.' };
  }
  const say = (x, n) => x.stok >= n;
  // İşlemci adayları
  let cpular = K.islemci.filter((x) => x.o.puan >= h.cpu || r.aile || r.model);
  if (r.marka) cpular = cpular.filter((x) => x.o.marka === r.marka);
  if (r.aile) cpular = cpular.filter((x) => x.o.aile === r.aile);
  if (r.model) { const mm = cpular.filter((x) => kucuk(x.ad).replace(/\s/g, '').includes(r.model.replace(/\s/g, ''))); if (mm.length) cpular = mm; }
  if (secenek === 'baska' && onceki?.marka) { const b = cpular.filter((x) => x.o.marka !== onceki.marka); if (b.length) cpular = b; }
  if (!cpular.length) { cpular = K.islemci.filter((x) => (!r.marka || x.o.marka === r.marka)); uyari.push('İstenen işlemci stokta yok; en yakın seçenek alındı.'); }
  if (r.aile && h.cpu > 0) { const iy = cpular.filter((x) => x.o.puan >= Math.min(h.cpu, Math.max(...cpular.map((y) => y.o.puan)))); if (iy.length) cpular = iy; }

  // Ekran kartı adayları
  const gpuGerekli = h.gpu > 0;
  const gpuAday = (cpu) => {
    if (gpuGerekli) {
      let l = K.ekran_karti.filter((x) => x.o.puan >= h.gpu && (!h.vram || x.o.vram >= h.vram || x.o.puan >= 70));
      if (r.gpu) { const g = K.ekran_karti.filter((x) => kucuk(x.ad).replace(/[\s-]/g, '').includes(r.gpu.replace(/\s/g, ''))); if (g.length) l = g; }
      if (r.butceUsd) l = K.ekran_karti.filter((x) => x.o.puan >= Math.min(h.gpu, 30) || (r.gpu && kucuk(x.ad).replace(/[\s-]/g, '').includes(r.gpu.replace(/\s/g, ''))));
      return l.length ? l.slice(0, 12) : K.ekran_karti.filter((x) => x.o.puan >= 30).slice(-3);
    }
    if (!cpu.o.igpu) return K.ekran_karti.slice(0, 2); // dahili grafik yok: görüntü için en ucuz kart
    return [null];
  };

  const enUcuz = (l, f) => l.find(f) || null;
  const kurulumlar = [];
  for (const cpu of cpular.slice(0, 40)) {
    const ddrlar = cpu.o.soket === 'AM5' || cpu.o.soket === 'LGA1851' ? ['DDR5'] : ['DDR4', 'DDR5'];
    for (const ddr of ddrlar) {
      const kart = enUcuz(K.anakart, (x) => x.o.soket === cpu.o.soket && x.o.ddr === ddr && x.o.seviye >= (cpu.o.tdp > 100 || h.seviye > 1 ? 2 : 1) && (!r.wifi || x.o.wifi)
        && !(cpu.o.marka === 'amd' && cpu.o.soket === 'AM4' && /A520/.test(x.o.cipset) && cpu.o.puan > 45));
      if (!kart) continue;
      // RAM: 2'li kit tercih (çift kanal), yoksa tek modül
      const yarim = h.ram / 2;
      const hizli = (x) => x.o.mhz >= (ddr === 'DDR4' ? 3200 : 5200);
      const ramBul = (gb, n) => enUcuz(K.ram, (x) => x.o.ddr === ddr && x.o.gb === gb && say(x, n) && hizli(x)) || enUcuz(K.ram, (x) => x.o.ddr === ddr && x.o.gb === gb && say(x, n));
      const ciftli = ramBul(yarim, 2);
      const tekli = ramBul(h.ram, 1);
      const ram = ciftli && (!tekli || ciftli.usd * 2 <= tekli.usd * 1.15) ? { u: ciftli, adet: 2 } : tekli ? { u: tekli, adet: 1 } : null;
      if (!ram) continue;
      const ssd = enUcuz(K.ssd, (x) => x.o.gb >= h.ssd * 0.94 && x.o.gb <= h.ssd * 2.2 && (!h.nvme || x.o.nvme)) || enUcuz(K.ssd, (x) => x.o.gb >= h.ssd * 0.94);
      if (!ssd) continue;
      const sogut = (() => {
        const uygun = (x) => !x.o.soketler || x.o.soketler.includes(cpu.o.soket);
        if (cpu.o.tdp <= 65) return enUcuz(K.sogutucu, (x) => uygun(x) && x.o.soketler) || enUcuz(K.sogutucu, uygun);
        if (cpu.o.tdp >= 170) return enUcuz(K.sogutucu, (x) => uygun(x) && x.o.sivi && x.o.boyut >= 280) || enUcuz(K.sogutucu, (x) => uygun(x) && x.o.sivi);
        return enUcuz(K.sogutucu, (x) => uygun(x) && x.o.sivi && x.o.soketler) || enUcuz(K.sogutucu, (x) => uygun(x) && x.o.sivi);
      })();
      for (const gpu of gpuAday(cpu)) {
        const ihtiyac = Math.ceil((cpu.o.guc + (gpu ? gpu.o.w : 0) + 110) / 50) * 50;
        const kaliteGerek = ihtiyac > 450 || (gpu && gpu.o.w > 100);
        const kasaUygun = (x) => (kart.o.boy === 'atx' ? x.o.boy === 'atx' : true);
        const yeter = (x) => (x.o.kaliteli ? x.o.w : x.o.w * 0.7) >= ihtiyac;
        const psuluKasa = enUcuz(K.kasa, (x) => kasaUygun(x) && !x.o.psuYok && yeter(x) && (!kaliteGerek || x.o.kaliteli));
        const bosKasa = enUcuz(K.kasa, (x) => kasaUygun(x) && x.o.psuYok);
        const psu = enUcuz(K.guc, (x) => yeter(x) && (!kaliteGerek || x.o.kaliteli));
        const kasa = psuluKasa && (!bosKasa || !psu || psuluKasa.usd <= bosKasa.usd + psu.usd) ? { k: psuluKasa, g: null } : bosKasa && psu ? { k: bosKasa, g: psu } : null;
        if (!kasa) continue;
        const parca = [
          ['islemci', cpu, 1], ['sogutucu', sogut, 1], ['anakart', kart, 1], ['ram', ram.u, ram.adet], ['ssd', ssd, 1],
          ['ekran_karti', gpu, 1], ['guc', kasa.g, 1], ['kasa', kasa.k, 1],
        ].filter((p) => p[1]);
        const toplam = parca.reduce((a, p) => a + p[1].usd * p[2], 0);
        const puan = cpu.o.puan * (gpuGerekli ? 0.35 : 1) + (gpu ? gpu.o.puan * (gpuGerekli ? 0.65 : 0) : 0);
        kurulumlar.push({ parca, toplam, puan, cpu, gpu, ihtiyac, ddr });
      }
    }
  }
  if (!kurulumlar.length) return { hata: 'Bu isteğe uygun, stokta olan uyumlu parçalarla kurulum bulunamadı. İsteği biraz değiştirip deneyin.', istek: r };

  let secilen;
  if (r.butceUsd) {
    const icinde = kurulumlar.filter((k) => k.toplam <= r.butceUsd);
    if (icinde.length) secilen = icinde.sort((a, b) => b.puan - a.puan || a.toplam - b.toplam)[0];
    else { secilen = kurulumlar.sort((a, b) => a.toplam - b.toplam)[0]; uyari.push(`Bütçeyi aşıyor: en uygun kurulum bile ${Math.round(secilen.toplam * kur * 1.2).toLocaleString('tr-TR')} TL (KDV dahil).`); }
  } else if (secenek === 'guclu') secilen = kurulumlar.sort((a, b) => b.puan - a.puan || a.toplam - b.toplam)[0];
  else secilen = kurulumlar.sort((a, b) => a.toplam - b.toplam || b.puan - a.puan)[0];

  // Notlar
  const c = secilen.cpu; const kart = secilen.parca.find((p) => p[0] === 'anakart')[1];
  if (c.o.soket === 'LGA1700' && c.o.nesil === 14 && /B760|H610/.test(kart.o.cipset)) uyari.push('14. nesil işlemci için anakartın BIOS\'u güncel olmalı (kurulumda kontrol edin).');
  if (!secilen.gpu && c.o.igpu === 1 && r.oyun) uyari.push('Ekran kartı yok; oyun için dahili grafik zayıf kalır.');
  if (r.cokMonitor && !secilen.gpu && c.o.igpu) uyari.push('Dahili grafikle anakarttaki çıkış sayısı kadar monitör bağlanır; anakartın çıkışlarını kontrol edin.');
  for (const [, u, n] of secilen.parca) if (u.stok < n) uyari.push(`${u.ad}: stokta ${u.stok_metin}.`);
  const neden = {
    islemci: `${c.o.model}${c.o.igpu ? ', dahili grafik var' : ', dahili grafik yok'}`,
    sogutucu: c.o.tdp > 65 ? `${c.o.tdp}W işlemci için` : 'Kutusuz işlemci için',
    anakart: `${c.o.soket}, ${secilen.ddr}`,
    ram: (p) => (p[2] === 2 ? `2×${p[1].o.gb} = ${p[1].o.gb * 2} GB çift kanal` : `${p[1].o.gb} GB`),
    ssd: (p) => (p[1].o.nvme ? 'NVMe, hızlı açılış' : 'SATA SSD'),
    ekran_karti: secilen.gpu && secilen.gpu.o.puan >= 30 ? h.profil : 'Görüntü çıkışı için',
    guc: `${secilen.ihtiyac}W ihtiyaç`,
    kasa: (p) => (p[1].o.w ? `${p[1].o.w}W güç kaynağı dahil` : 'Güç kaynağı ayrı'),
  };
  const parcalar = secilen.parca.map((p) => ({
    kategori: p[0], kaynak: p[1].kaynak, urun_no: p[1].urun_no, kod: p[1].kod, ad: p[1].ad, adet: p[2], fiyat: Number(p[1].fiyat), para: p[1].para,
    usd: Math.round(p[1].usd * 100) / 100, stok_metin: p[1].stok_metin, url: p[1].url, digerKaynak: p[1].digerKaynak,
    neden: typeof neden[p[0]] === 'function' ? neden[p[0]](p) : neden[p[0]],
  }));
  const baslik = `${h.profil}${r.aile ? ` (${c.o.model})` : ''}`;
  return { baslik, profil: h.profil, istek: r, hedef: h, parcalar, toplam_usd: Math.round(secilen.toplam * 100) / 100, uyarilar: uyari, marka: c.o.marka, kurulum_sayisi: kurulumlar.length };
}

module.exports = { topla, istekCoz, hedef, hazirla, cpuOzellik, anakartOzellik, ramOzellik, ssdOzellik, gpuOzellik, kasaOzellik, gucOzellik, sogutucuOzellik };
