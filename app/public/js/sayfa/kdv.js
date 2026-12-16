// KDV durumu — iki sütun: solda ALIŞ (indirilecek KDV), sağda SATIŞ (hesaplanan KDV); fatura fatura ya da cariye göre.
// Alış: onaylı alış faturaları (stoklu, yeşil) + yalnız KDV gider kayıtları (açık mavi). Satış: resmi satış faturaları.
import { goz } from '../belgeGoz.js';
import { api } from '../api.js';
import { html, $, para, bildir, sayiCoz, sayiGiris, bugunStr, pencere } from '../ui.js';
import { resmiDetay, elleKayit, tarihYaz } from '../resmi.js';

const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const ayAdi = (ay) => `${AYLAR[Number(ay.slice(5, 7)) - 1]} ${ay.slice(0, 4)}`;
const dahil = (l) => l.filter((x) => !x.kdv_haric);
const NEDENLER = ['Hatalı kesilen fatura', 'Şahsi fatura', 'İptal / iade edildi', 'Diğer'];
const topla = (l) => l.reduce((t, x) => { t.m += x.matrah; t.k += x.kdv; t.t += x.toplam; t.tv += x.tevkifat || 0; return t; }, { m: 0, k: 0, t: 0, tv: 0 });
const cariAdi = (x) => x.cari_unvan || x.karsi_unvan || '—';
const cariAnahtar = (x) => (x.cari_id ? `c${x.cari_id}` : `v${x.vkn || cariAdi(x)}`);

