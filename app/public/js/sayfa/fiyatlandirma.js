// Fiyatlandırma bekleyenler: tamamlanmış ama fişi kesilmemiş işler
import { api } from '../api.js';
import { html, $, para, tarih, saat, sureMetni, bildir } from '../ui.js';

// İşin fişini açar: taslak varsa ona gider, yoksa oluşturur. Cari bağlı değilse iş detayına yönlendirir.
export async function fiyatlandir(ctx, isId) {
  try {
    const r = await api.post(`/isler/${isId}/fis`);
    ctx.git(`fis/${r.id}`);
  } catch (e) {
    if (e.kod === 'CARI_YOK') { bildir('Fiş kesmek için önce işe bir cari bağlayın.', 'uyari', 5000); ctx.git(`is/${isId}`); return; }
    throw e;
  }
}

export default async function (el, _p, ctx) {
  ctx.baslik('Fiyatlandırma');
  const SAYFA = 200;
  const ilk = await api.get('/fiyatlandirma', { sayfali: 1, limit: SAYFA });
  const liste = ilk.satirlar;
  ctx.sayacYenile?.();
  const satir = (i) => html`<tr>
        <td class="ana-hucre" data-et=""><a href="#/is/${i.id}">#${i.id} ${i.baslik}</a></td>
        <td data-et="Cari">${i.unvan ? html`<a href="#/cari/${i.cari_id}">${i.unvan}</a>` : html`<span style="color:var(--turuncu)">bağlı değil</span>`}</td>
        <td data-et="Ekip">${i.ekip ? html`<span class="nokta" style="background:${i.ekip_renk}"></span>${i.ekip}` : '-'}</td>
        <td data-et="Tamamlandı" class="nowrap">${tarih(i.bitis_zamani)} ${saat(i.bitis_zamani)}<div class="alt-satir">${sureMetni(i.bekleme_sn)} önce</div></td>
        <td class="sayi" data-et="Malzeme">${i.malzeme_kalem} kalem${i.onaysiz_urun ? html`<div class="alt-satir" style="color:var(--turuncu)">${i.onaysiz_urun} onaysız</div>` : ''}</td>
        <td class="sayi" data-et="Maliyet">${para(i.malzeme_maliyeti)}</td>
        <td data-et="Fiş">${i.taslak_fis_id ? html`<span class="rozet">Taslak ${i.taslak_fis_no}</span>` : html`<span class="soluk">yok</span>`}</td>
        <td data-et=""><button class="btn birincil kucuk" data-fiyat="${i.id}" data-fis="${i.taslak_fis_id || ''}">${i.taslak_fis_id ? 'Fişe devam et' : 'Fiyatlandır'}</button></td></tr>`;
  const dahaHtml = () => (liste.length < ilk.toplam ? html`<div class="daha-kap"><button type="button" class="btn ikincil" data-daha>Daha fazla göster (${ilk.toplam - liste.length} iş daha)</button></div>` : '');
  el.innerHTML = String(html`
    <div class="sayfa-ust"><h2>Fiyatlandırma bekleyenler</h2><span class="alt">Tamamlanmış işler ve fiyatı girilmemiş satırı olan satış fişleri</span></div>
    <div class="istatistik">
      <div class="ist ${ilk.toplam ? 'tehlike' : ''}"><small>Bekleyen iş</small><b>${ilk.toplam}</b></div>
      <div class="ist ${ilk.fisler.length ? 'tehlike' : ''}"><small>Fiyatı eksik fiş</small><b>${ilk.fisler.length}</b></div>
      <div class="ist"><small>Taslak fişi açılmış</small><b>${ilk.taslak}</b></div>
      <div class="ist"><small>Toplam malzeme maliyeti</small><b>${para(ilk.maliyet)}</b></div>
    </div>
    ${ilk.fisler.length ? html`<div class="kart fy-fisler"><div class="kart-ust"><h3>Fiyatı girilmemiş satış fişleri</h3><span class="sayi-rozet">${ilk.fisler.length}</span></div>
      <div class="tablo-kap"><table class="tablo mobil-kart"><thead><tr><th>Fiş</th><th>Cari</th><th>Tarih</th><th class="sayi">Fiyatsız satır</th><th class="sayi">Şu anki toplam</th><th></th></tr></thead><tbody>
      ${ilk.fisler.map((f) => html`<tr class="tikla" data-fis-ac="${f.id}"><td class="ana-hucre" data-et="">${f.fis_no || `Taslak #${f.id}`}${f.is_id ? html`<div class="alt-satir">İş #${f.is_id}</div>` : ''}</td>
        <td data-et="Cari">${f.unvan}</td><td data-et="Tarih">${tarih(f.tarih)}</td>
        <td class="sayi" data-et="Fiyatsız satır"><b class="negatif">${f.fiyatsiz}</b> / ${f.satir}</td><td class="sayi" data-et="Toplam">${para(f.genel_toplam)}</td>
        <td data-et=""><button class="btn birincil kucuk" data-fis-ac="${f.id}">Fiyat gir</button></td></tr>`)}</tbody></table></div></div>` : ''}
    ${ilk.onaysiz ? html`<div class="uyari-kutu">Bazı işlerde maliyeti girilmemiş (sahada eklenen) ürün var. Fiş onaylanmadan önce bu ürünler onaylanmalı.</div>` : ''}
    <div class="kart"><div class="tablo-kap"><table class="tablo mobil-kart"><thead><tr>
      <th>İş</th><th>Cari</th><th>Ekip</th><th>Tamamlandı</th><th class="sayi">Malzeme</th><th class="sayi">Maliyet</th><th>Fiş</th><th></th></tr></thead><tbody>
      ${liste.length ? liste.map(satir)
        : html`<tr><td colspan="8" class="bos-durum"><b>Bekleyen iş yok</b>Tamamlanan işler burada listelenir.</td></tr>`}</tbody></table></div>
      <div data-daha-yer>${dahaHtml()}</div></div>`);
  // Daha fazla: sonraki sayfayı tabloya ekle (eskiden 2.700 iş tek seferde, ~800 KB geliyordu)
  el.addEventListener('click', async (e) => {
    const d = e.target.closest('[data-daha]'); if (!d) return;
    d.disabled = true;
    const yeni = await api.get('/fiyatlandirma', { limit: SAYFA, offset: liste.length });
    liste.push(...yeni);
    $('tbody', el).insertAdjacentHTML('beforeend', yeni.map((i) => String(satir(i))).join(''));
    $('[data-daha-yer]', el).innerHTML = String(dahaHtml());
  });
  el.addEventListener('click', async (e) => {
    const fa = e.target.closest('[data-fis-ac]'); if (fa) return ctx.git(`fis/${fa.dataset.fisAc}`);
    const b = e.target.closest('[data-fiyat]');
    if (!b) return;
    if (b.dataset.fis) return ctx.git(`fis/${b.dataset.fis}`);
    b.disabled = true;
    try { await fiyatlandir(ctx, Number(b.dataset.fiyat)); } catch (err) { bildir(err.message, 'hata'); b.disabled = false; }
  });
  void $;
}
