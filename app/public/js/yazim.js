// Standart yazım: ürün adları, cari ünvanları ve birimler (36. derleme)
// Hem tarayıcıda (ES modülü) hem sunucuda (require) kullanılır; bağımlılıksız.
//   urunAdi('HİKVİSİON 4mp ds-2cd1043g0-i DOME KAMERA') → 'Hikvision 4MP DS-2CD1043G0-I Dome Kamera'
//   cariUnvan('ATAR BİLİŞİM SAN.VE TİC.LTD.ŞTİ') → 'Atar Bilişim San. ve Tic. Ltd. Şti.'
//   birim('ad') → 'Adet', birim('mt') → 'Metre'

const BUYUK = 'ABCÇDEFGĞHIİJKLMNOÖPQRSŞTUÜVWXYZ';
const KUCUK = 'abcçdefgğhıijklmnoöpqrsştuüvwxyz';
// Türkçe harfleri doğru çevirir (I → ı, i → İ); yerel ayara bağlı değildir
// Girdi önce NFC'ye çevrilir: iPhone / yapıştırma "İ"yi I + birleşik nokta, "Ş"yi S + çengel olarak verebiliyor
const nfc = (s) => String(s ?? '').normalize('NFC');
export const kucuk = (s) => Array.from(nfc(s), (c) => { const i = BUYUK.indexOf(c); return i >= 0 ? KUCUK[i] : c.toLowerCase(); }).join('');
export const buyuk = (s) => Array.from(nfc(s), (c) => { const i = KUCUK.indexOf(c); return i >= 0 ? BUYUK[i] : c.toUpperCase(); }).join('');

// Hep aynı biçimde kalan kısaltma / marka yazımları (Ayarlar → Yazım'dan eklenebilir)
export const VARSAYILAN_KISALTMALAR = [
  'NVR', 'DVR', 'XVR', 'POE', 'IP', 'HDD', 'SSD', 'UPS', 'USB', 'HDMI', 'VGA', 'LED', 'LCD', 'PC', 'TV', 'CCTV', 'AHD', 'TVI', 'CVI',
  'PTZ', 'IR', 'UTP', 'FTP', 'SFP', 'LAN', 'WAN', 'DC', 'AC', 'SD', 'RAM', 'CPU', 'PSU', 'KVM', 'RF', 'GSM', 'SIM', 'NAS', 'WiFi', 'Wi-Fi', 'TP-Link',
];
// Ünvanda ve ürün adında (ilk kelime değilse) küçük kalan bağlaçlar
const BAGLAC = new Set(['ve', 'ile', 'veya']);
// Sayı + ölçü birimi: 4mp → 4MP, 2,5mm → 2,5mm, 12v → 12V
const OLCU = { mm: 'mm', cm: 'cm', m: 'm', mt: 'm', km: 'km', gb: 'GB', tb: 'TB', mb: 'MB', mp: 'MP', w: 'W', kw: 'kW', v: 'V', a: 'A', ah: 'Ah', mah: 'mAh', hz: 'Hz', khz: 'kHz', mhz: 'MHz', ghz: 'GHz', kg: 'kg', gr: 'gr', g: 'g', lt: 'lt', ml: 'ml', inç: 'inç', mbps: 'Mbps', gbps: 'Gbps', ch: 'CH', tl: 'TL' };

// Karşılaştırma anahtarı: küçük harf, ı/i farkı ve noktalar yok sayılır
const anahtar = (w) => kucuk(w).replace(/ı/g, 'i').replace(/\./g, '');
export function kisaltmaHaritasi(ek) {
  const liste = [...VARSAYILAN_KISALTMALAR, ...String(ek || '').split(/[,;\n]/)];
  const h = new Map();
  for (const x of liste) { const t = x.trim(); if (t) h.set(anahtar(t), t); }
  return h;
}

function sayili(w) {
  const m = /^(\d+(?:[.,]\d+)?)([\p{L}]+)$/u.exec(w);
  if (m && OLCU[kucuk(m[2])]) return m[1] + OLCU[kucuk(m[2])];
  if (/^[\d.,]+(?:x[\d.,]+)+$/i.test(w)) return kucuk(w); // 2x1,5
  return buyuk(w.replace(/i/g, 'I')).replace(/(\d)X(?=\d)/g, '$1x'); // kodlar Latin harfli: i → I
}

