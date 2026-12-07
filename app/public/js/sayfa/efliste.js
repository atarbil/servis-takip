// Resmi fatura ekranı — fatura listesi: Gelen / Giden, yeni gelenler turuncu, aktarılanlar yeşil (stoklu alış) / gri (yalnız KDV).
// "＋" faturayı Mysoft'tan indirip bugünkü önizlemeye açar. Filtre: tarih aralığı, durum, firma / fatura no, tutar.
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
const DURUMLAR = { tumu: 'Tümü', yeni: 'Yeni', alis: 'Alış olarak aktarılan', kdv: 'Yalnız KDV', aktarilan: 'Aktarılan (hepsi)' };

export function eflisteKur(ctx, { onizle, dosyaSec }) {
  let f = { yon: 'gelen', aralik: 'bu_ay', bas: '', bit: '', durum: 'tumu', q: '', min: '', max: '' };
  try { f = { ...f, ...JSON.parse(localStorage.getItem(KAYIT) || '{}'), q: '', min: '', max: '' }; } catch { /* */ }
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
    yukleniyor = false; ciz();
    // Diğer sekmenin yeni sayısı (rozet için)
    const diger = f.yon === 'gelen' ? 'giden' : 'gelen';
    api.get('/mysoft/liste', { yon: diger, bas, bit }).then((v) => { sayac[diger] = v.satirlar.filter((x) => x.durum === 'yeni').length; ciz(); }).catch(() => {});
  }

  const suz = () => (veri?.satirlar || []).filter((x) => {
    if (f.durum === 'yeni' && x.durum !== 'yeni') return false;
    if (f.durum === 'alis' && x.durum !== 'alis') return false;
    if (f.durum === 'kdv' && x.durum !== 'kdv') return false;
    if (f.durum === 'aktarilan' && x.durum === 'yeni') return false;
    if (f.q && !sade(`${x.unvan} ${x.no} ${x.vkn || ''}`).includes(sade(f.q))) return false;
    if (f.min !== '' && !(Number(x.tutar) >= Number(f.min))) return false;
    if (f.max !== '' && !(Number(x.tutar) <= Number(f.max))) return false;
    return true;
  });

  const durumRozet = (x) => (x.durum === 'yeni' ? html`<span class="efl-rozet yeni">Yeni</span>`
    : x.durum === 'alis' ? html`<span class="efl-rozet alis">${x.belge_durum === 'taslak' ? 'Alış (taslak)' : 'Alış faturası'}</span>`
      : html`<span class="efl-rozet kdv">${f.yon === 'giden' ? 'KDV\'ye işlendi' : 'Yalnız KDV'}</span>`);
  const tutarYaz = (x) => (x.tutar !== null && x.tutar !== undefined ? (x.doviz && x.doviz !== 'TRY' ? `${Number(x.tutar).toLocaleString('tr-TR', { minimumFractionDigits: 2 })} ${x.doviz}` : para(x.tutar)) : '—');
  // İnce tek satır: firma · fatura no | VKN | tarih | tutar | durum | ＋
  const satir = (x) => html`<div class="efl-satir ${x.durum}" data-efl-ac="${x.durum === 'yeni' ? '' : x.durum === 'alis' ? `alis/${x.id}` : `resmi-faturalar?id=${x.id}`}">
      <span class="efl-firma"><b>${x.unvan || '—'}</b><small>${x.no || x.ettn?.slice(0, 8) || ''}${x.kaynak === 'mysoft' ? '' : ' · dosyadan'}</small></span>
      <span class="efl-alt">${[x.vkn, x.no, tarihYaz(x.tarih)].filter((v) => v && v !== '—').join(' · ')}</span>
      <span class="efl-vkn">${x.vkn || '—'}</span>
      <span class="efl-tarih">${tarihYaz(x.tarih)}</span>
      <span class="efl-tutar">${tutarYaz(x)}</span>
      <span class="efl-durum">${durumRozet(x)}</span>
      ${x.durum === 'yeni' ? html`<button class="btn birincil kucuk efl-arti" data-efl-onizle="${x.ettn}" title="Önizle" aria-label="Önizle">＋</button>` : html`<span class="efl-ok">›</span>`}
    </div>`;
  const baslikSatiri = () => html`<div class="efl-baslik"><span class="efl-firma">${f.yon === 'gelen' ? 'Gönderen' : 'Alıcı'} · fatura no</span><span class="efl-vkn">VKN / TCKN</span><span class="efl-tarih">Tarih</span><span class="efl-tutar">Tutar</span><span class="efl-durum">Durum</span><span class="efl-ok"></span></div>`;

  // ＋ : basit önizleme penceresi (aktarım ekranı açılmaz; istenirse oradan aktarılır)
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

  const filtreYazisi = () => {
    const p = [];
    const [bas, bit] = aralik();
    p.push(f.aralik === 'ozel' ? `${tarihYaz(bas)} – ${tarihYaz(bit)}` : ARALIKLAR[f.aralik][0]);
    if (f.q) p.push(`"${f.q}"`);
    if (f.min !== '' || f.max !== '') p.push(`${f.min !== '' ? para(f.min) : '0'} – ${f.max !== '' ? para(f.max) : '∞'}`);
    return p;
  };

  function ciz() {
    if (!el) return;
    const l = suz();
    const yeniler = l.filter((x) => x.durum === 'yeni'); const digerleri = l.filter((x) => x.durum !== 'yeni');
    const tum = veri?.satirlar || [];
    const say = (d) => tum.filter((x) => (d === 'yeni' ? x.durum === 'yeni' : d === 'aktarilan' ? x.durum !== 'yeni' : true)).length;
    const filtreSayi = (f.q ? 1 : 0) + (f.min !== '' || f.max !== '' ? 1 : 0) + (f.aralik !== 'bu_ay' ? 1 : 0) + (['alis', 'kdv'].includes(f.durum) ? 1 : 0);
    el.innerHTML = String(html`<div class="efl">
      ${ctx.mobil ? '' : html`<div class="efl-ust"><h2>Faturalar</h2><span class="bosluk"></span>
        <button class="btn ikincil" data-efl-yenile title="Listeyi yenile">⟳</button>
        <button class="btn ikincil" data-efl-dosya title="XML / ZIP dosyası yükle">⬆ Dosya yükle</button>
        <a class="btn ikincil" href="#/kdv">KDV durumu</a></div>`}
      ${veri && veri.mysoft && !veri.mysoft.tanimli ? html`<div class="bilgi-kutu">Mysoft bağlantısı kurulmamış; liste yalnız programdaki faturaları gösteriyor. <a href="#/ayarlar/mysoft">Mysoft bağlantısını kur</a></div>` : ''}
      <div class="efl-sekme" role="tablist">
        ${[['gelen', '📥 Gelen'], ['giden', '📤 Giden']].map(([k, a]) => html`<button role="tab" class="${f.yon === k ? 'aktif' : ''}" data-efl-yon="${k}">${a}${sayac[k] ? html` <span class="efl-sayi">${sayac[k]} yeni</span>` : ''}</button>`)}
      </div>
      <div class="efl-cubuk">
        ${[['tumu', 'Tümü'], ['yeni', 'Yeni'], ['aktarilan', 'Aktarılan']].map(([k, a]) => html`<button class="efl-cip ${f.durum === k ? 'aktif' : ''}" data-efl-durum="${k}">${a} <b>${say(k)}</b></button>`)}
        <span class="bosluk"></span>
        <button class="btn ikincil kucuk" data-efl-filtre>⚙ Filtrele${filtreSayi ? html` <b class="efl-fsayi">${filtreSayi}</b>` : ''}</button>
      </div>
      <div class="efl-filtre-ozet">${filtreYazisi().map((x) => html`<span>${x}</span>`)}${['alis', 'kdv'].includes(f.durum) ? html`<span>${DURUMLAR[f.durum]}</span>` : ''}
        ${filtreSayi ? html`<button class="btn-metin" data-efl-temizle>Filtreleri temizle</button>` : ''}</div>
      <div class="kart efl-liste">
        ${yukleniyor && !veri ? html`<div class="mini-bos">Faturalar yükleniyor…</div>`
          : !l.length ? html`<div class="mini-bos">${tum.length ? 'Filtreye uyan fatura yok.' : 'Bu aralıkta fatura yok.'}</div>`
            : html`${baslikSatiri()}${yeniler.length ? html`<div class="efl-grup">Yeni ${f.yon === 'gelen' ? 'gelenler' : 'kesilenler'} · işlem bekliyor
                  ${yeniler.length > 1 ? html`<button class="btn-metin" data-efl-hepsi>Hepsini aktar (${yeniler.length})</button>` : ''}</div>${yeniler.map(satir)}` : ''}
              ${digerleri.length ? html`<div class="efl-grup">İçeri aktarılanlar</div>${digerleri.map(satir)}` : ''}`}
        ${yukleniyor && veri ? html`<div class="efl-yukleniyor">Yenileniyor…</div>` : ''}
      </div>
      <div class="efl-renk"><span><i class="yeni"></i>Yeni</span>${f.yon === 'gelen' ? html`<span><i class="alis"></i>Alış olarak aktarıldı</span>` : ''}<span><i class="kdv"></i>${f.yon === 'giden' ? 'KDV\'ye işlendi' : 'Yalnız KDV'}</span></div>
    </div>`);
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
        f = { ...f, aralik: v.aralik, bas: v.bas, bit: v.bit, durum: v.durum, q: String(v.q || '').trim(), min: sayi(v.min), max: sayi(v.max) };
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
      if (t('[data-efl-yon]')) { const y = t('[data-efl-yon]').dataset.eflYon; if (y !== f.yon) { f.yon = y; veri = null; sakla(); yukle(); } return; }
      if (t('[data-efl-durum]')) { f.durum = t('[data-efl-durum]').dataset.eflDurum; sakla(); return ciz(); }
      if (t('[data-efl-filtre]')) return filtrePenceresi();
      if (t('[data-efl-temizle]')) { f = { ...f, aralik: 'bu_ay', durum: 'tumu', q: '', min: '', max: '' }; sakla(); return yukle(); }
      if (t('[data-efl-yenile]')) return yukle();
      if (t('[data-efl-dosya]')) return dosyaSec();
      if (t('[data-efl-hepsi]')) return onizleEttn(suz().filter((x) => x.durum === 'yeni').map((x) => x.ettn));
      const o = t('[data-efl-onizle]');
      const satirBul = (ettn) => veri.satirlar.find((x) => x.ettn === ettn);
      if (o) { e.stopPropagation(); return basitOnizle(satirBul(o.dataset.eflOnizle)); }
      const s = t('[data-efl-ac]');
      if (s) { if (s.dataset.eflAc) ctx.git(s.dataset.eflAc); else basitOnizle(satirBul(s.querySelector('[data-efl-onizle]').dataset.eflOnizle)); }
    });
  }

  return { bagla, ciz, yukle, get veri() { return veri; } };
}
