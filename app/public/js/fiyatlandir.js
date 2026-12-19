// Satış fişi "Fiyatlandır": ortalama kâr % ya da hedef fiş tutarı ile ürün fiyatlarını toplu hesaplar; kuruş yuvarlama.
// Kapsam: maliyeti bilinen stok kartlı ürün satırları. Stoksuz (işçilik / eğitim / hizmet) ve elle fiyatı yazılıp kilitlenen (_kilit) satırlar değişmez.
// Yuvarlama KDV dahil birim fiyata uygulanır (müşterinin gördüğü rakam yuvarlak olur). Fiş birim fiyatı KDV hariç, 2 basamak saklanır.
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const r4 = (n) => Math.round((n + Number.EPSILON) * 10000) / 10000; // KDV hariç birim fiyat 4 ondalık (KDV dahil girişte kuruş kaymasın)
const KAYIT = 'fiyatlandir';

export const ADIMLAR = [[0, 'Yok'], [0.1, '0,10'], [0.5, '0,50'], [1, '1 ₺'], [5, '5 ₺'], [10, '10 ₺']];
export const YONLER = [['yukari', 'Yukarı'], ['yakin', 'En yakın'], ['asagi', 'Aşağı']];

export function ayarOku() {
  try { return { mod: 'kar', adim: 0, yon: 'yukari', ...JSON.parse(localStorage.getItem(KAYIT) || '{}') }; } catch { return { mod: 'kar', adim: 0, yon: 'yukari' }; }
}
export function ayarYaz(a) { try { localStorage.setItem(KAYIT, JSON.stringify({ mod: a.mod, adim: a.adim, yon: a.yon })); } catch { /* */ } }

const maliyet = (s) => Number(s.birim_maliyet || s._tahmin || 0);
export const uygunMu = (s) => !!s.urun_id && !s._kilit && maliyet(s) > 0;

export function yuvarla(x, adim, yon) {
  if (!adim) return r2(x);
  const k = x / adim;
  const e = 1e-9;
  const n = yon === 'asagi' ? Math.floor(k + e) : yon === 'yakin' ? Math.round(k) : Math.ceil(k - e);
  return r2(n * adim);
}

// KDV dahil birim fiyat (iskonto öncesi) → KDV hariç birim fiyat, yuvarlanmış
function fiyatKoy(s, dahil, adim, yon) {
  const kdv = 1 + Number(s.kdv_orani || 0) / 100;
  const g = yuvarla(dahil, adim, yon);
  s.birim_fiyat = r4(g / kdv);
  if (s.doviz) { s.doviz = null; s.doviz_fiyat = null; s.kur = null; }
}
const genelTutar = (s) => {
  const net = r2(Number(s.miktar || 0) * Number(s.birim_fiyat || 0) * (1 - Number(s.iskonto_orani || 0) / 100));
  return r2(net + r2(net * Number(s.kdv_orani || 0) / 100));
};

// Uygulamadan önceki fiyatlar bir kez saklanır ("Geri al" için)
function yedekle(satirlar) {
  for (const s of satirlar) if (s._fyOnceki === undefined) s._fyOnceki = { birim_fiyat: s.birim_fiyat, doviz: s.doviz, doviz_fiyat: s.doviz_fiyat, kur: s.kur };
}
export function geriAl(satirlar) {
  let n = 0;
  for (const s of satirlar) if (s._fyOnceki !== undefined) { Object.assign(s, s._fyOnceki); delete s._fyOnceki; n++; }
  return n;
}
export const yedekVar = (satirlar) => satirlar.some((s) => s._fyOnceki !== undefined);

// Kâr %: birim fiyat = maliyet × (1 + %) (iskonto sonrası net bu olur)
export function karUygula(satirlar, yuzde, { adim = 0, yon = 'yukari' } = {}) {
  const l = satirlar.filter(uygunMu);
  if (!l.length || !Number.isFinite(yuzde)) return { degisen: 0 };
  yedekle(l);
  for (const s of l) {
    const isk = 1 - Number(s.iskonto_orani || 0) / 100;
    const net = maliyet(s) * (1 + yuzde / 100);
    fiyatKoy(s, (isk > 0 ? net / isk : net) * (1 + Number(s.kdv_orani || 0) / 100), adim, yon);
  }
  return { degisen: l.length };
}

// Hedef fiş tutarı (KDV dahil): uygun satırların payı, maliyetleri oranında tek bir kâr oranıyla dağıtılır.
// Yuvarlama yoksa son kuruş farkı en büyük satıra eklenir; yuvarlamada tutar hedefin en yakınına gelir.
export function tutarUygula(satirlar, hedef, { adim = 0, yon = 'yukari' } = {}) {
  const l = satirlar.filter(uygunMu);
  if (!l.length || !(hedef > 0)) return { degisen: 0 };
  const sabit = satirlar.filter((s) => !l.includes(s)).reduce((t, s) => t + genelTutar(s), 0);
  const kalan = hedef - sabit;
  // Maliyetin KDV dahil karşılığı (iskontolu satırda net = bf × (1−isk))
  const taban = l.reduce((t, s) => t + Number(s.miktar || 0) * maliyet(s) * (1 + Number(s.kdv_orani || 0) / 100), 0);
  if (kalan <= 0 || taban <= 0) return { degisen: 0, hata: 'Sabit satırlar hedef tutarı zaten aşıyor.' };
  const yuzde = (kalan / taban - 1) * 100;
  karUygula(satirlar, yuzde, { adim, yon });
  if (!adim) {
    // Kuruş farkını en büyük tutarlı, miktarı 1 olan (yoksa en büyük) satıra yedir
    const fark = r2(hedef - satirlar.reduce((t, s) => t + genelTutar(s), 0));
    if (Math.abs(fark) >= 0.01) {
      const aday = [...l].sort((a, b) => (Number(a.miktar) === 1 ? -1 : 0) - (Number(b.miktar) === 1 ? -1 : 0) || genelTutar(b) - genelTutar(a))[0];
      const isk = 1 - Number(aday.iskonto_orani || 0) / 100;
      const kdv = 1 + Number(aday.kdv_orani || 0) / 100;
      const mevcutDahil = Number(aday.birim_fiyat) * kdv;
      fiyatKoy(aday, mevcutDahil + fark / (Number(aday.miktar) || 1) / (isk || 1), 0, 'yakin');
    }
  }
  return { degisen: l.length, yuzde };
}

// Ekranda gösterilecek özet: kaç satır uygun, kaçının maliyeti yok, kaçı kilitli
export function ozet(satirlar) {
  const urun = satirlar.filter((s) => s.urun_id);
  return { uygun: urun.filter(uygunMu).length, maliyetsiz: urun.filter((s) => !maliyet(s)).length, kilitli: urun.filter((s) => s._kilit).length };
}
