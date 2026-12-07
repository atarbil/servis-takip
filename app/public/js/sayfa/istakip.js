// İşler (bilgisayar): İş Havuzu, Takvim ve Tüm İşler tek sayfada.
// "Hepsi" bölümü üçünü yan yana widget olarak gösterir; diğer bölümler tam sayfa görünümüdür.
// Bölüm adresin sorgusunda tutulur (#/is-takip?b=ozet|havuz|takvim|isler); eski #/havuz, #/takvim, #/isler buraya yönlenir.
import { api } from '../api.js';
import { html, $, saat, tarih, durumRozet, sureMetni } from '../ui.js';
import { planlaPenceresi } from '../bilesen.js';

const BOLUMLER = [['ozet', 'Hepsi'], ['havuz', 'İş Havuzu'], ['takvim', 'Takvim'], ['isler', 'Tüm İşler']];
const SAKLA = 'is-takip-bolum2';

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

  const havuzKart = () => kart('İş havuzu', havuz.length ? html`<ul class="mini-liste wg-kaydir">${havuz.map((i) => html`<li class="${i.oncelik === 1 ? 'wg-acil' : ''} it-surukle" draggable="true" data-surukle="h${i.id}" title="Takvimde bir güne sürükleyip bırakın">
      <div class="ana-metin" data-git="is/${i.id}" style="cursor:pointer"><b>${i.oncelik === 1 ? '🔴 ' : ''}${i.baslik}</b><small>${i.unvan || 'Cari bağlı değil'} · ${sureMetni(i.bekleme_sn)} önce</small></div>
      <div class="btn-grup" style="flex-wrap:nowrap"><button class="btn ikincil kucuk" data-planla="${i.id}">📅 Planla</button>
        <button class="btn ikincil kucuk" data-teslim="${i.id}" title="Teslim et / Tamamla">✓</button></div></li>`)}</ul>` : bos('Havuz boş. 👍'),
  { sayi: havuz.length, sag: html`<button type="button" class="btn birincil kucuk wg-arti" data-havuz-ekle title="Havuza iş ekle" aria-label="Havuza iş ekle">＋</button><button type="button" class="btn ikincil kucuk" data-bolume="havuz">Havuz</button>` });

  // Takvim: iki hafta alt alta, kare kare günler
  const takvimKart = () => {
    const gunler = new Map();
    for (let i = 0; i < 14; i++) gunler.set(gunAnahtar(gunEkle(hafta, i)), []);
    for (const o of takvim) { const l = gunler.get(gunAnahtar(new Date(o.baslangic))); if (l) l.push(o); }
    const bugun = gunAnahtar(new Date());
    const bit = gunEkle(hafta, 13);
    const isSayi = takvim.filter((o) => o.tur === 'is').length;
    const ay = (d) => d.toLocaleDateString('tr-TR', { month: 'short' });
    return kart('Takvim', html`<div class="it-hafta"><button type="button" class="btn-ikon" data-hafta="-1" aria-label="Önceki hafta">‹</button>
        <span>${hafta.getDate()} ${ay(hafta)} – ${bit.getDate()} ${ay(bit)} ${bit.getFullYear()}</span>
        <button type="button" class="btn-ikon" data-hafta="1" aria-label="Sonraki hafta">›</button>
        <button type="button" class="btn ikincil kucuk" data-hafta="0">Bugün</button></div>
      <div class="it-ipucu">Havuzdaki işi bir güne sürükleyip bırakın; takvimdeki işi başka güne sürükleyerek taşıyın.</div>
      <div class="it-takvim">${['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'].map((g) => html`<div class="it-gb">${g}</div>`)}
        ${[...gunler.entries()].map(([k, l], i) => { const g = gunEkle(hafta, i); return html`<div data-gun="${i}" class="it-kare ${k === bugun ? 'bugun' : ''} ${g < gunBasi(new Date()) ? 'gecmis' : ''} ${i % 7 > 4 ? 'haftasonu' : ''}">
          <div class="it-kare-no">${g.getDate()}${g.getDate() === 1 || i === 0 ? html` <small>${ay(g)}</small>` : ''}</div>
          ${l.map((o) => html`<div draggable="${o.tur === 'is' && ['planlandi', 'sahada'].includes(o.durum) ? 'true' : 'false'}" data-surukle="${o.tur === 'is' ? 't' + o.id : ''}" class="it-olay ${o.tur === 'not' ? 'not' : ''} ${['tamamlandi', 'fis_kesildi'].includes(o.durum) ? 'bitti' : ''}" data-git="${o.tur === 'is' ? `is/${o.id}` : 'is-takip?b=takvim'}"
            style="border-left-color:${o.renk || '#64748b'}" title="${o.baslik}${o.unvan ? ' · ' + o.unvan : ''}">${o.tum_gun ? '' : html`<b>${saat(o.baslangic)}</b> `}${o.baslik}</div>`)}</div>`; })}</div>`,
    { sayi: isSayi, sag: html`<button type="button" class="btn ikincil kucuk" data-bolume="takvim">Takvim</button>` });
  };

  // Tamamlanan işler (en yeniler üstte)
  const islerKart = () => kart('Tamamlanan işler', html`<div class="it-ara"><input type="search" data-it-ara placeholder="Tamamlananlarda ara…" value="${q}" autocomplete="off"></div>
      ${isler.length ? html`<ul class="mini-liste wg-kaydir it-isler">${isler.map((i) => html`<li class="tikla" data-git="is/${i.id}">
        <div class="ana-metin"><b>${i.baslik}</b><small><span class="nokta" style="background:${i.ekip_renk || '#999'}"></span>${i.cari_unvan || 'Cari bağlı değil'} · #${i.id} · ${tarih(i.bitis_zamani || i.plan_baslangic || i.olusturma)}</small></div>
        ${durumRozet(i.durum)}</li>`)}</ul>` : bos(q ? 'Aramaya uyan tamamlanmış iş yok.' : 'Henüz tamamlanan iş yok.')}`,
  { sayi: isler.length, sag: html`<button type="button" class="btn ikincil kucuk" data-bolume="isler">Tüm işler</button>` });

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

  const takvimYukle = async () => { takvim = await api.get('/takvim', { bas: hafta.toISOString(), bit: gunEkle(hafta, 14).toISOString() }).catch(() => []); };
  const islerYukle = async () => { isler = await api.get('/isler', { durum: 'tamamlandi,fis_kesildi', limit: 60, ...(q ? { q } : {}) }).catch(() => []); };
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
  // ---------- Sürükle bırak: havuzdan takvime yerleştir, takvimde başka güne taşı ----------
  let suruklenen = null;
  el.addEventListener('dragstart', (e) => {
    const d = e.target.closest?.('[data-surukle]');
    if (!d || !d.dataset.surukle) return;
    suruklenen = d.dataset.surukle;
    e.dataTransfer.effectAllowed = 'move';
    try { e.dataTransfer.setData('text/plain', suruklenen); } catch { /* */ }
    d.classList.add('it-tasiniyor');
    el.classList.add('it-surukleniyor');
  });
  el.addEventListener('dragend', () => {
    suruklenen = null;
    el.classList.remove('it-surukleniyor');
    el.querySelectorAll('.it-tasiniyor, .it-hedef').forEach((x) => x.classList.remove('it-tasiniyor', 'it-hedef'));
  });
  el.addEventListener('dragover', (e) => {
    const k = e.target.closest?.('[data-gun]');
    if (!k || !suruklenen) return;
    e.preventDefault(); e.dataTransfer.dropEffect = 'move';
    el.querySelectorAll('.it-hedef').forEach((x) => x !== k && x.classList.remove('it-hedef'));
    k.classList.add('it-hedef');
  });
  el.addEventListener('dragleave', (e) => { const k = e.target.closest?.('[data-gun]'); if (k && !k.contains(e.relatedTarget)) k.classList.remove('it-hedef'); });
  el.addEventListener('drop', async (e) => {
    const k = e.target.closest?.('[data-gun]');
    const s = suruklenen || e.dataTransfer.getData('text/plain');
    if (!k || !s) return;
    e.preventDefault();
    k.classList.remove('it-hedef');
    const gun = gunEkle(hafta, Number(k.dataset.gun));
    let is; let bas;
    if (s[0] === 'h') {
      is = havuz.find((x) => x.id === Number(s.slice(1)));
      bas = new Date(gun); bas.setHours(9, 0, 0, 0);
    } else {
      const o = takvim.find((x) => x.tur === 'is' && x.id === Number(s.slice(1)));
      if (!o) return;
      is = { id: o.id, baslik: o.baslik, ekip_id: o.ekip_id, plan_baslangic: o.baslangic, plan_bitis: o.bitis };
      const eski = new Date(o.baslangic);
      if (gunAnahtar(eski) === gunAnahtar(gun)) return;
      bas = new Date(gun); bas.setHours(eski.getHours(), eski.getMinutes(), 0, 0);
    }
    if (!is) return;
    if (await planlaPenceresi(ctx, is, { baslangic: bas })) {
      [havuz] = await Promise.all([api.get('/havuz').catch(() => havuz), takvimYukle()]);
      parcaCiz('havuz', havuzKart); parcaCiz('takvim', takvimKart); ctx.sayacYenile?.();
    }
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
