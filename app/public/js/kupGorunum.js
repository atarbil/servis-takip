// Liste sayfalarında "küp görünüm": tablo satırları kart kart ızgarada. Sayfa başlığına ▦ / ☰ düğmesi eklenir;
// tercih sayfa başına bu cihazda saklanır. Sayfaların kodu değişmez: tablonun kendisi CSS ile kart olur
// (etiketler data-et'ten; yoksa sütun başlığından doldurulur), satır tıklamaları aynen çalışır.
const LISTE_SAYFALARI = new Set(['is-takip', 'cariler', 'urunler', 'isler', 'havuz', 'dis-servis', 'fisler', 'teklifler', 'alislar',
  'efatura', 'resmi-yukle', 'resmi-faturalar', 'kasa', 'envanter', 'fiyatlandirma', 'silinenler']);
const IKON_KUP = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>';
const IKON_LISTE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h12M8 12h12M8 18h12"/><circle cx="4" cy="6" r="1" fill="currentColor"/><circle cx="4" cy="12" r="1" fill="currentColor"/><circle cx="4" cy="18" r="1" fill="currentColor"/></svg>';

const rota = () => {
  const h = location.hash.replace(/^#\/?/, ''); const r = h.split(/[/?]/)[0] || 'panel';
  if (r !== 'is-takip') return r;
  const b = new URLSearchParams(h.split('?')[1] || '').get('b'); return b ? `is-takip-${b}` : r; // İş takip: her bölüm ayrı tercih
};
const listeMi = (r) => LISTE_SAYFALARI.has(r.startsWith('is-takip') ? 'is-takip' : r);
const anahtar = (r) => `kup-gorunum-${r}`;
const acikMi = (r) => { try { return localStorage.getItem(anahtar(r)) === '1'; } catch { return false; } };
const yaz = (r, v) => { try { localStorage.setItem(anahtar(r), v ? '1' : '0'); } catch { /* */ } };

// data-et olmayan hücrelere sütun başlığını etiket olarak yaz (küp kartında "Etiket: değer")
function etiketle(tablo) {
  const basliklar = [...tablo.querySelectorAll('thead th')].map((th) => th.textContent.replace(/[▲▼↑↓⇅]/g, '').trim());
  if (!basliklar.length) return;
  tablo.querySelectorAll('tbody tr').forEach((tr) => {
    let i = 0;
    for (const td of tr.children) {
      if (!td.hasAttribute('data-et') && basliklar[i] !== undefined) td.setAttribute('data-et', basliklar[i]);
      i += Number(td.getAttribute('colspan')) || 1;
    }
  });
}

function tara() {
  const sayfa = document.getElementById('sayfa'); if (!sayfa) return;
  const r = rota();
  const tablolar = listeMi(r) ? [...sayfa.querySelectorAll('table.tablo')].filter((t) => !t.closest('dialog')) : [];
  const ust = sayfa.querySelector('.sayfa-ust');
  let btn = sayfa.querySelector('.kup-dugme');
  if (!tablolar.length || !ust) { btn?.remove(); sayfa.classList.remove('kup'); return; }
  const acik = acikMi(r);
  sayfa.classList.toggle('kup', acik);
  if (acik) tablolar.forEach(etiketle);
  if (!btn || btn.parentElement !== ust) {
    btn?.remove();
    btn = document.createElement('button'); btn.type = 'button'; btn.className = 'kup-dugme';
    const bosluk = ust.querySelector('.bosluk');
    if (bosluk) bosluk.after(btn); else ust.append(btn);
    btn.addEventListener('click', () => { yaz(rota(), !acikMi(rota())); tara(); });
  }
  const yeniBaslik = acik ? 'Liste görünümü' : 'Küp görünüm';
  if (btn.title !== yeniBaslik) {
    btn.title = yeniBaslik; btn.setAttribute('aria-label', yeniBaslik); btn.setAttribute('aria-pressed', String(acik));
    btn.innerHTML = acik ? IKON_LISTE : IKON_KUP;
  }
}

let bekleyen = false;
export function kupGorunumBaslat() {
  const gozle = () => { if (bekleyen) return; bekleyen = true; requestAnimationFrame(() => { bekleyen = false; tara(); }); };
  new MutationObserver(gozle).observe(document.body, { childList: true, subtree: true });
  addEventListener('hashchange', gozle);
  gozle();
}
