// İşler (bilgisayar): İş Havuzu, Takvim ve Tüm İşler tek sayfada.
// "Hepsi" bölümü üçünü yan yana widget olarak gösterir; diğer bölümler tam sayfa görünümüdür.
// Bölüm adresin sorgusunda tutulur (#/is-takip?b=ozet|havuz|takvim|isler); eski #/havuz, #/takvim, #/isler buraya yönlenir.
import { api } from '../api.js';
import { html, $, saat, tarih, durumRozet, sureMetni } from '../ui.js';
import { planlaPenceresi } from '../bilesen.js';

const BOLUMLER = [['ozet', 'Hepsi'], ['havuz', 'İş Havuzu'], ['takvim', 'Takvim'], ['isler', 'Tüm İşler']];
const SAKLA = 'is-takip-bolum2';
const GUNLER = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];

const kart = (baslik, icerik, { sag = '', sayi } = {}) => html`<div class="kart"><div class="kart-ust"><h3>${baslik}</h3>
  ${sayi !== undefined ? html`<span class="sayi-rozet">${sayi}</span>` : ''}${sag}</div><div class="kart-govde sifir">${icerik}</div></div>`;
const bos = (m) => html`<div class="mini-bos">${m}</div>`;
const gunBasi = (d) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
const haftaBasi = (d) => { const x = gunBasi(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const gunEkle = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const gunAnahtar = (d) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;

export default async function (el, params, ctx) {
  let b = ctx.sorgu?.b;
  if (!BOLUMLER.some(([k]) => k === b)) { try { b = localStorage.getItem(SAKLA); } catch { /* */ } }
  if (!BOLUMLER.some(([k]) => k === b)) b = 'ozet';
  try { localStorage.setItem(SAKLA, b); } catch { /* */ }

  el.innerHTML = String(html`<div class="sekmeler is-takip-bolumler" role="tablist">${BOLUMLER.map(([k, a]) => html`<button role="tab" data-bolum="${k}" class="${k === b ? 'aktif' : ''}" aria-selected="${k === b}">${a}${k === 'havuz' ? html` <b class="menu-sayac" data-sayac="havuz" hidden></b>` : ''}</button>`)}</div>
    <div class="is-takip-icerik sayfa-${b}"></div>`);
  const bolumeGit = (k) => { try { localStorage.setItem(SAKLA, k); } catch { /* */ } ctx.git(`is-takip?b=${k}`); };
  el.querySelector('.is-takip-bolumler').addEventListener('click', (e) => {
    const d = e.target.closest('[data-bolum]');
    if (d && d.dataset.bolum !== b) bolumeGit(d.dataset.bolum);
  });
  ctx.baslik?.('İşler');
  const icerik = el.querySelector('.is-takip-icerik');
  if (b === 'ozet') return ozet(icerik, ctx, bolumeGit);
  // Tam sayfa bölüm: alt sayfa kendi başlığını yazmasın (sekme adı "İşler" kalır)
  const alt = Object.create(ctx);
  alt.baslik = () => {};
  alt.sorgu = Object.fromEntries(Object.entries(ctx.sorgu || {}).filter(([k]) => k !== 'b'));
  const m = await import(`./${b}.js`);
  await m.default(icerik, params, alt);
}

// ---------- Hepsi: üç widget yan yana ----------
async function ozet(el, ctx, bolumeGit) {
  let hafta = haftaBasi(new Date());
  let havuz = []; let takvim = []; let isler = []; let q = '';

  const havuzKart = () => kart('İş havuzu', havuz.length ? html`<ul class="mini-liste wg-kaydir">${havuz.map((i) => html`<li class="${i.oncelik === 1 ? 'wg-acil' : ''}">
      <div class="ana-metin" data-git="is/${i.id}" style="cursor:pointer"><b>${i.oncelik === 1 ? '🔴 ' : ''}${i.baslik}</b><small>${i.unvan || 'Cari bağlı değil'} · ${sureMetni(i.bekleme_sn)} önce</small></div>
      <div class="btn-grup" style="flex-wrap:nowrap"><button class="btn ikincil kucuk" data-planla="${i.id}">📅 Planla</button>
        <button class="btn ikincil kucuk" data-teslim="${i.id}" title="Teslim et / Tamamla">✓</button></div></li>`)}</ul>` : bos('Havuz boş. 👍'),
  { sayi: havuz.length, sag: html`<button type="button" class="btn birincil kucuk wg-arti" data-havuz-ekle title="Havuza iş ekle" aria-label="Havuza iş ekle">＋</button><button type="button" class="btn ikincil kucuk" data-bolume="havuz">Havuz</button>` });

  const takvimKart = () => {
    const gunler = new Map();
    for (let i = 0; i < 7; i++) gunler.set(gunAnahtar(gunEkle(hafta, i)), []);
    for (const o of takvim) { const l = gunler.get(gunAnahtar(new Date(o.baslangic))); if (l) l.push(o); }
    const bugun = gunAnahtar(new Date());
    const bit = gunEkle(hafta, 6);
    const isSayi = takvim.filter((o) => o.tur === 'is').length;
    return kart('Takvim', html`<div class="it-hafta"><button type="button" class="btn-ikon" data-hafta="-1" aria-label="Önceki hafta">‹</button>
        <span>${hafta.getDate()} ${hafta.toLocaleDateString('tr-TR', { month: 'short' })} – ${bit.getDate()} ${bit.toLocaleDateString('tr-TR', { month: 'short', year: 'numeric' })}</span>
        <button type="button" class="btn-ikon" data-hafta="1" aria-label="Sonraki hafta">›</button>
        <button type="button" class="btn ikincil kucuk" data-hafta="0">Bu hafta</button></div>
      <div class="wg-kaydir it-gunler">${[...gunler.entries()].map(([k, l], i) => { const g = gunEkle(hafta, i); return html`<div class="it-gun ${k === bugun ? 'bugun' : ''} ${l.length ? '' : 'bos'}">
        <div class="it-gun-ad">${GUNLER[g.getDay()]} <small>${tarih(g)}</small>${k === bugun ? html` <span class="rozet mavi">Bugün</span>` : ''}</div>
        ${l.length ? html`<ul class="mini-liste">${l.map((o) => html`<li class="tikla" data-git="${o.tur === 'is' ? `is/${o.id}` : 'is-takip?b=takvim'}">
          <span class="saat">${o.tum_gun ? '—' : saat(o.baslangic)}</span>
          <div class="ana-metin"><b>${o.tur === 'not' ? '📌 ' : ''}${o.baslik}</b><small><span class="nokta" style="background:${o.renk || '#999'}"></span>${o.unvan || (o.tur === 'not' ? 'Takvim notu' : '')}</small></div>
          ${o.tur === 'is' ? durumRozet(o.durum) : ''}</li>`)}</ul>` : html`<div class="it-gun-bos">—</div>`}</div>`; })}</div>`,
    { sayi: isSayi, sag: html`<button type="button" class="btn ikincil kucuk" data-bolume="takvim">Takvim</button>` });
  };

  const islerKart = () => kart('Tüm işler', html`<div class="it-ara"><input type="search" data-it-ara placeholder="İş, cari, adres ya da iş no ara…" value="${q}" autocomplete="off"></div>
      ${isler.length ? html`<ul class="mini-liste wg-kaydir it-isler">${isler.map((i) => html`<li class="tikla" data-git="is/${i.id}">
        <div class="ana-metin"><b>${i.baslik}</b><small><span class="nokta" style="background:${i.ekip_renk || '#999'}"></span>${i.cari_unvan || 'Cari bağlı değil'} · #${i.id} · ${tarih(i.plan_baslangic || i.olusturma)}</small></div>
        ${durumRozet(i.durum)}</li>`)}</ul>` : bos(q ? 'Aramaya uyan iş yok.' : 'Henüz iş yok.')}`,
  { sag: html`<button type="button" class="btn ikincil kucuk" data-bolume="isler">Tümü</button>` });

  const ciz = () => {
    const odak = document.activeElement?.matches?.('[data-it-ara]');
    const konum = odak ? document.activeElement.selectionStart : null;
    el.innerHTML = String(html`<div class="izgara uc panel-izgara it-izgara">
      <div class="panel-sutun" data-it="havuz">${havuzKart()}</div>
      <div class="panel-sutun" data-it="takvim">${takvimKart()}</div>
      <div class="panel-sutun" data-it="isler">${islerKart()}</div></div>`);
    if (odak) { const i = $('[data-it-ara]', el); i.focus(); try { i.setSelectionRange(konum, konum); } catch { /* */ } }
  };
  const parcaCiz = (k, f) => { const s = $(`[data-it="${k}"]`, el); if (s) s.innerHTML = String(f()); };

  const takvimYukle = async () => { takvim = await api.get('/takvim', { bas: hafta.toISOString(), bit: gunEkle(hafta, 7).toISOString() }).catch(() => []); };
  const islerYukle = async () => { isler = await api.get('/isler', { limit: 60, ...(q ? { q } : {}) }).catch(() => []); };
  [havuz] = await Promise.all([api.get('/havuz').catch(() => []), takvimYukle(), islerYukle()]);
  ciz();

  let araZaman = null;
  el.addEventListener('input', (e) => {
    if (!e.target.matches('[data-it-ara]')) return;
    q = e.target.value.trim();
    clearTimeout(araZaman);
    araZaman = setTimeout(async () => {
      await islerYukle();
      const s = $('[data-it="isler"] .wg-kaydir, [data-it="isler"] .mini-bos', el);
      const tmp = document.createElement('div'); tmp.innerHTML = String(islerKart());
      const yeni = tmp.querySelector('.wg-kaydir, .mini-bos');
      if (s && yeni) s.replaceWith(yeni);
    }, 250);
  });
  el.addEventListener('click', async (e) => {
    const bl = e.target.closest('[data-bolume]');
    if (bl) return bolumeGit(bl.dataset.bolume);
    const h = e.target.closest('[data-hafta]');
    if (h) {
      const n = Number(h.dataset.hafta);
      hafta = n ? gunEkle(hafta, n * 7) : haftaBasi(new Date());
      await takvimYukle(); return parcaCiz('takvim', takvimKart);
    }
    if (e.target.closest('[data-havuz-ekle]')) { const { hizliIs } = await import('./havuz.js'); return hizliIs(ctx); }
    const te = e.target.closest('[data-teslim]');
    if (te) { const { teslimEtPenceresi } = await import('./havuz.js'); await teslimEtPenceresi(ctx, { id: Number(te.dataset.teslim) }); return; }
    const p = e.target.closest('[data-planla]');
    if (p) {
      const is = havuz.find((x) => x.id === Number(p.dataset.planla));
      if (await planlaPenceresi(ctx, is)) ctx.yenile();
      return;
    }
    const g = e.target.closest('[data-git]');
    if (g) ctx.git(g.dataset.git);
  });
}
