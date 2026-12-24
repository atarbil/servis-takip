// Sayfalar arası ortak parçalar
import { api } from './api.js';
import { html, ham, $, pencere, secici, vurgula, bildir, para, dovizPara, miktar, sayiCoz, sayiGiris, yerelDT, bugunStr, bakiyeHucre, esc, debounce, r2 } from './ui.js';

// ---------- Cari seçici ----------
// input'a bağlanır, seçilen cari {id, unvan, ...} sec() ile döner. yeniIzin: listede "Yeni cari oluştur" seçeneği
export function cariSecici(input, sec, { tip, yeniIzin = true } = {}) {
  return secici(input, {
    getir: (q) => api.get('/cariler', { q, tip, limit: 30 }),
    goster: (c, q) => html`<div class="secici-satir"><div class="ss-ana"><b>${ham(vurgula(c.unvan, q))}</b>
        <small>${ham([c.telefon && vurgula(c.telefon, q), [c.ilce, c.il].filter(Boolean).map(esc).join(' / '), c.kod && vurgula(c.kod, q)].filter(Boolean).join(' · '))}</small></div>
      ${c.bakiye !== undefined && c.bakiye !== null ? html`<div class="ss-deger">${Math.abs(c.bakiye) > 0.004 ? bakiyeHucre(Number(c.bakiye)) : html`<span class="soluk">0,00</span>`}<small>bakiye</small></div>` : ''}</div>`,
    sec,
    bosMetin: 'Cari bulunamadı',
    sonKullanilan: `cari${tip ? '-' + tip : ''}`,
    genislik: 440,
    yeni: yeniIzin ? (q) => cariFormu(null, { unvan: q, tip }) : undefined,
    yeniMetin: 'Yeni cari',
  });
}
// Eski "yeni cari" yakalayıcısı: yeni seçenek artık listenin kendisinde (geriye uyum için boş)
export function cariYeniYakala() {}

export async function cariFormu(cari, varsayilan = {}) {
  const c = { tip: 'musteri', ...varsayilan, ...(cari || {}) };
  return pencere({
    baslik: cari ? 'Cariyi düzenle' : 'Yeni cari',
    genis: true,
    icerik: html`
      <div class="satir2">
        <label class="alan"><span>Ünvan / Ad soyad *</span><input name="unvan" value="${c.unvan || ''}" required data-yazim="cari"></label>
        <label class="alan"><span>Tür</span><select name="tip">
          ${[['musteri', 'Müşteri'], ['tedarikci', 'Tedarikçi'], ['her_ikisi', 'Müşteri + Tedarikçi']].map(([v, a]) => html`<option value="${v}" ${c.tip === v ? 'selected' : ''}>${a}</option>`)}
        </select></label>
        <label class="alan"><span>Telefon</span><input name="telefon" type="tel" value="${c.telefon || ''}"></label>
        <label class="alan"><span>2. Telefon</span><input name="telefon2" type="tel" value="${c.telefon2 || ''}"></label>
        <label class="alan"><span>Yetkili kişi</span><input name="yetkili" value="${c.yetkili || ''}"></label>
        <label class="alan"><span>E-posta</span><input name="eposta" type="email" value="${c.eposta || ''}"></label>
      </div>
      <label class="alan"><span>Adres</span><textarea name="adres" rows="2">${c.adres || ''}</textarea></label>
      <div class="satir3">
        <label class="alan"><span>İl</span><input name="il" value="${c.il || ''}"></label>
        <label class="alan"><span>İlçe</span><input name="ilce" value="${c.ilce || ''}"></label>
        <label class="alan"><span>Cari kodu</span><input name="kod" value="${c.kod || ''}"></label>
        <label class="alan"><span>Vergi dairesi</span><input name="vergi_dairesi" value="${c.vergi_dairesi || ''}"></label>
        <label class="alan"><span>Vergi / TC no</span><input name="vergi_no" value="${c.vergi_no || ''}"></label>
      </div>
      <label class="alan"><span>Notlar</span><textarea name="notlar" rows="2">${c.notlar || ''}</textarea></label>
      ${cari ? html`<label class="kutu-sec"><input type="checkbox" name="aktif" ${c.aktif !== false ? 'checked' : ''}> Aktif</label>`
        : html`<div class="satir2"><label class="alan"><span>Açılış bakiyesi (eski programdan)</span><input name="devir_bakiye" inputmode="decimal" placeholder="0,00">
          <small>+ müşteri size borçlu, − siz borçlusunuz</small></label>
          <label class="alan"><span>Açılış tarihi</span><input name="devir_tarih" type="date" value="${bugunStr()}"></label></div>`}`,
    kaydet: async (v) => {
      if (!v.unvan) throw new Error('Ünvan gerekli.');
      if (cari) { await api.put(`/cariler/${cari.id}`, v); return { ...cari, ...v }; }
      if (v.devir_bakiye) v.devir_bakiye = sayiCoz(v.devir_bakiye);
      const r = await api.post('/cariler', v);
      bildir(`${r.unvan} eklendi.`, 'basari');
      return { ...v, ...r };
    },
  });
}

// ---------- Silme (sadece yönetici) ----------
// Önce sunucuda deneme silmesi yapılır (geri sarılır) ve etkiler gösterilir; onaylanırsa silinir.
export async function silOnay(tur, id) {
  let o;
  try { o = await api.post('/sil/onizleme', { tur, id }); } catch (err) { bildir(err.message, 'hata', 6000); return false; }
  const r = await pencere({
    baslik: `🗑 Sil: ${o.baslik}`,
    icerik: html`<p>Şunlar silinecek${o.adet > 1 ? html` <b>(${o.adet} kayıt)</b>` : ''}:</p>
      <ul class="sil-ozet">${o.ozet.map((m) => html`<li>${m}</li>`)}</ul>
      <p class="soluk" style="font-size:.88rem">Silinen kayıtlar <b>30 gün</b> boyunca <a href="#/silinenler">Silinenler</a> bölümünde durur ve geri alınabilir;
        geri alınınca bakiye, stok ve kasa etkileri de geri gelir.</p>`,
    kaydetMetin: 'Sil', tehlike: true,
    kaydet: async () => api.post('/sil', { tur, id }),
  });
  if (r) bildir(`${o.baslik} silindi. Silinenler'den 30 gün içinde geri alabilirsiniz.`, 'basari', 5000);
  return !!r;
}

