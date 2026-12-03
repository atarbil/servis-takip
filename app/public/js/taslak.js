// Yarım kalan belgeler: teklif / proforma / satış fişi yazılırken kaydedilmemiş hali birkaç saniyede bir bu cihaza
// (localStorage) yazılır. Sekme / program yanlışlıkla kapanırsa belge yeniden açılınca "kaldığınız yerden devam" sorulur.
import { bildir, onayla, html } from './ui.js';

let kullanici = 'x';
export const taslakKullanici = (id) => { kullanici = String(id || 'x'); };
const ONEK = () => `yarim:${kullanici}:`;
const oku = (k) => { try { return JSON.parse(localStorage.getItem(ONEK() + k) || 'null'); } catch { return null; } };
const yaz = (k, v) => { try { localStorage.setItem(ONEK() + k, JSON.stringify(v)); } catch { /* dolu / kapalı */ } };
export const taslakSil = (k) => { try { localStorage.removeItem(ONEK() + k); } catch { /* yok */ } };
export const taslakOku = oku;

export function taslakListesi() {
  const l = [];
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i); if (!k?.startsWith(ONEK())) continue;
      const v = oku(k.slice(ONEK().length)); if (v?.yol) l.push({ anahtar: k.slice(ONEK().length), ...v });
    }
  } catch { /* yok */ }
  return l.sort((a, b) => b.zaman - a.zaman);
}

// Editör açıkken: kaydedilmemiş değişiklik varsa (el.kirliMi) kopyayı yazar, kaydedilince siler.
// anahtar / baslik / yol fonksiyondur: yeni teklif kaydedilince numara alır, anahtar değişir.
export function taslakKoru(el, { anahtar, baslik, yol, al }) {
  let onceki = null; try { onceki = anahtar(); } catch { /* */ }
  const adim = () => {
    let k; try { k = anahtar(); } catch { return; }
    if (onceki && onceki !== k) taslakSil(onceki);
    onceki = k;
    let kirli = false; try { kirli = !!el.kirliMi?.(); } catch { /* */ }
    if (kirli) yaz(k, { zaman: Date.now(), baslik: baslik(), yol: yol(), veri: al() });
    else taslakSil(k);
  };
  // Arka plandaki program sekmesinde de çalışır; sekme kapanınca (el.kapandi) durur
  const zam = setInterval(() => { if (el.kapandi) { clearInterval(zam); return; } adim(); }, 2500);
  const gizlendi = () => { if (!el.kapandi) adim(); };
  el.addEventListener('taslak-kaydedildi', adim);
  addEventListener('pagehide', gizlendi);
  document.addEventListener('visibilitychange', gizlendi);
  return { simdi: adim, temizle: () => { if (onceki) taslakSil(onceki); } };
}

// Belge açılırken: bu belgenin yarım kalmış hali varsa sorar. Devam denirse veriyi döndürür, yoksa siler.
export async function taslakSor(k, ad) {
  const v = oku(k); if (!v?.veri) return null;
  const ne = new Date(v.zaman).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const ok = await onayla(html`<b>${ad}</b> için ${ne} tarihinde <b>kaydedilmemiş</b> bir çalışmanız kalmış (program ya da sekme kapanmış olabilir).<br><br>Kaldığınız yerden devam edilsin mi?`,
    { evet: 'Devam et', hayir: 'Hayır, sil', baslik: 'Yarım kalan belge' });
  if (!ok) { taslakSil(k); return null; }
  return v.veri;
}

// Program açılınca: yarım kalan belge varsa haber ver
export function yarimKalanlariBildir(git) {
  const l = taslakListesi().filter((x) => !location.hash.startsWith(`#/${x.yol.split('?')[0]}`)); if (!l.length) return;
  const s = l[0];
  bildir(l.length > 1 ? `${l.length} yarım kalan belgeniz var (son: ${s.baslik}).` : `Yarım kalan belgeniz var: ${s.baslik}.`, 'bilgi', 12000,
    { eylem: { metin: 'Devam et', fn: () => git(s.yol) } });
}
