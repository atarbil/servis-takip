// Telefon arayüzü ortak parçaları
import { html } from '../ui.js';

// Alttan açılan işlem listesi; seçilen öğenin anahtarını döndürür (vazgeçilirse null)
export function islemListesi(baslik, ogeler) {
  return new Promise((coz) => {
    const d = document.createElement('dialog');
    d.className = 'mk-sayfacik';
    d.innerHTML = String(html`<div class="mk-sayfacik-ic"><div class="mk-sayfacik-tut"></div>${baslik ? html`<h4>${baslik}</h4>` : ''}
      ${ogeler.filter(Boolean).map((o) => html`<button type="button" data-k="${o.k}" class="${o.tehlike ? 'tehlike' : ''}">${o.ad}</button>`)}
      <button type="button" data-k="" class="vazgec">Vazgeç</button></div>`);
    document.body.append(d);
    let bitti = false;
    const kapat = (v) => { if (bitti) return; bitti = true; if (d.open) d.close(); d.remove(); coz(v || null); };
    d.addEventListener('click', (e) => {
      const b = e.target.closest('[data-k]');
      if (b) kapat(b.dataset.k);
      else if (e.target === d) kapat(null);
    });
    d.addEventListener('cancel', (e) => { e.preventDefault(); kapat(null); });
    d.showModal();
  });
}

// Üst çubuk düğmesi
export function ustDugme(metin, onclick, { etiket = metin, sinif = '' } = {}) {
  const b = document.createElement('button');
  b.type = 'button'; b.className = `mk-ust-dugme ${sinif}`; b.textContent = metin; b.setAttribute('aria-label', etiket);
  b.onclick = onclick;
  return b;
}

// Sayfadaki el içinde data-a="…" düğmesine tıklanmış gibi davranır (ortak işlem kodunu çalıştırmak için)
export function tetikle(el, nitelik, deger) {
  const b = document.createElement('button');
  b.type = 'button'; b.hidden = true; b.setAttribute(nitelik, deger);
  el.append(b); b.click(); b.remove();
}

// ---------- Belge satırı kaydırma (telefon): satırı sola çekince sağda [✎ Düzenle] [🗑 Sil] ----------
// kap: olay dinleyicisinin bağlanacağı kapsayıcı (sayfa); secici: satır öğesi (tr[data-i], .mf-kalem…)
// duzenle(satir) / sil(satir) çağrılır. Bir satır açılınca diğeri kapanır; dokununca kapanır.
export function satirKaydir(kap, { secici, duzenle, sil, aktifMi = () => true }) {
  const GEN = 156;
  let surukle = null; let acik = null; let panel = null;
  const panelKaldir = () => { panel?.remove(); panel = null; };
  const kapat = (s = acik) => { if (!s) return; s.style.transform = ''; setTimeout(() => s.classList.remove('kd-acik'), 180); if (acik === s) acik = null; setTimeout(() => { if (!acik) panelKaldir(); }, 180); };
  const panelKoy = (s) => {
    panelKaldir();
    const r = s.getBoundingClientRect();
    panel = document.createElement('div');
    panel.className = 'kd-panel';
    panel.style.cssText = `top:${r.top + window.scrollY}px;left:${r.right - GEN + window.scrollX}px;height:${r.height}px;width:${GEN}px`;
    panel.innerHTML = '<button type="button" class="kd-duzenle">✎<span>Düzenle</span></button><button type="button" class="kd-sil">🗑<span>Sil</span></button>';
    panel.querySelector('.kd-duzenle').onclick = (e) => { e.stopPropagation(); const x = acik; kapat(); if (x?.isConnected) duzenle(x); };
    panel.querySelector('.kd-sil').onclick = (e) => { e.stopPropagation(); const x = acik; kapat(); panelKaldir(); if (x?.isConnected) sil(x); };
    document.body.append(panel);
  };
  kap.addEventListener('touchstart', (e) => {
    if (!aktifMi()) return;
    const s = e.target.closest(secici);
    if (!s || e.touches.length !== 1 || e.target.closest('input, select, textarea')) return;
    if (acik && acik !== s) kapat();
    const t = e.touches[0];
    surukle = { s, x: t.clientX, y: t.clientY, bas: acik === s ? -GEN : 0, yon: null, dx: 0 };
  }, { passive: true });
  kap.addEventListener('touchmove', (e) => {
    if (!surukle) return;
    const t = e.touches[0]; const dx = t.clientX - surukle.x; const dy = t.clientY - surukle.y;
    if (!surukle.yon) { if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return; surukle.yon = Math.abs(dx) > Math.abs(dy) * 1.2 ? 'yatay' : 'dikey'; if (surukle.yon === 'yatay' && acik !== surukle.s) { panelKoy(surukle.s); surukle.s.classList.add('kd-acik'); } }
    if (surukle.yon !== 'yatay') return;
    if (e.cancelable) e.preventDefault();
    surukle.dx = dx;
    const x = Math.min(0, Math.max(-GEN - 30, surukle.bas + dx));
    surukle.s.style.transition = 'none'; surukle.s.style.transform = `translateX(${x}px)`;
  }, { passive: false });
  kap.addEventListener('touchend', () => {
    if (!surukle) return;
    const { s, bas, dx, yon } = surukle; surukle = null;
    s.style.transition = '';
    if (yon !== 'yatay') return;
    s.dataset.kaydirildi = '1'; setTimeout(() => { delete s.dataset.kaydirildi; }, 350);
    if (bas + dx < -GEN / 2) { s.style.transform = `translateX(-${GEN}px)`; s.classList.add('kd-acik'); acik = s; if (!panel) panelKoy(s); } else kapat(s);
  });
  // Kaydırma sonrası gelen tıklamayı yut; açık satıra dokununca kapat
  kap.addEventListener('click', (e) => {
    const s = e.target.closest(secici);
    if (s && (s.dataset.kaydirildi || acik === s)) { e.preventDefault(); e.stopImmediatePropagation(); if (!s.dataset.kaydirildi) kapat(s); return; }
    if (acik && !e.target.closest('.kd-panel')) kapat();
  }, true);
  window.addEventListener('scroll', () => { if (acik) kapat(); }, { passive: true });
}
