// Resmi fatura ekranı — fatura listesi: Gelen / Giden, yeni gelenler turuncu, aktarılanlar yeşil (stoklu alış) / gri (yalnız KDV).
// 👁 üzerine gelince küçük önizleme, tıklayınca büyük önizleme (Aktar düğmesiyle). Filtre: tarih aralığı, durum, firma / fatura no, tutar.
import { api } from '../api.js';
import { html, $, bildir, para, pencere } from '../ui.js';

const KAYIT = 'ef-liste-filtre';
const ayBasi = (d = new Date()) => new Date(d.getFullYear(), d.getMonth(), 1);
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const tarihYaz = (t) => (t ? new Date(String(t).slice(0, 10) + 'T12:00').toLocaleDateString('tr-TR') : '—');
const sade = (x) => String(x || '').toLocaleLowerCase('tr').replace(/[ıİşğüöçâîû]/g, (c) => ({ ı: 'i', İ: 'i', ş: 's', ğ: 'g', ü: 'u', ö: 'o', ç: 'c', â: 'a', î: 'i', û: 'u' })[c] || c);

const ARALIKLAR = {
  bu_ay: ['Bu ay', () => [ayBasi(), new Date()]],
  gecen_ay: ['Geçen ay', () => { const b = ayBasi(); const g = new Date(b.getFullYear(), b.getMonth() - 1, 1); return [g, new Date(b.getTime() - 864e5)]; }],
  son_3: ['Son 3 ay', () => { const b = ayBasi(); return [new Date(b.getFullYear(), b.getMonth() - 2, 1), new Date()]; }],
  bu_yil: ['Bu yıl', () => [new Date(new Date().getFullYear(), 0, 1), new Date()]],
  ozel: ['Tarih seç', null],
};
const ODEMELER = { tumu: 'Tümü', odenmeyen: 'Ödenmeyenler', odenen: 'Ödenenler' };
const DURUMLAR = { tumu: 'Tümü', yeni: 'Yeni', alis: 'Alış olarak aktarılan', kdv: 'Yalnız KDV', aktarilan: 'Aktarılan (hepsi)' };