// ---------- Döviz ----------
// Kur bilgisi (TCMB satış). Üst çubuk yüklediyse oradan, yoksa sunucudan.
export async function kurAl(ctx) {
  if (ctx?.kur?.usd || ctx?.kur?.eur) return ctx.kur;
  try { const k = await api.get('/kur'); if (ctx) ctx.kur = k; return k; } catch { return null; }
}
export const kurDegeri = (kur, d) => (d === 'USD' ? kur?.usd?.satis : d === 'EUR' ? kur?.eur?.satis : 1) || null;

// Ürünün satış fiyatını hedef para birimine çevirir. hedef TRY ise (fiş) döviz kaynağı da döner.
export function urunFiyati(u, kur, hedef = 'TRY') {
  const kaynak = u.satis_doviz || 'TRY';
  const v = u.onerilen_satis == null ? null : Number(u.onerilen_satis);
  if (v === null) return { birim_fiyat: 0, doviz: null, doviz_fiyat: null, kur: null };
  if (kaynak === hedef) return { birim_fiyat: v, doviz: null, doviz_fiyat: null, kur: null };
  const kk = kurDegeri(kur, kaynak); const kh = kurDegeri(kur, hedef);
  if (!kk || !kh) return { birim_fiyat: 0, doviz: kaynak !== 'TRY' ? kaynak : null, doviz_fiyat: kaynak !== 'TRY' ? v : null, kur: null, kur_yok: true };
  const tl = v * kk;
  return hedef === 'TRY' ? { birim_fiyat: r2(tl), doviz: kaynak, doviz_fiyat: v, kur: kk } : { birim_fiyat: r2(tl / kh), doviz: null, doviz_fiyat: null, kur: null };
}

// ---------- Döviz çevirici (panel kartı ve üst çubuktan açılan pencere) ----------
export function dovizCeviriciHtml(kur) {
  return html`<div class="cevirici" data-cevirici>
    <div class="cev-giris"><input class="cev-tutar sayi" inputmode="decimal" placeholder="Tutar" value="1.000" aria-label="Tutar">
      <select class="cev-doviz" aria-label="Para birimi"><option value="USD">$ USD</option><option value="EUR">€ EUR</option><option value="TRY">₺ TL</option></select></div>
    <div class="cev-sonuc"></div>
    <div class="cev-ayar">
      <label>USD <input class="cev-kur sayi" data-d="USD" inputmode="decimal" value="${kur?.usd ? sayiGiris(kur.usd.satis) : ''}"></label>
      <label>EUR <input class="cev-kur sayi" data-d="EUR" inputmode="decimal" value="${kur?.eur ? sayiGiris(kur.eur.satis) : ''}"></label>
      <label>KDV % <select class="cev-kdv"><option>20</option><option>10</option><option>1</option><option>0</option></select></label>
    </div>
    <small class="soluk">TCMB döviz satış kuru${kur?.tarih ? ` · ${kur.tarih}` : ''} · kurları değiştirebilirsiniz</small>
  </div>`;
}
export function dovizCeviriciBagla(kok) {
  const c = $('[data-cevirici]', kok) || kok;
  const fmt = (n, d) => dovizPara(Math.round(n * 100) / 100, d);
  const hesapla = () => {
    const tutar = sayiCoz($('.cev-tutar', c).value) || 0;
    const d = $('.cev-doviz', c).value;
    const kdv = Number($('.cev-kdv', c).value) / 100;
    const k = { TRY: 1 };
    c.querySelectorAll('.cev-kur').forEach((i) => { k[i.dataset.d] = sayiCoz(i.value) || 0; });
    const tl = tutar * (k[d] || 0);
    const satir = (et, deger, vurgu) => html`<div class="${vurgu ? 'vurgu' : ''}"><span>${et}</span><b>${deger}</b></div>`;
    const hedefler = ['TRY', 'USD', 'EUR'].filter((x) => x !== d && k[x]);
    $('.cev-sonuc', c).innerHTML = String(html`${hedefler.map((x, i) => satir(x === 'TRY' ? 'TL karşılığı' : `${x} karşılığı`, fmt(tl / k[x], x), i === 0))}
      ${kdv ? html`${satir(`+ KDV %${kdv * 100} dahil`, html`${fmt(tutar * (1 + kdv), d)}${d !== 'TRY' && k[d] ? html`<small>${fmt(tl * (1 + kdv), 'TRY')}</small>` : ''}`)}
        ${satir(`KDV hariç (içinden)`, html`${fmt(tutar / (1 + kdv), d)}${d !== 'TRY' && k[d] ? html`<small>${fmt(tl / (1 + kdv), 'TRY')}</small>` : ''}`)}` : ''}`);
  };
  c.addEventListener('input', hesapla);
  c.addEventListener('change', hesapla);
  $('.cev-tutar', c).addEventListener('focus', (e) => e.target.select());
  hesapla();
}
export async function dovizCeviriciPencere(ctx) {
  const kur = await kurAl(ctx);
  return pencere({ baslik: '💱 Döviz çevirici', icerik: dovizCeviriciHtml(kur), kaydetMetin: null, iptalMetin: 'Kapat', acildi: (d) => { dovizCeviriciBagla(d); $('.cev-tutar', d).focus(); } });
}

// ---------- Ürün seçici ----------
export const urunAltBilgi = (u) => [u.marka, u.model, [u.ana_grup, u.alt_grup].filter(Boolean).join(' › '), u.kod].filter(Boolean).join(' · ');

