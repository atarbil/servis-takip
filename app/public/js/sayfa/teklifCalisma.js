// Teklif çalışma (iç hesap): stoktan bağımsız ürün listesi.
// A sütunu (bizim firma) elle girilir; B ve C, A'nın üzerine ayardaki aralıkta rastgele oranla konur.
// B / C elle de değiştirilebilir (elle girilen yeniden karıştırmada korunur; silinirse yeniden otomatik olur).
import { html, para, sayiCoz, sayiGiris, bildir, pencere, onayla, csvIndir, r2 } from '../ui.js';
import { api } from '../api.js';

const yuzde = (a, x) => (a > 0 && x != null ? (Number(x) / Number(a) - 1) * 100 : null);
const yuzdeYaz = (v) => (v == null ? '' : `${v >= 0 ? '+' : ''}${v.toLocaleString('tr-TR', { maximumFractionDigits: 1, minimumFractionDigits: 1 })}%`);

export default async function (el, _p, ctx) {
  let veri = await api.get('/teklif-calisma');

  const toplam = (k) => r2(veri.satirlar.reduce((t, s) => t + (s[`${k}_fiyat`] == null ? 0 : Number(s[`${k}_fiyat`]) * Number(s.miktar)), 0));

  function fiyatHucre(s, k) {
    const v = s[`${k}_fiyat`]; const elle = k !== 'a' && s[`${k}_elle`];
    return html`<td class="tc-f tc-${k}" data-etiket="${veri.ayar[k]}">
      <input class="tc-giris ${k === 'a' ? 'bizim' : elle ? 'elle' : 'oto'}" inputmode="decimal" data-alan="${k}_fiyat" value="${sayiGiris(v)}"
        placeholder="${k === 'a' ? 'Fiyat' : '—'}" aria-label="${veri.ayar[k]} fiyatı" title="${k === 'a' ? '' : elle ? 'Elle girildi (silerseniz yeniden otomatik olur)' : 'Sistem verdi'}">
      ${k !== 'a' && v != null && s.a_fiyat > 0 ? html`<small class="tc-oran">${elle ? 'elle · ' : ''}${yuzdeYaz(yuzde(s.a_fiyat, v))}</small>` : ''}
    </td>`;
  }

  function ciz() {
    const { ayar, satirlar } = veri;
    const tA = toplam('a'); const tB = toplam('b'); const tC = toplam('c'); const tOrt = r2((tA + tB + tC) / 3);
    el.innerHTML = String(html`
      <div class="sayfa-ust"><h2>Teklif çalışma</h2><span class="alt">İç hesap · stoktan bağımsız liste</span><span class="bosluk"></span>
        <button class="btn ikincil" id="tc-karistir" title="Sistemin verdiği B / C fiyatlarını yeniden üret">🎲 Yeniden karıştır</button>
        <button class="btn ikincil" id="tc-ayar">⚙ Firma adları / oran</button>
        <button class="btn ikincil" id="tc-csv" ${satirlar.length ? '' : 'disabled'}>CSV</button>
        ${satirlar.length ? html`<button class="btn ikincil tehlike-yazi" id="tc-temizle">Listeyi temizle</button>` : ''}</div>
      <div class="tc-bilgi">${ayar.a} fiyatını siz girersiniz. ${ayar.b} ve ${ayar.c} fiyatları bunun <b>%${ayar.min}–%${ayar.max}</b> üzerine rastgele konur; isterseniz üzerine yazın (elle girilen korunur, silerseniz yeniden sistem verir).</div>
      <form class="kart tc-ekle" id="tc-ekle">
        <input name="ad" placeholder="Ürün adı" aria-label="Ürün adı" required maxlength="300" autocomplete="off">
        <input name="miktar" inputmode="decimal" placeholder="Miktar" aria-label="Miktar" value="1">
        <input name="birim" placeholder="Birim" aria-label="Birim" value="Adet" list="tc-birimler">
        <input name="a_fiyat" inputmode="decimal" placeholder="${ayar.a} fiyatı" aria-label="${ayar.a} fiyatı">
        <button class="btn birincil" type="submit">＋ Ekle</button>
        <datalist id="tc-birimler"><option>Adet</option><option>Paket</option><option>Kutu</option><option>Metre</option><option>Takım</option><option>Saat</option><option>Hizmet</option></datalist>
      </form>
      <div class="kart tc-kart">
        ${satirlar.length ? html`<div class="tablo-kap"><table class="tablo tc-tablo">
          <thead><tr><th class="tc-no">#</th><th>Ürün</th><th class="sag">Miktar</th><th>Birim</th>
            <th class="sag tc-bas-a">${ayar.a}</th><th class="sag">${ayar.b}</th><th class="sag">${ayar.c}</th><th></th></tr></thead>
          <tbody>${satirlar.map((s, i) => html`<tr data-id="${s.id}">
            <td class="tc-no">${i + 1}</td>
            <td class="tc-ad" data-etiket="Ürün"><input class="tc-giris metin" data-alan="ad" value="${s.ad}" aria-label="Ürün adı"></td>
            <td class="tc-m" data-etiket="Miktar"><input class="tc-giris" inputmode="decimal" data-alan="miktar" value="${sayiGiris(s.miktar)}" aria-label="Miktar"></td>
            <td class="tc-b" data-etiket="Birim"><input class="tc-giris metin" data-alan="birim" value="${s.birim}" list="tc-birimler" aria-label="Birim"></td>
            ${fiyatHucre(s, 'a')}${fiyatHucre(s, 'b')}${fiyatHucre(s, 'c')}
            <td class="tc-eylem"><button type="button" class="ikon-btn" data-tc-zar="${s.id}" title="Bu satırı yeniden karıştır" aria-label="Yeniden karıştır">🎲</button>
              <button type="button" class="ikon-btn" data-tc-sil="${s.id}" title="Sil" aria-label="Sil">✕</button></td>
          </tr>`)}</tbody>
          <tfoot><tr><td></td><td colspan="3"><b>Toplam</b> <small class="soluk">(miktar × fiyat, KDV hariç)</small></td>
            <td class="sag tc-top-a" data-etiket="${ayar.a}"><b>${para(tA)}</b></td>
            <td class="sag" data-etiket="${ayar.b}"><b>${para(tB)}</b>${tA > 0 ? html`<small class="tc-oran">${yuzdeYaz(yuzde(tA, tB))}</small>` : ''}</td>
            <td class="sag" data-etiket="${ayar.c}"><b>${para(tC)}</b>${tA > 0 ? html`<small class="tc-oran">${yuzdeYaz(yuzde(tA, tC))}</small>` : ''}</td><td></td></tr>
            <tr class="tc-ort"><td></td><td colspan="3"><b>3 firmanın ortalaması</b> <small class="soluk">(${ayar.a} + ${ayar.b} + ${ayar.c}) ÷ 3</small></td>
              <td colspan="3" class="sag" data-etiket="Ortalama"><b>${para(tOrt)}</b>${tA > 0 ? html`<small class="tc-oran">${ayar.a} fiyatına göre ${yuzdeYaz(yuzde(tA, tOrt))}</small>` : ''}</td><td></td></tr></tfoot>
        </table></div>` : html`<div class="bos-durum">Henüz ürün yok. Üstteki satırdan ürün adını ve ${ayar.a} fiyatını yazıp ekleyin.</div>`}
      </div>`);
    el.querySelector('#tc-ekle [name=ad]').focus();
  }

  async function kaydet(inp) {
    const tr = inp.closest('tr[data-id]'); const id = tr.dataset.id; const alan = inp.dataset.alan;
    const s = veri.satirlar.find((x) => String(x.id) === id);
    let deger = inp.value.trim();
    if (alan !== 'ad' && alan !== 'birim') {
      if (deger !== '') { const n = sayiCoz(deger); if (!Number.isFinite(n) || n < 0) { bildir('Geçerli bir sayı yazın.', 'hata'); inp.value = sayiGiris(s[alan]); return; } deger = n; }
      if (String(deger) === String(s[alan] == null ? '' : Number(s[alan]))) return;
    } else if (deger === s[alan]) return;
    try {
      const y = await api.put(`/teklif-calisma/${id}`, { [alan]: deger });
      Object.assign(s, y); ciz();
      // Düzenlenen satırdaki bir sonraki alana odak (Enter / Tab akışı)
    } catch (err) { bildir(err.message, 'hata'); inp.value = alan === 'ad' || alan === 'birim' ? s[alan] : sayiGiris(s[alan]); }
  }

  el.addEventListener('submit', async (e) => {
    if (!e.target.closest('#tc-ekle')) return;
    e.preventDefault();
    const f = e.target; const v = Object.fromEntries(new FormData(f));
    const m = sayiCoz(v.miktar || '1'); const a = v.a_fiyat ? sayiCoz(v.a_fiyat) : null;
    if (!Number.isFinite(m) || m <= 0) return bildir('Miktar sıfırdan büyük olmalı.', 'hata');
    if (a != null && (!Number.isFinite(a) || a < 0)) return bildir('Fiyat geçerli değil.', 'hata');
    try {
      veri.satirlar.push(await api.post('/teklif-calisma', { ad: v.ad, miktar: m, birim: v.birim, a_fiyat: a }));
      ciz();
    } catch (err) { bildir(err.message, 'hata'); }
  });
  el.addEventListener('change', (e) => { const i = e.target.closest('.tc-tablo .tc-giris'); if (i) kaydet(i); });
  el.addEventListener('keydown', (e) => {
    const i = e.target.closest('.tc-tablo .tc-giris');
    if (i && e.key === 'Enter') { e.preventDefault(); i.blur(); }
    if (i && e.key === 'Escape') { const s = veri.satirlar.find((x) => String(x.id) === i.closest('tr').dataset.id); const a = i.dataset.alan; i.value = a === 'ad' || a === 'birim' ? s[a] : sayiGiris(s[a]); i.blur(); }
  });
  el.addEventListener('focusin', (e) => { const i = e.target.closest('.tc-tablo .tc-giris:not(.metin)'); if (i) setTimeout(() => i.select(), 0); });
  el.addEventListener('click', async (e) => {
    const zar = e.target.closest('[data-tc-zar]');
    if (zar) {
      const s = veri.satirlar.find((x) => String(x.id) === zar.dataset.tcZar);
      await api.post('/teklif-calisma/karistir', { id: s.id, elleDahil: true }).catch((err) => bildir(err.message, 'hata'));
      veri = await api.get('/teklif-calisma'); return ciz();
    }
    const sil = e.target.closest('[data-tc-sil]');
    if (sil) {
      await api.del(`/teklif-calisma/${sil.dataset.tcSil}`).catch((err) => bildir(err.message, 'hata'));
      veri.satirlar = veri.satirlar.filter((x) => String(x.id) !== sil.dataset.tcSil); return ciz();
    }
    if (e.target.closest('#tc-karistir')) {
      const elleVar = veri.satirlar.some((s) => s.b_elle || s.c_elle);
      let elleDahil = false;
      if (elleVar) elleDahil = await onayla('Elle girdiğiniz B / C fiyatları da yeniden karıştırılsın mı? Vazgeç derseniz yalnız sistemin verdikleri değişir.', { baslik: 'Yeniden karıştır', evet: 'Evet, hepsi' });
      await api.post('/teklif-calisma/karistir', { elleDahil }).catch((err) => bildir(err.message, 'hata'));
      veri = await api.get('/teklif-calisma'); ciz(); bildir('B / C fiyatları yeniden üretildi.', 'basari', 2000); return;
    }
    if (e.target.closest('#tc-ayar')) {
      const a = veri.ayar;
      const r = await pencere({ baslik: 'Firma adları ve oran', kaydetMetin: 'Kaydet',
        icerik: html`<div class="izgara-2">
          <label class="alan"><span>A (bizim firma)</span><input name="a" value="${a.a}" required></label>
          <label class="alan"><span>B</span><input name="b" value="${a.b}" required></label>
          <label class="alan"><span>C</span><input name="c" value="${a.c}" required></label><span></span>
          <label class="alan"><span>En az fark (%)</span><input name="min" inputmode="decimal" value="${sayiGiris(a.min)}" required></label>
          <label class="alan"><span>En çok fark (%)</span><input name="max" inputmode="decimal" value="${sayiGiris(a.max)}" required></label></div>
          <p class="soluk" style="margin:.4rem 0 0">B ve C, A fiyatının bu aralıkta rastgele üzerinde olur. Oranı değiştirdikten sonra "🎲 Yeniden karıştır" ile listeye uygulayın.</p>`,
        kaydet: (v) => api.put('/teklif-calisma/ayar', { ...v, min: sayiCoz(v.min), max: sayiCoz(v.max) }) });
      if (r) { veri.ayar = r; ciz(); }
      return;
    }
    if (e.target.closest('#tc-temizle')) {
      if (!(await onayla(`Listedeki ${veri.satirlar.length} ürün silinsin mi?`, { evet: 'Temizle', tehlike: true }))) return;
      await api.post('/teklif-calisma/temizle', {}); veri.satirlar = []; return ciz();
    }
    if (e.target.closest('#tc-csv')) {
      const { ayar } = veri;
      csvIndir('teklif-calisma.csv', ['Ürün', 'Miktar', 'Birim', `${ayar.a} birim`, `${ayar.b} birim`, `${ayar.c} birim`, `${ayar.a} tutar`, `${ayar.b} tutar`, `${ayar.c} tutar`],
        veri.satirlar.map((s) => [s.ad, Number(s.miktar), s.birim, ...['a', 'b', 'c'].map((k) => (s[`${k}_fiyat`] == null ? '' : Number(s[`${k}_fiyat`]))),
          ...['a', 'b', 'c'].map((k) => (s[`${k}_fiyat`] == null ? '' : r2(Number(s[`${k}_fiyat`]) * Number(s.miktar))))])
          .concat([['Toplam', '', '', '', '', '', toplam('a'), toplam('b'), toplam('c')],
            ['3 firmanın ortalaması', '', '', '', '', '', r2((toplam('a') + toplam('b') + toplam('c')) / 3), '', '']]));
    }
  });
  ciz();
  void ctx;
}
