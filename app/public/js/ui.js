// Ortak arayüz yardımcıları
// ---------- Güvenli HTML şablonu ----------
class Ham { constructor(s) { this.s = s; } toString() { return this.s; } }
export const ham = (s) => new Ham(String(s ?? ''));
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function deger(v) {
  if (v === null || v === undefined || v === false) return '';
  if (v instanceof Ham) return v.s;
  if (Array.isArray(v)) return v.map(deger).join('');
  return esc(v);
}
export function html(parcalar, ...degerler) {
  let s = '';
  parcalar.forEach((p, i) => { s += p; if (i < degerler.length) s += deger(degerler[i]); });
  return new Ham(s);
}
export const $ = (sec, kok = document) => kok.querySelector(sec);
export const $$ = (sec, kok = document) => [...kok.querySelectorAll(sec)];

// ---------- Biçimlendirme ----------
const paraFmt = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sayiFmt = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 3 });
export const para = (n) => (n === null || n === undefined || n === '' ? '' : paraFmt.format(Number(n)) + ' ₺');
// Dövizli tutar: TRY ise ₺, değilse "1.250,00 USD"
export const dovizPara = (n, d = 'TRY') => (n === null || n === undefined || n === '' ? '' : (!d || d === 'TRY' ? para(n) : paraFmt.format(Number(n)) + ' ' + d));
export const paraSade = (n) => (n === null || n === undefined || n === '' ? '' : paraFmt.format(Number(n)));
export const miktar = (n) => (n === null || n === undefined ? '' : sayiFmt.format(Number(n)));
export function tarih(t) {
  if (!t) return '';
  const s = String(t);
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) { const [y, a, g] = s.split('-'); return `${g}.${a}.${y}`; }
  return new Date(s).toLocaleDateString('tr-TR');
}
export const saat = (t) => (t ? new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }) : '');
export const zaman = (t) => (t ? `${tarih(t)} ${saat(t)}` : '');
export const gunAdi = (t) => new Date(t).toLocaleDateString('tr-TR', { weekday: 'long' });
export function sureMetni(sn) {
  if (sn < 3600) return `${Math.max(1, Math.round(sn / 60))} dk`;
  if (sn < 86400) return `${Math.round(sn / 3600)} saat`;
  return `${Math.round(sn / 86400)} gün`;
}
// Yerel tarih (YYYY-MM-DD) - toISOString UTC'ye çevirdiği için kullanılmaz
export const bugunStr = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const yerelDT = (d) => `${bugunStr(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;

// Türkçe sayı girişi: "5.000" = 5000, "1.250,50" = 1250.5
export function sayiCoz(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return v;
  let t = String(v).replace(/[\s₺]/g, '').replace(/TL/i, '');
  if (t === '') return null;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
// Para yuvarlama (tek yerden): r2 kuruş, r4 KDV hariç birim fiyat
export const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const r4 = (n) => Math.round((Number(n) + Number.EPSILON) * 10000) / 10000;
export const sayiGiris = (n) => (n === null || n === undefined || n === '' ? '' : String(Number(n)).replace('.', ','));

// İş durumları renkleri: başlanmayan kırmızı, devam eden sarı, biten yeşil
export const DURUM = {
  havuz: { ad: 'Havuzda', renk: 'kirmizi' },
  planlandi: { ad: 'Planlandı', renk: 'kirmizi-acik' },
  sahada: { ad: 'Sahada', renk: 'sari' },
  tamamlandi: { ad: 'Tamamlandı', renk: 'yesil' },
  fis_kesildi: { ad: 'Fişi kesildi', renk: 'yesil-koyu' },
  iptal: { ad: 'İptal', renk: 'iptal' },
  taslak: { ad: 'Taslak', renk: 'gri' },
  onaylandi: { ad: 'Onaylandı', renk: 'yesil' },
};
export const durumRozet = (d) => html`<span class="rozet ${DURUM[d]?.renk || 'gri'}">${DURUM[d]?.ad || d}</span>`;
export const ONCELIK = { 1: 'Acil', 2: 'Normal', 3: 'Düşük' };
export const bakiyeHucre = (b) => html`<span class="${b > 0.004 ? 'borclu' : b < -0.004 ? 'alacakli' : 'sifir'}">${para(Math.abs(b))}${b > 0.004 ? ' (B)' : b < -0.004 ? ' (A)' : ''}</span>`;
export const bakiyeAciklama = (b) => (b > 0.004 ? 'Size borçlu' : b < -0.004 ? 'Siz borçlusunuz' : 'Hesap kapalı');
export const telLink = (t) => (t ? html`<a href="tel:${String(t).replace(/[^\d+]/g, '')}">${t}</a>` : '');
export const haritaLink = (adres) => (adres ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adres)}` : '');

