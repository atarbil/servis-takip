// Sunucu ile konuşma. Bağlantı yoksa (ya da sunucu kapalıysa):
//  - okuma: hizmet çalışanı bu cihazdaki son veriyi verir (x-cevrimdisi başlığı) → "çevrimdışı" durumu
//  - bazı güvenli işlemler (iş ekle, not, saha adımları, tahsilat) kuyruğa alınır, bağlantı gelince gönderilir
export class ApiHatasi extends Error {
  constructor(mesaj, durum, kod) { super(mesaj); this.durum = durum; this.kod = kod; }
}

// ---------- Bağlantı durumu ----------
export const baglanti = { cevrimdisi: false, veriZamani: null };
function durumYaz(cevrimdisi, zaman = null) {
  const degisti = baglanti.cevrimdisi !== cevrimdisi;
  baglanti.cevrimdisi = cevrimdisi;
  if (cevrimdisi && zaman) baglanti.veriZamani = Math.min(baglanti.veriZamani || Infinity, zaman);
  if (!cevrimdisi) baglanti.veriZamani = null;
  if (degisti) window.dispatchEvent(new CustomEvent('baglanti-degisti', { detail: { ...baglanti } }));
}

// ---------- Kuyruk (bağlantı yokken bekletilen işlemler) ----------
const KUYRUKLANIR = [
  ['POST', /^\/isler\/(hizli|teknisyen)$/],
  ['POST', /^\/not-defteri$/], ['PUT', /^\/not-defteri\/\d+$/],
  ['POST', /^\/isler\/\d+\/(baslat|malzeme|tamamla|teslim|ben-aliyorum|birak)$/],
  ['POST', /^\/finans\/(tahsilat|odeme)$/],
];
export const kuyruklanirMi = (yontem, yol) => KUYRUKLANIR.some(([y, d]) => y === yontem && d.test(yol));
const KUYRUK = 'cevrimdisi-kuyruk';
let kullaniciId = null;
export const apiKullanici = (id) => { kullaniciId = id; };
export function kuyrukTumu() { try { return JSON.parse(localStorage.getItem(KUYRUK) || '[]'); } catch { return []; } }
const kuyrukYaz = (l) => { try { localStorage.setItem(KUYRUK, JSON.stringify(l)); } catch { /* dolu */ } window.dispatchEvent(new Event('kuyruk-degisti')); };
export const kuyruk = () => kuyrukTumu().filter((x) => x.kullanici === kullaniciId);
export function kuyrukSil(kimlik) { kuyrukYaz(kuyrukTumu().filter((x) => x.kimlik !== kimlik)); }
const yeniKimlik = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

function kuyrugaEkle(yontem, yol, govde, kimlik) {
  const l = kuyrukTumu();
  const ayni = l.find((x) => x.kullanici === kullaniciId && x.yontem === yontem && x.yol === yol && JSON.stringify(x.govde) === JSON.stringify(govde ?? null));
  if (ayni) return ayni;
  const k = { kimlik, kullanici: kullaniciId, yontem, yol, govde: govde ?? null, zaman: Date.now(), hata: null };
  l.push(k); kuyrukYaz(l);
  window.dispatchEvent(new CustomEvent('kuyruga-alindi', { detail: k }));
  return k;
}

const sunucuYok = (s) => s === 0 || s === 502 || s === 503 || s === 504;

async function gonder(yontem, yol, govde, kimlik) {
  const h = { 'content-type': 'application/json', 'x-istek': '1' };
  if (kimlik) h['x-istek-kimligi'] = kimlik;
  return fetch('/api' + yol, { method: yontem, credentials: 'same-origin', headers: h, body: govde === undefined ? undefined : JSON.stringify(govde) });
}