// bulunamadi: true → listeden seçilmeden bırakılan metin için "stokta yok, kart açılsın mı?" sorulur; seçilen/açılan kart sec'e gider.
// iptal(input) → kullanıcı kart açmazsa çağrılır (satır boşaltılır).
// bulunamadi: true → listeden seçilmeden bırakılan metin için "stokta yok, kart açılsın mı?" sorulur; seçilen/açılan kart sec'e gider.
// iptal(input) → kullanıcı kart açmazsa çağrılır (satır boşaltılır). yeniIzin: listede "+ Yeni stok kartı" seçeneği.
export function urunSecici(input, sec, { yonetici = true, yeniIzin = false, bulunamadi = false, iptal } = {}) {
  return secici(input, {
    getir: (q) => api.get('/urunler', { q, limit: 30 }),
    bulunamadi: bulunamadi ? async (metin) => {
      // Yalnız rakamdan oluşan uzun metin barkoddur: yeni kartta barkod olarak eklenir
      const barkod = /^\d{8,14}$/.test(String(metin).trim()) ? String(metin).trim() : null;
      const u = await urunBulunamadi(barkod ? '' : metin, { barkod });
      if (u) sec(u, input); else iptal?.(input);
    } : undefined,
    yeni: yeniIzin && !bulunamadi ? (q) => urunFormu(null, { ad: q }) : undefined,
    yeniMetin: 'Yeni stok kartı',
    sonKullanilan: 'urun',
    genislik: 520,
    goster: (u, q) => {
      const hizmet = u.tur === 'hizmet';
      const stok = Number(u.stok_miktari);
      const stokSinif = stok <= 0 ? 'yok' : u.kritik_stok != null && stok <= Number(u.kritik_stok) ? 'az' : 'var';
      const alt = [u.marka, u.model, u.kod, u.barkodlar?.split?.(',')[0]].filter(Boolean).map((x) => vurgula(x, q)).join(' · ');
      return html`<div class="secici-satir"><div class="ss-ana"><b>${ham(vurgula(u.ad, q))}</b>${hizmet ? html` <span class="rozet mavi">hizmet</span>` : ''}${u.onay_bekliyor ? html` <span class="rozet turuncu">onay bekliyor</span>` : ''}
          ${alt ? html`<small>${ham(alt)}</small>` : ''}</div>
        ${yonetici ? html`<div class="ss-deger">${!hizmet && u.stok_miktari !== undefined ? html`<span class="stok-rozet ${stokSinif}">${miktar(stok)} ${u.birim}</span>` : ''}
          ${u.onerilen_satis != null ? html`<small>${dovizPara(u.onerilen_satis, u.satis_doviz)}</small>` : ''}</div>` : ''}</div>`;
    },
    sec,
    bosMetin: 'Stokta eşleşen ürün yok',
  });
}

// ---------- Stok listesi: filtreli, çoklu seçimli ürün ekleme penceresi ----------
// Seçilen ürünleri [{urun, miktar}] olarak döndürür. fiyat: 'satis' (fiş/teklif) veya 'maliyet' (alış)
export async function stokListesi({ fiyat = 'satis', baslik = 'Stok listesi' } = {}) {
  const gruplar = await api.get('/urun-gruplari');
  const f = { q: '', marka: '', ana_grup: '', alt_grup: '', stokta: '' };
  const secilen = new Map(); // urun_id -> {urun, miktar}
  let liste = [];
  return pencere({
    baslik, genis: true, kaydetMetin: 'Seçilenleri ekle',
    icerik: html`<div class="stok-filtre">
        <input type="search" id="sl-q" placeholder="Ara: ad, model, marka, kod…" autofocus>
        <select id="sl-marka"><option value="">Tüm markalar</option>${gruplar.markalar.map((m) => html`<option>${m}</option>`)}</select>
        <select id="sl-ana"><option value="">Tüm ana gruplar</option>${gruplar.gruplar.map((g) => html`<option>${g.ana}</option>`)}</select>
        <select id="sl-alt" disabled><option value="">Tüm alt gruplar</option></select>
        <label class="kutu-sec" style="margin:0;white-space:nowrap"><input type="checkbox" id="sl-stokta"> Sadece stokta olanlar</label>
      </div>
      <div class="stok-liste" id="sl-liste"></div>`,
    altBilgi: html`<span class="soluk" id="sl-secim">Seçili ürün yok</span>`,
    acildi: (d) => {
      const ciz = async () => {
        liste = await api.get('/urunler', { ...f, limit: 500 });
        $('#sl-liste', d).innerHTML = String(liste.length ? html`<table class="tablo"><thead><tr><th style="width:36px"></th><th>Ürün</th><th>Grup</th>
            <th class="sayi">Stok</th><th class="sayi">${fiyat === 'satis' ? 'Satış fiyatı' : 'Ort. maliyet'}</th><th class="sayi" style="width:110px">Miktar</th></tr></thead><tbody>
          ${liste.map((u) => { const s = secilen.get(u.id); return html`<tr class="${s ? 'secili' : ''}" data-u="${u.id}">
            <td><input type="checkbox" data-sec="${u.id}" ${s ? 'checked' : ''}></td>
            <td><b>${u.ad}</b><div class="alt-satir">${[u.marka, u.model, u.kod].filter(Boolean).join(' · ')}</div></td>
            <td class="alt-satir">${[u.ana_grup, u.alt_grup].filter(Boolean).join(' › ')}</td>
            <td class="sayi ${u.stok_miktari > 0 ? '' : 'negatif'}">${miktar(u.stok_miktari)} ${u.birim}</td>
            <td class="sayi">${fiyat === 'satis' ? (u.onerilen_satis != null ? dovizPara(u.onerilen_satis, u.satis_doviz) : '—') : para(u.ort_maliyet)}</td>
            <td class="sayi"><input class="sayi" data-mik="${u.id}" inputmode="decimal" value="${s ? sayiGiris(s.miktar) : ''}" placeholder="1" style="width:90px;min-height:34px;padding:.3rem .5rem"></td></tr>`; })}</tbody></table>`
          : html`<div class="bos-durum">Bu filtrelere uygun ürün yok.</div>`);
      };
      const ozet = () => { $('#sl-secim', d).textContent = secilen.size ? `${secilen.size} ürün seçildi` : 'Seçili ürün yok'; };
      const altDoldur = () => {
        const g = gruplar.gruplar.find((x) => x.ana === f.ana_grup);
        const sel = $('#sl-alt', d);
        sel.innerHTML = String(html`<option value="">Tüm alt gruplar</option>${(g?.altlar || []).map((a) => html`<option>${a}</option>`)}`);
        sel.disabled = !g || !g.altlar.length;
      };
      $('#sl-q', d).addEventListener('input', debounce((e) => { f.q = e.target.value; ciz(); }, 250));
      $('#sl-q', d).addEventListener('keydown', (e) => { if (e.key === 'Enter') e.preventDefault(); });
      $('#sl-marka', d).onchange = (e) => { f.marka = e.target.value; ciz(); };
      $('#sl-ana', d).onchange = (e) => { f.ana_grup = e.target.value; f.alt_grup = ''; altDoldur(); ciz(); };
      $('#sl-alt', d).onchange = (e) => { f.alt_grup = e.target.value; ciz(); };
      $('#sl-stokta', d).onchange = (e) => { f.stokta = e.target.checked ? '1' : ''; ciz(); };
      const isaretle = (id, acik, miktarDeger) => {
        const u = liste.find((x) => x.id === id);
        if (acik) secilen.set(id, { urun: u, miktar: miktarDeger || secilen.get(id)?.miktar || 1 }); else secilen.delete(id);
        const tr = d.querySelector(`tr[data-u="${id}"]`);
        if (tr) { tr.classList.toggle('secili', acik); tr.querySelector('[data-sec]').checked = acik; const m = tr.querySelector('[data-mik]'); if (acik && !m.value) m.value = '1'; if (!acik) m.value = ''; }
        ozet();
      };
      d.addEventListener('change', (e) => { const c = e.target.dataset.sec; if (c) isaretle(Number(c), e.target.checked); });
      d.addEventListener('input', (e) => {
        const m = e.target.dataset.mik; if (!m) return;
        const v = sayiCoz(e.target.value);
        if (v && v > 0) isaretle(Number(m), true, v); else if (!e.target.value) isaretle(Number(m), false);
      });
      // Satırın boş yerine tıklayınca seç/bırak
      d.addEventListener('click', (e) => {
        const tr = e.target.closest('tr[data-u]');
        if (!tr || e.target.closest('input')) return;
        const id = Number(tr.dataset.u); isaretle(id, !secilen.has(id));
      });
      ciz();
    },
    kaydet: () => { if (!secilen.size) throw new Error('Listeden en az bir ürün seçin.'); return [...secilen.values()]; },
  });
}
// Stokta bulunamayan ürün: benzer kartları gösterir, yoksa yeni stok kartı açmayı önerir.
// Seçilen ya da yeni açılan ürünü döndürür; vazgeçilirse null. (Kartsız / açıklama satırı yoktur.)
export async function urunBulunamadi(metin, { barkod = null } = {}) {
  const benzer = metin ? await api.get('/urunler', { q: metin.split(/\s+/).slice(0, 2).join(' '), limit: 6 }).catch(() => []) : [];
  let secilen = null;
  const r = await pencere({
    baslik: barkod ? 'Barkod stokta yok' : 'Ürün stokta bulunamadı',
    kaydetMetin: '+ Yeni stok kartı aç', iptalMetin: 'Vazgeç',
    icerik: html`<p style="margin-top:0"><b>"${barkod || metin}"</b> ${barkod ? 'barkodlu bir ürün' : ''} stokta bulunamadı. <b>Yeni stok kartı açılsın mı?</b></p>
      <p class="soluk" style="margin:.2rem 0 .6rem">Belgelere yalnız stok kartı olan kalemler yazılabilir. İşçilik / servis ücreti gibi kalemler için kart türünü <b>Hizmet</b> seçin.</p>
      ${benzer.length ? html`<div class="alan"><span>Benzer kartlar — bunlardan biri mi?</span><div class="benzer-urunler">${benzer.map((u, i) => html`<button type="button" class="btn ikincil kucuk" data-benzer="${i}">${u.ad}${u.tur === 'hizmet' ? ' (hizmet)' : ''}</button>`)}</div></div>` : ''}`,
    acildi: (d, kapat) => {
      d.addEventListener('click', (e) => { const b = e.target.closest('[data-benzer]'); if (b) { secilen = benzer[Number(b.dataset.benzer)]; kapat('secildi'); } });
    },
    kaydet: () => 'yeni',
  });
  if (r === 'secildi' || secilen) return secilen;
  if (r !== 'yeni') return null;
  return urunFormu(null, barkod ? { barkodlar: [barkod], ad: metin || '' } : { ad: metin });
}