// ---------- Bildirim ----------
// eylem: { metin, fn } → bildirimde düğme (ör. "Geri al")
export function bildir(mesaj, tur = 'bilgi', sure = 3500, { eylem } = {}) {
  let kap = $('#bildirimler');
  if (!kap) { kap = document.createElement('div'); kap.id = 'bildirimler'; document.body.append(kap); }
  // En fazla 3 bildirim; eskiler kalkar
  while (kap.children.length >= 3) kap.firstElementChild.remove();
  const el = document.createElement('div');
  el.className = `bildirim ${tur}`;
  el.textContent = mesaj;
  if (eylem) {
    // Yalnız son işlem geri alınabilir: önceki "Geri al" bildirimleri kalkar
    kap.querySelectorAll('.bildirim.eylemli').forEach((x) => x.remove());
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'bildirim-eylem'; b.textContent = eylem.metin;
    b.onclick = () => { b.disabled = true; el.remove(); eylem.fn(); };
    el.append(b); el.classList.add('eylemli');
  }
  kap.append(el);
  setTimeout(() => { el.classList.add('cik'); setTimeout(() => el.remove(), 300); }, sure);
  return el;
}

// ---------- Pencere (dialog) ----------
// icerik: HTML; formdaki alanlar submit'te nesne olarak döner. kaydet(veri) hata atarsa pencere açık kalır.
export function pencere({ baslik, icerik, kaydetMetin = 'Kaydet', iptalMetin = 'Vazgeç', genis = false, kaydet, acildi, tehlike = false, altBilgi = '', sinif = '' }) {
  return new Promise((coz) => {
    const d = document.createElement('dialog');
    d.className = 'pencere' + (genis ? ' genis' : '') + (sinif ? ' ' + sinif : '');
    d.innerHTML = String(html`<form method="dialog" novalidate>
      <header><h3>${baslik}</h3><button type="button" class="kapat" aria-label="Kapat">×</button></header>
      <div class="pencere-govde">${icerik}</div>
      <div class="pencere-hata" hidden></div>
      <footer>${altBilgi}<span class="bosluk"></span>
        ${iptalMetin ? html`<button type="button" class="btn ikincil vazgec">${iptalMetin}</button>` : ''}
        ${kaydetMetin ? html`<button type="submit" class="btn ${tehlike ? 'tehlike' : 'birincil'}">${kaydetMetin}</button>` : ''}
      </footer></form>`);
    document.body.append(d);
    const form = $('form', d);
    let bitti = false;
    const kapat = (v) => { if (bitti) return; bitti = true; d.close(); d.remove(); coz(v); };
    $('.kapat', d).onclick = () => kapat(null);
    const vz = $('.vazgec', d); if (vz) vz.onclick = () => kapat(null);
    d.addEventListener('cancel', (e) => { e.preventDefault(); kapat(null); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const veri = formVerisi(form);
      const hataEl = $('.pencere-hata', d);
      hataEl.hidden = true;
      if (!kaydet) return kapat(veri);
      const btn = $('button[type=submit]', d);
      btn.disabled = true;
      try {
        const sonuc = await kaydet(veri, d);
        if (sonuc === false) { btn.disabled = false; return; }
        kapat(sonuc === undefined ? veri : sonuc);
      } catch (err) {
        hataEl.textContent = err.message; hataEl.hidden = false; btn.disabled = false;
      }
    });
    d.showModal();
    const ilk = $('[autofocus]', d) || $('input:not([type=hidden]):not([readonly]), textarea, select', d);
    if (ilk && !matchMedia('(pointer: coarse)').matches) ilk.focus();
    if (acildi) acildi(d, kapat);
  });
}

export const onayla = (mesaj, { baslik = 'Emin misiniz?', evet = 'Evet', tehlike = false } = {}) =>
  pencere({ baslik, icerik: html`<p>${mesaj}</p>`, kaydetMetin: evet, tehlike }).then((v) => v !== null);

export const sor = (baslik, etiket, { zorunlu = false, deger = '', cok = false } = {}) =>
  pencere({
    baslik,
    icerik: html`<label class="alan"><span>${etiket}</span>${cok
      ? html`<textarea name="v" rows="3" ${zorunlu ? 'required' : ''}>${deger}</textarea>`
      : html`<input name="v" value="${deger}" ${zorunlu ? 'required' : ''}>`}</label>`,
    kaydet: (v) => { if (zorunlu && !v.v) throw new Error(`${etiket} gerekli.`); },
  }).then((v) => (v ? v.v : null));

export function formVerisi(form) {
  const v = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if (el.type === 'checkbox') v[el.name] = el.checked;
    else if (el.type === 'radio') { if (el.checked) v[el.name] = el.value; }
    else v[el.name] = el.value.trim();
  }
  return v;
}