async function istek(yontem, yol, govde) {
  const kuyruklu = kuyruklanirMi(yontem, yol) && kullaniciId != null;
  const kimlik = kuyruklu ? yeniKimlik() : null;
  let r;
  try { r = await gonder(yontem, yol, govde, kimlik); } catch { r = null; }
  if (!r || (yontem !== 'GET' && sunucuYok(r.status))) {
    durumYaz(true, Date.now());
    if (kuyruklu) { kuyrugaEkle(yontem, yol, govde, kimlik); return { _kuyrukta: true }; }
    throw new ApiHatasi(yontem === 'GET' ? 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.'
      : 'Bağlantı yok; bu işlem bağlantı gelince yapılabilir.', 0, 'CEVRIMDISI');
  }
  const cevrimdisiVeri = r.headers.get('x-cevrimdisi') === '1';
  if (cevrimdisiVeri) durumYaz(true, Number(r.headers.get('x-onbellek-zaman')) || null);
  else if (yontem === 'GET' || r.ok) { if (baglanti.cevrimdisi) { durumYaz(false); window.dispatchEvent(new Event('baglanti-geldi')); } }
  let veri = null;
  try { veri = await r.json(); } catch { /* */ }
  if (!r.ok) {
    if (r.status === 401 && !yol.startsWith('/giris') && !yol.startsWith('/durum')) {
      window.dispatchEvent(new CustomEvent('oturum-bitti'));
    }
    throw new ApiHatasi(veri?.hata || `Hata (${r.status})`, r.status, veri?.kod);
  }
  // Veri değişti: diğer sekmeler gösterildiklerinde kendini yeniler
  if (yontem !== 'GET' && !/^\/(giris|cikis|durum|efatura\/oku|kdv\/|konum|sil\/onizleme)/.test(yol)) window.dispatchEvent(new Event('veri-degisti'));
  return veri;
}

// Bekleyen işlemleri sırayla gönderir. Dönen: { gonderilen, hatali, kalan }
let gonderiliyor = false;
export async function kuyruguGonder() {
  if (gonderiliyor) return null;
  gonderiliyor = true;
  let gonderilen = 0; let hatali = 0;
  try {
    for (const k of kuyruk()) {
      if (k.hata) { hatali++; continue; }
      let r;
      try { r = await gonder(k.yontem, k.yol, k.govde ?? undefined, k.kimlik); } catch { r = null; }
      if (!r || sunucuYok(r.status) || r.status === 409) { durumYaz(true, Date.now()); break; }
      if (r.status === 401) { window.dispatchEvent(new CustomEvent('oturum-bitti')); break; }
      if (r.ok) { kuyrukSil(k.kimlik); gonderilen++; continue; }
      const v = await r.json().catch(() => null);
      const l = kuyrukTumu(); const x = l.find((y) => y.kimlik === k.kimlik);
      if (x) { x.hata = v?.hata || `Hata (${r.status})`; kuyrukYaz(l); }
      hatali++;
    }
  } finally { gonderiliyor = false; }
  if (gonderilen) { durumYaz(false); window.dispatchEvent(new Event('veri-degisti')); }
  return { gonderilen, hatali, kalan: kuyruk().length };
}
export function kuyrukYenidenDene(kimlik) {
  const l = kuyrukTumu(); const x = l.find((y) => y.kimlik === kimlik);
  if (x) { x.hata = null; kuyrukYaz(l); }
}

// Çıkışta / başka kullanıcı girince bu cihazdaki veriler silinir
export async function cevrimdisiVeriSil() {
  try { await caches.delete('api-veri'); } catch { /* */ }
}

const qs = (o) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(o || {})) if (v !== undefined && v !== null && v !== '') p.set(k, v);
  const s = p.toString();
  return s ? '?' + s : '';
};

export const api = {
  get: (yol, sorgu) => istek('GET', yol + qs(sorgu)),
  post: (yol, govde = {}) => istek('POST', yol, govde),
  put: (yol, govde = {}) => istek('PUT', yol, govde),
  del: (yol) => istek('DELETE', yol),
};
