// Teknik asistan widget'ı: "Hangi toner hangi makineye uyar, bu bilgisayar kaç GB RAM alır" gibi sorular.
//  · Bizim stok kartlarında arar: sorudaki model / parça kodlarını (rakam içeren sözcükler) ve tüm soruyu
//    ayrı ayrı tarar, en çok tutan kartları "uyumlu olabilir" diye sıralar (stok adedi, satış fiyatı).
//  · Web araştırması ücretsiz yoldan: soru hazır yazılmış olarak Claude (claude.ai, kullanıcının kendi hesabı)
//    ya da Google yeni sekmede açılır. Programdan yapay zekâya ücretli API çağrısı yapılmaz.
import { html, ham, para, bildir, pencere } from './ui.js';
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
const kacir = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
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
const hafiza = {}; // panel yeniden çizilince soru ve sonuç kaybolmasın
export function teknikAsistan(kap, ctx, secenek = {}) {
  const h = secenek.buyuk ? {} : (hafiza[secenek.saat ? 'ikon' : 'panel'] ||= {});
  let soru = secenek.soru ?? h.soru ?? ''; let sonuclar = secenek.sonuclar ?? h.sonuclar ?? null; let yukleniyor = false;
  let yanit = secenek.yanit ?? h.yanit ?? null; let yanitHata = h.yanitHata || ''; let yanitBekle = false; let hazir = false;
  const sakla = () => { h.soru = soru; h.sonuclar = sonuclar; h.yanit = yanit; h.yanitHata = yanitHata; };
  const saatHtml = () => { const d = new Date(); return `${d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}<small>${d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })}</small>`; };
  const fiyat = (u) => (u.onerilen_satis != null && ctx.yonetici ? `${para(u.onerilen_satis)}${u.satis_doviz && u.satis_doviz !== 'TRY' ? ` ${u.satis_doviz}` : ''}` : '');
  const sonucHtml = () => {
    if (yukleniyor && !yanit && !yanitBekle) return html`<div class="ta-bos">Stok kartlarında aranıyor…</div>`;
    if (!sonuclar) return '';
    const yanitBlok = yanitBekle ? html`<div class="ta-yanit bekliyor"><span class="ta-nokta"></span> Gemini Google'da araştırıyor… <small class="soluk">(20–40 sn sürebilir)</small></div>`
      : yanit ? html`<div class="ta-yanit">
          <div class="ta-yanit-ust">✦ Gemini${yanit.model && !/flash-latest$/.test(yanit.model) ? ` (${yanit.model})` : ''}${yanit.arama ? ' · Google aramalı' : ' · arama yapılmadı, kodları teyit edin'}${yanit.onbellekten ? ' · daha önce soruldu' : ''}</div>
          <div class="ta-metin">${ham(mdHtml(yanit.metin))}</div>
          ${yanit.kodlar?.length ? html`<div class="ta-kodlar">${yanit.kodlar.map((k) => html`<button type="button" class="ta-kod" data-ta-kod="${k}" title="Stokta ara">${k}</button>`)}</div>` : ''}
          ${yanit.kaynaklar?.length ? html`<div class="ta-kaynak">Kaynaklar: ${yanit.kaynaklar.map((k, i) => html`<a href="${k.adres}" target="_blank" rel="noopener noreferrer">${i + 1}. ${k.baslik}</a>`)}</div>` : ''}
        </div>`
      : yanitHata ? html`<div class="ta-yanit hata">${yanitHata}</div>` : '';
    return html`<div class="ta-sonuc">
      ${yanitBlok}
      <div class="ta-web">
        <a class="btn ${hazir ? 'ikincil' : 'birincil'} kucuk" href="${claudeAdres(soru)}" target="_blank" rel="noopener" data-ta-claude>✦ Claude'a sor</a>
        <a class="btn ikincil kucuk" href="${googleAdres(soru)}" target="_blank" rel="noopener">Google'da ara</a>
        <small class="soluk">${hazir ? 'Başka kaynakta da bakmak için.' : html`Yeni sekmede, soru hazır yazılı açılır. Bulunan parça kodunu buraya yazıp stokta arayabilirsiniz.${ctx.yonetici ? html` <a href="#/ayarlar/yapay-zeka">Gemini anahtarı girilirse yanıt burada gelir →</a>` : ''}`}</small>
      </div>
      <div class="ta-stok-bas">Stokta uyumlu olabilecekler ${sonuclar.length ? html`<small>(${sonuclar.length})</small>` : ''}</div>
      ${sonuclar.length ? html`<ul class="ta-liste">${sonuclar.slice(0, secenek.buyuk ? 12 : 5).map(({ u, eslesen }) => html`<li data-urun="${u.id}" data-ta-urun="${u.id}">
          <span class="ta-ad"><b>${u.ad}</b><small>${[u.kod, u.marka, u.model].filter(Boolean).join(' · ')}${eslesen.size ? html` · <em>${[...eslesen].join(', ')}</em>` : ''}</small></span>
          <span class="ta-stok ${Number(u.stok_miktari) > 0 ? 'var' : 'yok'}">${Number(u.stok_miktari) > 0 ? `${Number(u.stok_miktari)} ${u.birim || 'adet'}` : 'stokta yok'}</span>
          ${fiyat(u) ? html`<span class="ta-fiyat">${fiyat(u)}</span>` : ''}
        </li>`)}</ul>${!secenek.buyuk && sonuclar.length > 5 ? html`<button type="button" class="btn ikincil kucuk ta-tumu" data-ta-buyut>Tümünü gör (${sonuclar.length})</button>` : ''}`
    : html`<div class="ta-bos">Stok kartlarında eşleşen ürün yok. Claude'un bulduğu kodu yazıp yeniden arayın.</div>`}
    </div>`;
  };
  const ciz = () => {
    const odak = document.activeElement?.name === 'ta-soru' && kap.contains(document.activeElement);
    kap.innerHTML = String(html`<div class="ta ${secenek.buyuk ? 'buyuk' : ''} ${sonuclar || yanitBekle || yanit ? 'dolu' : ''}">
      <div class="ta-ust">
        <span class="ta-logo" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9z"/><path d="M19 14l.9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z" opacity=".7"/></svg></span>
        <span class="ta-baslik-kap"><span class="ta-baslik">Teknik asistan</span><small class="ta-alt">${hazir ? 'Gemini + Google araması · stok kartları' : 'Stok kartları · Claude · Google'}</small></span>
        ${!secenek.buyuk && sonuclar ? html`<span class="ta-ust-eylem"><button type="button" class="ta-ikon" data-ta-buyut title="Büyüt" aria-label="Büyüt">⤢</button><button type="button" class="ta-ikon" data-ta-kapat title="Temizle" aria-label="Sonucu temizle">✕</button></span>` : ''}
        ${secenek.saat ? html`<span class="ta-saat">${ham(saatHtml())}</span>` : ''}
      </div>
      <div class="ta-form">
        <span class="ta-ara-ikon" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg></span>
        <textarea name="ta-soru" rows="1" placeholder="Model ya da parça kodu yazın… ör. Samsung M2070 hangi toner?" aria-label="Teknik soru">${soru}</textarea>
        <button type="button" class="ta-sor" data-ta-sor>Sor</button>
      </div>
      ${!sonuclar && !yanitBekle && !yanit ? html`<div class="ta-oneri">${[['🖨', 'Toner uyumu', ' hangi toneri kullanır?'], ['💾', 'RAM desteği', ' en fazla kaç GB RAM destekler, hangi tip?'], ['🔌', 'Adaptör', ' için uyumlu adaptör (volt / amper / uç)'], ['💽', 'Disk / SSD', ' hangi SSD takılır (M.2 / SATA)?']].map(([i, ad, ek]) => html`<button type="button" class="ta-cip" data-ta-sablon="${ek}">${i} ${ad}</button>`)}</div>` : ''}
      ${sonucHtml()}
    </div>`);
    const alan = kap.querySelector('textarea');
    sesliYaz(alan);
    if (odak) { alan.focus(); alan.setSelectionRange(alan.value.length, alan.value.length); }
  };
  async function sor() {
    soru = kap.querySelector('textarea').value.trim();
    if (!soru) return;
    hazir = !!(await durumAl()).hazir;
    yukleniyor = true; yanit = null; yanitHata = ''; yanitBekle = hazir; ciz();
    const stokSoz = stokAra(soru).catch(() => []);
    if (hazir) {
      api.post('/asistan/sor', { soru }).then(async (y) => {
        yanit = y; yanitBekle = false; ciz();
        if (y.kodlar?.length) { sonuclar = await stokAra(soru, y.kodlar).catch(() => sonuclar); sakla(); ciz(); }
      }).catch((err) => { yanitBekle = false; yanitHata = err.message; sakla(); ciz(); });
    }
    sonuclar = await stokSoz;
    yukleniyor = false; sakla(); ciz();
  }
  kap.addEventListener('keydown', (e) => { if (e.target.name === 'ta-soru' && e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sor(); } });
  kap.addEventListener('click', (e) => {
    if (e.target.closest('[data-ta-sor]')) return sor();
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
    if (e.target.closest('[data-ta-kapat]')) { sonuclar = null; soru = ''; yanit = null; yanitHata = ''; sakla(); return ciz(); }
    if (e.target.closest('[data-ta-buyut]')) {
      return pencere({ baslik: 'Teknik asistan', icerik: ham('<div class="ta-pencere"></div>'), kaydetMetin: '', iptalMetin: 'Kapat', genis: true, acildi: (d) => teknikAsistan(d.querySelector('.ta-pencere'), ctx, { buyuk: true, soru, sonuclar, yanit }) });
    }
    const li = e.target.closest('[data-ta-urun]');
    if (li && ctx.yonetici && !e.target.closest('a,button')) location.hash = `#/urun/${li.dataset.taUrun}`;
  });
  durumAl().then((d) => { if (hazir !== !!d.hazir) { hazir = !!d.hazir; ciz(); } });
  ciz();
  return { saatYenile: () => { const s = kap.querySelector('.ta-saat'); if (s) s.innerHTML = saatHtml(); } };
}