// Eski "yeni ürün" yakalayıcısı: seçenek artık listenin kendisinde (geriye uyum için boş)
export function urunYeniYakala() {}

// ---------- Alış maliyeti: Dolar / TL / Euro seçilir, kur TCMB'den kendiliğinden gelir (elle kur girilmez) ----------
const DVZ_AD = { USD: '$ Dolar', TRY: '₺ TL', EUR: '€ Euro' };
export const maliyetAlaniHtml = (fiyat, dvz, { ad = 'alis_fiyat', dvzAd = 'alis_doviz', baslik = 'Alış maliyeti (KDV hariç)', zorunlu = false } = {}) => html`
  <div class="alan kar-bilgi kar-her maliyet-alan"><span>${baslik}${zorunlu ? ' *' : ''}</span>
    <div class="maliyet-giris"><input name="${ad}" inputmode="decimal" value="${fiyat != null ? sayiGiris(fiyat) : ''}" placeholder="0,00" ${zorunlu ? 'required' : ''}>
      <div class="doviz-sec" role="radiogroup" aria-label="Para birimi">${['USD', 'TRY', 'EUR'].map((d) => html`<label><input type="radio" name="${dvzAd}" value="${d}" ${(dvz || 'USD') === d ? 'checked' : ''}><span>${DVZ_AD[d]}</span></label>`)}</div></div>
    <small class="maliyet-tl" data-maliyet-tl>&nbsp;</small></div>`;
let kurSoz = null;
export function maliyetAlaniBagla(d, { ad = 'alis_fiyat', dvzAd = 'alis_doviz' } = {}) {
  const inp = d.querySelector(`[name="${ad}"]`); const cikti = d.querySelector('[data-maliyet-tl]');
  if (!inp || !cikti) return;
  kurSoz ||= api.get('/kur').catch(() => null);
  const guncelle = async () => {
    const dvz = d.querySelector(`[name="${dvzAd}"]:checked`)?.value || 'TRY';
    const f = sayiCoz(inp.value);
    if (dvz === 'TRY') { cikti.textContent = 'Türk lirası maliyet'; return; }
    const k = await kurSoz; const kur = dvz === 'USD' ? k?.usd?.satis : k?.eur?.satis;
    if (!kur) { cikti.textContent = 'Merkez Bankası kuru şu an alınamadı; kaydederken yeniden denenir.'; return; }
    const kurMetin = `1 ${dvz} = ${kur.toLocaleString('tr-TR', { minimumFractionDigits: 4 })} ₺ (TCMB${k.tarih ? ` ${k.tarih}` : ''})`;
    cikti.innerHTML = f != null ? `≈ <b>${esc(para(f * kur))}</b> · ${esc(kurMetin)}` : esc(kurMetin);
  };
  inp.addEventListener('input', guncelle);
  d.querySelectorAll(`[name="${dvzAd}"]`).forEach((r) => r.addEventListener('change', () => { guncelle(); inp.focus(); }));
  guncelle();
}