// ---------- Otomatik tamamlamalı seçici ----------
// getir(q) -> Promise<dizi>, goster(oge) -> html, sec(oge)
// Aranan kelimeyi metinde vurgular (Türkçe büyük/küçük harf duyarsız)
export function vurgula(metin, q) {
  const m = String(metin ?? '');
  const kelimeler = String(q || '').trim().split(/\s+/).filter((k) => k.length >= 1).slice(0, 5);
  if (!kelimeler.length) return esc(m);
  // Türkçe karakter farkı gözetmeden (uzunluk korunur: "gure" → "Güre" vurgulanır)
  const sade = (x) => x.toLocaleLowerCase('tr').replace(/[ıİşğüöçâîû]/g, (c) => ({ ı: 'i', 'İ': 'i', ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', â: 'a', î: 'i', û: 'u' })[c] || c);
  const kucuk = sade(m);
  const isaret = new Array(m.length).fill(false);
  for (const k of kelimeler) {
    const kk = sade(k);
    for (let i = kucuk.indexOf(kk); i >= 0; i = kucuk.indexOf(kk, i + kk.length)) for (let j = i; j < i + kk.length && j < m.length; j++) isaret[j] = true;
  }
  let o = ''; let acik = false;
  for (let i = 0; i < m.length; i++) {
    if (isaret[i] && !acik) { o += '<mark>'; acik = true; } else if (!isaret[i] && acik) { o += '</mark>'; acik = false; }
    o += esc(m[i]);
  }
  return acik ? o + '</mark>' : o;
}

// Açılır seçim listesi (cari, ürün…).
// Liste sayfanın / pencerenin en üst katmanında, kutunun altında (yer yoksa üstünde) açılır; tablo ya da pencere içinde kesilmez.
// Telefonda ekranın altından açılan panel olur.
//  goster(o, q)        satır içeriği
//  yeni(q)             "+ Yeni …" seçeneği: oluşturulan kaydı döndürür (seçilmiş sayılır); yeniMetin: düğme yazısı
//  bulunamadi(metin)   yazılan metin listeden seçilmeden bırakılırsa (Enter / kutudan çıkma) çağrılır
//  sonKullanilan       anahtar: kutu boşken son seçilenler üstte gösterilir
//  genislik            en az liste genişliği (px)
export function secici(input, { getir, goster, sec, bosMetin = 'Sonuç yok', ekstra, bulunamadi, yeni, yeniMetin, sonKullanilan, genislik = 420 }) {
  const kutu = document.createElement('div');
  kutu.className = 'secici-liste';
  kutu.setAttribute('role', 'listbox');
  input.setAttribute('autocomplete', 'off');
  input.setAttribute('aria-autocomplete', 'list');
  let ogeler = []; let aktif = -1; let zmn; let sira = 0; let sonSayi = 0;
  let yukleniyor = false; let enterBekliyor = false; // yazıp hemen Enter'a basılırsa güncel sonuç gelince seçilir
  const telefon = () => matchMedia('(max-width: 860px)').matches;
  const sonAnahtar = sonKullanilan ? `secici-son-${sonKullanilan}` : null;
  const sonlar = () => { try { return JSON.parse(localStorage.getItem(sonAnahtar) || '[]'); } catch { return []; } };
  const sonaEkle = (o) => {
    if (!sonAnahtar || !o?.id) return;
    try { localStorage.setItem(sonAnahtar, JSON.stringify([o.id, ...sonlar().filter((x) => x !== o.id)].slice(0, 5))); } catch { /* */ }
  };
  const acik = () => kutu.isConnected && !kutu.hidden;
  // Sayfa / tablo / pencere kayınca liste kutuyla birlikte gider (dinleyiciler yalnız liste açıkken)
  const kaydir = (e) => { if (e?.target instanceof Node && kutu.contains(e.target)) return; if (acik()) requestAnimationFrame(yerlestir); };
  const dinle = (ac) => {
    const f = ac ? addEventListener : removeEventListener;
    f('scroll', kaydir, true); f('resize', kaydir);
    if (window.visualViewport) (ac ? visualViewport.addEventListener : visualViewport.removeEventListener).call(visualViewport, 'resize', kaydir);
  };
  // Telefonda kutu yukarı kaydırılabilsin diye liste açıkken altta geçici boşluk
  let boslukKap = null;
  const boslukAc = () => { if (!telefon() || boslukKap) return; boslukKap = input.closest('.pencere-govde') || document.body; boslukKap.classList.add('secici-bosluk'); };
  const boslukKapat = () => { boslukKap?.classList.remove('secici-bosluk'); boslukKap = null; };
  let otoKaydirildi = false;
  const kapat = () => { if (kutu.isConnected) dinle(false); kutu.hidden = true; kutu.remove(); input.setAttribute('aria-expanded', 'false'); boslukKapat(); otoKaydirildi = false; };

  // Konum: kutunun yanına sabitlenir; dialog içindeyse dialog'a eklenir (üst katmanda kalsın)
  function yerlestir() {
    if (!acik()) return;
    if (!input.isConnected) { kapat(); return; }
    let r = input.getBoundingClientRect();
    const vv = window.visualViewport;
    const ekranY = vv ? vv.height : innerHeight; const ekranUst = vv ? vv.offsetTop : 0;
    const st = kutu.style;
    if (telefon()) {
      // Telefonda liste yazılan kutunun hemen altında açılır, klavyenin üstüne kadar uzanır.
      // Altta yer azsa kutu yukarı kaydırılır (pencerede pencere gövdesi, sayfada sayfa; sabit üst çubuğun altına).
      kutu.classList.remove('alt-panel'); kutu.classList.add('tel-alt');
      const ekranAlt = ekranUst + ekranY;
      // Kutu en fazla bir kez (liste açılırken / klavye açılınca) yukarı alınır; her harfte sayfa kaymaz
      if (!otoKaydirildi && ekranAlt - r.bottom < 230) {
        otoKaydirildi = true;
        const kap = input.closest('.pencere-govde');
        const ustSinir = kap ? kap.getBoundingClientRect().top + 8
          : Math.max(ekranUst, ...[...document.querySelectorAll('.mk-ust, .ust-cubuk, header.ust')].map((h) => (getComputedStyle(h).position === 'fixed' || getComputedStyle(h).position === 'sticky' ? h.getBoundingClientRect().bottom : 0))) + 10;
        const fark = r.top - ustSinir;
        if (fark > 4) {
          const once = r.top;
          if (kap) kap.scrollBy(0, fark); else window.scrollBy(0, fark);
          r = input.getBoundingClientRect();
          if (Math.abs(r.top - once) < 2) { /* kaydırılamadı (içerik kısa) */ }
        }
      }
      const alt = Math.max(140, ekranAlt - r.bottom - 8);
      Object.assign(st, { left: '8px', width: `${innerWidth - 16}px`, bottom: '', top: `${Math.round(r.bottom + 4)}px`, maxHeight: `${Math.round(alt)}px` });
    } else {
      kutu.classList.remove('tel-alt');
      kutu.classList.remove('alt-panel');
      const gen = Math.min(innerWidth - 16, Math.max(r.width, genislik));
      const sol = Math.max(8, Math.min(r.left, innerWidth - gen - 8));
      const alt = ekranUst + ekranY - r.bottom - 10; const ust = r.top - ekranUst - 10;
      const yukari = alt < 240 && ust > alt;
      const maxH = Math.max(160, Math.min(440, yukari ? ust : alt));
      Object.assign(st, { width: `${gen}px`, left: `${sol}px`, maxHeight: `${maxH}px`, bottom: '' });
      st.top = `${yukari ? r.top - Math.min(kutu.scrollHeight, maxH) - 4 : r.bottom + 4}px`;
      kutu.classList.toggle('yukari', yukari);
    }
    // Dönüşüm uygulanmış bir kabın içindeysek (ör. açılış animasyonlu pencere) sapmayı düzelt
    const k = kutu.getBoundingClientRect();
    const hedefX = parseFloat(st.left); const hedefY = parseFloat(st.top);
    if (Math.abs(k.left - hedefX) > 0.5) st.left = `${hedefX + (hedefX - k.left)}px`;
    if (Math.abs(k.top - hedefY) > 0.5) st.top = `${hedefY + (hedefY - k.top)}px`;
  }
  function goster2() {
    const kap = input.closest('dialog[open]') || document.body;
    if (!kutu.isConnected) dinle(true);
    if (kutu.parentElement !== kap) kap.append(kutu);
    kutu.hidden = false; input.setAttribute('aria-expanded', 'true');
    boslukAc();
    yerlestir();
  }

  const ciz = () => {
    const q = input.value.trim();
    const sonIdler = !q && sonAnahtar ? sonlar() : [];
    const sonOgeler = sonIdler.map((id) => ogeler.find((o) => o.id === id)).filter(Boolean);
    const baslik = (i) => (sonOgeler.length && i === 0 ? html`<div class="secici-grup">Son kullanılanlar</div>` : sonOgeler.length && i === sonOgeler.length ? html`<div class="secici-grup">Tümü</div>` : '');
    const yeniVar = (yeni || (bulunamadi && q));
    kutu.innerHTML = String(html`<div class="secici-ogeler">${ogeler.map((o, i) => html`${baslik(i)}<div class="secici-oge ${i === aktif ? 'aktif' : ''}" data-i="${i}" role="option">${goster(o, q)}</div>`)}
      ${!ogeler.length ? html`<div class="secici-bos">${yukleniyor ? 'Aranıyor…' : bosMetin}</div>` : ''}</div>
      ${ekstra && !yeni ? ekstra(input.value) : ''}
      ${yeniVar ? html`<div class="secici-oge secici-yeni ${aktif === ogeler.length ? 'aktif' : ''}" data-yeni-kart>+ ${yeni ? (yeniMetin || 'Yeni') : 'Yeni stok kartı aç'}${q ? html`: <b>"${q}"</b>` : ''}</div>` : ''}
      <div class="secici-ipucu"><span>↑↓ seç · Enter ${yeni || bulunamadi ? 'ekle' : 'seç'} · Esc kapat</span><span>${ogeler.length ? `${ogeler.length}${sonSayi >= 30 ? '+' : ''} sonuç` : ''}</span></div>`);
    // son kullanılanlar başa
    if (sonOgeler.length) {
      const liste = $('.secici-ogeler', kutu);
      const kalan = ogeler.filter((o) => !sonIdler.includes(o.id));
      ogeler = [...sonOgeler, ...kalan];
      liste.innerHTML = String(html`${ogeler.map((o, i) => html`${baslik(i)}<div class="secici-oge ${i === aktif ? 'aktif' : ''}" data-i="${i}" role="option">${goster(o, q)}</div>`)}`);
    }
    goster2();
    $('.secici-oge.aktif', kutu)?.scrollIntoView({ block: 'nearest' });
  };
  const yukle = async () => {
    const benim = ++sira;
    try {
      const s = await getir(input.value.trim()); if (benim !== sira) return;
      if (!input.isConnected || document.activeElement !== input) { yukleniyor = false; return; }
      ogeler = s; sonSayi = s.length; aktif = s.length ? 0 : -1; yukleniyor = false; ciz();
      if (enterBekliyor) { enterBekliyor = false; if (aktif >= 0) secildi(ogeler[aktif]); else bulunamadiSor(); }
    } catch { yukleniyor = false; enterBekliyor = false; }
  };
  // yazildi: odaklandıktan sonra kullanıcı yazdı mı? Yazmadan ↑↓/Enter listeyi değil tabloyu gezdirir (Excel gibi kalem tablosu).
  let yazildi = false;
  let secimYapildi = false;
  input.addEventListener('input', () => { yazildi = true; secimYapildi = false; yukleniyor = true; enterBekliyor = false; clearTimeout(zmn); zmn = setTimeout(yukle, 180); });
  input.addEventListener('focus', () => { yazildi = false; yukle(); });
  // Zaten odaktaysa (pencere açılınca kendiliğinden odaklanan kutu) ya da kapalıyken tıklanınca listeyi aç
  input.addEventListener('mousedown', () => { if (document.activeElement === input && !acik()) yukle(); });
  if (document.activeElement === input) setTimeout(yukle, 0);
  const enSon = () => ogeler.length - ((yeni || (bulunamadi && input.value.trim())) ? 0 : 1);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && e.altKey) { yazildi = true; if (!acik()) yukle(); e.preventDefault(); return; }
    if (e.key === 'Enter' && yazildi && yukleniyor) { e.preventDefault(); enterBekliyor = true; return; }
    if (e.key === 'Escape' && acik()) { kapat(); e.preventDefault(); e.stopPropagation(); return; } // pencereyi kapatmasın, yalnız listeyi
    if (!acik() || (!yazildi && input.closest('tr[data-i]'))) return;
    if (e.key === 'ArrowDown') { aktif = Math.min(aktif + 1, enSon()); ciz(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { aktif = Math.max(aktif - 1, 0); ciz(); e.preventDefault(); }
    else if (e.key === 'Enter' && aktif === ogeler.length && (yeni || bulunamadi)) { e.preventDefault(); yeniSec(); }
    else if (e.key === 'Enter' && aktif >= 0 && aktif < ogeler.length) { e.preventDefault(); secildi(ogeler[aktif]); }
    else if (e.key === 'Enter' && yazildi && bulunamadi && input.value.trim()) { e.preventDefault(); bulunamadiSor(); }
    else if (e.key === 'Escape') { kapat(); e.preventDefault(); e.stopPropagation(); } // pencereyi kapatmasın, yalnız listeyi
  });
  const secildi = (o) => { kapat(); secimYapildi = true; sonaEkle(o); sec(o, input); };
  // "+ Yeni …": yeni kayıt penceresi; kaydedilirse seçilmiş sayılır
  async function yeniSec() {
    if (yeni) {
      const q = input.value.trim(); kapat(); secimYapildi = true;
      const o = await yeni(q);
      if (o) { sonaEkle(o); sec(o, input); } else secimYapildi = false;
      return;
    }
    bulunamadiSor();
  }
  // Yazılan metin listede yoksa (Enter ile ya da kutudan çıkınca) bir kez sorulur
  function bulunamadiSor() {
    const deger = input.value.trim();
    if (!bulunamadi || !deger || secimYapildi || input.dataset.sorgulaniyor) return;
    kapat();
    input.dataset.sorgulaniyor = '1';
    Promise.resolve(bulunamadi(deger, input)).finally(() => { delete input.dataset.sorgulaniyor; });
  }
  kutu.addEventListener('mousedown', (e) => {
    e.preventDefault(); // odak kutuda kalsın
    if (e.target.closest('[data-yeni-kart]')) { yeniSec(); return; }
    const el = e.target.closest('[data-i]');
    if (el) secildi(ogeler[Number(el.dataset.i)]);
  });
  input.addEventListener('blur', () => {
    const deger = input.value.trim(); const yazdi = yazildi;
    setTimeout(() => {
      if (document.activeElement === input) return;
      kapat();
      // Yazılan metin listeden seçilmeden bırakıldıysa (Enter, Tab ya da başka yere tıklama)
      if (yazdi && deger && input.isConnected && input.value.trim() === deger) bulunamadiSor();
    }, 180);
  });
  return { kapat };
}

export function csvIndir(dosyaAdi, basliklar, satirlar) {
  const h = (v) => {
    if (v === null || v === undefined) return '';
    const s = typeof v === 'number' ? String(v).replace('.', ',') : String(v);
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const metin = [basliklar.map(h).join(';'), ...satirlar.map((s) => s.map(h).join(';'))].join('\r\n');
  const blob = new Blob(['﻿' + metin], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = dosyaAdi.endsWith('.csv') ? dosyaAdi : dosyaAdi + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- Yazdırma ----------
// iPhone'da ana ekrana eklenmiş uygulamada tarayıcının yazdır penceresi açılmıyor (iOS kısıtı):
// orada belge sunucuda PDF'e çevrilip paylaşım menüsü açılır (Yazdır / Dosyalara Kaydet / WhatsApp…).
export const iosUygulama = () => (/iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1))
  && (navigator.standalone === true || matchMedia('(display-mode: standalone)').matches);
export function yazdir(icerik, ad = 'Belge') {
  if (iosUygulama()) return pdfPaylas(icerik, { ad, yazdirma: true });
  let el = $('#yazdir-alani');
  if (!el) { el = document.createElement('div'); el.id = 'yazdir-alani'; document.body.append(el); }
  // Belge kendi kâğıt ayarını getirmiyorsa A4 dikey (tarayıcının / yazıcının varsayılanı A5 olabiliyor)
  const metin = String(icerik);
  el.innerHTML = /@page/.test(metin) ? metin : `<style>@page { size: A4 portrait; margin: 12mm; }</style>${metin}`;
  const resimler = $$('img', el);
  Promise.all(resimler.map((r) => (r.complete ? 0 : new Promise((c) => { r.onload = r.onerror = c; }))))
    .then(() => setTimeout(() => window.print(), 50));
}

// ---------- PDF olarak paylaş (WhatsApp vb.) — 37. derleme ----------
// Telefon numarasını WhatsApp biçimine çevirir: 0532… / 532… / +90 532… → 90532…
export function waNumara(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if (!d) return '';
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = '90' + d.slice(1);
  if (d.length === 10 && d.startsWith('5')) d = '90' + d;
  return d.length >= 11 ? d : '';
}
// Görselleri data: adresine çevirir (sunucudaki PDF çevirici dışarıya / oturumlu adreslere istek atmaz)
async function gorselleriGom(kap) {
  const oku = (b) => new Promise((coz) => { const r = new FileReader(); r.onload = () => coz(r.result); r.onerror = () => coz(null); r.readAsDataURL(b); });
  await Promise.all($$('img', kap).map(async (img) => {
    const src = img.getAttribute('src') || '';
    if (!src || src.startsWith('data:')) return;
    try { const r = await fetch(new URL(src, location.href), { credentials: 'same-origin' }); if (r.ok) { const d = await oku(await r.blob()); if (d) img.setAttribute('src', d); } } catch { /* görsel atlanır */ }
  }));
}
// icerik: yazdir()'a verilen belge HTML'i. ad: dosya adı (uzantısız). mesaj: dosyanın yanındaki metin. tel: carinin telefonu
// yazdirma: true → WhatsApp'a yönlendirmeden yalnız paylaşım menüsü (iPhone'da yazdırma yolu)
export async function pdfPaylas(icerik, { ad = 'Belge', mesaj = '', tel = '', yazdirma = false } = {}) {
  const metin = String(icerik);
  const kap = document.createElement('div');
  kap.innerHTML = /@page/.test(metin) ? metin : `<style>@page { size: A4 portrait; margin: 12mm; }</style>${metin}`;
  const yukleniyor = bildir('PDF hazırlanıyor…', 'bilgi', 20000);
  let dosya;
  try {
    await gorselleriGom(kap);
    const r = await fetch('/api/pdf', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: JSON.stringify({ html: kap.innerHTML, ad }) });
    if (!r.ok) { let m = 'PDF oluşturulamadı.'; try { m = (await r.json()).hata || m; } catch { /* */ } throw new Error(m); }
    // Dosya adı Türkçe karaktersiz: WhatsApp masaüstü / Windows paylaşımı UTF-8 adları bozuyor ("DumlupÄ±nar").
    // PDF'in içi ve iç başlığı (Title) Türkçe karakterli kalır.
    const asciiAd = ad.replace(/[çÇğĞıİöÖşŞüÜâÂîÎûÛ]/g, (h) => ({ ç: 'c', Ç: 'C', ğ: 'g', Ğ: 'G', ı: 'i', İ: 'I', ö: 'o', Ö: 'O', ş: 's', Ş: 'S', ü: 'u', Ü: 'U', â: 'a', Â: 'A', î: 'i', Î: 'I', û: 'u', Û: 'U' })[h])
      .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7e]/g, '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
    dosya = new File([await r.blob()], `${asciiAd || 'Belge'}.pdf`, { type: 'application/pdf' });
  } catch (e) { yukleniyor?.remove?.(); bildir(e.message, 'hata', 6000); return; }
  yukleniyor?.remove?.();
  const paylasabilir = !!navigator.canShare && (() => { try { return navigator.canShare({ files: [dosya] }); } catch { return false; } })();
  const paylas = () => navigator.share({ files: [dosya], text: mesaj || undefined, title: dosya.name });
  if (paylasabilir) {
    try { await paylas(); return; } catch (e) {
      if (e?.name === 'AbortError') return; // kullanıcı vazgeçti
      // Hazırlık uzun sürdüyse tarayıcı paylaşımı yeni bir dokunuş ister
      const ok = await pencere({ baslik: 'PDF hazır', icerik: yazdirma
        ? html`<p><b>${dosya.name}</b> hazır. Paylaş'a basın; açılan menüden <b>Yazdır</b>, <b>Dosyalara Kaydet</b> ya da göndermek istediğiniz uygulamayı seçin.</p>`
        : html`<p><b>${dosya.name}</b> hazır. Paylaş'a basıp WhatsApp'ı ve kişiyi seçin.</p>`, kaydetMetin: yazdirma ? '📤 Paylaş / Yazdır' : '📤 Paylaş', iptalMetin: yazdirma ? 'Kapat' : 'İndir' });
      if (ok) { try { await paylas(); } catch (e2) { if (e2?.name !== 'AbortError') bildir(e2.message, 'hata'); } return; }
    }
  }
  // Paylaşım menüsü yoksa: yazdırmada PDF'i aç; WhatsApp'ta dosyayı indir, WhatsApp'ı carinin numarasıyla aç
  if (yazdirma) { const u = URL.createObjectURL(dosya); window.open(u, '_blank'); setTimeout(() => URL.revokeObjectURL(u), 120000); return; }
  const u = URL.createObjectURL(dosya);
  const a = document.createElement('a'); a.href = u; a.download = dosya.name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
  const no = waNumara(tel);
  window.open(`https://wa.me/${no}${mesaj ? `?text=${encodeURIComponent(mesaj)}` : ''}`, '_blank', 'noopener');
  bildir(`PDF indirildi (${dosya.name}). WhatsApp'ta sohbete sürükleyip gönderin.`, 'basari', 8000);
}

// Liste ↔ küp (kutucuk) görünümü: düğme ve tercih (sayfa başına, bu cihazda hatırlanır)
export function gorunumAnahtari(dugme, kap, anahtar) {
  const k = `gorunum:${anahtar}`;
  let kup = false; try { kup = localStorage.getItem(k) === 'kup'; } catch { /* */ }
  const uygula = () => { kap.classList.toggle('kup', kup); dugme.textContent = kup ? '☰' : '▦'; dugme.title = kup ? 'Liste görünümü' : 'Küp görünümü (daha çok kayıt sığar)'; dugme.setAttribute('aria-pressed', String(kup)); };
  dugme.addEventListener('click', () => { kup = !kup; try { localStorage.setItem(k, kup ? 'kup' : 'liste'); } catch { /* */ } uygula(); });
  uygula();
}

export const debounce = (f, ms = 250) => { let z; return (...a) => { clearTimeout(z); z = setTimeout(() => f(...a), ms); }; };

// Görseli küçültüp JPEG'e çevirir (telefon fotoğrafları 5-10 MB olabilir)
export function gorselKucult(dosya, enBuyuk = 1600, kalite = 0.82) {
  return new Promise((coz, reddet) => {
    const r = new Image();
    r.onload = () => {
      const oran = Math.min(1, enBuyuk / Math.max(r.width, r.height));
      const c = document.createElement('canvas');
      c.width = Math.round(r.width * oran); c.height = Math.round(r.height * oran);
      c.getContext('2d').drawImage(r, 0, 0, c.width, c.height);
      URL.revokeObjectURL(r.src);
      coz(c.toDataURL('image/jpeg', kalite));
    };
    r.onerror = () => reddet(new Error('Görsel okunamadı.'));
    r.src = URL.createObjectURL(dosya);
  });
}

export const bekleyen = (el) => { el.innerHTML = '<div class="yukleniyor"><span></span></div>'; };

// ---------- Fotoğraf görüntüleyici (44. derleme) ----------
// Fotoğraf yeni sekmede değil uygulamanın içinde büyük açılır; ✕, boşluğa dokunma, Esc ya da telefonun geri tuşu kapatır.
// Aynı gruptaki fotoğraflar arasında ‹ › ile ya da kaydırarak geçilir.
export function fotoGoster(liste, bas = 0) {
  if (!liste?.length || document.querySelector('.foto-gor')) return;
  let i = Math.max(0, Math.min(bas, liste.length - 1));
  const k = document.createElement('div');
  k.className = 'foto-gor'; k.setAttribute('role', 'dialog'); k.setAttribute('aria-label', 'Fotoğraf');
  k.innerHTML = `<img alt="Fotoğraf">
    <button type="button" class="foto-gor-kapat" aria-label="Kapat">✕</button>
    ${liste.length > 1 ? '<button type="button" class="foto-gor-ok sol" aria-label="Önceki">‹</button><button type="button" class="foto-gor-ok sag" aria-label="Sonraki">›</button><span class="foto-gor-sayi"></span>' : ''}`;
  const img = k.querySelector('img');
  const goster = () => { img.src = liste[i]; const s = k.querySelector('.foto-gor-sayi'); if (s) s.textContent = `${i + 1} / ${liste.length}`; };
  const git = (d) => { i = (i + d + liste.length) % liste.length; goster(); };
  let kapandi = false;
  const kapat = (gecmisten = false) => {
    if (kapandi) return; kapandi = true;
    k.remove(); document.removeEventListener('keydown', tus, true); window.removeEventListener('popstate', geri);
    document.documentElement.classList.remove('foto-gor-acik');
    if (!gecmisten && history.state?.fotoGor) history.back();
  };
  const geri = () => kapat(true);
  const tus = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); kapat(); }
    else if (e.key === 'ArrowLeft' && liste.length > 1) git(-1);
    else if (e.key === 'ArrowRight' && liste.length > 1) git(1);
  };
  k.addEventListener('click', (e) => {
    if (e.target.closest('.foto-gor-ok')) { git(e.target.closest('.sol') ? -1 : 1); return; }
    if (e.target === img && liste.length > 1) return;
    kapat();
  });
  let x0 = null;
  k.addEventListener('touchstart', (e) => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  k.addEventListener('touchend', (e) => {
    if (x0 == null || liste.length < 2) return;
    const dx = e.changedTouches[0].clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) git(dx < 0 ? 1 : -1);
  });
  document.addEventListener('keydown', tus, true);
  // Telefonun geri tuşu sayfadan çıkmasın, görüntüleyiciyi kapatsın (adres değişmez, sayfa yenilenmez)
  history.pushState({ ...(history.state || {}), fotoGor: true }, '', location.href);
  window.addEventListener('popstate', geri);
  document.documentElement.classList.add('foto-gor-acik');
  document.body.append(k);
  goster();
  k.querySelector('.foto-gor-kapat').focus();
}

