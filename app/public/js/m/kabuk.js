// Telefon arayüzü: bilgisayar görünümünden ayrı kabuk.
// Sabit üst çubuk (geri · başlık · işlemler), sabit alt sekmeler, tek sayfa.
// Telefon için yazılmış sayfalar js/m/ altında; henüz yazılmamış sayfalar bilgisayar sayfasıyla açılır.
import { api } from '../api.js';
import { html, $, $$, bildir } from '../ui.js';
import { gecmisSakin } from '../mobil.js';

// Telefona özel sayfalar (ad → modül)
const MOBIL = { isler: 'isler', havuz: 'isler', takvim: 'isler', is: 'is', fis: 'fis', notlar: 'notlar' };
// Varsayılan sorgu: havuz / takvim aynı İşler sayfasının bölümleri
const BOLUM = { havuz: 'havuz', takvim: 'takvim' };

export const GORUNUM_ANAHTAR = 'gorunum';
// Windows masaüstü uygulaması (yerel sunucu 127.0.0.1:3199): her zaman bilgisayar görünümü
export function masaustuUygulamasi() {
  return location.hostname === '127.0.0.1' && location.port === '3199';
}
export function mobilGorunumMu() {
  if (masaustuUygulamasi()) return false;
  let tercih = null;
  try { tercih = localStorage.getItem(GORUNUM_ANAHTAR); } catch { /* */ }
  if (tercih === 'masa') return false;
  return matchMedia('(max-width: 860px)').matches;
}
// 'masa': telefonda da bilgisayar görünümü; 'mobil' (varsayılan): ekran genişliğine göre
export function gorunumSec(t) {
  try { if (t === 'masa') localStorage.setItem(GORUNUM_ANAHTAR, t); else localStorage.removeItem(GORUNUM_ANAHTAR); } catch { /* */ }
  location.reload();
}

