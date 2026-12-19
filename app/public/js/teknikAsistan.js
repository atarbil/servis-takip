// Teknik asistan widget'ı: "Hangi toner hangi makineye uyar, bu bilgisayar kaç GB RAM alır" gibi sorular.
//  · Bizim stok kartlarında arar: sorudaki model / parça kodlarını (rakam içeren sözcükler) ve tüm soruyu
//    ayrı ayrı tarar, en çok tutan kartları "uyumlu olabilir" diye sıralar (stok adedi, satış fiyatı).
//  · Web araştırması ücretsiz yoldan: soru hazır yazılmış olarak Claude (claude.ai, kullanıcının kendi hesabı)
//    ya da Google yeni sekmede açılır. Programdan yapay zekâya ücretli API çağrısı yapılmaz.
import { html, ham, para, bildir, pencere, esc } from './ui.js';
import { cariSecici } from './bilesen.js';
import { api } from './api.js';
import { sesliYaz } from './sesliYaz.js';

const DOLGU = new Set(['hangi', 'toner', 'kartuş', 'kartus', 'uyumlu', 'uyar', 'uygun', 'için', 'icin', 'makine', 'makina', 'makinesi', 'makinası', 'yazıcı', 'yazici',
  'bilgisayar', 'bilgisayarın', 'ram', 'destek', 'desteği', 'nedir', 'kaç', 'kac', 'gb', 'ne', 'mi', 'mı', 'mu', 'mü', 've', 'ile', 'bu', 'olan', 'en', 'fazla', 'alır', 'alir',
  'maksimum', 'max', 'model', 'modeli', 'ile', 'gibi', 'var', 'mı?', 'nedir?', 'hangisi', 'parça', 'parca', 'drum', 'şarj', 'sarj', 'adaptör', 'adaptor', 'pil', 'batarya']);

