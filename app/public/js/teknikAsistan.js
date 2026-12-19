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
const hafiza = {}; // panel yeniden çizilince soru ve sonuç kaybolmasın
export function teknikAsistan(kap, ctx, secenek = {}) {
  const h = secenek.buyuk ? {} : (hafiza[secenek.saat ? 'ikon' : 'panel'] ||= {});
  let soru = secenek.soru ?? h.soru ?? ''; let sonuclar = secenek.sonuclar ?? h.sonuclar ?? null; let yukleniyor = false;
  let yanit = secenek.yanit ?? h.yanit ?? null; let yanitHata = h.yanitHata || ''; let yanitBekle = false; let hazir = false;
  let resim = h.resim || null; // eklenen fotoğraf
  let hizli = secenek.hizli ?? h.hizli ?? null; let hizliHata = h.hizliHata || ''; let hizliBekle = false; let hizliHazir = false;
  const sakla = () => { h.soru = soru; h.sonuclar = sonuclar; h.yanit = yanit; h.yanitHata = yanitHata; h.hizli = hizli; h.hizliHata = hizliHata; h.resim = resim; };
  const saatHtml = () => { const d = new Date(); return `${d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}<small>${d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' })}</small>`; };
  const fiyat = (u) => (u.onerilen_satis != null && ctx.yonetici ? `${para(u.onerilen_satis)}${u.satis_doviz && u.satis_doviz !== 'TRY' ? ` ${u.satis_doviz}` : ''}` : '');
  const sonucHtml = () => {
    if (yukleniyor && !yanit && !yanitBekle && !hizli && !hizliBekle) return html`<div class="ta-bos">Stok kartlarında aranıyor…</div>`;
    if (!sonuclar) return '';
    const kart = (y, motor) => html`<div class="ta-yanit ${motor}">
          <div class="ta-yanit-ust">${motor === 'groq' ? html`⚡ Groq · hızlı ön yanıt · <span class="ta-uyari">hafızadan, web araması yok — kodları teyit edin</span>`
            : html`✦ Gemini${y.arama ? ' · Google aramalı' : html` · <span class="ta-uyari">arama yapılmadı, kodları teyit edin</span>`}`}<span class="ta-model">${y.model || ''}${y.onbellekten ? ' · daha önce soruldu' : ''}</span></div>
          ${y.cihaz ? html`<div class="ta-cihaz">📷 Tanınan cihaz: <b>${y.cihaz}</b></div>` : ''}
          <div class="ta-metin">${ham(mdHtml(y.metin))}</div>
          ${y.kodlar?.length ? html`<div class="ta-kodlar">${y.kodlar.map((k) => html`<button type="button" class="ta-kod" data-ta-kod="${k}" title="Stokta ara">${k}</button>`)}</div>` : ''}
          ${y.kaynaklar?.length ? html`<div class="ta-kaynak">Kaynaklar: ${y.kaynaklar.map((k, i) => html`<a href="${k.adres}" target="_blank" rel="noopener noreferrer">${i + 1}. ${k.baslik}</a>`)}</div>` : ''}
        </div>`;
    const gBlok = yanitBekle ? html`<div class="ta-yanit bekliyor"><span class="ta-nokta"></span> ${resim ? 'Gemini fotoğrafı inceliyor ve Google\'da araştırıyor…' : 'Gemini Google\'da araştırıyor…'} <small class="soluk">(birkaç saniye)</small></div>`
      : yanit ? kart(yanit, 'gemini') : yanitHata ? html`<div class="ta-yanit hata">✦ Gemini: ${yanitHata}</div>` : '';
    const qBlok = hizliBekle ? html`<div class="ta-yanit bekliyor groq"><span class="ta-nokta"></span> Groq yanıtlıyor…</div>`
      : hizli ? kart(hizli, 'groq') : hizliHata ? html`<div class="ta-yanit hata">⚡ Groq: ${hizliHata}</div>` : '';
    const yanitBlok = html`${gBlok}${qBlok}`;
    return html`<div class="ta-sonuc">
      ${yanitBlok}
      <div class="ta-web">
        <a class="btn ${hazir || hizliHazir ? 'ikincil' : 'birincil'} kucuk" href="${claudeAdres(soru)}" target="_blank" rel="noopener" data-ta-claude>✦ Claude'a sor</a>
        <a class="btn ikincil kucuk" href="${googleAdres(soru)}" target="_blank" rel="noopener">Google'da ara</a>
        <small class="soluk">${hazir || hizliHazir ? 'Başka kaynakta da bakmak için.' : html`Yeni sekmede, soru hazır yazılı açılır. Bulunan parça kodunu buraya yazıp stokta arayabilirsiniz.${ctx.yonetici ? html` <a href="#/ayarlar/yapay-zeka">Gemini anahtarı girilirse yanıt burada gelir →</a>` : ''}`}</small>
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
    kap.innerHTML = String(html`<div class="ta ${secenek.buyuk ? 'buyuk' : ''} ${sonuclar || yanitBekle || yanit || hizli || hizliBekle ? 'dolu' : ''}">
      <div class="ta-ust">
        <span class="ta-logo" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor"><path d="M12 2l1.9 5.6L19.5 9.5l-5.6 1.9L12 17l-1.9-5.6L4.5 9.5l5.6-1.9z"/><path d="M19 14l.9 2.6 2.6.9-2.6.9L19 21l-.9-2.6-2.6-.9 2.6-.9z" opacity=".7"/></svg></span>
        <span class="ta-baslik-kap"><span class="ta-baslik">Teknik asistan</span><small class="ta-alt">${[hazir && 'Gemini + Google', hizliHazir && 'Groq', 'stok kartları'].filter(Boolean).join(' · ')}</small></span>
        ${!secenek.buyuk && sonuclar ? html`<span class="ta-ust-eylem"><button type="button" class="ta-ikon" data-ta-buyut title="Büyüt" aria-label="Büyüt">⤢</button><button type="button" class="ta-ikon" data-ta-kapat title="Temizle" aria-label="Sonucu temizle">✕</button></span>` : ''}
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
      ${!sonuclar && !yanitBekle && !yanit && !hizli && !hizliBekle ? html`<div class="ta-oneri">${[['🖨', 'Toner uyumu', ' hangi toneri kullanır?'], ['💾', 'RAM desteği', ' en fazla kaç GB RAM destekler, hangi tip?'], ['🔌', 'Adaptör', ' için uyumlu adaptör (volt / amper / uç)'], ['💽', 'Disk / SSD', ' hangi SSD takılır (M.2 / SATA)?']].map(([i, ad, ek]) => html`<button type="button" class="ta-cip" data-ta-sablon="${ek}">${i} ${ad}</button>`)}</div>` : ''}
      ${sonucHtml()}
    </div>`);
    const alan = kap.querySelector('textarea');
    sesliYaz(alan);
    if (odak) { alan.focus(); alan.setSelectionRange(alan.value.length, alan.value.length); }
  };
  // Yanıtlardaki kodlar (önce Gemini'ninkiler) stokta aransın
  const kodlarIleAra = async () => { const k = [...(yanit?.cihaz ? [yanit.cihaz] : []), ...(yanit?.kodlar || []), ...(hizli?.kodlar || [])]; if (!k.length) return; sonuclar = await stokAra(soru || yanit?.cihaz || '', [...new Set(k)]).catch(() => sonuclar); sakla(); ciz(); };
  async function sor() {
    soru = kap.querySelector('textarea').value.trim();
    if (!soru && !resim) return;
    const d = await durumAl(); hazir = !!d.hazir; hizliHazir = !!d.hizli_hazir;
    if (resim && !hazir) { bildir('Fotoğrafla sormak için Gemini anahtarı gerekli (Ayarlar → Yapay zekâ).', 'uyari', 6000); return; }
    const groqSor = hizliHazir && !resim; // Groq fotoğraf görmez
    yukleniyor = true; yanit = null; yanitHata = ''; hizli = null; hizliHata = ''; yanitBekle = hazir; hizliBekle = groqSor; ciz();
    const stokSoz = soru ? stokAra(soru).catch(() => []) : Promise.resolve([]);
    const istenen = soru;
    // Gemini (Google aramalı) ve Groq (hızlı, aramasız) aynı anda
    if (hazir) api.post('/asistan/sor', { soru, ...(resim ? { resim: { mime: resim.mime, veri: resim.veri } } : {}) }).then((y) => { if (istenen !== soru) return; yanit = y; yanitBekle = false; ciz(); kodlarIleAra(); })
      .catch((err) => { yanitBekle = false; yanitHata = err.message; sakla(); ciz(); });
    if (groqSor) api.post('/asistan/sor-hizli', { soru }).then((y) => { if (istenen !== soru) return; hizli = y; hizliBekle = false; ciz(); kodlarIleAra(); })
      .catch((err) => { hizliBekle = false; hizliHata = err.message; sakla(); ciz(); });
    sonuclar = await stokSoz;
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
    if (e.target.closest('[data-ta-kapat]')) { sonuclar = null; soru = ''; resim = null; yanit = null; yanitHata = ''; hizli = null; hizliHata = ''; sakla(); return ciz(); }
    if (e.target.closest('[data-ta-buyut]')) {
      return pencere({ baslik: 'Teknik asistan', icerik: ham('<div class="ta-pencere"></div>'), kaydetMetin: '', iptalMetin: 'Kapat', genis: true, acildi: (d) => teknikAsistan(d.querySelector('.ta-pencere'), ctx, { buyuk: true, soru, sonuclar, yanit, hizli }) });
    }
    const li = e.target.closest('[data-ta-urun]');
    if (li && ctx.yonetici && !e.target.closest('a,button')) location.hash = `#/urun/${li.dataset.taUrun}`;
  });
  durumAl().then((d) => { if (hazir !== !!d.hazir || hizliHazir !== !!d.hizli_hazir) { hazir = !!d.hazir; hizliHazir = !!d.hizli_hazir; ciz(); } });
  ciz();
  return { saatYenile: () => { const s = kap.querySelector('.ta-saat'); if (s) s.innerHTML = saatHtml(); } };
}
