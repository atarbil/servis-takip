// Belge satırlarında (satış fişi, alış faturası, teklif / proforma) stoklu kaleme sağ tıklayınca: stok kartını düzenle / aç.
// Satır öğesinde data-urun="<ürün id>" olmalı. Telefonda (Android) uzun basınca da açılır.
import { api } from './api.js';
import { html, bildir } from './ui.js';

// Bir stok kartı düzenlenince (urunFormu 'urun-guncellendi' olayı) sayfadaki belge satırlarını güncellemek için.
// el sayfadan kalkınca dinleyici kendini kaldırır.
export function urunGuncellenince(el, fn) {
  const d = (e) => { if (!el.isConnected) { window.removeEventListener('urun-guncellendi', d); return; } fn(e.detail); };
  window.addEventListener('urun-guncellendi', d);
}

let menu = null;
const kapat = () => { menu?.remove(); menu = null; };

async function duzenle(id) {
  try {
    const u = await api.get(`/urunler/${id}`);
    const { urunFormu } = await import('./bilesen.js');
    const r = await urunFormu(u);
    if (r) bildir(`"${r.ad}" stok kartı kaydedildi; açık belgelerde maliyet, kod ve birim güncellendi (satır adı ve satış fiyatı değişmez).`, 'basari', 5000);
  } catch (e) { bildir(e.message, 'hata'); }
}

if (!window.__urunSagTik) {
  window.__urunSagTik = true;
  document.addEventListener('contextmenu', (e) => {
    const s = e.target.closest?.('[data-urun]');
    if (!s || !s.dataset.urun || e.target.closest('input, textarea, select')) return; // kutu içinde tarayıcının kendi menüsü (yapıştır vb.)
    e.preventDefault(); kapat();
    const id = s.dataset.urun;
    menu = document.createElement('div'); menu.className = 'sag-menu'; menu.setAttribute('role', 'menu');
    menu.innerHTML = String(html`<button type="button" role="menuitem" data-m="duzenle">✎ Stok kartını düzenle</button>
      <button type="button" role="menuitem" data-m="ac">📦 Stok kartını aç</button>`);
    document.body.appendChild(menu);
    const w = menu.offsetWidth; const h = menu.offsetHeight;
    menu.style.left = `${Math.min(e.clientX, window.innerWidth - w - 6)}px`;
    menu.style.top = `${Math.min(e.clientY, window.innerHeight - h - 6)}px`;
    menu.onclick = (ev) => {
      const m = ev.target.closest('[data-m]')?.dataset.m; if (!m) return;
      kapat();
      if (m === 'duzenle') duzenle(id); else location.hash = `#/urun/${id}`;
    };
    menu.querySelector('button').focus();
  });
  document.addEventListener('pointerdown', (e) => { if (menu && !e.target.closest('.sag-menu')) kapat(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') kapat(); });
  window.addEventListener('scroll', kapat, true);
  window.addEventListener('hashchange', kapat);
}
