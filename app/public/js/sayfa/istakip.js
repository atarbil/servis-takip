// İşler: İş Havuzu, Takvim ve Tüm İşler tek sayfada, üç bölüm (bilgisayar görünümü).
// Bölüm adresin sorgusunda tutulur (#/is-takip?b=havuz|takvim|isler); eski #/havuz, #/takvim, #/isler adresleri buraya yönlenir.
import { html } from '../ui.js';

const BOLUMLER = [['havuz', 'İş Havuzu'], ['takvim', 'Takvim'], ['isler', 'Tüm İşler']];
const SAKLA = 'is-takip-bolum';

export default async function (el, params, ctx) {
  let b = ctx.sorgu?.b;
  if (!BOLUMLER.some(([k]) => k === b)) { try { b = localStorage.getItem(SAKLA); } catch { /* */ } }
  if (!BOLUMLER.some(([k]) => k === b)) b = 'havuz';
  try { localStorage.setItem(SAKLA, b); } catch { /* */ }
  const sorgu = Object.entries(ctx.sorgu || {}).filter(([k]) => k !== 'b');

  el.innerHTML = String(html`<div class="sekmeler is-takip-bolumler" role="tablist">${BOLUMLER.map(([k, a]) => html`<button role="tab" data-bolum="${k}" class="${k === b ? 'aktif' : ''}" aria-selected="${k === b}">${a}${k === 'havuz' ? html` <b class="menu-sayac" data-sayac="havuz" hidden></b>` : ''}</button>`)}</div>
    <div class="is-takip-icerik sayfa-${b}"></div>`);
  el.querySelector('.is-takip-bolumler').addEventListener('click', (e) => {
    const d = e.target.closest('[data-bolum]');
    if (!d || d.dataset.bolum === b) return;
    try { localStorage.setItem(SAKLA, d.dataset.bolum); } catch { /* */ }
    ctx.git(`is-takip?b=${d.dataset.bolum}`);
  });
  ctx.baslik?.('İşler');
  // Alt sayfa kendi başlığını yazmasın: sekme adı "İşler" kalır
  const alt = Object.create(ctx);
  alt.baslik = () => {};
  alt.sorgu = Object.fromEntries(sorgu);
  const m = await import(`./${b}.js`);
  const icerik = el.querySelector('.is-takip-icerik');
  await m.default(icerik, params, alt);
}