// ---- Birim listesi: stok kartında yalnız buradan seçilir, "＋" ile yenisi eklenir ----
let birimOnbellek = null;
export async function birimleriAl(yenile = false) {
  if (!birimOnbellek || yenile) birimOnbellek = await api.get('/birimler').catch(() => birimOnbellek || ['Adet', 'Metre', 'Paket', 'Kutu', 'Takım', 'Saat', 'Rulo', 'Set', 'Kg', 'Litre']);
  const dl = document.getElementById('birim-liste');
  if (dl) dl.innerHTML = birimOnbellek.map((b) => `<option value="${esc(b)}">`).join('');
  return birimOnbellek;
}
export function birimSecHtml(secili, ad = 'birim', ekleme = true, nitelik = 'name') {
  const l = birimOnbellek || ['Adet'];
  const hepsi = secili && !l.includes(secili) ? [...l, secili] : l;
  return html`<div class="birim-sec">${ham(`<select ${nitelik}="${esc(ad)}" aria-label="Birim">`)}${hepsi.map((b) => html`<option value="${b}" ${b === (secili || 'Adet') ? 'selected' : ''}>${b}</option>`)}${ham('</select>')}${ekleme ? html`<button type="button" class="btn ikincil birim-ekle" title="Listeye yeni birim ekle" aria-label="Yeni birim ekle">＋</button>` : ''}</div>`;
}
// "＋" düğmesi: yeni birim adı sorulur, listeye eklenir ve seçilir
export function birimSecBagla(kok) {
  kok.querySelectorAll('.birim-sec .birim-ekle').forEach((b) => {
    b.onclick = async () => {
      const sel = b.parentElement.querySelector('select');
      const r = await pencere({ baslik: 'Yeni birim', kaydetMetin: 'Ekle',
        icerik: html`<label class="alan"><span>Birim adı</span><input name="ad" maxlength="20" placeholder="ör. Koli, Düzine, Gün" required autofocus></label>
          <p class="soluk" style="margin:.3rem 0 0">Mevcut: ${(birimOnbellek || []).join(', ')}</p>`,
        kaydet: (v) => api.post('/birimler', { ad: v.ad }) });
      if (!r) return;
      birimOnbellek = r.liste; await birimleriAl();
      if (![...sel.options].some((o) => o.value === r.ad)) sel.add(new Option(r.ad, r.ad));
      sel.value = r.ad; sel.dispatchEvent(new Event('change', { bubbles: true }));
      bildir(`"${r.ad}" birimi eklendi.`, 'basari', 2000);
    };
  });
}

