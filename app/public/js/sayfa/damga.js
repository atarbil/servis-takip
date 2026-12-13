// Damga vergisi hesapla: kamu kurumlarına kesilen faturalarda kurum ödemeden damga vergisi (KDV hariç tutarın binde 9,48'i)
// ve varsa KDV tevkifatını keser. Hesaba gelen tutardan faturaya yazılması gereken tutarı bulur (ya da tersini).
import { html, para, sayiCoz, sayiGiris } from '../ui.js';

const TEVKIFAT = [['0', 'Yok'], ['0.2', '2/10'], ['0.3', '3/10'], ['0.4', '4/10'], ['0.5', '5/10'], ['0.7', '7/10'], ['0.9', '9/10']];
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const AYAR = 'damga-hesap';

export default async function (el, _p, ctx) {
  ctx.baslik('Damga vergisi hesapla');
  let a = { yon: 'gelen', tutar: '', kdv: '20', binde: '9,48', tev: '0' };
  try { a = { ...a, ...JSON.parse(localStorage.getItem(AYAR) || '{}'), tutar: '' }; } catch { /* */ }
  const sakla = () => { try { localStorage.setItem(AYAR, JSON.stringify({ ...a, tutar: undefined })); } catch { /* */ } };

  // M: KDV hariç tutar. Fatura toplamı = M(1+k). Kesintiler: damga = M·d, tevkif KDV = M·k·t. Hesaba gelen = M(1 + k − k·t − d)
  function hesap() {
    const T = sayiCoz(a.tutar); const k = (sayiCoz(a.kdv) || 0) / 100; const d = (sayiCoz(a.binde) || 0) / 1000; const t = Number(a.tev) || 0;
    if (!(T > 0)) return null;
    const kat = 1 + k - k * t - d;
    let M = a.yon === 'gelen' ? r2(T / kat) : r2(T / (1 + k));
    const parca = (m) => { const kdv = r2(m * k); const tev = r2(kdv * t); const damga = r2(m * d); return { m, kdv, toplam: r2(m + kdv), damga, tev, gelen: r2(m + kdv - tev - damga) }; };
    let x = parca(M);
    // Kuruş farkı: hesaba gelen tam tutsun diye matrahı 1 kuruş oynat
    if (a.yon === 'gelen') for (const adim of [0.01, -0.01, 0.02, -0.02]) { if (Math.abs(x.gelen - T) < 0.005) break; const y = parca(r2(M + adim)); if (Math.abs(y.gelen - T) < Math.abs(x.gelen - T)) { x = y; M = y.m; } }
    return x;
  }

  function ciz() {
    const odak = document.activeElement?.name; const imlec = document.activeElement?.selectionStart;
    const x = hesap();
    el.innerHTML = String(html`<div class="dv">
      <div class="kart dv-kart">
        <div class="dv-yon" role="tablist">
          <button type="button" class="${a.yon === 'gelen' ? 'aktif' : ''}" data-yon="gelen">Hesaba gelenden → fatura tutarı</button>
          <button type="button" class="${a.yon === 'fatura' ? 'aktif' : ''}" data-yon="fatura">Fatura tutarından → hesaba gelecek</button>
        </div>
        <label class="alan dv-ana"><span>${a.yon === 'gelen' ? 'Hesaba gelen tutar' : 'Fatura toplamı (KDV dahil)'}</span>
          <input name="tutar" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${a.tutar}"></label>
        <div class="dv-ayar">
          <label class="alan"><span>KDV %</span><select name="kdv">${['20', '10', '1', '0'].map((v) => html`<option ${a.kdv === v ? 'selected' : ''}>${v}</option>`)}</select></label>
          <label class="alan"><span>Damga vergisi (binde)</span><input name="binde" inputmode="decimal" value="${a.binde}"></label>
          <label class="alan"><span>KDV tevkifatı</span><select name="tev">${TEVKIFAT.map(([v, ad]) => html`<option value="${v}" ${a.tev === v ? 'selected' : ''}>${ad}</option>`)}</select></label>
        </div>
      </div>
      ${x ? html`<div class="kart dv-sonuc">
        <div class="dv-buyuk"><span>${a.yon === 'gelen' ? 'Faturaya yazılacak tutar (KDV dahil)' : 'Hesaba gelecek tutar'}</span>
          <b>${para(a.yon === 'gelen' ? x.toplam : x.gelen)}</b>
          <button type="button" class="btn ikincil kucuk" data-kopyala="${sayiGiris(a.yon === 'gelen' ? x.toplam : x.gelen)}">Kopyala</button></div>
        <table class="dv-tablo"><tbody>
          <tr><td>KDV hariç tutar (matrah)</td><td class="sayi">${para(x.m)}</td></tr>
          <tr><td>KDV (%${a.kdv})</td><td class="sayi">${para(x.kdv)}</td></tr>
          <tr class="dv-ara"><td>Fatura toplamı</td><td class="sayi">${para(x.toplam)}</td></tr>
          <tr class="dv-eksi"><td>− Damga vergisi (binde ${a.binde}, KDV hariç tutar üzerinden)</td><td class="sayi">${para(x.damga)}</td></tr>
          ${x.tev ? html`<tr class="dv-eksi"><td>− KDV tevkifatı (${TEVKIFAT.find(([v]) => v === a.tev)[1]}, kurum öder)</td><td class="sayi">${para(x.tev)}</td></tr>` : ''}
          <tr class="dv-son"><td>Hesaba gelen</td><td class="sayi">${para(x.gelen)}</td></tr>
        </tbody></table>
      </div>` : html`<div class="mini-bos">${a.yon === 'gelen' ? 'Hesabınıza yatan tutarı yazın; faturaya yazmanız gereken tutar hesaplansın.' : 'Fatura toplamını yazın; damga vergisi ve tevkifat düşüldükten sonra hesaba gelecek tutar hesaplansın.'}</div>`}
      <p class="soluk dv-not">Kamu kurumları ödemeyi yaparken KDV hariç tutarın binde 9,48'i kadar damga vergisi (ve varsa KDV tevkifatı) keser. Oran ve tevkifat kurumun uygulamasına göre değişebilir; son seçimler hatırlanır.</p>
    </div>`);
    if (odak) { const i = el.querySelector(`[name=${odak}]`); i?.focus(); if (imlec != null) try { i.setSelectionRange(imlec, imlec); } catch { /* */ } }
  }
  el.addEventListener('input', (e) => { const n = e.target.name; if (!n) return; a[n] = e.target.value; sakla(); ciz(); });
  el.addEventListener('click', async (e) => {
    const y = e.target.closest('[data-yon]'); if (y) { a.yon = y.dataset.yon; sakla(); ciz(); el.querySelector('[name=tutar]')?.focus(); return; }
    const k = e.target.closest('[data-kopyala]'); if (k) { try { await navigator.clipboard.writeText(k.dataset.kopyala); k.textContent = 'Kopyalandı ✓'; } catch { /* */ } }
  });
  ciz(); el.querySelector('[name=tutar]')?.focus();
}
