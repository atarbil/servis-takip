import { api } from '../api.js';
import { html, $, tarih, bakiyeHucre, debounce, csvIndir, gorunumAnahtari, parcaliCiz } from '../ui.js';
import { cariFormu } from '../bilesen.js';

export default async function (el, _p, ctx) {
  ctx.baslik('Cariler');
  // Açılışta Müşteriler (müşteri + her ikisi) seçili gelir
  let sira = 'unvan'; try { sira = localStorage.getItem('cariler-sira') || 'unvan'; } catch { /* */ }
  const f = { q: '', tip: 'musteri', bakiyeli: '', pasif: '', sira };
  // Başlığa basınca: Ünvan A→Z / Z→A, Bakiye büyükten küçüğe / küçükten büyüğe
  const SIRA_ADI = { unvan: 'Ünvan A → Z', unvan_ters: 'Ünvan Z → A', bakiye: 'Bakiye büyükten küçüğe', bakiye_ters: 'Bakiye küçükten büyüğe' };
  const siraBaslik = (alan, ad, sinif = '') => {
    const acik = f.sira === alan || f.sira === alan + '_ters';
    const ok = acik ? (f.sira.endsWith('_ters') ? (alan === 'bakiye' ? ' ▲' : ' ▼') : (alan === 'bakiye' ? ' ▼' : ' ▲')) : '';
    return html`<th class="${sinif} sirali${acik ? ' acik' : ''}" data-sira="${alan}" title="Sırala">${ad}<span class="sira-ok">${ok || ' ↕'}</span></th>`;
  };
  const siraSec = (s) => { f.sira = s; try { localStorage.setItem('cariler-sira', s); } catch { /* */ } const sec = $('#sira', el); if (sec) sec.value = s; ciz(); };
  el.innerHTML = String(html`
    <div class="sayfa-ust"><h2>Cariler</h2><span class="bosluk"></span>
      <button class="btn ikincil" id="csv">Excel'e aktar</button><button class="btn birincil" id="yeni">+ Yeni cari</button></div>
    <div class="filtre">
      <input type="search" id="q" placeholder="Ara: ad, telefon, kod…" autofocus>
      <button class="btn ikincil gorunum-dugme mb-kal" id="gorunum" type="button">▦</button>
      <select id="tip"><option value="">Tümü</option><option value="musteri" selected>Müşteriler</option><option value="tedarikci">Tedarikçiler</option></select>
      <label class="kutu-sec" style="margin:0"><input type="checkbox" id="bakiyeli"> Sadece bakiyesi olanlar</label>
      <label class="kutu-sec" style="margin:0"><input type="checkbox" id="pasif"> Pasifleri göster</label>
      <select id="sira" class="yalniz-mobil" aria-label="Sıralama">${Object.entries(SIRA_ADI).map(([d, a]) => html`<option value="${d}" ${d === f.sira ? 'selected' : ''}>${a}</option>`)}</select>
    </div>
    <div class="kart"><div class="tablo-kap" id="liste"></div></div>`);
  gorunumAnahtari($('#gorunum', el), $('#liste', el), 'cariler');
  let veri = [];
  const ciz = async () => {
    veri = await api.get('/cariler', f);
    const toplam = veri.reduce((a, c) => a + Number(c.bakiye), 0);
    $('#liste', el).innerHTML = String(html`<table class="tablo mobil-kart"><thead><tr>${siraBaslik('unvan', 'Ünvan')}<th>Telefon</th><th>Bölge</th><th>Son hareket</th>${siraBaslik('bakiye', 'Bakiye', 'sayi')}</tr></thead><tbody>
      ${veri.length ? '' : html`<tr><td colspan="5" class="bos-durum">Cari bulunamadı</td></tr>`}</tbody>
      ${veri.length ? html`<tfoot><tr><td colspan="4" data-et="">${veri.length} cari · net bakiye</td><td class="sayi" data-et="Toplam">${bakiyeHucre(toplam)}</td></tr></tfoot>` : ''}</table>
      <p class="soluk" style="padding:.5rem 1rem;margin:0;font-size:.82rem">(B) cari size borçlu · (A) siz cariye borçlusunuz</p>`);
    parcaliCiz($('#liste tbody', el), veri, satirHtml, { gozcuYeri: $('#liste table', el).parentElement });
  };
  const satirHtml = (c) => html`<tr class="tikla" data-git="cari/${c.id}">
        <td class="ana-hucre" data-et="">${c.unvan}${c.tip === 'tedarikci' ? html` <span class="rozet">Tedarikçi</span>` : c.tip === 'her_ikisi' ? html` <span class="rozet">M+T</span>` : ''}${!c.aktif ? html` <span class="rozet kirmizi">Pasif</span>` : ''}
          ${c.yetkili ? html`<div class="alt-satir">${c.yetkili}</div>` : ''}</td>
        <td data-et="Telefon">${c.telefon || ''}</td><td data-et="Bölge">${[c.ilce, c.il].filter(Boolean).join(' / ')}</td>
        <td data-et="Son hareket">${c.son_hareket ? tarih(c.son_hareket) : ''}</td>
        <td data-et="Bakiye" class="sayi">${bakiyeHucre(c.bakiye)}</td></tr>`;
  $('#q', el).addEventListener('input', debounce((e) => { f.q = e.target.value; ciz(); }, 250));
  $('#tip', el).onchange = (e) => { f.tip = e.target.value; ciz(); };
  $('#bakiyeli', el).onchange = (e) => { f.bakiyeli = e.target.checked ? '1' : ''; ciz(); };
  $('#pasif', el).onchange = (e) => { f.pasif = e.target.checked ? '1' : ''; ciz(); };
  $('#yeni', el).onclick = async () => { const c = await cariFormu(); if (c) ctx.git(`cari/${c.id}`); };
  $('#csv', el).onclick = () => csvIndir('cariler', ['Kod', 'Ünvan', 'Tür', 'Telefon', 'İl', 'İlçe', 'Bakiye'],
    veri.map((c) => [c.kod, c.unvan, c.tip, c.telefon, c.il, c.ilce, Number(c.bakiye)]));
  $('#sira', el).onchange = (e) => siraSec(e.target.value);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('th[data-sira]');
    if (b) { const a = b.dataset.sira; siraSec(f.sira === a ? a + '_ters' : a); }
  });
  el.addEventListener('click', (e) => { const t = e.target.closest('[data-git]'); if (t) ctx.git(t.dataset.git); });
  await ciz();
}