function kelime(w, h, ilk, tr = true) {
  if (!w) return w;
  const k = anahtar(w);
  if (h.has(k)) return h.get(k) + (/\.$/.test(w) && !/\.$/.test(h.get(k)) ? '.' : '');
  // baştaki / sondaki noktalama: "(beyaz)", "kamera,"
  const m = /^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}.]*)$/u.exec(w);
  if (m && (m[1] || m[3]) && m[2]) return m[1] + kelime(m[2], h, ilk, tr) + m[3];
  if (/\d/.test(w)) return sayili(w);
  if (/[-/]/.test(w)) return w.split(/([-/])/).map((p, i) => (p === '-' || p === '/' ? p : kelime(p, h, ilk && i === 0, tr))).join('');
  // Bilerek karışık yazılmış (HiLook, iPhone) olduğu gibi kalır; tamamı büyük ya da küçük olan düzeltilir
  const harf = w.replace(/[^\p{L}]/gu, '');
  if (harf.length > 1 && harf !== buyuk(harf) && harf !== kucuk(harf) && harf.slice(1) !== kucuk(harf.slice(1))) return w;
  // Metinde Türkçe İ/ı hiç yoksa büyük I, i sayılır (HIKVISION → Hikvision); varsa ı (KILIF → Kılıf)
  const kw = kucuk(tr ? w : w.replace(/I/g, 'i'));
  if (!ilk && BAGLAC.has(kw)) return kw;
  const i = kw.search(/\p{L}/u);
  return i < 0 ? kw : kw.slice(0, i) + buyuk(kw[i]) + kw.slice(i + 1);
}

const bosluk = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

export function urunAdi(s, kisaltmalar) {
  const h = kisaltmalar instanceof Map ? kisaltmalar : kisaltmaHaritasi(kisaltmalar);
  const t = bosluk(nfc(s)); const tr = /[İı]/.test(t);
  const ks = t.split(' ');
  // "500 ml", "12 V": sayıdan sonra gelen ölçü birimi kendi yazımıyla
  return ks.map((w, i) => (i > 0 && /^\d+(?:[.,]\d+)?$/.test(ks[i - 1]) && OLCU[kucuk(w)] ? OLCU[kucuk(w)] : kelime(w, h, i === 0, tr))).join(' ');
}

// Şirket ekleri: Ltd. Şti., A.Ş., San., Tic., Paz., İnş., Taah., Turz., Otom., Gıda… (noktalı yazılır)
const SIRKET = { ltd: 'Ltd.', şti: 'Şti.', aş: 'A.Ş.', san: 'San.', tic: 'Tic.', paz: 'Paz.', inş: 'İnş.', taah: 'Taah.', turz: 'Turz.', otom: 'Otom.', end: 'End.', ith: 'İth.', ihr: 'İhr.', müh: 'Müh.', elk: 'Elk.', ltdşti: 'Ltd. Şti.', koll: 'Koll.', şrk: 'Şrk.' };
// Nokta olmadan da ek sayılanlar (diğerleri yalnız noktalı yazıldıysa: "San." ek, "San" kelime olabilir)
const NOKTASIZ_EK = new Set(['ltd', 'şti', 'aş', 'ltdşti']);

export function cariUnvan(s, kisaltmalar) {
  const h = kisaltmalar instanceof Map ? kisaltmalar : kisaltmaHaritasi(kisaltmalar);
  // "LTD.ŞTİ" → "LTD. ŞTİ", "TİC.A.Ş" → "TİC. A.Ş" (iki+ harfli kelimeden sonraki nokta ayırır; "A.Ş" bozulmaz)
  const t = bosluk(nfc(s).replace(/(?<=\p{L}{2})\.(?=\p{L})/gu, '. ')); const tr = /[İı]/.test(t);
  return t.split(' ').map((w, i) => {
    const k = anahtar(w);
    if (SIRKET[k] && (NOKTASIZ_EK.has(k) || /\.$/.test(w)) && i > 0) return SIRKET[k];
    return kelime(w, h, i === 0, tr);
  }).join(' ');
}

// Birimler: tek tip, baş harfi büyük
const BIRIM = {
  ad: 'Adet', adt: 'Adet', adet: 'Adet', pcs: 'Adet', pc: 'Adet', ea: 'Adet',
  m: 'Metre', mt: 'Metre', mtr: 'Metre', metre: 'Metre',
  pk: 'Paket', pkt: 'Paket', paket: 'Paket', kt: 'Kutu', kutu: 'Kutu', tk: 'Takım', tkm: 'Takım', takim: 'Takım',
  sa: 'Saat', st: 'Saat', saat: 'Saat', dk: 'Dakika', dakika: 'Dakika', gün: 'Gün', gun: 'Gün', ay: 'Ay', yil: 'Yıl',
  kg: 'Kg', gr: 'Gr', ton: 'Ton', lt: 'Litre', litre: 'Litre', rulo: 'Rulo', top: 'Top', çift: 'Çift', set: 'Set', koli: 'Koli',
  cm: 'Cm', mm: 'Mm', km: 'Km', 'm²': 'm²', 'm³': 'm³', m2: 'm²', m3: 'm³',
};
export const BIRIM_LISTESI = ['Adet', 'Metre', 'Paket', 'Kutu', 'Takım', 'Saat', 'Rulo', 'Set', 'Kg', 'Litre'];
export function birim(s) {
  const t = bosluk(s);
  if (!t) return t;
  const k = anahtar(t);
  return BIRIM[k] || kelime(t, new Map(), true);
}