// Sorudan aranacak parçalar: rakam içeren kodlar (M2070, TN-2405, V15, 85A) + marka gibi anlamlı sözcükler
export function aramaParcalari(soru) {
  const ham = String(soru || '').replace(/[?!.,;:()"'“”]/g, ' ').split(/\s+/).filter(Boolean);
  const kod = []; const soz = [];
  for (const w of ham) {
    const k = w.toLocaleLowerCase('tr');
    if (/\d/.test(w) && w.replace(/[^0-9a-z]/gi, '').length >= 2) kod.push(w);
    else if (w.length >= 3 && !DOLGU.has(k)) soz.push(w);
  }
  return { kod: [...new Set(kod)].slice(0, 6), soz: [...new Set(soz)].slice(0, 4) };
}

const claudeMetin = (soru) => `${soru}\n\nWeb'de araştır; kısa ve net cevap ver. Uyumlu orijinal ve muadil parça/toner kodlarını, varsa kapasite/sayfa bilgisini madde madde yaz ve kaynak göster. Türkçe yanıtla.`;
const claudeAdres = (soru) => `https://claude.ai/new?q=${encodeURIComponent(claudeMetin(soru))}`;
const googleAdres = (soru) => `https://www.google.com/search?q=${encodeURIComponent(soru)}`;

// Stokta arama: her kod ve tüm soru için ayrı istek, sonuçları puanla
async function stokAra(soru, ekKod = []) {
  const ap = aramaParcalari(soru); const soz = ap.soz;
  const kod = [...new Set([...ap.kod, ...ekKod.filter((k) => /\d/.test(k) && k.length >= 3)])].slice(0, 10);
  const sorgular = [...kod, ...(kod.length ? kod.flatMap((k) => soz.slice(0, 2).map((s) => `${s} ${k}`)) : soz.length ? [soz.join(' ')] : []), soru.trim()];
  const puan = new Map();
  for (let i = sorgular.length - 1; i >= 0; i--) if (String(sorgular[i]).trim().length < 2) sorgular.splice(i, 1);
  if (!sorgular.length) return [];
  const sonuc = await Promise.all([...new Set(sorgular)].slice(0, 14).map((q) => api.get(`/urunler?q=${encodeURIComponent(q)}&limit=25`).catch(() => [])));
  sonuc.forEach((liste, i) => {
    const q = [...new Set(sorgular)][i];
    const agirlik = q === soru.trim() ? 3 : kod.includes(q) ? 2 : 1;
    for (const u of liste) {
      const x = puan.get(u.id) || { u, p: 0, eslesen: new Set() };
      x.p += agirlik; if (kod.includes(q)) x.eslesen.add(q);
      puan.set(u.id, x);
    }
  });
  return [...puan.values()].sort((a, b) => b.eslesen.size - a.eslesen.size || b.p - a.p || (Number(b.u.stok_miktari) > 0) - (Number(a.u.stok_miktari) > 0)).slice(0, 12);
}

// kap: widget'ın konacağı öğe. secenek: { saat: true } → sağ üstte küçük saat; { buyuk: true } → pencere içi
let durumSoz = null; // /asistan/durum bir kez
const durumAl = () => (durumSoz ||= api.get('/asistan/durum').catch(() => ({ hazir: false })));
export const asistanDurumSifirla = () => { durumSoz = null; };
// Gemini yanıtı (sade markdown) → güvenli HTML: önce kaçır, sonra **kalın**, madde, satır
const kacir = esc;
function mdHtml(t) {
  const satirlar = kacir(t).split(/\n/);
  let cikti = ''; let liste = false;
  for (let l of satirlar) {
    l = l.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>').replace(/^#{1,4}\s*(.*)$/, '<b>$1</b>');
    const m = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (m) { if (!liste) { cikti += '<ul>'; liste = true; } cikti += `<li>${m[1]}</li>`; continue; }
    if (liste) { cikti += '</ul>'; liste = false; }
    if (l.trim()) cikti += `<p>${l}</p>`;
  }
  return cikti + (liste ? '</ul>' : '');
}
// Fotoğrafı küçült (en uzun kenar 1600 px, JPEG) → { mime, veri(base64), onizleme }
async function resimHazirla(dosya) {
  if (!dosya || !/^image\//.test(dosya.type || 'image/')) throw new Error('Yalnız fotoğraf eklenebilir.');
  const url = URL.createObjectURL(dosya);
  try {
    const img = await new Promise((ok, red) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => red(new Error('Fotoğraf açılamadı (HEIC ise telefon ayarlarından "En Uyumlu" biçimi seçin).')); i.src = url; });
    const olcek = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * olcek); c.height = Math.round(img.naturalHeight * olcek);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    const dataUrl = c.toDataURL('image/jpeg', 0.85);
    return { mime: 'image/jpeg', veri: dataUrl.split(',')[1], onizleme: dataUrl };
  } finally { URL.revokeObjectURL(url); }
}
// Son aramalar: kullanıcıya özel, bu cihazda son 8
const sonAnahtar = (ctx) => `ta-son-${ctx.kullanici?.id || 0}`;
function sonAramalar(ctx) { try { return JSON.parse(localStorage.getItem(sonAnahtar(ctx)) || '[]').slice(0, 8); } catch { return []; } }
function sonaEkle(ctx, q) {
  q = String(q || '').trim(); if (q.length < 2) return;
  try { localStorage.setItem(sonAnahtar(ctx), JSON.stringify([q, ...sonAramalar(ctx).filter((x) => x.toLocaleLowerCase('tr') !== q.toLocaleLowerCase('tr'))].slice(0, 8))); } catch { /* */ }
}
// Uyumluluk kaydı için cihaz adı: tanınan cihaz ya da sorunun anlamlı kısmı
// Parça koduyla arandıysa (soru ürünün kendi kodu) cihaz bir önceki aramadadır: "M2070" → bulunamadı → "MLT-D111S" → ✓ Uyumlu
const sik = (t) => String(t || '').toLocaleLowerCase('tr').replace(/[^0-9a-zçğıöşü]/g, '');
const cihazOzu = (q) => { const a = aramaParcalari(q); return [...a.soz.slice(0, 2), ...a.kod.slice(0, 2)].join(' ') || String(q || '').slice(0, 60); };
function cihazAdi(soru, yanit, u, ctx) {
  if (yanit?.cihaz) return yanit.cihaz;
  const urunMetni = sik(`${u?.kod || ''} ${u?.ad || ''}`);
  const parcaKodu = aramaParcalari(soru).kod.some((k) => sik(k).length >= 3 && urunMetni.includes(sik(k)));
  if (parcaKodu) { const onceki = sonAramalar(ctx).find((q) => sik(q) !== sik(soru)); if (onceki) return cihazOzu(onceki); }
  return cihazOzu(soru);
}
const MIK_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>';
const FOTO_SVG = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>';
const ARA_SVG = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';

// Sonuçtan ekleme: hedef seçimi (taslak fiş / planlı-sahadaki iş / taslak teklif)
async function hedefeEkle(ctx, tur, u, secenek = {}) {
  try {
    if (tur === 'is' && secenek.is_id) { await api.post(`/isler/${secenek.is_id}/malzeme`, { urun_id: u.id, miktar: 1 }); bildir(`${u.ad} işe eklendi.`, 'basari'); secenek.eklendi?.(); return; }
    const h = await api.get('/asistan/hedefler');
    const satir = (veri, ust, alt) => html`<button type="button" class="ta-hedef" data-hedef="${veri}"><b>${ust}</b><small>${alt}</small></button>`;
    let liste = '';
    if (tur === 'fis') liste = html`${h.fisler.map((f) => satir(f.id, f.unvan, `${f.fis_no || 'Taslak fiş #' + f.id} · ${para(f.genel_toplam)}`))}
      <div class="ta-hedef-yeni"><b>Yeni satış fişi</b><input id="ta-yeni-cari" placeholder="Müşteri ara… (ünvan, telefon)"></div>`;
    if (tur === 'teklif') liste = h.teklifler.map((t) => satir(t.id, t.unvan, `${t.tur === 'proforma' ? 'Proforma' : 'Teklif'} ${t.belge_no || '#' + t.id} · taslak`));
    if (tur === 'is') liste = h.isler.map((i) => satir(i.id, i.baslik, `${i.unvan || 'Cari yok'} · ${i.durum === 'sahada' ? 'sahada' : 'planlı'}`));
    const ad = { fis: 'satış fişine', teklif: 'teklife', is: 'işe malzeme olarak' }[tur];
    const bosMetin = { fis: '', teklif: 'Açık taslak teklif yok. Önce Teklifler ekranından bir teklif açın.', is: 'Planlı ya da sahada iş yok.' }[tur];
    await pencere({ baslik: `${u.ad} → ${ad} ekle`, kaydetMetin: '', iptalMetin: 'Vazgeç', sinif: 'alt-pencere',
      icerik: html`<div class="ta-hedefler">${liste}${!String(liste).includes('ta-hedef') && bosMetin ? html`<p class="soluk">${bosMetin}</p>` : ''}</div>`,
      acildi: (d, kapat) => {
        const git = async (id, yeni = false) => {
          try {
            if (tur === 'is') await api.post(`/isler/${id}/malzeme`, { urun_id: u.id, miktar: 1 });
            const r = tur === 'fis' ? await api.post('/asistan/fise-ekle', { fis_id: id, urun_id: u.id }) : tur === 'teklif' ? await api.post('/asistan/teklife-ekle', { teklif_id: id, urun_id: u.id }) : {};
            kapat(true);
            const yol = tur === 'fis' ? `fis/${id}` : tur === 'teklif' ? `teklif/${id}` : `is/${id}`;
            if (yeni) { ctx.git(yol); return; }
            bildir(`${u.ad} eklendi${r.fiyatsiz ? ' (satış fiyatı yok, fişte girin)' : ''}.`, 'basari', 6000, { eylem: { metin: 'Aç', fn: () => ctx.git(yol) } });
          } catch (err) { bildir(err.message, 'hata'); }
        };
        d.addEventListener('click', (e) => { const b = e.target.closest('[data-hedef]'); if (b) git(Number(b.dataset.hedef)); });
        const i = d.querySelector('#ta-yeni-cari');
        if (i) cariSecici(i, async (c) => { try { const f = await api.post('/fisler', { cari_id: c.id }); await git(f.id, true); } catch (err) { bildir(err.message, 'hata'); } });
      } });
  } catch (err) { bildir(err.message, 'hata'); }
}

const hafiza = {}; // panel yeniden çizilince soru ve sonuç kaybolmasın
export function teknikAsistan(kap, ctx, secenek = {}) {
  // Telefon: tek satır arama çubuğu; dokununca tam ekran asistan
  if (secenek.kompakt) {
    const h0 = (hafiza.panel ||= {});
    kap.innerHTML = String(html`<div class="ta-cubuk" role="button" tabindex="0" data-ta-ac aria-label="Teknik asistanı aç">
      <span class="ta-cubuk-ikon" aria-hidden="true">${ham(ARA_SVG)}</span>
      <span class="ta-cubuk-metin">${h0.soru ? html`<b>${h0.soru}</b>` : 'Cihaz, parça kodu ya da fotoğraf…'}</span>
      <button type="button" class="ta-cubuk-btn" data-ta-ac="foto" aria-label="Fotoğrafla sor">${ham(FOTO_SVG)}</button>
      <button type="button" class="ta-cubuk-btn" data-ta-ac="mik" aria-label="Sesle sor">${ham(MIK_SVG)}</button></div>`);
    const ac = (ne) => {
      pencere({ baslik: 'Teknik asistan', icerik: ham('<div class="ta-pencere"></div>'), kaydetMetin: '', iptalMetin: '', genis: true, sinif: 'ta-tam',
        acildi: (d) => {
          teknikAsistan(d.querySelector('.ta-pencere'), ctx, { ...secenek, kompakt: false, buyuk: true, tam: true, hafizaAd: 'panel' });
          if (ne === 'foto') d.querySelector('[data-ta-dosya]')?.click();
          else if (ne === 'mik') d.querySelector('.ses-btn')?.click();
          else if (!h0.sonuclar) setTimeout(() => d.querySelector('textarea')?.focus(), 80);
        } }).then(() => teknikAsistan(kap, ctx, secenek));
    };
    kap.onclick = (e) => { const b = e.target.closest('[data-ta-ac]'); if (b) { e.stopPropagation(); ac(b.dataset.taAc); } };
    kap.onkeydown = (e) => { if (e.key === 'Enter') ac(''); };
    return { saatYenile: () => {} };
  }
  const h = secenek.hafizaAd ? (hafiza[secenek.hafizaAd] ||= {}) : secenek.buyuk ? {} : (hafiza[secenek.saat ? 'ikon' : 'panel'] ||= {});
  let soru = secenek.soru ?? h.soru ?? ''; let sonuclar = secenek.sonuclar ?? h.sonuclar ?? null; let yukleniyor = false;
  let yanit = secenek.yanit ?? h.yanit ?? null; let yanitHata = h.yanitHata || ''; let yanitBekle = false; let hazir = false;
  let resim = h.resim || null; // eklenen fotoğraf
  let kayitli = h.kayitli || []; let secili = null; let cihazlar = null;
  const yetkiliBelge = ctx.yonetici || ctx.muhasebe;
  async function kayitliYukle() {
    const q = soru || ''; const c = yanit?.cihaz || '';
    if (!q && !c) { kayitli = []; return; }
    kayitli = await api.get(`/uyumluluk?q=${encodeURIComponent(q)}&cihaz=${encodeURIComponent(c)}`).catch(() => []); h.kayitli = kayitli;
  }
  if (secenek.cari_id) api.get(`/asistan/cihazlar?cari_id=${secenek.cari_id}`).then((l) => { cihazlar = l; ciz(); }).catch(() => {});
  
  const sakla = () => { h.kayitli = kayitli; h.soru = soru; h.sonuclar = sonuclar; h.yanit = yanit; h.yanitHata = yanitHata; h.resim = resim; };
  const saatHtml = () => { const d = new Date(); return `${d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}<small>${d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })}</small>`; };
  const fiyat = (u) => (u.onerilen_satis != null && ctx.yonetici ? `${para(u.onerilen_satis)}${u.satis_doviz && u.satis_doviz !== 'TRY' ? ` ${u.satis_doviz}` : ''}` : '');
  // Stok satırı: dokununca altında eylemler açılır (fişe / işe / teklife ekle, uyumlu işaretle, sipariş notu)
  const satirHtml = (u, eslesen, kayit = null) => {
    const stokta = Number(u.stok_miktari) > 0; const acik = secili === u.id;
    return html`<li class="${acik ? 'acik' : ''} ${kayit ? 'kayitli' : ''}" data-urun="${u.id}" data-ta-urun="${u.id}">
      <div class="ta-satir">
        <span class="ta-ad"><b>${kayit ? '✓ ' : ''}${u.ad}</b><small>${[u.kod, u.marka, u.model].filter(Boolean).join(' · ')}${eslesen?.size ? html` · <em>${[...eslesen].join(', ')}</em>` : ''}${kayit ? html` · <em>${kayit.cihaz}</em>` : ''}</small></span>
        <span class="ta-stok ${stokta ? 'var' : 'yok'}">${stokta ? `${Number(u.stok_miktari)} ${u.birim || 'adet'}` : 'stokta yok'}</span>
        ${fiyat(u) ? html`<span class="ta-fiyat">${fiyat(u)}</span>` : ''}
      </div>
      ${acik ? html`<div class="ta-eylem">
        ${yetkiliBelge ? html`<button type="button" data-ta-e="fis">＋ Fişe</button>` : ''}
        ${!ctx.muhasebe || secenek.is_id ? html`<button type="button" data-ta-e="is">＋ ${secenek.is_id ? 'Bu işe' : 'İşe'}</button>` : ''}
        ${yetkiliBelge ? html`<button type="button" data-ta-e="teklif">＋ Teklife</button>` : ''}
        ${kayit ? html`<button type="button" data-ta-e="kaldir" data-kayit="${kayit.id}">✕ Listeden çıkar</button>` : html`<button type="button" class="yesil" data-ta-e="uyumlu">✓ Uyumlu</button>`}
        ${!stokta ? html`<button type="button" data-ta-e="siparis">📝 Sipariş notu</button>` : ''}
        ${ctx.yonetici ? html`<button type="button" data-ta-e="kart">Kartı aç</button>` : ''}
      </div>` : ''}</li>`;
  };
  const sonucHtml = () => {
    if (yukleniyor && !yanit && !yanitBekle ) return html`<div class="ta-bos">Stok kartlarında aranıyor…</div>`;
    if (!sonuclar) return '';
    const kart = (y, motor) => html`<div class="ta-yanit ${motor}">
          <div class="ta-yanit-ust">${html`✦ Gemini${y.arama ? ' · Google aramalı' : html` · <span class="ta-uyari">arama yapılmadı, kodları teyit edin</span>`}`}<span class="ta-model">${y.model || ''}${y.onbellekten ? ' · daha önce soruldu' : ''}</span></div>
          ${y.cihaz ? html`<div class="ta-cihaz">📷 Tanınan cihaz: <b>${y.cihaz}</b></div>` : ''}
          <div class="ta-metin">${ham(mdHtml(y.metin))}</div>
          ${y.kodlar?.length ? html`<div class="ta-kodlar">${y.kodlar.map((k) => html`<button type="button" class="ta-kod" data-ta-kod="${k}" title="Stokta ara">${k}</button>`)}</div>` : ''}
          ${y.kaynaklar?.length ? html`<div class="ta-kaynak">Kaynaklar: ${y.kaynaklar.map((k, i) => html`<a href="${k.adres}" target="_blank" rel="noopener noreferrer">${i + 1}. ${k.baslik}</a>`)}</div>` : ''}
        </div>`;
    const gBlok = yanitBekle ? html`<div class="ta-yanit bekliyor"><span class="ta-nokta"></span> ${resim ? 'Gemini fotoğrafı inceliyor ve Google\'da araştırıyor…' : 'Gemini Google\'da araştırıyor…'} <small class="soluk">(birkaç saniye)</small></div>`
      : yanit ? kart(yanit, 'gemini') : yanitHata ? html`<div class="ta-yanit hata">✦ Gemini: ${yanitHata}</div>` : '';
    const yanitBlok = gBlok;
    return html`<div class="ta-sonuc">
      ${yanitBlok}
      <div class="ta-web">
        <a class="btn ${hazir ? 'ikincil' : 'birincil'} kucuk" href="${claudeAdres(soru)}" target="_blank" rel="noopener" data-ta-claude>✦ Claude'a sor</a>
        <a class="btn ikincil kucuk" href="${googleAdres(soru)}" target="_blank" rel="noopener">Google'da ara</a>
        <small class="soluk">${hazir ? 'Başka kaynakta da bakmak için.' : html`Yeni sekmede, soru hazır yazılı açılır. Bulunan parça kodunu buraya yazıp stokta arayabilirsiniz.${ctx.yonetici ? html` <a href="#/ayarlar/yapay-zeka">Gemini anahtarı girilirse yanıt burada gelir →</a>` : ''}`}</small>
      </div>
      <div class="ta-stok-bas">Stokta uyumlu olabilecekler ${sonuclar.length ? html`<small>(${sonuclar.length})</small>` : ''}</div>
      ${kayitli.length ? html`<div class="ta-stok-bas ta-kayitli-bas">✓ Bizim uyumluluk listemizde</div>
        <ul class="ta-liste ta-kayitli">${kayitli.map((k) => satirHtml({ id: k.urun_id, ad: k.ad, kod: k.kod, stok_miktari: k.stok_miktari, birim: k.birim, onerilen_satis: k.onerilen_satis, satis_doviz: k.satis_doviz }, null, k))}</ul>` : ''}
      ${sonuclar.length ? html`<ul class="ta-liste">${sonuclar.filter(({ u }) => !kayitli.some((k) => k.urun_id === u.id)).slice(0, secenek.buyuk ? 12 : 5).map(({ u, eslesen }) => satirHtml(u, eslesen))}</ul>${!secenek.buyuk && sonuclar.length > 5 ? html`<button type="button" class="btn ikincil kucuk ta-tumu" data-ta-buyut>Tümünü gör (${sonuclar.length})</button>` : ''}`
    : kayitli.length ? '' : html`<div class="ta-bos">Stok kartlarında eşleşen ürün yok. Bulunan kodu yazıp yeniden arayın.</div>`}
    </div>`;
  };
  const ciz = () => {
    const odak = document.activeElement?.name === 'ta-soru' && kap.contains(document.activeElement);
    kap.innerHTML = String(html`<div class="ta ${secenek.buyuk ? 'buyuk' : ''} ${sonuclar || yanitBekle || yanit ? 'dolu' : ''}">
      <div class="ta-ust">
        <span class="ta-logo" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9z"/><path d="M19 14l.9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z" opacity=".7"/></svg></span>
        <span class="ta-baslik-kap"><span class="ta-baslik">Teknik asistan</span><small class="ta-alt">${[hazir && 'Gemini + Google', 'stok kartları'].filter(Boolean).join(' · ')}</small></span>
        ${sonuclar ? html`<span class="ta-ust-eylem">${secenek.buyuk ? '' : html`<button type="button" class="ta-ikon" data-ta-buyut title="Büyüt" aria-label="Büyüt">⤢</button>`}<button type="button" class="ta-ikon" data-ta-kapat title="Temizle" aria-label="Sonucu temizle">✕</button></span>` : ''}
        ${secenek.saat ? html`<span class="ta-saat">${ham(saatHtml())}</span>` : ''}
      </div>
      <div class="ta-form">
        <span class="ta-ara-ikon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></span>
        <textarea name="ta-soru" rows="1" placeholder="${resim ? 'Fotoğrafla ilgili sorun (boş bırakabilirsiniz)…' : 'Model, parça kodu yazın ya da 📷 ile fotoğraf ekleyin…'}" aria-label="Teknik soru">${soru}</textarea>
        <button type="button" class="ta-foto-btn" data-ta-foto title="Fotoğrafla sor (etiket / cihaz / parça)" aria-label="Fotoğraf ekle">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg></button>
        <input type="file" accept="image/*" data-ta-dosya hidden>
        <button type="button" class="ta-sor" data-ta-sor>Sor</button>
      </div>
      ${resim ? html`<div class="ta-ek"><img src="${resim.onizleme}" alt="Eklenen fotoğraf"><span>Fotoğraf eklendi${soru ? '' : ' · istersen soru da yaz (boş bırakırsan model bulunup parça önerilir)'}</span><button type="button" class="ta-ikon" data-ta-foto-sil aria-label="Fotoğrafı kaldır">✕</button></div>` : ''}
      ${!sonuclar && !yanitBekle && !yanit ? html`<div class="ta-oneri">${[['🖨', 'Toner uyumu', ' hangi toneri kullanır?'], ['💾', 'RAM desteği', ' en fazla kaç GB RAM destekler, hangi tip?'], ['🔌', 'Adaptör', ' için uyumlu adaptör (volt / amper / uç)'], ['💽', 'Disk / SSD', ' hangi SSD takılır (M.2 / SATA)?']].map(([i, ad, ek]) => html`<button type="button" class="ta-cip" data-ta-sablon="${ek}">${i} ${ad}</button>`)}</div>
        ${cihazlar?.length ? html`<div class="ta-son"><small>Müşterinin cihazları</small>${cihazlar.map((c) => html`<button type="button" class="ta-cip cihaz" data-ta-son="${[c.marka, c.model].filter(Boolean).join(' ')}">${c.tur ? `${c.tur}: ` : ''}${[c.marka, c.model].filter(Boolean).join(' ')}</button>`)}</div>` : ''}
        ${secenek.buyuk && !secenek.cari_id && (ctx.yonetici || ctx.muhasebe) ? html`<div class="ta-son"><button type="button" class="ta-cip" data-ta-musteri>👤 Müşteri cihazından sor</button></div>` : ''}
        ${sonAramalar(ctx).length ? html`<div class="ta-son"><small>Son aramalar</small>${sonAramalar(ctx).map((q) => html`<button type="button" class="ta-cip son" data-ta-son="${q}">↺ ${q}</button>`)}</div>` : ''}` : ''}
      ${sonucHtml()}
    </div>`);
    const alan = kap.querySelector('textarea');
    sesliYaz(alan);
    if (odak) { alan.focus(); alan.setSelectionRange(alan.value.length, alan.value.length); }
  };
  // Yanıtlardaki kodlar (önce Gemini'ninkiler) stokta aransın
  const kodlarIleAra = async () => { const k = [...(yanit?.cihaz ? [yanit.cihaz] : []), ...(yanit?.kodlar || [])]; if (yanit?.cihaz) await kayitliYukle(); if (!k.length) { sakla(); ciz(); return; } sonuclar = await stokAra(soru || yanit?.cihaz || '', [...new Set(k)]).catch(() => sonuclar); sakla(); ciz(); };
  async function sor() {
    soru = kap.querySelector('textarea').value.trim();
    if (!soru && !resim) return;
    const d = await durumAl(); hazir = !!d.hazir;
    if (resim && !hazir) { bildir('Fotoğrafla sormak için Gemini anahtarı gerekli (Ayarlar → Yapay zekâ).', 'uyari', 6000); return; }
    yukleniyor = true; yanit = null; yanitHata = ''; yanitBekle = hazir; ciz();
    if (soru) sonaEkle(ctx, soru); secili = null;
    const stokSoz = soru ? stokAra(soru).catch(() => []) : Promise.resolve([]);
    const kayitSoz = kayitliYukle();
    const istenen = soru;
    if (hazir) api.post('/asistan/sor', { soru, ...(resim ? { resim: { mime: resim.mime, veri: resim.veri } } : {}) }).then((y) => { if (istenen !== soru) return; yanit = y; yanitBekle = false; ciz(); kodlarIleAra(); })
      .catch((err) => { yanitBekle = false; yanitHata = err.message; sakla(); ciz(); });
    sonuclar = await stokSoz; await kayitSoz;
    yukleniyor = false; sakla(); ciz();
  }
  // Fotoğraf: dosya seç / kamera, yapıştır (Ctrl+V), sürükle-bırak
  const fotoEkle = async (dosya) => {
    try { soru = kap.querySelector('textarea')?.value.trim() || soru; resim = await resimHazirla(dosya); sakla(); ciz(); kap.querySelector('textarea')?.focus(); }
    catch (err) { bildir(err.message, 'hata'); }
  };
  kap.addEventListener('change', (e) => { if (e.target.matches('[data-ta-dosya]') && e.target.files[0]) fotoEkle(e.target.files[0]); });
  kap.addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => /^image\//.test(x.type)); if (f) { e.preventDefault(); fotoEkle(f); } });
  kap.addEventListener('dragover', (e) => { if ([...(e.dataTransfer?.items || [])].some((x) => x.kind === 'file')) { e.preventDefault(); kap.classList.add('ta-surukle'); } });
  kap.addEventListener('dragleave', () => kap.classList.remove('ta-surukle'));
  kap.addEventListener('drop', (e) => { const f = [...(e.dataTransfer?.files || [])].find((x) => /^image\//.test(x.type)); kap.classList.remove('ta-surukle'); if (f) { e.preventDefault(); fotoEkle(f); } });
  kap.addEventListener('keydown', (e) => { if (e.target.name === 'ta-soru' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sor(); } });
  kap.addEventListener('click', (e) => {
    if (e.target.closest('[data-ta-sor]')) return sor();
    if (e.target.closest('[data-ta-foto]')) return kap.querySelector('[data-ta-dosya]').click();
    if (e.target.closest('[data-ta-foto-sil]')) { resim = null; sakla(); return ciz(); }
    const sb = e.target.closest('[data-ta-sablon]');
    if (sb) { // Şablon: model adı başa yazılsın diye imleç başta
      const a = kap.querySelector('textarea'); const ek = sb.dataset.taSablon;
      const govde = a.value.trim().replace(/\s+(hangi toneri|en fazla kaç|için uyumlu adaptör|hangi SSD).*$/i, '');
      a.value = govde + ek; a.focus(); a.setSelectionRange(govde.length, govde.length); return;
    }
    const kb = e.target.closest('[data-ta-kod]');
    if (kb) { yukleniyor = true; ciz(); stokAra(kb.dataset.taKod).then((l) => { sonuclar = l; yukleniyor = false; sakla(); ciz(); }); return; }
    // Claude sorunun hazır yazılı açılmadığı durumda yapıştırılabilsin diye panoya da kopyala
    if (e.target.closest('[data-ta-claude]')) { navigator.clipboard?.writeText(claudeMetin(soru)).then(() => bildir('Soru panoya da kopyalandı; Claude boş açılırsa yapıştırın (Ctrl+V).', 'basari', 5000)).catch(() => {}); return; }
    if (e.target.closest('[data-ta-kapat]')) { sonuclar = null; soru = ''; resim = null; yanit = null; yanitHata = ''; sakla(); return ciz(); }
    if (e.target.closest('[data-ta-buyut]')) {
      return pencere({ baslik: 'Teknik asistan', icerik: ham('<div class="ta-pencere"></div>'), kaydetMetin: '', iptalMetin: 'Kapat', genis: true, acildi: (d) => teknikAsistan(d.querySelector('.ta-pencere'), ctx, { buyuk: true, soru, sonuclar, yanit }) });
    }
    const son = e.target.closest('[data-ta-son]');
    if (son) { const a = kap.querySelector('textarea'); a.value = son.dataset.taSon; return sor(); }
    if (e.target.closest('[data-ta-musteri]')) return musteriCihazi();
    const eb = e.target.closest('[data-ta-e]');
    if (eb) return satirEylemi(eb.dataset.taE, Number(eb.closest('[data-ta-urun]').dataset.taUrun), eb);
    const li = e.target.closest('[data-ta-urun]');
    if (li && !e.target.closest('a,button')) { const id = Number(li.dataset.taUrun); secili = secili === id ? null : id; return ciz(); }
  });
  const urunBul = (id) => sonuclar?.find((x) => x.u.id === id)?.u || (() => { const k = kayitli.find((x) => x.urun_id === id); return k && { id, ad: k.ad, kod: k.kod, stok_miktari: k.stok_miktari }; })();
  async function satirEylemi(ne, id, btn) {
    const u = urunBul(id); if (!u) return;
    if (ne === 'kart') { location.hash = `#/urun/${id}`; return; }
    if (['fis', 'is', 'teklif'].includes(ne)) return hedefeEkle(ctx, ne, u, secenek);
    if (ne === 'kaldir') {
      await api.del(`/uyumluluk/${btn.dataset.kayit}`).catch((err) => bildir(err.message, 'hata'));
      await kayitliYukle(); sakla(); return ciz();
    }
    if (ne === 'uyumlu') {
      const r = await pencere({ baslik: '✓ Uyumlu olarak kaydet', kaydetMetin: 'Kaydet', sinif: 'alt-pencere',
        icerik: html`<p class="soluk" style="margin:0 0 .5rem"><b>${u.ad}</b> hangi cihazla uyumlu? Bir dahaki aramada en üstte gelir.</p>
          <label class="alan"><span>Cihaz</span><input name="cihaz" value="${cihazAdi(soru, yanit, u, ctx)}" required></label>`,
        kaydet: (v) => api.post('/uyumluluk', { cihaz: v.cihaz, urun_id: id }) });
      if (!r) return;
      bildir('Uyumluluk listesine eklendi.', 'basari', 2500);
      await kayitliYukle(); secili = null; sakla(); return ciz();
    }
    if (ne === 'siparis') {
      const metin = `Sipariş: ${u.kod ? u.kod + ' · ' : ''}${u.ad}${soru || yanit?.cihaz ? ` (${yanit?.cihaz || soru} için)` : ''}`;
      try { await api.post('/not-defteri', { metin, fotolar: [] }); bildir('Sipariş notu Notlar\'a eklendi.', 'basari', 3500); ctx.sayacYenile?.(); } catch (err) { bildir(err.message, 'hata'); }
    }
  }
  // Müşteri seç → envanterindeki cihazlardan birine dokun → o cihaz için sor
  async function musteriCihazi() {
    let liste = [];
    await pencere({ baslik: 'Müşteri cihazından sor', kaydetMetin: '', iptalMetin: 'Kapat', sinif: 'alt-pencere',
      icerik: html`<label class="alan"><span>Müşteri</span><input id="ta-mc-cari" placeholder="Müşteri ara…"></label><div class="ta-hedefler" id="ta-mc-liste"></div>`,
      acildi: (d, kapat) => {
        const l = d.querySelector('#ta-mc-liste');
        cariSecici(d.querySelector('#ta-mc-cari'), async (c) => {
          d.querySelector('#ta-mc-cari').value = c.unvan;
          liste = await api.get(`/asistan/cihazlar?cari_id=${c.id}`).catch(() => []);
          l.innerHTML = String(liste.length ? html`${liste.map((x, i) => html`<button type="button" class="ta-hedef" data-mc="${i}"><b>${[x.marka, x.model].filter(Boolean).join(' ')}</b><small>${[x.tur, x.konum].filter(Boolean).join(' · ')}</small></button>`)}`
            : html`<p class="soluk">Bu müşterinin envanterinde marka/model girilmiş cihaz yok.</p>`);
        }, { yeniIzin: false });
        l.addEventListener('click', (e) => { const b = e.target.closest('[data-mc]'); if (!b) return; const x = liste[Number(b.dataset.mc)]; kapat(true);
          kap.querySelector('textarea').value = [x.marka, x.model].filter(Boolean).join(' '); sor(); });
      } });
  }
  durumAl().then((d) => { if (hazir !== !!d.hazir) { hazir = !!d.hazir; ciz(); } });
  ciz();
  if (secenek.tam && secenek.soru && !secenek.sonuclar) sor(); // iş detayından: cihaz adıyla hemen ara
  return { saatYenile: () => { const s = kap.querySelector('.ta-saat'); if (s) s.innerHTML = saatHtml(); } };
}
