import { api } from '../api.js';
import { html, $, tarih, bakiyeHucre, debounce, csvIndir, gorunumAnahtari, parcaliCiz, para } from '../ui.js';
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
    <div class="ozet-kutular" id="c-ozet"></div>
    <div class="filtre">
      <input type="search" id="q" placeholder="Ara: ad, telefon, kod…" autofocus>
      <button class="btn ikincil gorunum-dugme mb-kal" id="gorunum" type="button">▦</button>
      <select id="tip"><option value="">Tümü</option><option value="musteri" selected>Müşteriler</option><option value="tedarikci">Tedarikçiler</option></select>
      <label class="kutu-sec" style="margin:0"><input type="checkbox" id="bakiyeli"> Sadece bakiyesi olanlar</label>
      <label class="kutu-sec" style="margin:0"><input type="checkbox" id="pasif"> Pasifleri göster</label>
      ${ctx.mobil ? '' : html`<button class="btn ikincil mb-kal" id="bol" type="button" title="Listeyi böl: tıklanan cari sağda açılır, listeden çıkmadan gezilir">◫ Böl</button>`}
      <select id="sira" class="yalniz-mobil" aria-label="Sıralama">${Object.entries(SIRA_ADI).map(([d, a]) => html`<option value="${d}" ${d === f.sira ? 'selected' : ''}>${a}</option>`)}</select>
    </div>
    <div class="bolme" id="bolme"><div class="kart bolme-sol"><div class="tablo-kap" id="liste"></div></div><aside class="kart bolme-sag" id="detay" hidden></aside></div>`);
  // Bölme: açıkken satıra tıklayınca cari sağdaki panelde açılır (kişiye özel hatırlanır)
  let bol = false; try { bol = !ctx.mobil && localStorage.getItem('cariler-bol') === '1'; } catch { /* */ }
  let secili = null;
  const bolUygula = () => { $('#bolme', el).classList.toggle('acik', bol); $('#bol', el)?.classList.toggle('aktif', bol); $('#detay', el).hidden = !bol; if (bol && !secili) $('#detay', el).innerHTML = '<div class="mini-bos">Soldan bir cari seçin.</div>'; };
  gorunumAnahtari($('#gorunum', el), $('#liste', el), 'cariler');
  let veri = [];
  const ciz = async () => {
    veri = await api.get('/cariler', f);
    const toplam = veri.reduce((a, c) => a + Number(c.bakiye), 0);
    // Özet kutuları (listedeki carilere göre)
    const borclu = veri.filter((c) => Number(c.bakiye) > 0.004); const alacakli = veri.filter((c) => Number(c.bakiye) < -0.004);
    const top = (l) => l.reduce((a, c) => a + Math.abs(Number(c.bakiye)), 0);
    $('#c-ozet', el).innerHTML = String(html`<div class="ozet-kutu"><small>Toplam alacak</small><b class="borc">${para(top(borclu))}</b><em>${borclu.length} cari size borçlu</em></div>
      <div class="ozet-kutu"><small>Toplam borç</small><b class="alacak">${para(top(alacakli))}</b><em>${alacakli.length} cariye borçlusunuz</em></div>
      <div class="ozet-kutu"><small>Net bakiye</small><b>${bakiyeHucre(toplam)}</b><em>${veri.length} cari listede</em></div>`);
    $('#liste', el).innerHTML = String(html`<table class="tablo mobil-kart"><thead><tr>${siraBaslik('unvan', 'Ünvan')}<th>Telefon</th><th>Bölge</th><th>Son hareket</th>${siraBaslik('bakiye', 'Bakiye', 'sayi')}</tr></thead><tbody>
      ${veri.length ? '' : html`<tr><td colspan="5" class="bos-durum">Cari bulunamadı</td></tr>`}</tbody>
      ${veri.length ? html`<tfoot><tr><td colspan="4" data-et="">${veri.length} cari · net bakiye</td><td class="sayi" data-et="Toplam">${bakiyeHucre(toplam)}</td></tr></tfoot>` : ''}</table>
      <p class="soluk" style="padding:.5rem 1rem;margin:0;font-size:.82rem">(B) cari size borçlu · (A) siz cariye borçlusunuz</p>`);
    parcaliCiz($('#liste tbody', el), veri, satirHtml, { gozcuYeri: $('#liste table', el).parentElement });
  };
  const satirHtml = (c) => html`<tr class="tikla ${secili === c.id ? 'secili' : ''}" data-git="cari/${c.id}" data-cari="${c.id}">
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
  async function detayAc(id) {
    secili = id; el.querySelectorAll('tr.secili').forEach((x) => x.classList.remove('secili')); el.querySelector(`tr[data-cari="${id}"]`)?.classList.add('secili');
    const d = $('#detay', el); d.innerHTML = '<div class="mini-bos">Yükleniyor…</div>';
    try {
      const yil = new Date().getFullYear();
      const [c, e] = await Promise.all([api.get(`/cariler/${id}`), api.get(`/cariler/${id}/ekstre`, { bas: `${yil - 1}-01-01`, bit: `${yil}-12-31` })]);
      if (secili !== id) return;
      const son = (e.satirlar || []).filter((x) => x.tarih).slice(-8).reverse();
      const b = Number(c.bakiye);
      d.innerHTML = String(html`<div class="cd-ust"><small>${c.tip === 'tedarikci' ? 'Tedarikçi' : c.tip === 'her_ikisi' ? 'Müşteri + tedarikçi' : 'Müşteri'}${c.ilce || c.il ? ` · ${[c.ilce, c.il].filter(Boolean).join(' / ')}` : ''}</small>
          <h3>${c.unvan}</h3>
          <div class="cd-dugmeler"><button class="btn birincil kucuk" data-cd="fis">+ Satış fişi</button><button class="btn ikincil kucuk" data-cd="tahsilat">${c.tip === 'tedarikci' ? 'Ödeme' : 'Tahsilat'}</button><button class="btn ikincil kucuk" data-cd="ac">Cari kartı ›</button></div></div>
        <div class="cd-bakiye ${b > 0.004 ? 'borc' : b < -0.004 ? 'alacak' : ''}"><small>Bakiye</small><b>${bakiyeHucre(b)}</b>
          ${c.son_tahsilat ? html`<em>Son tahsilat ${tarih(c.son_tahsilat)}</em>` : ''}${c.vadesi_gecen?.gecikmis_tutar ? html`<em class="kirmizi-yazi">Vadesi geçen ${para(c.vadesi_gecen.gecikmis_tutar)}</em>` : ''}</div>
        <dl class="cd-bilgi">
          ${c.telefon ? html`<dt>Telefon</dt><dd><a href="tel:${c.telefon}">${c.telefon}</a></dd>` : ''}
          ${c.yetkili ? html`<dt>Yetkili</dt><dd>${c.yetkili}</dd>` : ''}
          ${c.vergi_no ? html`<dt>Vergi no</dt><dd>${c.vergi_no}${c.vergi_dairesi ? ` · ${c.vergi_dairesi}` : ''}</dd>` : ''}
          ${c.eposta ? html`<dt>E-posta</dt><dd>${c.eposta}</dd>` : ''}
          ${c.adres ? html`<dt>Adres</dt><dd>${c.adres}</dd>` : ''}
        </dl>
        <h4>Son hareketler</h4>
        <div class="cd-hareket">${son.length ? son.map((x) => html`<div><span>${tarih(x.tarih)} · ${x.aciklama || x.belge_no || x.tur || ''}</span><b class="${Number(x.alacak) > 0 ? 'alacak' : ''}">${Number(x.borc) > 0 ? para(x.borc) : `−${para(x.alacak)}`}</b></div>`) : html`<div class="soluk">Hareket yok.</div>`}</div>`);
    } catch (err) { d.innerHTML = String(html`<div class="mini-bos">${err.message}</div>`); }
  }
  $('#detay', el).addEventListener('click', async (e) => {
    const b = e.target.closest('[data-cd]'); if (!b || !secili) return;
    if (b.dataset.cd === 'ac') return ctx.git(`cari/${secili}`);
    const c = await api.get(`/cariler/${secili}`);
    if (b.dataset.cd === 'fis') { const { yeniSatisFisi } = await import('../bilesen.js'); return yeniSatisFisi(ctx, { cari: c }); }
    if (b.dataset.cd === 'tahsilat') { const { finansPenceresi } = await import('../bilesen.js'); if (await finansPenceresi(c.tip === 'tedarikci' ? 'odeme' : 'tahsilat', { cari: c })) { await ciz(); detayAc(c.id); } }
  });
  $('#bol', el)?.addEventListener('click', () => { bol = !bol; try { localStorage.setItem('cariler-bol', bol ? '1' : '0'); } catch { /* */ } bolUygula(); });
  el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-git]'); if (!t) return;
    if (bol && t.dataset.cari && !e.ctrlKey && !e.metaKey) { detayAc(Number(t.dataset.cari)); return; }
    ctx.git(t.dataset.git);
  });
  el.addEventListener('dblclick', (e) => { const t = e.target.closest('tr[data-cari]'); if (t && bol) ctx.git(t.dataset.git); });
  bolUygula();
  await ciz();
}