export async function urunFormu(urun, varsayilan = {}) {
  const u = { birim: 'Adet', kdv_orani: 20, ...varsayilan, ...(urun || {}) };
  const barkodlar = [...(u.barkodlar || [])];
  const [gruplar] = await Promise.all([api.get('/urun-gruplari').catch(() => ({ markalar: [], gruplar: [] })), birimleriAl(true)]);
  const altlar = [...new Set(gruplar.gruplar.flatMap((g) => g.altlar))];
  // Alış maliyeti: yeni kartta Dolar seçili gelir; var olan kartta kayıtlı para birimi
  const ilkFiyat = urun ? (u.alis_fiyat ?? (u.ort_maliyet || null)) : null;
  const ilkDvz = urun ? (u.alis_fiyat != null ? u.alis_doviz : 'TRY') : 'USD';
  return pencere({
    baslik: urun ? 'Ürünü düzenle' : 'Yeni ürün',
    genis: true,
    icerik: html`
      <div class="satir2">
        <label class="alan"><span>Ürün / hizmet adı *</span><input name="ad" value="${u.ad || ''}" required data-yazim="urun"></label>
        <label class="alan"><span>Tür</span><select name="tur" id="urun-tur"><option value="urun" ${u.tur !== 'hizmet' ? 'selected' : ''}>Ürün (stoklu)</option><option value="hizmet" ${u.tur === 'hizmet' ? 'selected' : ''}>Hizmet / işçilik (stok tutulmaz)</option></select></label>
        <label class="alan"><span>Ürün kodu</span><input name="kod" value="${u.kod || ''}"></label>
        <label class="alan"><span>Marka</span><input name="marka" value="${u.marka || ''}" list="marka-liste" placeholder="Örn: Hikvision" data-yazim="urun">
          <datalist id="marka-liste">${gruplar.markalar.map((k) => html`<option value="${k}">`)}</datalist></label>
        <label class="alan"><span>Model</span><input name="model" value="${u.model || ''}" placeholder="Örn: DS-2CD1043G0-I"></label>
        <label class="alan"><span>Ana grup</span><input name="ana_grup" value="${u.ana_grup || ''}" list="ana-liste" placeholder="Örn: Güvenlik Kamerası">
          <datalist id="ana-liste">${gruplar.gruplar.map((g) => html`<option value="${g.ana}">`)}</datalist></label>
        <label class="alan"><span>Alt grup</span><input name="alt_grup" value="${u.alt_grup || ''}" list="alt-liste" placeholder="Örn: IP Kamera">
          <datalist id="alt-liste">${altlar.map((k) => html`<option value="${k}">`)}</datalist></label>
        <div class="alan"><span>Birim</span>${birimSecHtml(u.birim || 'Adet')}</div>
        <label class="alan"><span>Satış fiyatı (KDV hariç)</span><div class="fiyat-doviz"><input name="onerilen_satis" inputmode="decimal" value="${u.onerilen_satis ?? ''}">
          <select name="satis_doviz" title="Fiyatın para birimi">${['TRY', 'USD', 'EUR'].map((d) => html`<option value="${d}" ${(u.satis_doviz || 'TRY') === d ? 'selected' : ''}>${d === 'TRY' ? '₺ TL' : d}</option>`)}</select></div>
          <small>Dolar/Euro seçilirse fişte günün kuruyla TL'ye çevrilir</small></label>
        <label class="alan"><span>KDV %</span><input name="kdv_orani" inputmode="decimal" value="${u.kdv_orani ?? 20}"></label>
        <label class="alan stoklu"><span>Kritik stok seviyesi</span><input name="kritik_stok" inputmode="decimal" value="${u.kritik_stok ?? ''}"></label>
        ${!urun ? html`<label class="alan stoklu"><span>Açılış stoğu</span><input name="acilis_stok" inputmode="decimal" placeholder="0"></label>` : ''}
        ${maliyetAlaniHtml(ilkFiyat, ilkDvz)}
      </div>
      <div class="alan"><span>Barkodlar</span>
        <div id="barkod-cipler"></div>
        <div class="btn-grup"><input id="barkod-yeni" placeholder="Barkod okutun veya yazın" style="flex:1;min-width:160px">
          <button type="button" class="btn ikincil" id="barkod-ekle">Ekle</button>
          <button type="button" class="btn ikincil" id="barkod-kamera">📷 Kamerayla</button></div>
      </div>
      ${urun ? html`<label class="kutu-sec"><input type="checkbox" name="aktif" ${u.aktif !== false ? 'checked' : ''}> Aktif</label>` : ''}`,
    acildi: (d) => {
      birimSecBagla(d);
      const turGuncelle = () => { const h = $('#urun-tur', d).value === 'hizmet'; d.querySelectorAll('.stoklu').forEach((x) => { x.hidden = h; }); };
      $('#urun-tur', d).addEventListener('change', (e) => { turGuncelle(); });
      turGuncelle();
      maliyetAlaniBagla(d);
      const ciz = () => { $('#barkod-cipler', d).innerHTML = String(html`${barkodlar.map((b, i) => html`<span class="cip">${b}<button type="button" data-sil="${i}">×</button></span>`)}`); };
      ciz();
      const ekle = (b) => { b = String(b || '').trim(); if (b && !barkodlar.includes(b)) barkodlar.push(b); ciz(); $('#barkod-yeni', d).value = ''; };
      $('#barkod-ekle', d).onclick = () => ekle($('#barkod-yeni', d).value);
      $('#barkod-yeni', d).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); ekle(e.target.value); } });
      $('#barkod-cipler', d).onclick = (e) => { const s = e.target.dataset.sil; if (s !== undefined) { barkodlar.splice(Number(s), 1); ciz(); } };
      $('#barkod-kamera', d).onclick = async () => { const { barkodOku } = await import('./barkod.js'); const b = await barkodOku(); if (b) ekle(b); };
    },
    kaydet: async (v) => {
      if (!v.ad) throw new Error('Ürün adı gerekli.');
      for (const k of ['onerilen_satis', 'kdv_orani', 'kritik_stok', 'acilis_stok', 'alis_fiyat']) if (k in v) v[k] = sayiCoz(v[k]);
      // Maliyete dokunulmadıysa gönderme (alış faturalarıyla oluşan ortalama maliyet bozulmasın)
      if (urun && v.alis_fiyat === (ilkFiyat != null ? Number(ilkFiyat) : null) && v.alis_doviz === ilkDvz) { delete v.alis_fiyat; delete v.alis_doviz; }
      if (!urun && v.alis_fiyat === null) { delete v.alis_fiyat; delete v.alis_doviz; }
      if (v.tur === 'hizmet') { delete v.acilis_stok; v.kritik_stok = null; }
      v.barkodlar = barkodlar;
      if (urun) {
        await api.put(`/urunler/${urun.id}`, v);
        // Açık belgeler (satış fişi, teklif, alış) yenilemeden güncellensin
        const guncel = await api.get(`/urunler/${urun.id}`).catch(() => ({ ...urun, ...v }));
        window.dispatchEvent(new CustomEvent('urun-guncellendi', { detail: guncel }));
        return guncel;
      }
      const r = await api.post('/urunler', v);
      bildir(`${r.ad} eklendi.`, 'basari');
      return { ...v, ...r };
    },
  });
}

// ---------- Planlama ----------
export async function planlaPenceresi(ctx, is, { baslangic, ekipId } = {}) {
  const ekipler = (await ctx.ekipler()).filter((e) => e.aktif);
  const bas = baslangic ? new Date(baslangic) : (is.plan_baslangic ? new Date(is.plan_baslangic) : yarinSaat(9));
  const sureDk = is.plan_baslangic && is.plan_bitis ? Math.round((new Date(is.plan_bitis) - new Date(is.plan_baslangic)) / 60000) : 120;
  return pencere({
    baslik: is.plan_baslangic ? 'İşi taşı' : 'Takvime yerleştir',
    icerik: html`<p class="soluk" style="margin-top:0"><b>#${is.id}</b> ${is.baslik}</p>
      <label class="alan"><span>Ekip *</span><select name="ekip_id" required>
        ${ekipler.map((e) => html`<option value="${e.id}" ${(ekipId || is.ekip_id) === e.id ? 'selected' : ''}>${e.ad}${e.uyeler ? ' (' + e.uyeler + ')' : ''}</option>`)}</select></label>
      <div class="satir2">
        <label class="alan"><span>Tarih ve saat *</span><input type="datetime-local" name="baslangic" value="${yerelDT(bas)}" step="900" required></label>
        <label class="alan"><span>Tahmini süre</span><select name="sure">
          ${[30, 60, 90, 120, 180, 240, 360, 480].map((d) => html`<option value="${d}" ${d === sureDk ? 'selected' : ''}>${d < 60 ? d + ' dk' : (d / 60) + ' saat'}</option>`)}</select></label>
      </div>`,
    kaydetMetin: 'Takvime ekle',
    kaydet: async (v) => {
      if (!v.baslangic) throw new Error('Tarih seçin.');
      const b = new Date(v.baslangic);
      await api.post(`/isler/${is.id}/planla`, { ekip_id: Number(v.ekip_id), baslangic: b.toISOString(), bitis: new Date(b.getTime() + Number(v.sure) * 60000).toISOString() });
      bildir('İş takvime yerleştirildi.', 'basari');
    },
  });
}
export function yarinSaat(s) { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(s, 0, 0, 0); return d; }