// Yüklenen fotoğraf bağlantılarının (/dosya/…) hepsi görüntüleyicide açılır; aynı kutudaki fotoğraflar birlikte gezilir
export function fotoBaglantilariniYakala() {
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button > 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const a = e.target.closest('a[href^="/dosya/"]');
    if (!a || !a.querySelector('img') || e.target.closest('button')) return;
    e.preventDefault();
    const kutu = a.parentElement?.closest('.not-fotolar, .foto-izgara, .mk-foto') || a.parentElement;
    const baglar = [...kutu.querySelectorAll('a[href^="/dosya/"]')].filter((x) => x.querySelector('img'));
    fotoGoster(baglar.map((x) => x.getAttribute('href')), Math.max(0, baglar.indexOf(a)));
  });
}

// Uzun listeyi parça parça çizer: önce ilk satırlar, aşağı kaydırdıkça devamı (telefonda binlerce satır donmasın).
// tbody: satırların ekleneceği gövde; gozcuYeri: listenin altına konan görünmez işaretin kabı.
export function parcaliCiz(tbody, liste, satir, { ilk = 60, parca = 150, gozcuYeri = tbody.closest('table')?.parentElement } = {}) {
  let i = 0;
  const ekle = (n) => { const son = Math.min(liste.length, i + n); tbody.insertAdjacentHTML('beforeend', liste.slice(i, son).map((x) => String(satir(x))).join('')); i = son; };
  ekle(ilk);
  if (i >= liste.length || !gozcuYeri || !('IntersectionObserver' in window)) { if (i < liste.length) ekle(liste.length); return; }
  const g = document.createElement('div'); g.className = 'parca-gozcu'; g.setAttribute('aria-hidden', 'true'); gozcuYeri.append(g);
  const io = new IntersectionObserver((k) => {
    if (!k.some((x) => x.isIntersecting)) return;
    ekle(parca);
    if (i >= liste.length) { io.disconnect(); g.remove(); }
  }, { rootMargin: '900px 0px' });
  io.observe(g);
}