export function eflisteKur(ctx, { onizle, dosyaSec }) {
  let f = { yon: 'gelen', aralik: 'bu_ay', bas: '', bit: '', durum: 'tumu', q: '', min: '', max: '', odeme: 'tumu' };
  try { f = { ...f, ...JSON.parse(localStorage.getItem(KAYIT) || '{}'), durum: 'tumu', odeme: 'tumu', q: '', min: '', max: '' }; } catch { /* */ }
  // İçerikte arama sonucu: q → ettn → eşleşen kalem adı
  let icerik = { q: '', eslesen: new Map(), araniyor: false, taranamayan: 0 }; let icerikZaman = null; let icerikSira = 0;
  function icerikAra() {
    clearTimeout(icerikZaman);
    const q = f.q;
    if (q.length < 3 || !veri?.satirlar?.length) { icerik = { q: '', eslesen: new Map(), araniyor: false, taranamayan: 0 }; return; }
    if (icerik.q === q && !icerik.araniyor) return;
    icerik = { q, eslesen: new Map(), araniyor: true, taranamayan: 0 };
    const sira = ++icerikSira;
    icerikZaman = setTimeout(async () => {
      try {
        const r = await api.post('/mysoft/icerik-ara', { yon: f.yon, q, ettnler: veri.satirlar.map((x) => x.ettn).filter(Boolean) });
        if (sira !== icerikSira) return;
        icerik = { q, eslesen: new Map(r.eslesen.map((x) => [x.ettn, x.kalem])), araniyor: false, taranamayan: r.taranamayan };
      } catch (e) { if (sira === icerikSira) { icerik = { q, eslesen: new Map(), araniyor: false, taranamayan: 0 }; bildir(e.message, 'hata'); } }
      ciz();
    }, 450);
  }
  let veri = null; let yukleniyor = false; let el = null; let sayac = { gelen: null, giden: null };
  const sakla = () => { try { localStorage.setItem(KAYIT, JSON.stringify({ yon: f.yon, aralik: f.aralik, bas: f.bas, bit: f.bit, durum: f.durum })); } catch { /* */ } };
  const aralik = () => (f.aralik === 'ozel' && f.bas && f.bit ? [f.bas, f.bit] : (ARALIKLAR[f.aralik]?.[1] || ARALIKLAR.bu_ay[1])().map(iso));

  async function yukle() {
    yukleniyor = true; ciz();
    const [bas, bit] = aralik();
    try {
      veri = await api.get('/mysoft/liste', { yon: f.yon, bas, bit });
      sayac[f.yon] = veri.satirlar.filter((x) => x.durum === 'yeni').length;
      if (veri.mysoft?.hata) bildir(`Mysoft: ${veri.mysoft.hata}`, 'hata', 7000);
      else if (veri.otomatik) bildir(`${veri.otomatik} giden fatura vergi numarasıyla eşleşen carilerin "Resmi faturalar" sekmesine işlendi.`, 'basari', 6000);
    } catch (e) { veri = { satirlar: [], mysoft: {} }; bildir(e.message, 'hata'); }
    yukleniyor = false; icerik = { q: '', eslesen: new Map(), araniyor: false, taranamayan: 0 }; icerikAra(); ciz();
    // Diğer sekmenin yeni sayısı (rozet için)
    const diger = f.yon === 'gelen' ? 'giden' : 'gelen';
    ozetDiger = null;
    api.get('/mysoft/liste', { yon: diger, bas, bit }).then((v) => {
      sayac[diger] = v.satirlar.filter((x) => x.durum === 'yeni').length;
      ozetDiger = { yon: diger, adet: v.satirlar.length, tutar: v.satirlar.reduce((t, x) => t + (x.doviz && x.doviz !== 'TRY' ? 0 : Number(x.tutar) || 0), 0) };
      ciz();
    }).catch(() => {});
  }

  const suz = () => (veri?.satirlar || []).filter((x) => {
    if (f.odeme === 'odenen' && !x.odendi) return false;
    if (f.odeme === 'odenmeyen' && x.odendi) return false;
    if (f.durum === 'yeni' && x.durum !== 'yeni') return false;
    if (f.durum === 'alis' && x.durum !== 'alis') return false;
    if (f.durum === 'kdv' && x.durum !== 'kdv') return false;
    if (f.durum === 'aktarilan' && x.durum === 'yeni') return false;
    if (f.q && !sade(`${x.unvan} ${x.no} ${x.vkn || ''}`).includes(sade(f.q)) && !(icerik.q === f.q && icerik.eslesen.has(x.ettn))) return false;
    if (f.min !== '' && !(Number(x.tutar) >= Number(f.min))) return false;
    if (f.max !== '' && !(Number(x.tutar) <= Number(f.max))) return false;
    return true;
  });

  const durumYazi = (x) => (x.durum === 'yeni' ? (f.yon === 'gelen' ? 'Yeni · işlem bekliyor' : 'Yeni')
    : x.durum === 'alis' ? (x.belge_durum === 'taslak' ? 'Alış (taslak)' : 'Alış faturası')
      : f.yon === 'giden' ? 'KDV\'ye işlendi' : 'Yalnız KDV');
  const tutarYaz = (x) => (x.tutar !== null && x.tutar !== undefined ? (x.doviz && x.doviz !== 'TRY' ? `${Number(x.tutar).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ${x.doviz}` : para(x.tutar)) : '—');
  // Firma baş harfleri ve adından sabit bir renk
  const RENK = ['#2563eb', '#0d9488', '#7c3aed', '#db2777', '#ea580c', '#0891b2', '#65a30d', '#9333ea', '#475569', '#b45309'];
  const basHarf = (u) => { const k = String(u || '?').replace(/[^\p{L}\p{N} ]/gu, ' ').trim().split(/\s+/).filter(Boolean); return ((k[0]?.[0] || '?') + (k[1]?.[0] || '')).toLocaleUpperCase('tr'); };
  const renk = (u) => { let h = 0; for (const c of String(u || '')) h = (h * 31 + c.charCodeAt(0)) >>> 0; return RENK[h % RENK.length]; };
  const gozVar = (x) => x.ettn && x.kaynak === 'mysoft';
  const odeAd = () => (f.yon === 'giden' ? 'Tahsil edildi' : 'Ödendi');
  const satir = (x) => html`<div class="efl-satir ${x.durum}" data-efl-ac="${x.durum === 'yeni' ? '' : x.durum === 'alis' ? `alis/${x.id}` : `resmi-faturalar?id=${x.id}`}" data-ettn="${x.ettn || ''}">
      <span class="efl-av" style="background:${renk(x.unvan)}">${basHarf(x.unvan)}</span>
      <span class="efl-firma"><b>${x.unvan || '—'}</b><small>${[x.no || x.ettn?.slice(0, 8), x.vkn && `VKN ${x.vkn}`, x.kaynak === 'program' ? 'dosyadan' : ''].filter(Boolean).join(' · ')}</small>
        ${f.q && icerik.q === f.q && icerik.eslesen.has(x.ettn) ? html`<small class="efl-bulunan">🔎 ${icerik.eslesen.get(x.ettn) || 'fatura içeriğinde geçiyor'}</small>` : ''}</span>
      <span class="efl-sag"><b class="efl-tutar">${tutarYaz(x)}</b><small class="efl-durum ${x.durum}">${durumYazi(x)}</small></span>
      ${x.ettn ? html`<button type="button" class="efl-ode ${x.odendi ? 'odendi' : ''}" data-efl-ode="${x.ettn}" title="${x.odendi ? `${odeAd()} · ${tarihYaz(x.odendi)} — kaldırmak için tıklayın` : `${odeAd()} olarak işaretle`}" aria-label="${odeAd()}">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>${x.odendi ? html`<span>${odeAd()}<br>${tarihYaz(x.odendi).slice(0, 5)}</span>` : ''}</button>` : html`<span class="efl-ode bos"></span>`}
      ${gozVar(x) ? html`<button type="button" class="efl-goz" data-efl-onizle="${x.ettn}" aria-label="Faturayı önizle"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg></button>` : html`<span class="efl-goz bos"></span>`}
    </div>`;
  // Günlere göre başlık: Bugün / Dün / 9 Aralık Salı
  const gunBaslik = (t) => {
    if (!t) return 'Tarihsiz';
    const g = String(t).slice(0, 10); const bugun = iso(new Date()); const dun = iso(new Date(Date.now() - 864e5));
    if (g === bugun) return 'Bugün'; if (g === dun) return 'Dün';
    return new Date(g + 'T12:00').toLocaleDateString('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' });
  };
  const gunlere = (l) => { const m = new Map(); for (const x of [...l].sort((a, b) => String(b.tarih || '').localeCompare(String(a.tarih || '')))) { const k = String(x.tarih || '').slice(0, 10); if (!m.has(k)) m.set(k, []); m.get(k).push(x); } return [...m.entries()]; };

  // Üzerine gelince küçük önizleme (bir kez indirilir, hatırlanır)
  const onbellek = new Map();
  const ozetAl = (ettn) => { if (!onbellek.has(ettn)) onbellek.set(ettn, api.post('/mysoft/onizle', { ettn, yon: f.yon, ozet: true }).catch((e) => { onbellek.delete(ettn); throw e; })); return onbellek.get(ettn); };
  let balon = null; let balonZaman = null; let balonKapat = null;
  const balonGizle = () => { clearTimeout(balonZaman); balonKapat = setTimeout(() => { balon?.remove(); balon = null; }, 180); };
  function balonGoster(btn) {
    clearTimeout(balonKapat); clearTimeout(balonZaman);
    balonZaman = setTimeout(async () => {
      const ettn = btn.dataset.eflOnizle;
      if (!balon) { balon = document.createElement('div'); balon.className = 'efl-balon'; document.body.appendChild(balon); balon.onmouseenter = () => clearTimeout(balonKapat); balon.onmouseleave = balonGizle; }
      balon.dataset.ettn = ettn;
      const yerlestir = () => {
        const r = btn.getBoundingClientRect(); const w = balon.offsetWidth; const h = balon.offsetHeight;
        let left = r.left - w - 10; if (left < 8) left = Math.min(window.innerWidth - w - 8, r.right + 10);
        let top = r.top + r.height / 2 - h / 2; top = Math.max(8, Math.min(window.innerHeight - h - 8, top));
        balon.style.left = `${left}px`; balon.style.top = `${top}px`;
      };
      balon.innerHTML = '<div class="efl-balon-yuk">Fatura alınıyor…</div>'; yerlestir();
      try {
        const r = await ozetAl(ettn); if (!balon || balon.dataset.ettn !== ettn) return;
        const v = r.fatura; const dv = v.doviz || 'TRY';
        const pr = (n) => (dv === 'TRY' ? para(n) : `${Number(n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ${dv}`);
        const ilk = v.satirlar.slice(0, 6);
        balon.innerHTML = String(html`<div class="efl-balon-ust"><b>${v.firma || '—'}</b><small>${v.no} · ${tarihYaz(v.tarih)}${v.vkn ? ` · VKN ${v.vkn}` : ''}</small></div>
          <div class="efl-balon-kalem">${ilk.map((k) => html`<div><span>${k.ad}</span><small>${Number(k.miktar).toLocaleString('tr-TR')} ${k.birim || ''} × ${pr(k.birim_fiyat)}</small><b>${pr(k.tutar)}</b></div>`)}
            ${v.satirlar.length > ilk.length ? html`<div class="soluk">+ ${v.satirlar.length - ilk.length} kalem daha</div>` : ''}</div>
          <div class="efl-balon-alt"><span>KDV <b>${pr(v.toplam.kdv)}</b></span><span>Ödenecek <b>${pr(v.toplam.odenecek || v.toplam.genel)}</b></span></div>
          <div class="efl-balon-ipucu">Tıklayınca büyük önizleme açılır</div>`);
        yerlestir();
      } catch (e) { if (balon) { balon.innerHTML = String(html`<div class="efl-balon-yuk">${e.message}</div>`); yerlestir(); } }
    }, 350);
  }

  // 👁 tıklanınca: büyük önizleme penceresi (aktarım ekranı açılmaz; istenirse oradan aktarılır)
  async function basitOnizle(x) {
    let r;
    try { bildir('Fatura Mysoft\'tan alınıyor…'); r = await api.post('/mysoft/onizle', { ettn: x.ettn, yon: f.yon }); } catch (e) { bildir(e.message, 'hata', 7000); return; }
    const v = r.fatura; const dv = v.doviz || 'TRY';
    const pr = (n) => (dv === 'TRY' ? para(n) : `${Number(n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ${dv}`);
    const aktar = await pencere({
      baslik: `${f.yon === 'gelen' ? '📥' : '📤'} ${v.no}`,
      genis: true,
      kaydetMetin: f.yon === 'gelen' ? 'Aktar (alış / yalnız KDV) →' : 'KDV durumuna işle',
      iptalMetin: 'Kapat',
      icerik: html`<div class="efo">
        <div class="efo-ust"><div><b>${v.firma || '—'}</b><small>VKN/TCKN ${v.vkn || '—'}${v.vergi_dairesi ? ` · ${v.vergi_dairesi} VD` : ''}</small>${v.adres ? html`<small>${v.adres}</small>` : ''}</div>
          <div class="efo-bilgi"><span>Tarih <b>${tarihYaz(v.tarih)}</b></span>${v.vade ? html`<span>Vade <b>${tarihYaz(v.vade)}</b></span>` : ''}<span>Tür <b>${[v.profil, v.tip].filter(Boolean).join(' · ')}</b></span>${dv !== 'TRY' ? html`<span>Kur <b>${v.kur || '—'}</b></span>` : ''}</div></div>
        ${v.uyarilar?.length ? html`<div class="uyari-kutu">${v.uyarilar.map((u) => html`<div>${u}</div>`)}</div>` : ''}
        <table class="tablo efo-tablo"><thead><tr><th>Ürün / hizmet</th><th class="sayi">Miktar</th><th class="sayi">Birim fiyat</th><th class="sayi">KDV</th><th class="sayi">Tutar</th></tr></thead>
          <tbody>${v.satirlar.map((k) => html`<tr><td>${k.ad}</td><td class="sayi">${Number(k.miktar).toLocaleString('tr-TR')} ${k.birim || ''}</td><td class="sayi">${pr(k.birim_fiyat)}${k.iskonto_orani ? html` <small class="soluk">−%${k.iskonto_orani}</small>` : ''}</td><td class="sayi">%${k.kdv_orani}</td><td class="sayi">${pr(k.tutar)}</td></tr>`)}</tbody></table>
        <div class="efo-toplam"><span>Ara toplam <b>${pr(v.toplam.ara)}</b></span><span>KDV <b>${pr(v.toplam.kdv)}</b></span><span class="genel">Ödenecek <b>${pr(v.toplam.odenecek || v.toplam.genel)}</b></span></div>
        ${v.notlar?.length ? html`<div class="soluk efo-not">${v.notlar.join(' · ')}</div>` : ''}
      </div>`,
      kaydet: async () => true,
    });
    if (aktar) await onizle([r.dosya]);
  }

  const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  // Seçili aralık tam bir aysa "Aralık 2026"
  const ayEtiket = () => {
    const [bas, bit] = aralik(); const b = new Date(bas + 'T12:00'); const t = new Date(bit + 'T12:00');
    const ayinSonu = new Date(b.getFullYear(), b.getMonth() + 1, 0);
    const tamAy = b.getDate() === 1 && b.getMonth() === t.getMonth() && b.getFullYear() === t.getFullYear() && (t.getDate() === ayinSonu.getDate() || iso(t) === iso(new Date()));
    return tamAy ? `${AYLAR[b.getMonth()]} ${b.getFullYear()}` : `${tarihYaz(bas)} – ${tarihYaz(bit)}`;
  };
  function ayKaydir(n) {
    const [bas] = aralik(); const b = new Date(bas + 'T12:00');
    const y = new Date(b.getFullYear(), b.getMonth() + n, 1); const son = new Date(y.getFullYear(), y.getMonth() + 1, 0);
    if (y > new Date()) return;
    const buAy = y.getFullYear() === new Date().getFullYear() && y.getMonth() === new Date().getMonth();
    f = { ...f, aralik: buAy ? 'bu_ay' : 'ozel', bas: iso(y), bit: iso(son > new Date() ? new Date() : son) }; sakla(); yukle();
  }
  let ozetDiger = null; // diğer yönün özeti (adet, toplam)

  function ciz() {
    if (!el) return;
    const odak = document.activeElement?.matches?.('[data-efl-ara]') ? document.activeElement.selectionStart : null;
    const l = suz();
    const tum = veri?.satirlar || [];
    const top = (a) => a.reduce((t, x) => t + (x.doviz && x.doviz !== 'TRY' ? 0 : Number(x.tutar) || 0), 0);
    const yeniler = tum.filter((x) => x.durum === 'yeni');
    const ozet = { [f.yon]: { adet: tum.length, tutar: top(tum) }, ...(ozetDiger ? { [ozetDiger.yon]: ozetDiger } : {}) };
    const kutu = (k, ad, o) => html`<button type="button" class="efl-kutu ${k} ${f.yon === k ? 'aktif' : ''}" data-efl-yon="${k}">
        <span>${ad}</span><b>${o ? para(o.tutar) : '…'}</b><small>${o ? `${o.adet} fatura` : ''}${sayac[k] ? html` · <em>${sayac[k]} yeni</em>` : ''}</small></button>`;
    const filtreSayi = (f.min !== '' || f.max !== '' ? 1 : 0) + (['alis', 'kdv'].includes(f.durum) ? 1 : 0);
    el.innerHTML = String(html`<div class="efl">
      ${ctx.mobil ? '' : html`<div class="efl-ust"><h2>Faturalar</h2><span class="bosluk"></span>
        <button class="btn ikincil" data-efl-yenile title="Listeyi yenile">⟳ Yenile</button>
        <button class="btn ikincil" data-efl-dosya title="XML / ZIP dosyası yükle">⬆ Dosya yükle</button>
        <a class="btn ikincil" href="#/kdv">KDV durumu</a></div>`}
      ${veri && veri.mysoft && !veri.mysoft.tanimli ? html`<div class="bilgi-kutu">Mysoft bağlantısı kurulmamış; liste yalnız programdaki faturaları gösteriyor. <a href="#/ayarlar/mysoft">Mysoft bağlantısını kur</a></div>` : ''}
      <div class="efl-kutular efl-sekme" role="tablist">
        ${kutu('gelen', '📥 Gelen', ozet.gelen)}
        ${kutu('giden', '📤 Giden', ozet.giden)}
        <button type="button" class="efl-kutu bekleyen ${f.durum === 'yeni' ? 'aktif' : ''} ${yeniler.length ? '' : 'sifir'}" data-efl-durum="${f.durum === 'yeni' ? 'tumu' : 'yeni'}">
          <span>İşlem bekleyen</span><b>${yeniler.length}</b><small>${yeniler.length ? `${para(top(yeniler))} · ${f.yon === 'gelen' ? 'aktarılmadı' : 'cariyle eşleşmedi'}` : 'hepsi işlendi ✓'}</small></button>
        ${(() => { const od = tum.filter((x) => !x.odendi); return html`<button type="button" class="efl-kutu odenmeyen ${f.odeme === 'odenmeyen' ? 'aktif' : ''}" data-efl-odeme="${f.odeme === 'odenmeyen' ? 'tumu' : 'odenmeyen'}">
          <span>${f.yon === 'giden' ? 'Tahsil edilmeyen' : 'Ödenmeyen'}</span><b>${para(top(od))}</b><small>${od.length} fatura · ${tum.length - od.length} ${f.yon === 'giden' ? 'tahsil edildi' : 'ödendi'}</small></button>`; })()}
      </div>
      <div class="efl-cubuk">
        <div class="efl-ay"><button type="button" data-efl-ay="-1" aria-label="Önceki ay">‹</button><span>${ayEtiket()}</span><button type="button" data-efl-ay="1" aria-label="Sonraki ay">›</button></div>
        <label class="efl-ara"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input data-efl-ara type="search" value="${f.q}" placeholder="Firma, fatura no, vergi no ya da faturadaki ürün…" autocomplete="off"></label>
        <button class="btn ikincil kucuk" data-efl-filtre>⚙ Filtre${filtreSayi ? html` <b class="efl-fsayi">${filtreSayi}</b>` : ''}</button>
      </div>
      ${f.q.length >= 3 ? html`<div class="efl-icerik-durum">${icerik.araniyor ? html`<span class="donen"></span> Fatura içeriklerinde (kalem adı, ürün kodu) aranıyor… İlk aramada faturalar Mysoft'tan okunur, biraz sürebilir.`
        : html`🔎 Firma, fatura no ve <b>fatura içeriği</b> (kalemler, ürün kodları) arandı: ${l.length} fatura${icerik.eslesen.size ? ` · ${icerik.eslesen.size} tanesinde içerikte geçiyor` : ''}${icerik.taranamayan ? ` · ${icerik.taranamayan} fatura okunamadı` : ''}`}</div>` : ''}
      ${f.durum !== 'tumu' || filtreSayi || f.q || f.odeme !== 'tumu' ? html`<div class="efl-filtre-ozet">${f.odeme !== 'tumu' ? html`<span>${f.yon === 'giden' ? ODEMELER[f.odeme].replace('Ödenmeyenler', 'Tahsil edilmeyenler').replace('Ödenenler', 'Tahsil edilenler') : ODEMELER[f.odeme]}</span>` : ''}${f.durum !== 'tumu' ? html`<span>${DURUMLAR[f.durum]}</span>` : ''}${f.q ? html`<span>"${f.q}"</span>` : ''}${f.min !== '' || f.max !== '' ? html`<span>${f.min !== '' ? para(f.min) : '0'} – ${f.max !== '' ? para(f.max) : '∞'}</span>` : ''}
        <button class="btn-metin" data-efl-temizle>Filtreleri temizle</button>
        ${f.durum === 'yeni' && yeniler.length > 1 && f.yon === 'gelen' ? html`<button class="btn ikincil kucuk" data-efl-hepsi>Hepsini aktar (${yeniler.length})</button>` : ''}</div>` : ''}
      <div class="kart efl-liste">
        ${yukleniyor && !veri ? html`<div class="mini-bos">Faturalar yükleniyor…</div>`
          : !l.length ? html`<div class="mini-bos">${tum.length ? 'Aramaya / filtreye uyan fatura yok.' : 'Bu dönemde fatura yok.'}</div>`
            : gunlere(l).map(([g, xs]) => html`<div class="efl-grup"><span>${gunBaslik(g)}</span><span>${xs.length} fatura · ${para(top(xs))}</span></div>${xs.map(satir)}`)}
        ${yukleniyor && veri ? html`<div class="efl-yukleniyor">Yenileniyor…</div>` : ''}
      </div>
    </div>`);
    if (odak !== null) { const i = $('[data-efl-ara]', el); i.focus(); try { i.setSelectionRange(odak, odak); } catch { /* */ } }
  }

  async function onizleEttn(ettnler) {
    const satirlar = veri.satirlar.filter((x) => ettnler.includes(x.ettn));
    bildir(`${satirlar.length > 1 ? `${satirlar.length} fatura` : 'Fatura'} Mysoft'tan alınıyor…`);
    const dosyalar = []; const hatalar = [];
    for (const x of satirlar) {
      try { dosyalar.push(await api.post('/mysoft/indir', { ettn: x.ettn, yon: f.yon, no: x.no })); } catch (e) { hatalar.push(`${x.no || x.ettn}: ${e.message}`); }
    }
    if (hatalar.length) bildir(hatalar.join(' · '), 'hata', 8000);
    if (dosyalar.length) await onizle(dosyalar);
  }

  function filtrePenceresi() {
    const [bas, bit] = aralik();
    pencere({
      baslik: 'Faturaları filtrele',
      kaydetMetin: 'Uygula',
      icerik: html`<div class="alan"><span>Tarih aralığı</span><div class="efl-secenek">${Object.entries(ARALIKLAR).map(([k, [a]]) => html`<label><input type="radio" name="aralik" value="${k}" ${f.aralik === k ? 'checked' : ''}> ${a}</label>`)}</div></div>
        <div class="satir2"><label class="alan"><span>Başlangıç</span><input type="date" name="bas" value="${bas}"></label><label class="alan"><span>Bitiş</span><input type="date" name="bit" value="${bit}"></label></div>
        <div class="alan"><span>Durum</span><div class="efl-secenek">${Object.entries(DURUMLAR).map(([k, a]) => html`<label><input type="radio" name="durum" value="${k}" ${f.durum === k ? 'checked' : ''}> ${a}</label>`)}</div></div>
        <div class="alan"><span>${f.yon === 'giden' ? 'Tahsilat' : 'Ödeme'}</span><div class="efl-secenek">${Object.entries(ODEMELER).map(([k, a]) => html`<label><input type="radio" name="odeme" value="${k}" ${f.odeme === k ? 'checked' : ''}> ${f.yon === 'giden' ? a.replace('Ödenmeyenler', 'Tahsil edilmeyenler').replace('Ödenenler', 'Tahsil edilenler') : a}</label>`)}</div></div>
        <label class="alan"><span>Firma, fatura no ya da vergi no</span><input name="q" value="${f.q}" placeholder="Örn. Penta, PNT2026…" autocomplete="off"></label>
        <div class="satir2"><label class="alan"><span>En az tutar (₺)</span><input name="min" inputmode="decimal" value="${f.min}"></label><label class="alan"><span>En çok tutar (₺)</span><input name="max" inputmode="decimal" value="${f.max}"></label></div>`,
      acildi: (d) => {
        d.querySelectorAll('[name=bas],[name=bit]').forEach((i) => { i.oninput = () => { d.querySelector('[name=aralik][value=ozel]').checked = true; }; });
        d.querySelectorAll('[name=aralik]').forEach((r) => { r.onchange = () => { const fn = ARALIKLAR[r.value][1]; if (fn) { const [b, t] = fn().map(iso); d.querySelector('[name=bas]').value = b; d.querySelector('[name=bit]').value = t; } }; });
      },
      kaydet: async (v) => {
        const sayi = (x) => (String(x || '').trim() === '' ? '' : Number(String(x).replace(/\./g, '').replace(',', '.')));
        if (v.aralik === 'ozel' && (!v.bas || !v.bit || v.bas > v.bit)) throw new Error('Tarih aralığını kontrol edin.');
        const aralikDegisti = v.aralik !== f.aralik || (v.aralik === 'ozel' && (v.bas !== f.bas || v.bit !== f.bit));
        f = { ...f, aralik: v.aralik, bas: v.bas, bit: v.bit, durum: v.durum, odeme: v.odeme || 'tumu', q: String(v.q || '').trim(), min: sayi(v.min), max: sayi(v.max) };
        sakla();
        if (aralikDegisti) yukle(); else ciz();
      },
    });
  }

  function bagla(kap) {
    el = kap;
    // Telefon: seyrek düğmeler üst çubuktaki ⋯ menüsünde
    if (ctx.mobil && ctx.ustEylem) {
      import('../m/ortak.js').then(({ islemListesi, ustDugme }) => ctx.ustEylem(ustDugme('⋯', async () => {
        const k = await islemListesi('Faturalar', [{ k: 'yenile', ad: '⟳ Listeyi yenile' }, { k: 'dosya', ad: '⬆ XML / ZIP dosyası yükle' }, { k: 'kdv', ad: '% KDV durumu' }, { k: 'ayar', ad: '⚙ Mysoft bağlantısı' }]);
        if (k === 'yenile') yukle(); else if (k === 'dosya') dosyaSec(); else if (k === 'kdv') ctx.git('kdv'); else if (k === 'ayar') ctx.git('ayarlar/mysoft');
      }, { etiket: 'Diğer işlemler' })));
    }
    el.addEventListener('click', async (e) => {
      const t = (s) => e.target.closest(s);
      const satirBul = (ettn) => veri?.satirlar.find((x) => x.ettn === ettn);
      if (t('[data-efl-yon]')) { const y = t('[data-efl-yon]').dataset.eflYon; if (y !== f.yon) { f = { ...f, yon: y, durum: 'tumu', odeme: 'tumu', q: '', min: '', max: '' }; veri = null; sakla(); yukle(); } return; } // Gelen ↔ Giden: tarih aralığı kalır, diğer süzgeçler sıfırlanır
      if (t('[data-efl-durum]')) { f.durum = t('[data-efl-durum]').dataset.eflDurum; sakla(); return ciz(); }
      if (t('[data-efl-filtre]')) return filtrePenceresi();
      if (t('[data-efl-ay]')) return ayKaydir(Number(t('[data-efl-ay]').dataset.eflAy));
      if (t('[data-efl-temizle]')) { f = { ...f, aralik: 'bu_ay', durum: 'tumu', odeme: 'tumu', q: '', min: '', max: '' }; sakla(); return yukle(); }
      if (t('[data-efl-odeme]')) { f.odeme = t('[data-efl-odeme]').dataset.eflOdeme; sakla(); return ciz(); }
      const ob = t('[data-efl-ode]');
      if (ob) {
        e.stopPropagation();
        const x = satirBul(ob.dataset.eflOde); if (!x) return;
        const yeni = !x.odendi; const eski = x.odendi;
        x.odendi = yeni ? iso(new Date()) : undefined; ciz();
        try {
          await api.put('/mysoft/odeme', { ettn: x.ettn, yon: f.yon, odendi: yeni });
          bildir(yeni ? `${x.unvan || 'Fatura'}: ${odeAd().toLocaleLowerCase('tr')} olarak işaretlendi.` : 'Ödeme işareti kaldırıldı.', 'basari', 4000,
            { eylem: { metin: 'Geri al', fn: async () => { x.odendi = eski; ciz(); await api.put('/mysoft/odeme', { ettn: x.ettn, yon: f.yon, odendi: !!eski, tarih: eski }); } } });
        } catch (err) { x.odendi = eski; ciz(); bildir(err.message, 'hata'); }
        return;
      }
      if (t('[data-efl-yenile]')) return yukle();
      if (t('[data-efl-dosya]')) return dosyaSec();
      if (t('[data-efl-hepsi]')) return onizleEttn(suz().filter((x) => x.durum === 'yeni').map((x) => x.ettn));
      const o = t('[data-efl-onizle]');
      if (o) { e.stopPropagation(); balon?.remove(); balon = null; return basitOnizle(satirBul(o.dataset.eflOnizle)); }
      const s = t('[data-efl-ac]');
      if (s) { if (s.dataset.eflAc) ctx.git(s.dataset.eflAc); else if (s.dataset.ettn) basitOnizle(satirBul(s.dataset.ettn)); }
    });
    // Arama: yazdıkça süzer
    el.addEventListener('input', (e) => { if (e.target.matches('[data-efl-ara]')) { f.q = e.target.value.trim(); icerikAra(); ciz(); } });
    // Göz simgesi: fare üzerine gelince küçük önizleme (dokunmatikte yok)
    el.addEventListener('pointerover', (e) => { const g = e.target.closest('[data-efl-onizle]'); if (g && e.pointerType === 'mouse') balonGoster(g); });
    el.addEventListener('pointerout', (e) => { const g = e.target.closest('[data-efl-onizle]'); if (g && !g.contains(e.relatedTarget)) balonGizle(); });
  }

  return { bagla, ciz, yukle, get veri() { return veri; } };
}