// ---------- Yeni iş (takvimden veya havuzdan) ----------
export async function yeniIsPenceresi(ctx, { baslangic, ekipId, havuza = false, cari } = {}) {
  const ekipler = (await ctx.ekipler()).filter((e) => e.aktif);
  let secilenCari = cari || null;
  const bas = baslangic ? new Date(baslangic) : null;
  return pencere({
    baslik: havuza ? 'Havuza yeni iş' : 'Takvime yeni iş',
    genis: true,
    icerik: html`
      <label class="alan"><span>Ne yapılacak? *</span><input name="baslik" required placeholder="Örn: 4 kamera arızalı, kayıt cihazı kontrol"></label>
      <div class="satir2">
        <label class="alan"><span>Cari (müşteri) *</span><input id="is-cari" value="${cari?.unvan || ''}" placeholder="Ara: ad, telefon…"></label>
        <label class="alan"><span>Öncelik</span><select name="oncelik"><option value="2">Normal</option><option value="1">Acil</option><option value="3">Düşük</option></select></label>
        <label class="alan"><span>İletişim kişisi</span><input name="iletisim_ad"></label>
        <label class="alan"><span>Telefon</span><input name="iletisim_tel" type="tel" value="${cari?.telefon || ''}"></label>
      </div>
      <label class="alan"><span>Adres</span><textarea name="adres" id="is-adres" rows="2">${cari?.adres || ''}</textarea></label>
      <label class="alan"><span>Açıklama</span><textarea name="aciklama" rows="2"></textarea></label>
      <label class="kutu-sec"><input type="checkbox" name="takvime" id="is-takvime" ${havuza ? '' : 'checked'}> Takvime yerleştir (işaretli değilse havuza düşer)</label>
      <div id="is-plan" ${havuza ? 'hidden' : ''}><div class="satir3">
        <label class="alan"><span>Ekip</span><select name="ekip_id">${ekipler.map((e) => html`<option value="${e.id}" ${ekipId === e.id ? 'selected' : ''}>${e.ad}</option>`)}</select></label>
        <label class="alan"><span>Tarih ve saat</span><input type="datetime-local" name="baslangic" step="900" value="${bas ? yerelDT(bas) : yerelDT(yarinSaat(9))}"></label>
        <label class="alan"><span>Süre</span><select name="sure">${[30, 60, 90, 120, 180, 240, 360, 480].map((d) => html`<option value="${d}" ${d === 120 ? 'selected' : ''}>${d < 60 ? d + ' dk' : (d / 60) + ' saat'}</option>`)}</select></label>
      </div></div>`,
    acildi: (d) => {
      const inp = $('#is-cari', d);
      const sec = (c) => { secilenCari = c; inp.value = c.unvan; if (!d.querySelector('[name=adres]').value && c.adres) d.querySelector('[name=adres]').value = c.adres; if (!d.querySelector('[name=iletisim_tel]').value && c.telefon) d.querySelector('[name=iletisim_tel]').value = c.telefon; };
      cariSecici(inp, sec);
      cariYeniYakala(d, sec);
      inp.addEventListener('input', () => { if (!inp.value) secilenCari = null; });
      $('#is-takvime', d).onchange = (e) => { $('#is-plan', d).hidden = !e.target.checked; };
    },
    kaydetMetin: 'İşi oluştur',
    kaydet: async (v) => {
      if (!v.baslik) throw new Error('İş başlığı gerekli.');
      if (!secilenCari) throw new Error('Cari seçin (yoksa listeden "Yeni cari").');
      const govde = { baslik: v.baslik, cari_id: secilenCari.id, oncelik: Number(v.oncelik), iletisim_ad: v.iletisim_ad, iletisim_tel: v.iletisim_tel, adres: v.adres, aciklama: v.aciklama };
      if (v.takvime) {
        const b = new Date(v.baslangic);
        Object.assign(govde, { ekip_id: Number(v.ekip_id), plan_baslangic: b.toISOString(), plan_bitis: new Date(b.getTime() + Number(v.sure) * 60000).toISOString() });
      }
      const r = await api.post('/isler', govde);
      bildir(v.takvime ? 'İş takvime eklendi.' : 'İş havuza eklendi.', 'basari');
      return r;
    },
  });
}

