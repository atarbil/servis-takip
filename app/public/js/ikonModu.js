// Çalışma modu "İkon": bilgisayarda Windows masaüstüne benzer kabuk.
// Duvar kâğıdı + sayfa simgeleri (sürükle-bırak sıralama, bekleyen rozetleri), sağda canlı kutucuklar,
// açık sayfa bir pencere (küçült / büyüt / kapat, normal boyutta başlıktan taşınır), altta görev çubuğu ve logo = Başlat menüsü.
// Program içi sekmeler aynen kullanılır: her açık sekme görev çubuğunda bir düğmedir.
import { teknikAsistan } from './teknikAsistan.js';
import { api } from './api.js';
import { html, $, $$, pencere, bildir } from './ui.js';

const ANAHTAR = (id) => `calisma-modu-${id}`;
export const calismaModu = (id) => { try { return localStorage.getItem(ANAHTAR(id)) === 'ikon' ? 'ikon' : 'menu'; } catch { return 'menu'; } };
export const calismaModuYaz = (id, m) => { try { localStorage.setItem(ANAHTAR(id), m); } catch { /* */ } };

const RENK = {
  panel: '#334155', havuz: '#f59e0b', takvim: '#2563eb', isler: '#475569', 'dis-servis': '#7c3aed', 'ekip-konum': '#0891b2',
  fiyatlandirma: '#db2777', fisler: '#16a34a', teklifler: '#0891b2', cariler: '#0d9488', envanter: '#475569', urunler: '#b45309',
  alislar: '#dc2626', kasa: '#15803d', 'resmi-yukle': '#1d4ed8', 'resmi-faturalar': '#4f46e5', kdv: '#9333ea', 'damga-vergisi': '#64748b', 'teklif-calisma': '#0d9488',
  raporlar: '#1e293b', notlar: '#ca8a04', ayarlar: '#475569', formlar: '#0369a1', silinenler: '#64748b', guncelleme: '#0f766e', 'is-takip': '#f59e0b',
};
const KISA_AD = { 'resmi-yukle': 'Faturalar', 'damga-vergisi': 'Damga vergisi', 'teklifler': 'Teklif / Proforma' };

