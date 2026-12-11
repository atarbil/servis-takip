// Listelerde belge önizleme: 👁 simgesi. Fare üzerine gelince küçük önizleme balonu; tıklayınca satır her zamanki gibi belgeyi açar.
// Dokunmatikte simgeye dokununca balon açılır ("Belgeyi aç" ile satıra gidilir).
import { api } from './api.js';
import { html, ham, para, tarih } from './ui.js';

const GOZ = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>';
// tur: fis | fisno | alis | teklif | resmi
export const goz = (tur, id) => html`<button type="button" class="belge-goz" data-belge-goz="${tur}:${id}" title="Önizle" aria-label="Önizle">${ham(GOZ)}</button>`;

const onbellek = new Map();
const al = (k) => {
  if (!onbellek.has(k)) {
    const [tur, ...id] = k.split(':');
    onbellek.set(k, api.get(`/belge-onizle/${tur}/${encodeURIComponent(id.join(':'))}`).catch((e) => { onbellek.delete(k); throw e; }));
    setTimeout(() => onbellek.delete(k), 60000); // belge değişmiş olabilir
  }
  return onbellek.get(k);
};
let balon = null; let zaman = null; let kapatZaman = null; let sonTur = 'mouse';
const kapat = () => { balon?.remove(); balon = null; };
const gizle = () => { clearTimeout(zaman); kapatZaman = setTimeout(kapat, 180); };

function icerik(b, dokunmatik) {
  const pr = (n) => (b.doviz && b.doviz !== 'TRY' ? `${Number(n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ${b.doviz}` : para(n || 0));
  const ilk = b.kalemler.slice(0, 7);
  const durum = { taslak: 'Taslak', onaylandi: 'Onaylı', iptal: 'İptal', gonderildi: 'Gönderildi', kabul: 'Kabul edildi', red: 'Reddedildi' }[b.durum] || '';
  return String(html`<div class="efl-balon-ust"><b>${b.unvan || '—'}</b><small>${b.tur_ad} · ${b.no || ''} · ${tarih(b.tarih)}${durum ? ` · ${durum}` : ''}</small></div>
    <div class="efl-balon-kalem">${ilk.length ? ilk.map((k) => html`<div><span>${k.ad || '—'}</span><small>${(k.miktar ?? 0).toLocaleString('tr-TR')} ${k.birim || ''} × ${pr(k.birim_fiyat)}</small><b>${pr(k.tutar)}</b></div>`) : html`<div class="soluk">Kalem yok</div>`}
      ${b.kalemler.length > ilk.length ? html`<div class="soluk">+ ${b.kalemler.length - ilk.length} kalem daha</div>` : ''}</div>
    <div class="efl-balon-alt"><span>KDV <b>${pr(b.kdv)}</b></span><span>Toplam <b>${pr(b.genel)}</b></span></div>
    ${dokunmatik ? html`<div class="belge-balon-dugme"><button type="button" class="btn ikincil kucuk" data-balon-kapat>Kapat</button><button type="button" class="btn birincil kucuk" data-balon-ac>Belgeyi aç</button></div>`
      : html`<div class="efl-balon-ipucu">Tıklayınca belge açılır</div>`}`);
}

function goster(btn, dokunmatik) {
  clearTimeout(kapatZaman); clearTimeout(zaman);
  zaman = setTimeout(async () => {
    const k = btn.dataset.belgeGoz;
    if (!balon) {
      balon = document.createElement('div'); balon.className = 'efl-balon belge-balon'; document.body.appendChild(balon);
      balon.onmouseenter = () => clearTimeout(kapatZaman); balon.onmouseleave = () => { if (!balon?.classList.contains('dokunmatik')) gizle(); };
    }
    balon.classList.toggle('dokunmatik', dokunmatik);
    balon.dataset.k = k; balon._btn = btn;
    const yerlestir = () => {
      if (!balon) return;
      if (dokunmatik) { balon.style.left = `${Math.max(8, (window.innerWidth - balon.offsetWidth) / 2)}px`; balon.style.top = `${Math.max(8, (window.innerHeight - balon.offsetHeight) / 2)}px`; return; }
      const r = btn.getBoundingClientRect(); const w = balon.offsetWidth; const h = balon.offsetHeight;
      let left = r.right + 10; if (left + w > window.innerWidth - 8) left = r.left - w - 10; if (left < 8) left = 8;
      const top = Math.max(8, Math.min(window.innerHeight - h - 8, r.top + r.height / 2 - h / 2));
      balon.style.left = `${left}px`; balon.style.top = `${top}px`;
    };
    balon.innerHTML = '<div class="efl-balon-yuk">Yükleniyor…</div>'; yerlestir();
    try {
      const b = await al(k); if (!balon || balon.dataset.k !== k) return;
      balon.innerHTML = icerik(b, dokunmatik); yerlestir();
    } catch (e) { if (balon) { balon.innerHTML = String(html`<div class="efl-balon-yuk">${e.message}</div>`); yerlestir(); } }
  }, dokunmatik ? 0 : 350);
}

if (!window.__belgeGoz) {
  window.__belgeGoz = true;
  document.addEventListener('pointerdown', (e) => { sonTur = e.pointerType || 'mouse'; }, true);
  document.addEventListener('pointerover', (e) => { const g = e.target.closest?.('[data-belge-goz]'); if (g && e.pointerType === 'mouse') goster(g, false); });
  document.addEventListener('pointerout', (e) => { const g = e.target.closest?.('[data-belge-goz]'); if (g && e.pointerType === 'mouse' && !g.contains(e.relatedTarget)) gizle(); });
  document.addEventListener('click', (e) => {
    if (balon?.classList.contains('dokunmatik')) {
      if (e.target.closest('[data-balon-ac]')) { const btn = balon._btn; kapat(); e.stopPropagation(); btn?.closest('[data-git], [data-ac], [data-resmi], [data-belge], tr, .tikla')?.click(); return; }
      if (e.target.closest('[data-balon-kapat]') || !e.target.closest('.belge-balon')) { kapat(); if (!e.target.closest('[data-belge-goz]')) { e.stopPropagation(); e.preventDefault(); return; } }
    }
    const g = e.target.closest('[data-belge-goz]');
    if (!g) { if (balon && !e.target.closest('.belge-balon')) kapat(); return; }
    if (sonTur !== 'mouse') { e.stopPropagation(); e.preventDefault(); goster(g, true); return; } // dokunmatik: önizle
    kapat(); // fare: satırın kendi tıklaması belgeyi açar
  }, true);
  window.addEventListener('hashchange', kapat);
  window.addEventListener('scroll', () => { if (balon && !balon.classList.contains('dokunmatik')) kapat(); }, true);
}