// ---------- Tahsilat makbuzu ----------
export function makbuzTercih(deger) {
  try {
    if (deger === undefined) return localStorage.getItem('makbuzYazdir') !== '0';
    localStorage.setItem('makbuzYazdir', deger ? '1' : '0');
  } catch { /* */ }
  return true;
}
// Makbuzu yazdırma seçenekleriyle açar
export async function makbuzAc(finansId) {
  const ctx = window.__ctx;
  const m = await api.get(`/finans/${finansId}/makbuz`);
  const s = await pencere({
    baslik: 'Tahsilat makbuzu',
    icerik: html`<p style="margin-top:0"><b>${m.unvan}</b> · ${para(m.tutar)}</p>
      <label class="kutu-sec"><input type="checkbox" name="kase" ${ctx.ayarlar.kase_imza ? 'checked' : 'disabled'}> Kaşe ve imza ekle
        ${!ctx.ayarlar.kase_imza ? html`<small>(Ayarlar'dan yüklenmemiş)</small>` : ''}</label>
      <label class="kutu-sec"><input type="checkbox" name="iki"> 2 nüsha (asıl + suret, aynı sayfada)</label>`,
    kaydetMetin: '🖨 Yazdır',
  });
  if (!s) return;
  const { makbuzYazdir } = await import('./belgeler.js');
  makbuzYazdir(ctx, m, { kaseImza: !!s.kase, ikiNusha: !!s.iki });
}

// ---------- Tahsilat / ödeme ----------
export async function finansPenceresi(tur, { cari, tutar } = {}) {
  const hesaplar = (await api.get('/hesaplar')).filter((h) => h.aktif);
  let secilen = cari || null;
  const AD = { tahsilat: 'Tahsilat al', odeme: 'Ödeme yap', masraf: 'Masraf gir', virman: 'Hesaplar arası virman' }[tur];
  return pencere({
    baslik: AD,
    icerik: html`
      ${tur === 'tahsilat' || tur === 'odeme' ? html`<label class="alan"><span>Cari *</span>${cari
        ? html`<input value="${cari.unvan}" readonly>` : html`<input id="f-cari" placeholder="Ara…">`}</label>` : ''}
      ${tur === 'virman' ? html`<div class="satir2">
          <label class="alan"><span>Çıkış hesabı</span><select name="kaynak_id">${hesaplar.map((h) => html`<option value="${h.id}">${h.ad} (${para(h.bakiye)})</option>`)}</select></label>
          <label class="alan"><span>Giriş hesabı</span><select name="hedef_id">${hesaplar.map((h, i) => html`<option value="${h.id}" ${i === 1 ? 'selected' : ''}>${h.ad}</option>`)}</select></label></div>`
        : html`<label class="alan"><span>${tur === 'tahsilat' ? 'Nereye' : 'Nereden'} *</span><select name="hesap_id">${hesaplar.map((h) => html`<option value="${h.id}">${h.ad} (${para(h.bakiye)})</option>`)}</select></label>`}
      <div class="satir2">
        <label class="alan"><span>Tutar (₺) *</span><input name="tutar" inputmode="decimal" value="${tutar ? String(tutar).replace('.', ',') : ''}" required autofocus></label>
        <label class="alan"><span>Tarih</span><input name="tarih" type="date" value="${bugunStr()}"></label>
      </div>
      <label class="alan"><span>Açıklama${tur === 'masraf' ? ' *' : ''}</span><input name="aciklama" placeholder="${tur === 'tahsilat' ? 'Nakit, havale, kredi kartı…' : ''}"></label>
      ${tur === 'tahsilat' || tur === 'odeme' ? html`<label class="alan"><span>Belge / dekont no</span><input name="belge_no"></label>` : ''}
      ${cari && cari.bakiye !== undefined ? html`<p class="soluk">Güncel bakiye: ${bakiyeHucre(cari.bakiye)}</p>` : ''}
      ${tur === 'tahsilat' ? html`<label class="kutu-sec"><input type="checkbox" name="makbuz" ${makbuzTercih() ? 'checked' : ''}> Kaydettikten sonra tahsilat makbuzu yazdır</label>` : ''}`,
    acildi: (d) => {
      const inp = $('#f-cari', d);
      if (inp) cariSecici(inp, (c) => { secilen = c; inp.value = c.unvan; }, { yeniIzin: false });
    },
    kaydet: async (v) => {
      const t = sayiCoz(v.tutar);
      if (!t || t <= 0) throw new Error('Geçerli bir tutar girin.');
      if ((tur === 'tahsilat' || tur === 'odeme') && !secilen) throw new Error('Cari seçin.');
      const r = await api.post(`/finans/${tur}`, { ...v, tutar: t, cari_id: secilen?.id });
      if (!r._kuyrukta) bildir(`${AD.split(' ')[0]} kaydedildi: ${para(t)}`, 'basari');
      if (tur === 'tahsilat') {
        makbuzTercih(v.makbuz);
        if (v.makbuz && r?.id) setTimeout(() => makbuzAc(r.id), 300);
      }
    },
  });
}

// ---------- Belge başlığı (yazdırma) ----------
// Firma bloğu: logo, ünvan, adres, iletişim ve vergi bilgileri (proforma örneğindeki düzen)
export function firmaBlok(ctx) {
  const a = ctx.ayarlar;
  const vd = a.firma_vergi_dairesi || ''; const vn = a.firma_vergi_no || '';
  return html`<div class="belge-firma">
    ${a.firma_logo ? html`<img class="belge-logo" src="/logo?v=${encodeURIComponent(a.firma_logo)}" alt="">` : ''}
    <div class="belge-unvan">${a.firma_adi || ''}</div>
    ${a.firma_adres ? html`<div>Adres: ${a.firma_adres}</div>` : ''}
    <div>${[a.firma_eposta && `E-Posta : ${a.firma_eposta}`, a.firma_telefon && `Tel: ${a.firma_telefon}`, a.firma_gsm && `Gsm: ${a.firma_gsm}`, a.firma_web && `Web: ${a.firma_web}`]
      .filter(Boolean).map((x, i) => html`${i ? html`<span class="ara"></span>` : ''}${x}`)}</div>
    ${vd || vn ? html`<div><span style="display:inline-block;min-width:46%">Vergi Dairesi : ${vd}</span>Vergi No : ${vn}</div>`
      : a.firma_vergi ? html`<div>${a.firma_vergi}</div>` : ''}
  </div>`;
}

export function belgeUst(ctx, baslik, sag = '') {
  return html`<div class="belge-ust">${firmaBlok(ctx)}<div class="sag"><h1>${baslik}</h1>${sag}</div></div>`;
}

export const tabloBos = (metin, kolon = 1) => html`<tr><td colspan="${kolon}" class="bos-durum">${metin}</td></tr>`;
export { esc };

// ---------- Yeni satış fişi (üst çubuktaki "+ Satış fişi" ve fiş listesi) ----------
// Cari seçilir → taslak fiş oluşur → fiş ekranı ilk kalem satırı hazır açılır. cari: hazır seçili cari (cari kartındayken)
export async function yeniSatisFisi(ctx, { cari = null } = {}) {
  let secilen = cari;
  const bugun = bugunStr();
  const r = await pencere({
    baslik: 'Yeni satış fişi', kaydetMetin: 'Fişi aç',
    icerik: html`<label class="alan"><span>Cari *</span><input id="yf-cari" value="${cari?.unvan || ''}" placeholder="Müşteri ara… (ünvan, telefon)" autofocus></label>
      <label class="alan"><span>Tarih</span><input type="date" name="tarih" value="${bugun}"></label>
      <p class="soluk" style="margin:.2rem 0 0;font-size:.85rem">Doğrudan / tezgâh satışı içindir. İşe bağlı fiş iş detayından oluşturulur.</p>`,
    acildi: (d) => {
      const i = $('#yf-cari', d);
      cariSecici(i, (c) => { secilen = c; i.value = c.unvan; });
      i.addEventListener('input', () => { secilen = null; });
      if (cari) setTimeout(() => d.querySelector('button[type=submit]')?.focus(), 50);
    },
    kaydet: async (v) => {
      if (!secilen) throw new Error('Listeden bir cari seçin (yoksa "+ Yeni cari" ile açın).');
      return api.post('/fisler', { cari_id: secilen.id, tarih: v.tarih || bugun });
    },
  });
  if (!r?.id) return;
  try { sessionStorage.setItem('fis-ilk-satir', String(r.id)); } catch { /* */ }
  ctx.git(`fis/${r.id}`);
}