export function ikonModuKur(k) {
  const { ctx, ikon, menuAdi, gruplar, kullaniciHtml, sekmeler, aktif, sekmeKapat, varsayilanBaslik, menuYolu } = k;
  const id = ctx.kullanici.id;
  document.body.classList.add('ikon-modu');
  const sayfalar = gruplar.flatMap((g) => (g.alt || [g])).filter((m) => m.yol !== 'panel'); // Panel yok: masaüstü odur
  const sayfaBul = (yol) => [...sayfalar, ...k.kullaniciMenu, { yol: 'notlar', ad: 'Notlar', ikon: 'not' }].find((m) => m.yol === yol);
  const kisaAd = (m) => KISA_AD[m.yol] && menuAdi(m) === m.ad ? KISA_AD[m.yol] : menuAdi(m);
  const kutu = (m, boyut = 28) => html`<span class="im-kut" style="background:${RENK[m.yol] || '#475569'}">${ikon(m.ikon, boyut)}</span>`;

  // Masaüstü simge sırası (kişiye özel)
  const SIRA = `masaustu-sira-${id}`;
  let sira = []; try { sira = JSON.parse(localStorage.getItem(SIRA) || '[]'); } catch { /* */ }
  // Masaüstünde hangi simgeler olsun (kişiye özel). Varsayılan: tüm sayfalar + Notlar; Ayarlar vb. kapalı.
  const GIZ = `masaustu-gizli-${id}`;
  const tumSayfalar = () => [...sayfalar, sayfaBul('notlar'), ...k.kullaniciMenu.filter((m) => m.yol !== 'is-takip')].filter((m, i, l) => m && l.findIndex((x) => x.yol === m.yol) === i);
  let gizliSet; try { const g = JSON.parse(localStorage.getItem(GIZ) || 'null'); gizliSet = new Set(Array.isArray(g) ? g : k.kullaniciMenu.map((m) => m.yol)); } catch { gizliSet = new Set(k.kullaniciMenu.map((m) => m.yol)); }
  const gizliSakla = () => { try { localStorage.setItem(GIZ, JSON.stringify([...gizliSet])); } catch { /* */ } };
  const masaSayfalari = () => {
    const l = tumSayfalar().filter((m) => !gizliSet.has(m.yol));
    return [...l].sort((a, b) => { const i = sira.indexOf(a.yol); const j = sira.indexOf(b.yol); return (i < 0 ? 999 + l.indexOf(a) : i) - (j < 0 ? 999 + l.indexOf(b) : j); });
  };

  const firma = ctx.ayarlar.firma_adi || 'Servis Takip';
  const kap = document.createElement('div');
  kap.innerHTML = String(html`<div id="im-masa" aria-label="Masaüstü"><img class="im-filigran" src="/ikon/amblem.png" alt="">
      <div class="im-simgeler" id="im-simgeler"></div>
      <aside class="im-kutucuklar" id="im-kutucuklar"><div class="im-w im-saat-w" id="im-k-saat"></div><div id="im-panel" class="im-panel"></div></aside></div>
    <div id="im-baslat" hidden role="dialog" aria-label="Başlat menüsü"></div>
    <footer id="im-gorev">
      <button type="button" class="im-gd im-logo" id="im-baslat-dugme" title="Başlat" aria-label="Başlat menüsü"><img src="/ikon/amblem.png" alt=""></button>
      <button type="button" class="im-gd" id="im-is" title="+ İş ekle">${ikon('arti', 22)}</button>
      <button type="button" class="im-gd" id="im-fis" title="+ Satış fişi" style="color:${RENK.fisler}">${ikon('fis', 22)}</button>
      <span class="im-ayrac"></span>
      <div class="im-acik" id="im-acik"></div>
      <div class="im-sag">
        <a class="im-gd" href="#/notlar" title="Notlar" style="color:${RENK.notlar}">${ikon('not', 20)}<b class="menu-sayac" data-sayac="notlar" hidden></b></a>
        ${kullaniciHtml}
        <span class="im-saat" id="im-saat"></span>
        <button type="button" class="im-masa-goster" id="im-masa-goster" title="Masaüstünü göster" aria-label="Masaüstünü göster"></button>
      </div></footer>`);
  document.body.append(...kap.children);

  // Sayfa (#sayfa) bir pencerenin içine alınır
  const pen = document.createElement('section');
  pen.id = 'im-pencere';
  pen.innerHTML = String(html`<div class="im-pb" id="im-pb"><span class="im-pb-ikon" id="im-pb-ikon"></span><b id="im-pb-ad"></b>
    <span class="im-pb-d"><button type="button" data-p="kucult" title="Küçült" aria-label="Küçült">—</button><button type="button" data-p="boyut" title="Büyüt / Önceki boyut" aria-label="Büyüt">▢</button><button type="button" data-p="kapat" class="kapat" title="Kapat" aria-label="Kapat">✕</button></span></div>
    <div class="im-govde" id="im-govde"></div>`);
  const sayfa = document.getElementById('sayfa');
  sayfa.before(pen); $('#im-govde').append(sayfa);

  // Pencere durumu: büyük (tam ekran) ya da normal (ortada, taşınabilir); küçültülünce masaüstü görünür
  const PD = `masaustu-pencere-${id}`;
  // Normal boyut: ekranda serbest pencere (konum + boyut kişiye özel). Kenar ve köşelerinden boyutlandırılır.
  const varsayilanKonum = () => { const w = Math.min(1180, innerWidth - 120); const h = Math.max(320, innerHeight - 52 - 90); return { x: Math.round((innerWidth - w) / 2), y: 30, w, h }; };
  let pd = { maks: true }; try { pd = { ...pd, ...JSON.parse(localStorage.getItem(PD) || '{}') }; } catch { /* */ }
  if (!(pd.w > 0)) pd = { ...pd, ...varsayilanKonum() };
  const pdSakla = () => { try { localStorage.setItem(PD, JSON.stringify(pd)); } catch { /* */ } };
  const MIN_G = 420; const MIN_Y = 240;
  const sinirla = () => {
    const alanY = innerHeight - 52;
    pd.w = Math.max(MIN_G, Math.min(pd.w, innerWidth)); pd.h = Math.max(MIN_Y, Math.min(pd.h, alanY));
    pd.x = Math.max(-pd.w + 160, Math.min(pd.x, innerWidth - 160)); pd.y = Math.max(0, Math.min(pd.y, alanY - 38));
  };
  let gizli = !location.hash.replace(/^#\/?/, '') || /^#\/?panel\b/.test(location.hash);
  function penUygula() {
    pen.classList.toggle('maks', pd.maks);
    if (pd.maks) { pen.style.left = pen.style.top = pen.style.width = pen.style.height = ''; } else {
      sinirla();
      Object.assign(pen.style, { left: `${pd.x}px`, top: `${pd.y}px`, width: `${pd.w}px`, height: `${pd.h}px` });
    }
    pen.style.transform = '';
    document.body.classList.toggle('im-masa-acik', gizli || !aktif());
  }
  const goster = () => { gizli = false; penUygula(); acikCiz(); };
  const kucult = () => { gizli = true; penUygula(); acikCiz(); };
  // Boyutlandırma tutamakları (yalnız normal boyutta görünür)
  pen.insertAdjacentHTML('beforeend', ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].map((y) => `<span class="im-tut im-tut-${y}" data-tut="${y}"></span>`).join(''));
  penUygula();
  window.addEventListener('resize', () => { if (!pd.maks) penUygula(); });
  pen.addEventListener('click', (e) => {
    const b = e.target.closest('[data-p]'); if (!b) return;
    if (b.dataset.p === 'kucult') kucult();
    else if (b.dataset.p === 'boyut') { pd.maks = !pd.maks; pdSakla(); penUygula(); }
    else if (b.dataset.p === 'kapat' && aktif()) sekmeKapat(aktif());
  });
  $('#im-pb').addEventListener('dblclick', (e) => { if (e.target.closest('[data-p]')) return; pd.maks = !pd.maks; pdSakla(); penUygula(); });
  // Sürükleme: başlıktan taşı, kenar / köşeden boyutlandır
  const pencereSurukle = (e, hareket) => {
    e.preventDefault();
    const bas = { ...pd, fx: e.clientX, fy: e.clientY };
    document.body.classList.add('im-suruklen');
    const tasi = (ev) => { hareket(ev.clientX - bas.fx, ev.clientY - bas.fy, bas); penUygula(); };
    const birak = () => { removeEventListener('pointermove', tasi); removeEventListener('pointerup', birak); document.body.classList.remove('im-suruklen'); pdSakla(); };
    addEventListener('pointermove', tasi); addEventListener('pointerup', birak);
  };
  $('#im-pb').addEventListener('pointerdown', (e) => {
    if (pd.maks || e.button !== 0 || e.target.closest('[data-p]')) return;
    pencereSurukle(e, (dx, dy, b) => { pd.x = b.x + dx; pd.y = b.y + dy; });
  });
  pen.addEventListener('pointerdown', (e) => {
    const t = e.target.closest('[data-tut]'); if (!t || pd.maks || e.button !== 0) return;
    const y = t.dataset.tut;
    pencereSurukle(e, (dx, dy, b) => {
      if (y.includes('e')) pd.w = Math.max(MIN_G, b.w + dx);
      if (y.includes('s')) pd.h = Math.max(MIN_Y, b.h + dy);
      if (y.includes('w')) { const w = Math.max(MIN_G, b.w - dx); pd.x = b.x + (b.w - w); pd.w = w; }
      if (y.includes('n')) { const h = Math.max(MIN_Y, b.h - dy); pd.y = b.y + (b.h - h); pd.h = h; }
    });
  });
  window.addEventListener('hashchange', () => { if (gizli) goster(); });
  // Zaten açık sayfanın simgesine / bağlantısına basılınca (adres değişmez) pencere öne gelir
  document.addEventListener('click', (e) => {
    const a = e.target.closest('#im-masa a[href^="#/"], #im-baslat a[href^="#/"]');
    if (a && a.getAttribute('href') === location.hash && gizli && !(a.classList.contains('im-simge') && sonTur === 'mouse')) goster();
  });

  // ---------- Masaüstü simgeleri ----------
  function simgeCiz() {
    $('#im-simgeler').innerHTML = String(html`${masaSayfalari().map((m) => html`<a class="im-simge" href="#/${m.yol}" data-yol-masa="${m.yol}" draggable="true" title="${menuAdi(m)}">
      ${kutu(m)}${m.sayac || m.yol === 'notlar' ? html`<b class="menu-sayac" data-sayac="${m.yol === 'notlar' ? 'notlar' : m.sayac}" hidden></b>` : ''}<span>${kisaAd(m)}</span></a>`)}`);
    ctx.sayacYenile?.();
  }
  simgeCiz();
  const simgeler = $('#im-simgeler');
  // Tek tık seçer, çift tık (ya da Enter) açar; dokunmatikte tek dokunuş açar
  let sonTur = 'mouse';
  simgeler.addEventListener('pointerdown', (e) => { sonTur = e.pointerType; });
  simgeler.addEventListener('click', (e) => {
    const a = e.target.closest('.im-simge'); if (!a) return;
    if (sonTur !== 'mouse') return; // dokunmatik: bağlantı açılır
    e.preventDefault();
    $$('.im-simge.sec').forEach((x) => x.classList.remove('sec')); a.classList.add('sec'); a.focus();
  });
  const ac = (yol) => { if (location.hash === `#/${yol}`) goster(); else location.hash = `#/${yol}`; };
  simgeler.addEventListener('dblclick', (e) => { const a = e.target.closest('.im-simge'); if (a) ac(a.dataset.yolMasa); });
  simgeler.addEventListener('keydown', (e) => { const a = e.target.closest('.im-simge'); if (a && e.key === 'Enter') { e.preventDefault(); ac(a.dataset.yolMasa); } });
  document.getElementById('im-masa').addEventListener('click', (e) => { if (!e.target.closest('.im-simge')) $$('.im-simge.sec').forEach((x) => x.classList.remove('sec')); });
  // Sürükle-bırak ile sıralama
  let surukle = null;
  simgeler.addEventListener('dragstart', (e) => { surukle = e.target.closest('.im-simge'); e.dataTransfer.effectAllowed = 'move'; surukle?.classList.add('surukle'); });
  simgeler.addEventListener('dragend', () => { surukle?.classList.remove('surukle'); $$('.im-simge.hedef').forEach((x) => x.classList.remove('hedef')); surukle = null; });
  simgeler.addEventListener('dragover', (e) => { const h = e.target.closest('.im-simge'); if (!surukle) return; e.preventDefault(); $$('.im-simge.hedef').forEach((x) => x.classList.toggle('hedef', x === h)); if (h && h !== surukle) h.classList.add('hedef'); });
  simgeler.addEventListener('drop', (e) => {
    e.preventDefault(); const h = e.target.closest('.im-simge'); if (!surukle || !h || h === surukle) return;
    const l = masaSayfalari().map((m) => m.yol); const a = surukle.dataset.yolMasa; const b = h.dataset.yolMasa;
    l.splice(l.indexOf(a), 1); l.splice(l.indexOf(b), 0, a); sira = l;
    try { localStorage.setItem(SIRA, JSON.stringify(sira)); } catch { /* */ }
    simgeCiz();
  });

  // ---------- Masaüstü simgelerini seç (ayar penceresi) ----------
  async function simgeSecPenceresi() {
    const gruplu = [...gruplar.filter((g) => g.alt).map((g) => ({ ad: menuAdi(g), alt: g.alt.filter((m) => m.yol !== 'panel') })),
      { ad: 'Diğer', alt: [sayfaBul('notlar'), ...k.kullaniciMenu.filter((m) => m.yol !== 'is-takip')] }];
    await pencere({
      baslik: 'Masaüstü simgeleri',
      kaydetMetin: 'Kaydet',
      icerik: html`<p class="soluk" style="margin:0 0 .6rem">Masaüstünde görmek istediğiniz sayfaları işaretleyin. Sırasını masaüstünde sürükleyerek değiştirebilirsiniz.</p>
        <div class="im-sec-l">${gruplu.map((g) => html`<div class="im-sec-g"><h4>${g.ad}</h4>${g.alt.map((m) => html`<label class="im-sec">
          <input type="checkbox" name="s_${m.yol}" ${gizliSet.has(m.yol) ? '' : 'checked'}>${kutu(m, 16)}<span>${menuAdi(m)}</span></label>`)}</div>`)}</div>
        <div style="display:flex;gap:.5rem;margin-top:.6rem"><button type="button" class="btn ikincil kucuk" data-hepsi="1">Hepsini seç</button><button type="button" class="btn ikincil kucuk" data-hepsi="0">Hiçbiri</button>
          <span class="bosluk"></span><button type="button" class="btn ikincil kucuk" data-varsayilan>Varsayılana dön</button></div>`,
      acildi: (d) => d.addEventListener('click', (e) => {
        const h = e.target.closest('[data-hepsi]'); if (h) $$('.im-sec input', d).forEach((x) => { x.checked = h.dataset.hepsi === '1'; });
        if (e.target.closest('[data-varsayilan]')) $$('.im-sec input', d).forEach((x) => { x.checked = !k.kullaniciMenu.some((m) => `s_${m.yol}` === x.name); });
      }),
      kaydet: async (v) => {
        gizliSet = new Set(tumSayfalar().map((m) => m.yol).filter((y) => !v[`s_${y}`]));
        gizliSakla(); simgeCiz(); bildir('Masaüstü simgeleri kaydedildi.', 'basari', 2500);
      },
    });
  }
  // Sağ tık menüleri: simge (aç / kaldır), boş masaüstü (simgeleri seç, boyutu sıfırla, widget ekle), Başlat menüsü öğesi (masaüstüne ekle / kaldır)
  let sagMenu = null;
  const sagKapat = () => { sagMenu?.remove(); sagMenu = null; };
  function sagAc(e, ogeler) {
    e.preventDefault(); sagKapat();
    sagMenu = document.createElement('div'); sagMenu.className = 'sag-menu im-sag-menu';
    sagMenu.innerHTML = String(html`${ogeler.map((o, i) => html`<button type="button" data-i="${i}">${o.ad}</button>`)}`);
    document.body.appendChild(sagMenu);
    sagMenu.style.left = `${Math.min(e.clientX, innerWidth - sagMenu.offsetWidth - 6)}px`; sagMenu.style.top = `${Math.min(e.clientY, innerHeight - sagMenu.offsetHeight - 6)}px`;
    sagMenu.onclick = (ev) => { const b = ev.target.closest('[data-i]'); if (!b) return; const o = ogeler[Number(b.dataset.i)]; sagKapat(); o.fn(); };
  }
  document.addEventListener('pointerdown', (e) => { if (sagMenu && !e.target.closest('.im-sag-menu')) sagKapat(); }, true);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') sagKapat(); });
  document.getElementById('im-masa').addEventListener('contextmenu', (e) => {
    if (e.target.closest('#im-kutucuklar')) return;
    const a = e.target.closest('.im-simge');
    if (a) {
      const yol = a.dataset.yolMasa;
      return sagAc(e, [{ ad: '↗ Aç', fn: () => ac(yol) }, { ad: '✕ Masaüstünden kaldır', fn: () => { gizliSet.add(yol); gizliSakla(); simgeCiz(); } }, { ad: '⚙ Masaüstü simgelerini seç…', fn: simgeSecPenceresi }]);
    }
    sagAc(e, [{ ad: '⚙ Masaüstü simgelerini seç…', fn: simgeSecPenceresi },
      { ad: '↺ Simge boyutunu sıfırla', fn: () => { boy = 1; boyUygula(); try { localStorage.removeItem(BOY); } catch { /* */ } } },
      { ad: '＋ Widget ekle / kaldır', fn: () => $('#im-panel #pk-ekle')?.click() }]);
  });
  ctx.masaustuSimgeleri = simgeSecPenceresi;

  // ---------- Masaüstüne gömülü widget'lar (Panel'in kartları; "+ Widget" / "⚙ Düzenle" ile seçilir, kişiye özel) ----------
  let asistan = null;
  const saatYaz = () => {
    const d = new Date();
    const s = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    $('#im-saat').innerHTML = `${s}<br>${d.toLocaleDateString('tr-TR')}`;
    // Saat widget'ı yerine teknik asistan (saat sağ üstünde küçük)
    const ks = $('#im-k-saat');
    if (ks && !ks.dataset.ta) { ks.dataset.ta = '1'; ks.classList.add('im-ta-w'); asistan = teknikAsistan(ks, ctx, { saat: true }); }
    asistan?.saatYenile();
  };
  saatYaz(); setInterval(saatYaz, 15000);
  let panelYukleniyor = false;
  async function panelKur() {
    const eski = $('#im-panel');
    // Düzenlerken ya da widget içinde yazarken (ör. not) yenilenmez
    if (!eski || panelYukleniyor || $('#pk-bitti', eski) || eski.contains(document.activeElement) || document.querySelector('dialog[open]')) return;
    panelYukleniyor = true;
    try {
      const m = await import('./sayfa/panel.js');
      const yeni = document.createElement('div'); yeni.id = 'im-panel'; yeni.className = 'im-panel';
      const sctx = Object.create(ctx); sctx.baslik = () => {}; sctx.sorgu = {}; sctx.masaustu = true;
      sctx.yenile = () => { panelYukleniyor = false; panelKur(); };
      await m.default(yeni, [], sctx);
      $('#im-panel')?.replaceWith(yeni);
    } catch (e) { const el = $('#im-panel'); if (el) el.innerHTML = String(html`<div class="im-w soluk">Widget'lar yüklenemedi: ${e.message}</div>`); }
    panelYukleniyor = false;
  }
  panelKur();
  setInterval(() => { if (!document.hidden && gizli) panelKur(); }, 120000);
  window.addEventListener('veri-degisti', () => { clearTimeout(panelKur.z); panelKur.z = setTimeout(panelKur, 1500); });

  // ---------- Ctrl + fare tekerleği: simge boyutu ----------
  const BOY = `masaustu-boyut-${id}`;
  let boy = 1; try { boy = Number(localStorage.getItem(BOY)) || 1; } catch { /* */ }
  const boyUygula = () => document.getElementById('im-masa').style.setProperty('--im-b', boy);
  boyUygula();
  document.getElementById('im-masa').addEventListener('wheel', (e) => {
    if (!e.ctrlKey) return;
    if (e.target.closest('#im-kutucuklar')) return; // widget alanında tarayıcının kendi yakınlaştırması kalır
    e.preventDefault();
    boy = Math.round(Math.max(0.6, Math.min(2, boy + (e.deltaY < 0 ? 0.1 : -0.1))) * 10) / 10;
    boyUygula(); try { localStorage.setItem(BOY, String(boy)); } catch { /* */ }
  }, { passive: false });

  // ---------- Görev çubuğu: açık pencereler ----------
  const sayfaIkonu = (ad) => sayfaBul(menuYolu(ad)) || sayfaBul(ad) || { yol: ad, ikon: 'belge' };
  function acikCiz() {
    const ak = aktif();
    $('#im-acik').innerHTML = String(html`${sekmeler().map((s) => { const m = sayfaIkonu(s.ad); return html`<a class="im-pen-d ${s === ak ? (gizli ? 'acik' : 'acik aktif') : 'acik'}" href="#/${s.hash}" data-im-sekme="${s.no}" title="${s.baslik || varsayilanBaslik(s.ad)}">
        <span class="im-pen-ik" style="color:${RENK[m.yol] || '#475569'}">${ikon(m.ikon, 18)}</span><span class="im-pen-ad">${s.baslik || varsayilanBaslik(s.ad)}</span>
        <button type="button" class="im-pen-kapat" data-im-kapat="${s.no}" aria-label="Kapat" tabindex="-1">✕</button></a>`; })}`);
    if (ak) {
      const m = sayfaIkonu(ak.ad);
      $('#im-pb-ikon').innerHTML = String(html`<span style="color:${RENK[m.yol] || '#475569'}">${ikon(m.ikon, 16)}</span>`);
      $('#im-pb-ad').textContent = ak.baslik || varsayilanBaslik(ak.ad);
    }
    penUygula();
  }
  $('#im-acik').addEventListener('click', (e) => {
    const kp = e.target.closest('[data-im-kapat]');
    if (kp) { e.preventDefault(); e.stopPropagation(); const s = sekmeler().find((x) => x.no === Number(kp.dataset.imKapat)); if (s) sekmeKapat(s); return; }
    const d = e.target.closest('[data-im-sekme]'); if (!d) return;
    const s = sekmeler().find((x) => x.no === Number(d.dataset.imSekme));
    // Etkin pencerenin düğmesine basınca küçülür / geri gelir (Windows gibi)
    if (s && s === aktif()) { e.preventDefault(); if (gizli) goster(); else kucult(); }
  });
  $('#im-acik').addEventListener('auxclick', (e) => { const d = e.target.closest('[data-im-sekme]'); if (d && e.button === 1) { e.preventDefault(); const s = sekmeler().find((x) => x.no === Number(d.dataset.imSekme)); if (s) sekmeKapat(s); } });
  $('#im-masa-goster').onclick = () => (gizli && aktif() ? goster() : kucult());
  $('#im-is').onclick = async () => { const { hizliIs } = await import('./sayfa/havuz.js'); hizliIs(ctx); };
  $('#im-fis').onclick = async () => { const { yeniSatisFisi } = await import('./bilesen.js'); yeniSatisFisi(ctx, {}); };

  // ---------- Başlat menüsü ----------
  const baslat = $('#im-baslat');
  function baslatCiz(q = '') {
    const s = (t) => String(t || '').toLocaleLowerCase('tr');
    const uy = (m) => !q || s(menuAdi(m)).includes(s(q)) || s(m.ad).includes(s(q));
    const gl = gruplar.filter((g) => g.alt).map((g) => ({ ad: menuAdi(g), alt: g.alt.filter(uy) })).filter((g) => g.alt.length);
    const alt = k.kullaniciMenu.filter(uy);
    baslat.innerHTML = String(html`<label class="im-ara">${ikon('menu', 16)}<input id="im-ara" type="search" placeholder="Ara: sayfa adı… (Enter ile cari ara)" value="${q}" autocomplete="off"></label>
      <div class="im-bg-l">${gl.map((g) => html`<div class="im-bg"><h4>${g.ad}</h4><div class="im-bgi">${g.alt.map((m) => html`<a class="im-bi" href="#/${m.yol}">${kutu(m, 20)}<span>${kisaAd(m)}</span></a>`)}</div></div>`)}
        ${alt.length ? html`<div class="im-bg"><h4>Program</h4><div class="im-bgi">${alt.map((m) => html`<a class="im-bi" href="#/${m.yol}">${kutu(m, 20)}<span>${menuAdi(m)}</span></a>`)}</div></div>` : ''}
        ${!gl.length && !alt.length ? html`<div class="soluk" style="padding:1rem">"${q}" adlı sayfa yok. Enter'a basarsanız carilerde aranır.</div>` : ''}</div>
      <div class="im-balt"><span class="avatar">${(ctx.kullanici.ad_soyad || '?').split(' ').map((x) => x[0]).slice(0, 2).join('')}</span>
        <div><b>${ctx.kullanici.ad_soyad}</b><br><small>${ctx.muhasebe ? 'Muhasebe' : 'Yönetici'} · ${firma}</small></div>
        <span class="bosluk"></span><button type="button" class="btn ikincil kucuk" data-simge-sec>🖥 Masaüstü simgeleri</button><button type="button" class="btn ikincil kucuk" data-calisma-modu>Menü moduna dön</button>
        <button type="button" class="btn ikincil kucuk" data-cikis>⏻ Çıkış</button></div>`);
  }
  const baslatAc = (ac) => {
    if (ac === undefined) ac = baslat.hidden;
    baslat.hidden = !ac; $('#im-baslat-dugme').classList.toggle('aktif', ac);
    if (ac) { baslatCiz(); k.bagla?.(baslat); setTimeout(() => $('#im-ara')?.focus(), 20); }
  };
  $('#im-baslat-dugme').onclick = (e) => { e.stopPropagation(); baslatAc(); };
  baslat.addEventListener('input', (e) => { if (e.target.id === 'im-ara') { const v = e.target.value; const p = e.target.selectionStart; baslatCiz(v); k.bagla?.(baslat); const i = $('#im-ara'); i.focus(); i.setSelectionRange(p, p); } });
  baslat.addEventListener('keydown', (e) => {
    if (e.target.id !== 'im-ara' || e.key !== 'Enter') return;
    e.preventDefault(); const ilk = $('.im-bi', baslat);
    if (ilk) location.hash = ilk.getAttribute('href'); else location.hash = `#/cariler?q=${encodeURIComponent(e.target.value)}`;
    baslatAc(false);
  });
  baslat.addEventListener('click', (e) => {
    if (e.target.closest('[data-simge-sec]')) { baslatAc(false); simgeSecPenceresi(); return; }
    if (e.target.closest('a[href]')) baslatAc(false);
  });
  baslat.addEventListener('contextmenu', (e) => {
    const a = e.target.closest('.im-bi'); if (!a) return;
    const yol = a.getAttribute('href').replace('#/', ''); const var_ = !gizliSet.has(yol);
    sagAc(e, [{ ad: var_ ? '✕ Masaüstünden kaldır' : '＋ Masaüstüne ekle', fn: () => { if (var_) gizliSet.add(yol); else gizliSet.delete(yol); gizliSakla(); simgeCiz(); } }]);
  });
  document.addEventListener('pointerdown', (e) => { if (!baslat.hidden && !e.target.closest('#im-baslat, #im-baslat-dugme')) baslatAc(false); });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !baslat.hidden) baslatAc(false);
    // Windows tuşu gibi: Ctrl+Boşluk başlat menüsünü açar
    if (e.ctrlKey && e.code === 'Space') { e.preventDefault(); baslatAc(); }
  });

  acikCiz();
  return { guncelle: acikCiz, goster, kucult, masaustu: () => { kucult(); panelKur(); } };
}