export async function mobilKabuk(ctx, a) {
  const { SAYFALAR, MUHASEBE_SAYFA, YONETICI_MENU, KULLANICI_MENU, menuAdi, ikon, cikis, sifreDegistir, uygulamaEkle, uygulamaKurulu, mobilBaslat } = a;
  const teknisyen = !ctx.yonetici;
  const izinli = (ad) => (teknisyen ? ['islerim', 'saha', 'notlar'].includes(ad) : !ctx.muhasebe || MUHASEBE_SAYFA.has(ad) || ad === 'isler');
  const SEKMELER = teknisyen
    ? [{ yol: 'islerim', ad: 'İşlerim', ikon: 'liste' }]
    : [{ yol: 'panel', ad: 'Panel', ikon: 'ev' }, { yol: 'isler', ad: 'İşler', ikon: 'liste' }, { yol: 'fisler', ad: 'Satış', ikon: 'fis' }, { yol: 'cariler', ad: 'Cariler', ikon: 'kisi' }];
  // "Not" sekmesi (İş ekle ile Menü arasında) herkese açık
  const KOK = new Set([...SEKMELER.map((s) => s.yol), 'notlar']);
  // Alt sekmenin hangi sayfalarda seçili görüneceği
  const SEKME_ESLES = { is: 'isler', havuz: 'isler', takvim: 'isler', 'dis-servis': 'isler', saha: teknisyen ? 'islerim' : 'isler', fis: 'fisler', teklifler: 'fisler', teklif: 'fisler', cari: 'cariler', envanter: 'cariler' };
  const firma = ctx.ayarlar.firma_adi || 'Servis Takip';
  // Sayfa değiştirmeden önce açık pencerenin geçmiş kaydı temizlensin (yoksa geri alma yeni sayfayı bozar)
  ctx.git = async (yol) => { await gecmisSakin(); location.hash = `#/${String(yol).replace(/^#?\//, '')}`; };

  document.body.className = `mobil-kabuk ${ctx.muhasebe ? 'rol-muhasebe' : ''}`;
  import('../app.js').then((x) => x.karDurumUygula());
  document.body.innerHTML = String(html`
    <header class="mk-ust">
      <button type="button" class="mk-geri" id="mk-geri" aria-label="Geri" hidden>${ikon('geri', 24)}</button>
      <h1 class="mk-baslik" id="ust-baslik">${firma}</h1>
      <div class="mk-eylem" id="mk-eylem"></div>
    </header>
    <main id="sayfa" class="mk-sayfa"></main>
    <nav class="mk-alt" id="mk-alt">
      ${SEKMELER.map((s) => html`<a href="#/${s.yol}" data-sekme="${s.yol}">${ikon(s.ikon, 22)}<span>${menuAdi(s)}</span>${s.yol === 'isler' ? html`<b class="mk-sayac" data-sayac="havuz" hidden></b>` : ''}</a>`)}
      <button type="button" data-hizli>${ikon('arti', 22)}<span>İş ekle</span></button>
      <a href="#/notlar" data-sekme="notlar">${ikon('not', 22)}<span>Not</span><b class="mk-sayac" data-sayac="notlar" hidden></b></a>
      <button type="button" data-menu>${ikon('menu', 22)}<span>Menü</span></button>
    </nav>`);

  // ---------- Menü (tam ekran) ----------
  // Menü grupları kare kare; başlığın yanındaki ＋ ile açılır (açık gruplar hatırlanır)
  let acikGruplar = new Set();
  try { acikGruplar = new Set(JSON.parse(localStorage.getItem('mk-menu-acik') || '[]')); } catch { /* */ }
  const acikMi = (k) => acikGruplar.has(k) || (teknisyen && k === 'hesap'); // teknisyende tek grup: açık
  const grup = (k, ad, icerik) => html`<section class="mk-grup ${acikMi(k) ? 'acik' : ''}" data-grup="${k}">
      <button type="button" class="mk-grup-bas" aria-expanded="${acikMi(k)}"><span>${ad}</span><b class="mk-arti" aria-hidden="true"></b></button>
      <div class="mk-kareler">${icerik}</div></section>`;
  function menuAc() {
    const gruplar = teknisyen ? [] : YONETICI_MENU.map((g) => ({ ...g, alt: (g.alt || [g]).filter((m) => izinli(m.yol)) })).filter((g) => g.alt.length);
    const kullanici = teknisyen ? [] : KULLANICI_MENU.filter((m) => izinli(m.yol) || (!ctx.muhasebe));
    const d = document.createElement('dialog');
    d.className = 'mk-menu';
    d.innerHTML = String(html`<div class="mk-menu-ust"><div><b>${ctx.kullanici.ad_soyad}</b><small>${firma}</small></div>
        <button type="button" class="mk-kapat" aria-label="Kapat">✕</button></div>
      <div class="mk-menu-govde">
        ${gruplar.map((g) => (!g.grup && g.alt.length === 1
    ? html`<a class="mk-tek" href="#/${g.alt[0].yol}">${ikon(g.alt[0].ikon)}<span>${menuAdi(g.alt[0])}</span></a>`
    : grup(g.grup || g.yol, menuAdi(g), g.alt.map((m) => html`<a href="#/${m.yol}">${ikon(m.ikon, 24)}<span>${menuAdi(m)}</span></a>`))))}
        ${grup('hesap', 'Hesap', html`${kullanici.map((m) => html`<a href="#/${m.yol}">${ikon(m.ikon, 24)}<span>${menuAdi(m)}</span></a>`)}
          ${uygulamaKurulu() ? '' : html`<button type="button" data-m="uygulama"><i class="mk-emo">📱</i><span>Uygulama olarak ekle</span></button>`}
          <button type="button" data-m="masa"><i class="mk-emo">🖥</i><span>Bilgisayar görünümü</span></button>
          ${ctx.patron ? html`<button type="button" data-m="kar"></button>` : ''}
          <button type="button" data-m="bildirim"><i class="mk-emo">🔔</i><span>Bildirimler</span></button>
          <button type="button" data-m="yuz"><i class="mk-emo">🙂</i><span>Yüz tanıma ile giriş</span></button>
          <button type="button" data-m="sifre">${ikon('anahtar', 24)}<span>Şifre değiştir</span></button>
          <button type="button" data-m="cikis" class="tehlike">${ikon('cikis', 24)}<span>Çıkış</span></button>`)}
      </div>`);
    document.body.append(d);
    const kapat = () => { if (d.open) d.close(); d.remove(); };
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', (e) => {
      const gb = e.target.closest('.mk-grup-bas');
      if (gb) {
        const sec = gb.closest('.mk-grup'); const acik = sec.classList.toggle('acik');
        gb.setAttribute('aria-expanded', acik);
        if (acik) acikGruplar.add(sec.dataset.grup); else acikGruplar.delete(sec.dataset.grup);
        try { localStorage.setItem('mk-menu-acik', JSON.stringify([...acikGruplar])); } catch { /* */ }
        return;
      }
      if (e.target.closest('.mk-kapat') || e.target.closest('a')) return kapat();
      const m = e.target.closest('[data-m]')?.dataset.m;
      if (!m) return;
      // Görünüm değişince sayfa yeniden yüklenir; menüyü kapatmak (geçmişte geri gitmek) yüklemeyle yarışmasın
      if (m === 'masa') { gorunumSec('masa'); return; }
      kapat();
      if (m === 'masa') gorunumSec('masa');
      else if (m === 'kar') import('../app.js').then((x) => x.karDegistir());
      else if (m === 'bildirim') import('../bildirim.js').then((x) => x.bildirimPenceresi());
      else if (m === 'sifre') sifreDegistir();
      else if (m === 'yuz') import('../yuzGiris.js').then((y) => y.yuzPenceresi());
      else if (m === 'cikis') cikis();
      else if (m === 'uygulama') uygulamaEkle();
    });
    import('../app.js').then((x) => x.karDurumUygula());
    d.showModal();
  }
  $('[data-menu]').onclick = menuAc;
  const hz = $('[data-hizli]');
  if (hz) hz.onclick = async () => {
    if (teknisyen) {
      // Teknisyen: havuza ekler ya da "bu işi ben yapıyorum" ile kendine planlar
      const { teknisyenIsEkle } = await import('../sayfa/islerim.js');
      if (await teknisyenIsEkle(ctx) && simdiki?.ad === 'islerim') yukle({ yeni: false });
      return;
    }
    const { hizliIs } = await import('../sayfa/havuz.js'); hizliIs(ctx);
  };

  // ---------- Geri ----------
  // Uygulama içinde açılan sayfa sayısı: geri tuşu önce önceki sayfaya, yoksa sekmenin köküne döner
  let derinlik = 0; let sira = 0;
  $('#mk-geri').onclick = () => {
    if (derinlik > 0) history.back();
    else location.hash = `#/${SEKME_ESLES[simdiki?.ad] || SEKMELER[0].yol}`;
  };

  // ---------- Sayfa ----------
  const kaydirma = new Map(); // geçmiş sırası → kaydırma yeri (geri gelince aynı yerden devam)
  let simdiki = null; let sayfaNo = 0; let oncekiSira = null;

  function yolCoz(hashYol) {
    const [yolKismi, sorguKismi] = hashYol.split('?');
    const sorgu = Object.fromEntries(new URLSearchParams(sorguKismi || ''));
    let [ad, ...params] = yolKismi.split('/').filter(Boolean);
    if (!ad) ad = SEKMELER[0].yol;
    if (!izinli(ad) || (!SAYFALAR[ad] && !MOBIL[ad])) { ad = SEKMELER[0].yol; params = []; }
    if (teknisyen && ad === 'saha' && !params[0]) ad = 'islerim';
    if (BOLUM[ad] && !sorgu.b) sorgu.b = BOLUM[ad];
    return { ad, params, sorgu };
  }

  function eylemTemizle() { $('#mk-eylem').replaceChildren(); }

  async function yukle({ yeni = true } = {}) {
    const hashYol = location.hash.replace(/^#\/?/, '');
    if (oncekiSira !== null) kaydirma.set(oncekiSira, scrollY);
    const y = yolCoz(hashYol);
    const buSira = sira; simdiki = y; oncekiSira = buSira;
    const no = ++sayfaNo;
    document.querySelectorAll('dialog[open]').forEach((d) => { try { d.close(); } catch { /* */ } });
    // Alt sekme / geri düğmesi
    const sekme = KOK.has(y.ad) ? y.ad : SEKME_ESLES[y.ad];
    $$('#mk-alt [data-sekme]').forEach((a) => a.classList.toggle('aktif', a.dataset.sekme === sekme));
    const kok = KOK.has(y.ad) && !y.params.length;
    $('#mk-geri').hidden = kok;
    document.body.classList.toggle('mk-kok', kok);

    // Önceki sayfa çıkarken iş yapabilir (ör. fiş taslağını kaydetmek)
    const eski = $('#sayfa');
    if (eski?.ayrilirken) { try { await eski.ayrilirken(); } catch { /* */ } }
    if (eski) eski.kapandi = true; // sayfanın zamanlayıcıları dursun (yarım belge koruması vb.)
    if (no !== sayfaNo) return;
    const el = document.createElement('main');
    el.id = 'sayfa';
    const mobilSayfa = !!MOBIL[y.ad];
    el.className = `mk-sayfa sayfa-${y.ad} ${mobilSayfa ? 'mk-yeni' : 'mk-masa'}`;
    if (mobilSayfa) el.dataset.mobil = '1';
    el.innerHTML = '<div class="yukleniyor"><span></span></div>';
    $('#sayfa').replaceWith(el);
    eylemTemizle();

    const sctx = Object.create(ctx);
    sctx.mobil = true;
    sctx.sorgu = y.sorgu;
    sctx.baslik = (metin) => { if (no === sayfaNo) ctx.baslik(metin); };
    sctx.yenile = () => yukle({ yeni: false });
    sctx.kapatVeGit = async (yol) => { await gecmisSakin(); location.replace(`#/${yol.replace(/^#?\//, '')}`); };
    sctx.git = async (yol) => { await gecmisSakin(); location.hash = `#/${String(yol).replace(/^#?\//, '')}`; };
    // Telefon sayfaları üst çubuğa düğme koyabilir
    sctx.ustEylem = (...dugmeler) => { if (no === sayfaNo) $('#mk-eylem').replaceChildren(...dugmeler); };
    try {
      const m = MOBIL[y.ad] ? await import(`./${MOBIL[y.ad]}.js`) : await import(`../sayfa/${SAYFALAR[y.ad]}.js`);
      if (no !== sayfaNo) return;
      el.innerHTML = '';
      await m.default(el, y.params, sctx);
    } catch (e) {
      if (no !== sayfaNo) return;
      console.error(e);
      el.innerHTML = String(html`<div class="bos-durum hata"><b>Sayfa yüklenemedi</b><p>${e.message}</p>
        <button class="btn ikincil" onclick="location.reload()">Yenile</button></div>`);
    }
    if (no !== sayfaNo) return;
    // Geri gelindiyse eski kaydırma yeri; yeni sayfa en üstten
    window.scrollTo(0, yeni ? 0 : (kaydirma.get(buSira) || 0));
  }

  // Geri / ileri ayrımı: her uygulama içi sayfa geçmiş kaydında sıra numarası taşır (pencere kayıtları da kopyalar)
  try { history.replaceState({ ...(history.state || {}), mkSira: 0 }, '', location.href); } catch { /* */ }
  addEventListener('hashchange', () => {
    const st = history.state?.mkSira;
    let geri = false;
    if (st == null) { sira += 1; try { history.replaceState({ ...(history.state || {}), mkSira: sira }, '', location.href); } catch { /* */ } }
    else { geri = st < sira; sira = st; }
    derinlik = sira;
    yukle({ yeni: !geri });
  });
  // Veri değişince (başka sayfada kayıt) açık sayfa yenilenmez; geri dönülen sayfa zaten yeniden yüklenir.

  // Havuz sayacı
  async function sayac() {
    const yaz = (anahtar, n) => { const b = $(`[data-sayac="${anahtar}"]`); if (b) { b.hidden = !n; b.textContent = n > 99 ? '99+' : n; } };
    try {
      // Teknisyen yalnız açık not sayısını görür
      const s = teknisyen ? { notlar: (await api.get('/not-defteri/sayi')).acik } : await api.get('/sayaclar');
      yaz('havuz', s.havuz); yaz('notlar', s.notlar);
    } catch { /* */ }
  }
  ctx.sayacYenile = sayac;
  sayac(); setInterval(sayac, 60000);
  addEventListener('veri-degisti', () => setTimeout(sayac, 300));

  // Bilgisayar sayfaları için eski telefon düzenlemeleri (⋯ menüsü, + düğmesi, filtre); telefon sayfalarına dokunmaz
  mobilBaslat({ cekYenile: false });
  void bildir;
  yukle();
}