export default async function (el, _p, ctx) {
  ctx.baslik('KDV durumu');
  let ay = (ctx.sorgu.ay && /^\d{4}-\d{2}$/.test(ctx.sorgu.ay)) ? ctx.sorgu.ay : bugunStr().slice(0, 7);
  let veri = null;
  const gorunum = { alis: 'fatura', satis: 'fatura' };
  const filtre = { alis: null, satis: null };
  // Başlığa tıklayınca sıralama (yön başına; tekrar tıklayınca ters)
  const sira = { alis: { alan: 'tarih', ters: false }, satis: { alan: 'tarih', ters: false } };
  const SIRA_DEGER = { tarih: (x) => `${x.tarih || ''} ${String(x.belge_no || '').padStart(20)}`, no: (x) => String(x.belge_no || ''), cari: (x) => cariAdi(x).toLocaleLowerCase('tr'),
    matrah: (x) => x.matrah, kdv: (x) => x.kdv, toplam: (x) => x.toplam, n: (x) => x.n, m: (x) => x.m, kd: (x) => x.kd, t: (x) => x.t, ad: (x) => String(x.ad).toLocaleLowerCase('tr') };
  const sirala = (yon, l) => {
    const { alan, ters } = sira[yon]; const f = SIRA_DEGER[alan]; if (!f) return l;
    return [...l].sort((a, b) => { const x = f(a); const y = f(b); const r = typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'tr'); return ters ? -r : r; });
  };
  const sb = (yon, alan, ad, sinif = '') => { const a = sira[yon].alan === alan; return html`<th class="${sinif} ${a ? 'sirali-acik' : ''}" data-kdv-sira="${yon}:${alan}" title="Sırala">${ad}<span class="sira-ok">${a ? (sira[yon].ters ? '▼' : '▲') : '↕'}</span></th>`; }; // cariye göre görünümden seçilen cari
  let mobilYon = 'alis'; // telefonda alış / satış sekmesi
  if (ctx.mobil && ctx.ustEylem) {
    const { islemListesi, ustDugme } = await import('../m/ortak.js');
    ctx.ustEylem(ustDugme('⋯', async () => {
      const k = await islemListesi('KDV durumu', [{ k: 'elle', ad: '+ Elle KDV kaydı' }, { k: 'fatura', ad: '📄 Faturalar (gelen / giden)' }]);
      if (k === 'elle') { if (await elleKayit({ yon: 'alis' })) { bildir('Kaydedildi.', 'basari'); await yukle(); ciz(); } } else if (k === 'fatura') ctx.git('efatura');
    }, { etiket: 'Diğer işlemler' }));
  }
  const ayKaydir = (n) => { const d = new Date(Number(ay.slice(0, 4)), Number(ay.slice(5, 7)) - 1 + n, 1); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

  const devredenAnahtar = () => `kdv-devreden-${ay}`;
  let kapatOran = 20; try { kapatOran = Number(localStorage.getItem('kdv-kapat-oran')) || 20; } catch { /* */ }
  const devredenOku = () => { try { return Number(localStorage.getItem(devredenAnahtar())) || 0; } catch { return 0; } };
  const yukle = async () => { veri = await api.get('/kdv/ozet', { ay }); };

  function faturaTablo(yon, tumListe) {
    const f = filtre[yon];
    const fl = f ? tumListe.filter((x) => cariAnahtar(x) === f.anahtar) : tumListe;
    const l = sirala(yon, dahil(fl)); const haric = fl.filter((x) => x.kdv_haric);
    const hTur = (x) => (yon === 'alis' && x.tur === 'stoklu' ? 'alis' : 'resmi');
    const cikarDugme = (x) => html`<button type="button" class="kdv-cikar" data-kdv-cikar="${hTur(x)}:${x.id}" title="KDV hesabından çıkar (hatalı / şahsi fatura)" aria-label="KDV hesabından çıkar">⊘</button>`;
    const t = topla(l);
    const taslak = yon === 'alis' && !f ? veri.taslaklar : [];
    if (ctx.mobil) {
      return html`${f ? html`<div class="kdv-filtre">Yalnız <b>${f.ad}</b> <button class="btn-metin" data-filtre-kaldir="${yon}">✕ tümü</button></div>` : ''}
        <div class="kdv-mliste">${l.map((x) => html`<div class="kdv-msatir tikla ${yon === 'alis' ? `kdv-${x.tur}` : ''}" data-ac="${yon === 'alis' && x.tur === 'stoklu' ? `alis:${x.id}` : `resmi:${x.id}`}">
            <span class="kdv-m-cari">${cariAdi(x)}${yon === 'satis' && !x.cari_id ? html` <span class="rozet turuncu">eşleşmedi</span>` : ''}</span><span class="kdv-m-kdv">${para(x.kdv)}</span>
            <small>${x.belge_no || '—'} · ${tarihYaz(x.tarih)}${x.kaynak === 'elle' ? ' · elle' : ''}${x.gider_turu ? ` · ${x.gider_turu}` : ''} ${cikarDugme(x)}</small><small class="kdv-m-top">${para(x.toplam)}</small></div>`)}
          ${haric.map((x) => html`<div class="kdv-msatir kdv-haric"><span class="kdv-m-cari">${cariAdi(x)}</span><span class="kdv-m-kdv">${para(x.kdv)}</span>
            <small>${x.belge_no || '—'} · <b>Hariç: ${x.kdv_haric}</b> <button type="button" class="btn-metin" data-kdv-dahil="${hTur(x)}:${x.id}">↩ geri al</button></small><small class="kdv-m-top">${para(x.toplam)}</small></div>`)}
          ${taslak.map((x) => html`<div class="kdv-msatir tikla kdv-taslak" data-ac="alis:${x.id}"><span class="kdv-m-cari">${x.cari_unvan}</span><span class="kdv-m-kdv">${para(x.kdv_toplam)}</span>
            <small>${x.belge_no} · taslak, sayılmadı</small><small class="kdv-m-top">${para(x.genel_toplam)}</small></div>`)}
          ${!l.length && !taslak.length ? html`<div class="mini-bos">${yon === 'alis' ? 'Bu ay alış faturası ya da gider kaydı yok.' : 'Bu ay satış faturası yok.'}</div>` : ''}
          <div class="kdv-mtoplam"><span>${l.length} fatura</span><span>KDV <b>${para(r2(t.k))}</b></span><span>Toplam <b>${para(r2(t.t))}</b></span></div></div>`;
    }
    return html`${f ? html`<div class="kdv-filtre">Yalnız <b>${f.ad}</b> <button class="btn-metin" data-filtre-kaldir="${yon}">✕ tümünü göster</button></div>` : ''}
      <div class="tablo-kap"><table class="tablo kdv-tablo ft"><thead><tr>${sb(yon, 'tarih', 'Fatura')}${sb(yon, 'cari', 'Cari')}${sb(yon, 'matrah', 'Fatura tutarı', 'sayi')}${sb(yon, 'kdv', 'KDV tutarı', 'sayi')}${sb(yon, 'toplam', 'Toplam tutar', 'sayi')}</tr></thead>
      <tbody>${l.map((x) => html`<tr class="tikla ${yon === 'alis' ? `kdv-${x.tur}` : ''}" data-ac="${yon === 'alis' && x.tur === 'stoklu' ? `alis:${x.id}` : `resmi:${x.id}`}">
          <td class="kdv-no"><b>${x.belge_no || '—'}</b> ${goz(yon === 'alis' && x.tur === 'stoklu' ? 'alis' : 'resmi', x.id)}<small class="rf-vkn-yazi">${tarihYaz(x.tarih)}</small>${x.kaynak === 'elle' ? html` <span class="rozet">elle</span>` : ''}${x.tip && x.tip !== 'SATIS' ? html` <span class="rozet">${x.tip}</span>` : ''}${x.gider_turu ? html`<small class="rf-vkn-yazi">${x.gider_turu}</small>` : ''} ${cikarDugme(x)}</td>
          <td class="kdv-cari">${x.cari_id ? html`<a href="#/cari/${x.cari_id}${yon === 'satis' ? '?sekme=resmi' : ''}" data-cari-link>${cariAdi(x)}</a>` : html`${cariAdi(x)}${yon === 'satis' ? html` <span class="rozet turuncu">eşleşmedi</span>` : ''}`}${x.vkn ? html`<small class="rf-vkn-yazi">VKN ${x.vkn}</small>` : ''}</td>
          <td class="sayi" data-et="Fatura tutarı">${para(x.matrah)}</td>
          <td class="sayi" data-et="KDV tutarı">${para(x.kdv)}${x.tevkifat ? html`<small class="rf-vkn-yazi">tevkifat −${para(x.tevkifat)}</small>` : ''}</td>
          <td class="sayi" data-et="Toplam tutar"><b>${para(x.toplam)}</b></td></tr>`)}
        ${taslak.map((x) => html`<tr class="tikla kdv-taslak" data-ac="alis:${x.id}"><td class="kdv-no"><b>${x.belge_no}</b> ${goz('alis', x.id)}<small class="rf-vkn-yazi">${tarihYaz(x.tarih)}</small><span class="rozet">taslak · sayılmadı</span></td><td class="kdv-cari">${x.cari_unvan}</td>
          <td class="sayi" data-et="Fatura tutarı">${para(r2(Number(x.genel_toplam) - Number(x.kdv_toplam)))}</td><td class="sayi" data-et="KDV tutarı">${para(x.kdv_toplam)}</td><td class="sayi" data-et="Toplam tutar">${para(x.genel_toplam)}</td></tr>`)}
        ${haric.map((x) => html`<tr class="kdv-haric"><td class="kdv-no"><b>${x.belge_no || '—'}</b> ${goz(hTur(x), x.id)}<small class="rf-vkn-yazi">${tarihYaz(x.tarih)}</small><span class="rozet">KDV'ye sayılmadı · ${x.kdv_haric}</span></td>
          <td class="kdv-cari">${cariAdi(x)}${x.vkn ? html`<small class="rf-vkn-yazi">VKN ${x.vkn}</small>` : ''}</td>
          <td class="sayi" data-et="Fatura tutarı">${para(x.matrah)}</td><td class="sayi" data-et="KDV tutarı">${para(x.kdv)}</td>
          <td class="sayi" data-et="Toplam tutar">${para(x.toplam)} <button type="button" class="btn-metin" data-kdv-dahil="${hTur(x)}:${x.id}" title="Yeniden KDV hesabına kat">↩ Geri al</button></td></tr>`)}
        ${!l.length && !taslak.length ? html`<tr><td colspan="5" class="bos-durum">${yon === 'alis' ? 'Bu ay onaylı alış faturası ya da gider kaydı yok.' : html`Bu ay yüklenmiş satış faturası yok. <a href="#/resmi-yukle">XML yükle</a>`}</td></tr>` : ''}</tbody>
      <tfoot><tr><td colspan="2"><b>${l.length} fatura</b>${haric.length ? html` <small class="soluk">· ${haric.length} hariç</small>` : ''}</td><td class="sayi" data-et="Fatura tutarı"><b>${para(r2(t.m))}</b></td><td class="sayi" data-et="KDV tutarı"><b>${para(r2(t.k))}</b></td><td class="sayi" data-et="Toplam tutar"><b>${para(r2(t.t))}</b></td></tr></tfoot></table></div>`;
  }

  function cariTablo(yon, tumListe) {
    const liste = dahil(tumListe);
    const g = new Map();
    for (const x of liste) {
      const k = cariAnahtar(x);
      const y = g.get(k) || { anahtar: k, ad: cariAdi(x), vkn: x.vkn, n: 0, m: 0, kd: 0, t: 0, stoklu: 0, gider: 0 };
      y.n++; y.m += x.matrah; y.kd += x.kdv; y.t += x.toplam; if (x.tur) y[x.tur]++;
      g.set(k, y);
    }
    const l = ['ad', 'n', 'm', 'kd', 't'].includes(sira[yon].alan) ? sirala(yon, [...g.values()]) : [...g.values()].sort((a, b) => b.kd - a.kd);
    const t = topla(liste);
    return html`<div class="tablo-kap"><table class="tablo kdv-tablo"><thead><tr>${sb(yon, 'ad', 'Cari')}${sb(yon, 'n', 'Fatura', 'sayi')}${sb(yon, 'm', 'Fatura tutarı', 'sayi')}${sb(yon, 'kd', 'KDV tutarı', 'sayi')}${sb(yon, 't', 'Toplam tutar', 'sayi')}</tr></thead>
      <tbody>${l.map((y) => html`<tr class="tikla ${yon === 'alis' ? (y.gider && !y.stoklu ? 'kdv-gider' : y.stoklu && !y.gider ? 'kdv-stoklu' : '') : ''}" data-cari-filtre="${yon}" data-anahtar="${y.anahtar}" data-ad="${y.ad}">
        <td class="kdv-cari"><b>${y.ad}</b>${y.vkn ? html`<small class="rf-vkn-yazi">VKN ${y.vkn}</small>` : ''}</td><td class="sayi">${y.n}</td>
        <td class="sayi">${para(r2(y.m))}</td><td class="sayi">${para(r2(y.kd))}</td><td class="sayi"><b>${para(r2(y.t))}</b></td></tr>`)}
        ${!l.length ? html`<tr><td colspan="5" class="bos-durum">Kayıt yok.</td></tr>` : ''}</tbody>
      <tfoot><tr><td><b>${l.length} cari</b></td><td class="sayi"><b>${liste.length}</b></td><td class="sayi"><b>${para(r2(t.m))}</b></td><td class="sayi"><b>${para(r2(t.k))}</b></td><td class="sayi"><b>${para(r2(t.t))}</b></td></tr></tfoot></table></div>`;
  }

  function sutun(yon) {
    const liste = yon === 'alis' ? veri.alis : veri.satis;
    const t = topla(dahil(liste));
    const kdv = yon === 'alis' ? r2(t.k) : r2(t.k - t.tv);
    return html`<section class="kdv-sutun kdv-sutun-${yon}">
      <div class="kdv-sutun-ust">
        <div><div class="kdv-sutun-ad">${yon === 'alis' ? 'ALIŞ' : 'SATIŞ'}</div><small>${yon === 'alis' ? 'İndirilecek KDV' : 'Hesaplanan KDV'}</small></div>
        <div class="kdv-sutun-tutar">${para(kdv)}</div>
      </div>
      <div class="kdv-sutun-arac">
        <div class="rf-gorunum kucuk"><button class="${gorunum[yon] === 'fatura' ? 'aktif' : ''}" data-gor="${yon}:fatura">Fatura fatura</button><button class="${gorunum[yon] === 'cari' ? 'aktif' : ''}" data-gor="${yon}:cari">Cariye göre</button></div>
        <span class="bosluk"></span>
        ${yon === 'alis' ? html`<span class="rf-renk"><i class="stoklu"></i>Stoklu <i class="gider"></i>Stoksuz / gider</span>` : html`<a class="btn ikincil kucuk" href="#/resmi-yukle">📄 XML yükle</a>`}
      </div>
      ${gorunum[yon] === 'cari' ? cariTablo(yon, liste) : faturaTablo(yon, liste)}
      ${yon === 'satis' && t.tv ? html`<div class="soluk kdv-dipnot">Tevkifat (alıcının ödeyeceği) ${para(r2(t.tv))} hesaplanan KDV'den düşüldü.</div>` : ''}
      ${yon === 'satis' && veri.son_satis_tarihi ? html`<div class="soluk kdv-dipnot">Satış faturaları en son ${tarihYaz(veri.son_satis_tarihi)} tarihli faturaya kadar yüklendi.</div>` : ''}
    </section>`;
  }

  function ciz() {
    const alisK = r2(topla(dahil(veri.alis)).k);
    const st = topla(dahil(veri.satis));
    const satisK = r2(st.k - st.tv);
    const devreden = devredenOku();
    const fark = r2(satisK - alisK - devreden);
    const cikiyor = fark > 0.004;
    el.innerHTML = String(html`
      ${ctx.mobil ? html`<div class="kdv-ay-nav"><button class="btn-ikon" data-ay-kay="-1" aria-label="Önceki ay">‹</button><b>${ayAdi(ay)}</b><button class="btn-ikon" data-ay-kay="1" aria-label="Sonraki ay">›</button></div>` : ''}
      ${ctx.mobil ? '' : html`<div class="sayfa-ust kdv-ust"><h2>KDV durumu</h2><span class="bosluk"></span>
        <label class="kdv-ay"><span>Dönem</span><input type="month" id="kdv-ay" value="${ay}"></label>
        <button class="btn ikincil" data-elle>+ Elle KDV kaydı</button>
        <a class="btn birincil" href="#/resmi-yukle">📄 Faturalar</a></div>`}

      <div class="kdv-serit ${cikiyor ? 'cikiyor' : 'cikmiyor'}">
        <div class="kdv-serit-hukum"><small>${ayAdi(ay)}</small><b>Bu ay KDV ${cikiyor ? 'ÇIKIYOR' : 'ÇIKMIYOR'}</b></div>
        <div class="kdv-serit-tutar">${cikiyor ? 'Ödenecek' : 'Sonraki aya devreden'} ≈ <b>${para(Math.abs(fark))}</b></div>
        <span class="bosluk"></span>
        <label class="kdv-serit-devreden">Önceki aydan devreden KDV <input id="kdv-devreden" inputmode="decimal" value="${devreden ? sayiGiris(devreden) : ''}" placeholder="0,00"></label>
      </div>
      <div class="kdv-denklem ust">
        <span><small>Satış KDV</small><b>${para(satisK)}</b></span><i>−</i>
        <span><small>Alış KDV</small><b>${para(alisK)}</b></span><i>−</i>
        <span><small>Devreden</small><b>${para(devreden)}</b></span><i>=</i>
        <span class="${cikiyor ? 'negatif' : 'pozitif'}"><small>${cikiyor ? 'Ödenecek' : 'Sonraki aya'}</small><b>${para(Math.abs(fark))}</b></span>
      </div>
      ${cikiyor ? (() => {
        // Ödenecek KDV'yi kapatmak için bu ay ne kadar KDV'li alış gerekir: matrah = KDV / oran, KDV dahil = matrah × (1 + oran)
        const o = kapatOran / 100; const matrah = r2(fark / o); const dahil = r2(matrah + fark);
        return html`<div class="kdv-kapat">
          <div class="kdv-kapat-ust"><b>🛒 Bu KDV'yi kapatmak için alım</b>
            <span class="kdv-kapat-oran">${[20, 10, 1].map((x) => html`<button type="button" class="${x === kapatOran ? 'aktif' : ''}" data-kapat-oran="${x}">%${x}</button>`)}</span></div>
          <div class="kdv-kapat-g">
            <span><small>Alınması gereken mal (KDV dahil toplam)</small><b>${para(dahil)}</b></span>
            <span><small>KDV hariç tutar</small><b>${para(matrah)}</b></span>
            <span><small>Bu alışın KDV'si (%${kapatOran})</small><b>${para(fark)}</b></span>
          </div>
          <small class="soluk">${ayAdi(ay)} içinde tarihli, %${kapatOran} KDV'li ve onaylanmış alış faturalarıyla ödenecek KDV sıfırlanır. Bilgi amaçlıdır.</small>
        </div>`;
      })() : ''}
      ${veri.taslaklar.length ? html`<div class="uyari-kutu">⚠ <b>${veri.taslaklar.length}</b> taslak alış faturası onaylanmadığı için sayılmadı (sol sütunda soluk).</div>` : ''}

      ${ctx.mobil ? html`<div class="kdv-msekme">${['alis', 'satis'].map((y) => { const tt = topla(dahil(y === 'alis' ? veri.alis : veri.satis)); return html`<button class="${mobilYon === y ? 'aktif' : ''} ${y}" data-myon="${y}">${y === 'alis' ? 'Alış · indirilecek' : 'Satış · hesaplanan'}<b>${para(y === 'alis' ? r2(tt.k) : r2(tt.k - tt.tv))}</b></button>`; })}</div>
        <div class="kdv-iki">${sutun(mobilYon)}</div>` : html`<div class="kdv-iki">${sutun('alis')}${sutun('satis')}</div>`}

      <p class="soluk kdv-not">Alış: onaylı alış faturaları ve yalnız KDV gider kayıtları · Satış: yüklenen resmi satış faturaları. Müşteriden gelen iade faturaları, ÖTV, istisnalar ve KDV-2 hesaba katılmaz. Sonuç bilgi amaçlıdır; kesin tutar için mali müşavirinize danışın.</p>`);
    if (!ctx.mobil) $('#kdv-ay', el).onchange = async (e) => {
      if (!/^\d{4}-\d{2}$/.test(e.target.value)) return;
      ay = e.target.value; filtre.alis = null; filtre.satis = null;
      try { await yukle(); } catch (err) { bildir(err.message, 'hata'); }
      ciz();
    };
    const dv = $('#kdv-devreden', el);
    dv.onchange = () => {
      const v = sayiCoz(dv.value) || 0;
      try { if (v) localStorage.setItem(devredenAnahtar(), String(v)); else localStorage.removeItem(devredenAnahtar()); } catch { /* */ }
      ciz();
    };
  }

  el.addEventListener('click', async (e) => {
    if (e.target.closest('[data-cari-link]')) return;
    const ks = e.target.closest('[data-kdv-sira]');
    if (ks) { const [yon, alan] = ks.dataset.kdvSira.split(':'); sira[yon] = { alan, ters: sira[yon].alan === alan ? !sira[yon].ters : ['matrah', 'kdv', 'toplam', 'n', 'm', 'kd', 't'].includes(alan) }; return ciz(); }
    const ko = e.target.closest('[data-kapat-oran]');
    if (ko) { kapatOran = Number(ko.dataset.kapatOran); try { localStorage.setItem('kdv-kapat-oran', String(kapatOran)); } catch { /* */ } return ciz(); }
    const ak = e.target.closest('[data-ay-kay]');
    if (ak) { ay = ayKaydir(Number(ak.dataset.ayKay)); filtre.alis = null; filtre.satis = null; try { await yukle(); } catch (err) { bildir(err.message, 'hata'); } return ciz(); }
    const my = e.target.closest('[data-myon]');
    if (my) { mobilYon = my.dataset.myon; return ciz(); }
    const g = e.target.closest('[data-gor]');
    if (g) { const [yon, gr] = g.dataset.gor.split(':'); gorunum[yon] = gr; return ciz(); }
    const cf = e.target.closest('[data-cari-filtre]');
    if (cf) { const yon = cf.dataset.cariFiltre; filtre[yon] = { anahtar: cf.dataset.anahtar, ad: cf.dataset.ad }; gorunum[yon] = 'fatura'; return ciz(); }
    const fk = e.target.closest('[data-filtre-kaldir]');
    if (fk) { filtre[fk.dataset.filtreKaldir] = null; return ciz(); }
    const kc = e.target.closest('[data-kdv-cikar]');
    if (kc) {
      e.stopPropagation();
      const [tur, id] = kc.dataset.kdvCikar.split(':');
      const r = await pencere({
        baslik: 'KDV hesabından çıkar',
        icerik: html`<p style="margin-top:0">Bu fatura KDV durumunda <b>sayılmaz</b>. Fatura silinmez; cari bakiye ve stok değişmez. İstediğiniz zaman "↩ Geri al" ile yeniden sayılır.</p>
          <div class="kdv-neden">${NEDENLER.map((n, i) => html`<label class="kutu-sec"><input type="radio" name="neden" value="${n}" ${i === 0 ? 'checked' : ''}> ${n}</label>`)}</div>
          <label class="alan"><span>Not (isteğe bağlı)</span><input name="not" maxlength="80" placeholder="ör. yanlış firmaya kesilmiş"></label>`,
        kaydetMetin: '⊘ KDV hesabından çıkar',
        kaydet: async (v) => { const neden = [v.neden || 'Diğer', String(v.not || '').trim()].filter(Boolean).join(' – '); await api.put('/kdv/haric', { tur, id: Number(id), neden }); return true; },
      });
      if (r) { bildir('Fatura KDV hesabından çıkarıldı.', 'basari', 3000); await yukle(); ciz(); }
      return;
    }
    const kd = e.target.closest('[data-kdv-dahil]');
    if (kd) {
      e.stopPropagation();
      const [tur, id] = kd.dataset.kdvDahil.split(':');
      try { await api.put('/kdv/haric', { tur, id: Number(id), neden: null }); bildir('Fatura yeniden KDV hesabına katıldı.', 'basari', 3000); await yukle(); ciz(); } catch (err) { bildir(err.message, 'hata'); }
      return;
    }
    const ac = e.target.closest('[data-ac]');
    if (ac) {
      const [tur, id] = ac.dataset.ac.split(':');
      if (tur === 'alis') { ctx.git(`alis/${id}`); return; }
      if (await resmiDetay(Number(id))) { await yukle(); ciz(); }
      return;
    }
    if (e.target.closest('[data-elle]')) { if (await elleKayit({ yon: 'alis' })) { bildir('Kaydedildi.', 'basari'); await yukle(); ciz(); } }
  });

  await yukle();
  ciz();
}
