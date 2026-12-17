// Damga vergisi hesapla: kamu kurumlarına kesilen faturalarda kurum ödemeden damga vergisi (KDV hariç tutarın binde 9,48'i)
// ve varsa KDV tevkifatını keser. Hesaba gelen tutardan faturaya yazılması gereken tutarı bulur (ya da tersini).
import { html, para, sayiCoz, sayiGiris, bildir, tarih as tarihYaz } from '../ui.js';
import { api } from '../api.js';
import { goz } from '../belgeGoz.js';

const TEVKIFAT = [['0', 'Yok'], ['0.2', '2/10'], ['0.3', '3/10'], ['0.4', '4/10'], ['0.5', '5/10'], ['0.7', '7/10'], ['0.9', '9/10']];
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const AYAR = 'damga-hesap';
const TOLERANS = 1; // TL: hesaba gelen ile net arasında kabul edilen fark
// Kamu kurumu tahmini (unvandan): damga vergisi yalnız bunlarda düşülür
const KAMU = /MÜDÜRLÜ|BAKANLI|BELEDİYE|KAYMAKAMLI|VALİLİ|HASTANE|ÜNİVERSİTE|BAŞKANLI|KURUMU|DEVLET|İDARES|KOMUTANLI|EMNİYET|JANDARMA|OKULU|LİSESİ|SAVCILI|ADLİYE|MAHKEME|SOSYAL GÜVENLİK|TCDD|PTT|DSİ|TÜBİTAK|MÜFTÜLÜ|ENSTİTÜ|AKADEMİ|KAMU|BİRLİĞİ|GENEL MÜDÜRLÜK|İL ÖZEL|SAĞLIK|MİLLİ EĞİTİM/;
const kamuMu = (u) => KAMU.test(String(u || '').toLocaleUpperCase('tr'));
const bugun = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export default async function (el, _p, ctx) {
  ctx.baslik('Damga vergisi hesapla');
  let a = { yon: 'gelen', tutar: '', kdv: '20', binde: '9,48', tev: '0' };
  try { a = { ...a, ...JSON.parse(localStorage.getItem(AYAR) || '{}'), tutar: '' }; } catch { /* */ }
  const sakla = () => { try { localStorage.setItem(AYAR, JSON.stringify({ ...a, tutar: undefined, ara: undefined, tarih: undefined, ay: undefined })); } catch { /* */ } };
  a.ara = ''; if (!['tumu', 'gelen', 'gelmeyen'].includes(a.sekme)) a.sekme = 'tumu'; if (a.kamu === undefined) a.kamu = true;
  a.ay = bugun().slice(0, 7); // fatura ayı ('' = tüm aylar); her açılışta bu ay
  let faturalar = null; let yukHata = ''; const secili = new Set();
  const yilOnce = (() => { const d = new Date(); d.setFullYear(d.getFullYear() - 2); d.setDate(1); return d.toISOString().slice(0, 10); })();
  async function yukle() {
    try { faturalar = (await api.get(`/damga/faturalar?bas=${yilOnce}`)).satirlar; yukHata = ''; } catch (err) { yukHata = err.message; faturalar = []; }
    for (const f of faturalar) {
      f.kamu = kamuMu(f.unvan);
      f.damgaT = r2(f.matrah * ((sayiCoz(a.binde) || 0) / 1000));
      f.damga = f.kamu ? f.damgaT : 0;
      f.net = r2(f.toplam - (f.tevkifat || 0) - f.damga);
      f.netDiger = r2(f.toplam - (f.tevkifat || 0) - (f.kamu ? 0 : f.damgaT)); // damgalı/damgasız öbür ihtimal
    }
    for (const k of [...secili]) if (!faturalar.some((f) => f.anahtar === k && f.durum === 'bekliyor')) secili.delete(k);
    ciz();
  }
  // Hesaba gelen tutara denk gelen bekleyen fatura(lar): tek fatura, sonra aynı kurumun 2-3 faturası
  function eslesmeler(T) {
    if (!(T > 0) || !faturalar) return [];
    const bek = faturalar.filter((f) => f.durum === 'bekliyor');
    const sonuc = [];
    for (const f of bek) {
      for (const [net, not] of [[f.net, ''], [f.netDiger, f.kamu ? 'damga düşülmeden' : 'damga düşülerek']]) {
        const fark = Math.abs(net - T); if (fark <= TOLERANS) { sonuc.push({ fs: [f], toplam: net, fark, not, netler: [net] }); break; }
      }
    }
    if (sonuc.length < 3) {
      const grup = new Map();
      for (const f of bek) { const k = f.cari_id || f.vkn || f.unvan; if (!grup.has(k)) grup.set(k, []); grup.get(k).push(f); }
      for (const g of grup.values()) {
        const l = g.slice(0, 14);
        for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) {
          const t2 = r2(l[i].net + l[j].net);
          if (Math.abs(t2 - T) <= TOLERANS) sonuc.push({ fs: [l[i], l[j]], toplam: t2, fark: Math.abs(t2 - T), not: '', netler: [l[i].net, l[j].net] });
          for (let k = j + 1; k < l.length; k++) { const t3 = r2(t2 + l[k].net); if (Math.abs(t3 - T) <= TOLERANS) sonuc.push({ fs: [l[i], l[j], l[k]], toplam: t3, fark: Math.abs(t3 - T), not: '', netler: [l[i].net, l[j].net, l[k].net] }); }
        }
      }
    }
    return sonuc.sort((x, y) => x.fark - y.fark || x.fs.length - y.fs.length).slice(0, 8);
  }
  // Hesaba gelen tutarı faturalara dağıt (son faturaya kuruş farkı)
  const dagit = (fs, netler, T) => { let kalan = r2(T); return fs.map((f, i) => { const t = i === fs.length - 1 ? kalan : netler[i]; kalan = r2(kalan - t); return { anahtar: f.anahtar, tutar: t }; }); };
  async function durumYap(kalemler, durum, mesaj) {
    const eski = kalemler.map((k) => { const f = faturalar.find((x) => x.anahtar === k.anahtar); return { anahtar: k.anahtar, durum: f?.durum, tutar: f?.gelen, tarih: f?.odeme_tarihi }; });
    try {
      await api.put('/damga/durum', { kalemler, durum, tarih: durum === 'odendi' ? (a.tarih || bugun()) : undefined });
      kalemler.forEach((k) => secili.delete(k.anahtar));
      bildir(mesaj, 'basari', 6000, { eylem: { metin: 'Geri al', fn: async () => {
        for (const e of eski) await api.put('/damga/durum', { kalemler: [{ anahtar: e.anahtar, tutar: e.tutar }], durum: e.durum || 'bekliyor', tarih: e.tarih });
        yukle();
      } } });
      yukle();
    } catch (err) { bildir(err.message, 'hata'); }
  }
  const AYLAR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  const ayAdi = (ym) => `${AYLAR[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
  function tahsilBolumu() {
    if (!faturalar) return html`<div class="kart dv-th"><div class="mini-bos">Faturalar yükleniyor…</div></div>`;
    const T = a.yon === 'gelen' ? sayiCoz(a.tutar) : 0;
    const q = a.ara.toLocaleLowerCase('tr');
    // Ay seçici: bu ay + faturası olan aylar
    const aylar = [...new Set([bugun().slice(0, 7), ...faturalar.map((f) => f.tarih.slice(0, 7))])].sort().reverse();
    const ayda = faturalar.filter((f) => (!a.ay || f.tarih.startsWith(a.ay)) && (!a.kamu || f.kamu || f.durum !== 'bekliyor') &&
      (!q || `${f.unvan} ${f.belge_no || ''} ${f.vkn || ''}`.toLocaleLowerCase('tr').includes(q)));
    const gelen = ayda.filter((f) => f.durum === 'odendi');
    const gelmeyen = ayda.filter((f) => f.durum === 'bekliyor');
    const liste = a.sekme === 'gelen' ? gelen : a.sekme === 'gelmeyen' ? gelmeyen : ayda;
    const top = (l, k) => r2(l.reduce((t, f) => t + (f[k] || 0), 0));
    const es = T > 0 ? eslesmeler(T) : [];
    const secl = faturalar.filter((f) => secili.has(f.anahtar));
    const secNet = top(secl, 'net');
    const ayEtiket = a.ay ? ayAdi(a.ay) : 'Tüm aylar';
    const durumHucre = (f) => f.durum === 'odendi' ? html`<span class="dv-rozet gelen">Geldi · ${tarihYaz(f.odeme_tarihi).slice(0, 5)}</span><small>${f.gelen != null ? para(f.gelen) : ''}</small>`
      : f.durum === 'tahsil_yok' ? html`<span class="dv-rozet yok">Tahsil edilmeyecek</span>` : html`<span class="dv-rozet bekliyor">Bekliyor</span>`;
    const satir = (f) => html`<tr class="${secili.has(f.anahtar) ? 'secili' : ''} ${f.durum}">
      <td class="dv-sec">${f.durum === 'bekliyor' ? html`<input type="checkbox" data-sec="${f.anahtar}" ${secili.has(f.anahtar) ? 'checked' : ''} aria-label="Seç">` : ''}</td>
      <td class="nw">${tarihYaz(f.tarih)}</td>
      <td class="dv-unvan"><b>${f.unvan}</b><small>${f.belge_no || ''}${f.kamu ? '' : ' · damgasız'}</small></td>
      <td class="sayi">${para(f.toplam)}</td>
      <td class="sayi"><b>${para(f.net)}</b></td>
      <td class="dv-durum">${durumHucre(f)}</td>
      <td class="dv-eylem nw">${goz('resmi', f.id)}${f.durum === 'bekliyor'
        ? html`<button type="button" class="btn kucuk ikincil" data-tek="${f.anahtar}" title="Hesaba net tutar geldi say">✓ Geldi</button><button type="button" class="btn kucuk ikincil dv-yok" data-yok="${f.anahtar}">Tahsil edilmeyecek</button>`
        : html`<button type="button" class="btn kucuk ikincil" data-geri="${f.anahtar}">↩ Geri al</button>`}</td>
    </tr>`;
    const bosMetin = a.sekme === 'gelen' ? `${ayEtiket}: ödemesi gelen fatura yok.` : a.sekme === 'gelmeyen' ? `${ayEtiket}: ödemesi beklenen fatura yok.` : `${ayEtiket}: fatura yok.`;
    return html`<div class="kart dv-th">
      ${yukHata ? html`<div class="uyari-kutu">${yukHata}</div>` : ''}
      ${T > 0 ? html`<div class="dv-es">
        <div class="dv-es-bas">Hesaba gelen <b>${para(T)}</b> için ${es.length ? 'eşleşen faturalar' : 'eşleşen fatura bulunamadı'}</div>
        ${es.map((m, i) => html`<div class="dv-es-satir ${i === 0 ? 'ilk' : ''}">
          <div class="dv-es-bilgi">${m.fs.map((f) => html`<div><b>${f.unvan}</b> <small>${f.belge_no || ''} · ${tarihYaz(f.tarih)}${a.ay && !f.tarih.startsWith(a.ay) ? html` <em class="dv-baska-ay">${ayAdi(f.tarih.slice(0, 7))} faturası</em>` : ''}</small></div>`)}
            <small class="soluk">${m.fs.length > 1 ? `${m.fs.length} fatura toplamı ` : 'Gelecek net '}${para(m.toplam)}${m.fark >= 0.005 ? ` · fark ${para(r2(T - m.toplam))}` : ' · tam tutuyor'}${m.not ? ` · ${m.not}` : ''}</small></div>
          <button type="button" class="btn birincil kucuk" data-esle="${i}">Eşleştir</button></div>`)}
      </div>` : ''}
      <div class="dv-arac">
        <select name="ay" class="dv-ay" aria-label="Fatura ayı">${aylar.map((m) => html`<option value="${m}" ${a.ay === m ? 'selected' : ''}>${ayAdi(m)}</option>`)}<option value="" ${a.ay ? '' : 'selected'}>Tüm aylar</option></select>
        <div class="dv-sekme" role="tablist">
          ${[['tumu', 'Tümü', ayda.length], ['gelen', 'Ödemesi gelen', gelen.length], ['gelmeyen', 'Ödemesi gelmeyen', gelmeyen.length]].map(([k, ad, n]) => html`<button type="button" class="${a.sekme === k ? 'aktif' : ''}" data-sekme="${k}">${ad} <small>${n}</small></button>`)}
        </div>
        <input name="ara" type="search" class="dv-ara" placeholder="Kurum ya da fatura no ara…" value="${a.ara}" autocomplete="off">
      </div>
      <div class="dv-ozet">
        <div><span>${ayEtiket} · fatura toplamı</span><b>${para(top(ayda.filter((f) => f.durum !== 'tahsil_yok'), 'toplam'))}</b></div>
        <div class="vurgu"><span>Hesaba gelen</span><b>${para(top(gelen, 'gelen'))}</b></div>
        <div class="bekle"><span>Gelecek (${gelmeyen.length} fatura)</span><b>${para(top(gelmeyen, 'net'))}</b></div>
      </div>
      ${secl.length ? html`<div class="dv-secim"><span><b>${secl.length}</b> fatura · net <b>${para(secNet)}</b>${T > 0 ? html` · gelen ${para(T)} · fark <b class="${Math.abs(T - secNet) <= TOLERANS ? 'iyi' : 'kotu'}">${para(r2(T - secNet))}</b>` : ''}</span>
        <span class="bosluk"></span>
        <label class="dv-tarih">Geliş tarihi <input type="date" name="tarih" value="${a.tarih || bugun()}"></label>
        <button type="button" class="btn birincil kucuk" data-sec-esle>${T > 0 ? 'Gelen tutarla eşleştir' : '✓ Geldi'}</button>
        <button type="button" class="btn ikincil kucuk dv-yok" data-sec-yok>Tahsil edilmeyecek</button>
        <button type="button" class="btn ikincil kucuk" data-sec-bos>Seçimi kaldır</button></div>` : ''}
      ${liste.length ? html`<div class="dv-tablo-kap"><table class="tablo dv-liste"><thead><tr><th></th><th>Tarih</th><th>Kurum / fatura no</th><th class="sayi">Fatura</th><th class="sayi">Net (gelecek)</th><th>Durum</th><th></th></tr></thead>
        <tbody>${liste.map(satir)}</tbody></table></div>` : html`<div class="mini-bos">${bosMetin}</div>`}
      <label class="dv-kamu"><input type="checkbox" data-kamu ${a.kamu ? 'checked' : ''}> Bekleyenlerde yalnız kamu kurumlarını göster <span class="soluk">(damga vergisi yalnız kamuda düşülür; kurum unvandan tahmin edilir)</span></label>
    </div>`;
  }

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
      <h3 class="dv-baslik">Kurum faturaları ve tahsilat</h3>
      ${tahsilBolumu()}
      <p class="soluk dv-not">Kamu kurumları ödemeyi yaparken KDV hariç tutarın binde 9,48'i kadar damga vergisi (ve varsa KDV tevkifatı) keser. Oran ve tevkifat kurumun uygulamasına göre değişebilir; son seçimler hatırlanır.</p>
    </div>`);
    if (odak) { const i = el.querySelector(`[name=${odak}]`); i?.focus(); if (imlec != null) try { i.setSelectionRange(imlec, imlec); } catch { /* */ } }
  }
  el.addEventListener('input', (e) => {
    const n = e.target.name; if (!n) return; a[n] = e.target.value; sakla();
    if (n === 'binde' && faturalar) return yukle(); // net tutarlar yeniden hesaplansın
    ciz();
  });
  el.addEventListener('click', async (e) => {
    const y = e.target.closest('[data-yon]'); if (y) { a.yon = y.dataset.yon; sakla(); ciz(); el.querySelector('[name=tutar]')?.focus(); return; }
    const t = (s) => e.target.closest(s);
    if (t('[data-sekme]')) { a.sekme = t('[data-sekme]').dataset.sekme; sakla(); return ciz(); }
    if (t('[data-kamu]')) { a.kamu = t('[data-kamu]').checked; sakla(); return ciz(); }
    if (t('[data-sec]')) { const k = t('[data-sec]').dataset.sec; if (secili.has(k)) secili.delete(k); else secili.add(k); return ciz(); }
    if (t('[data-sec-bos]')) { secili.clear(); return ciz(); }
    const T = a.yon === 'gelen' ? sayiCoz(a.tutar) : 0;
    if (t('[data-esle]')) {
      const m = eslesmeler(T)[Number(t('[data-esle]').dataset.esle)]; if (!m) return;
      return durumYap(dagit(m.fs, m.netler, T), 'odendi', `${m.fs.length > 1 ? `${m.fs.length} fatura` : m.fs[0].unvan}: ${para(T)} ile eşleştirildi, tahsil edildi.`);
    }
    if (t('[data-tek]')) { const f = faturalar.find((x) => x.anahtar === t('[data-tek]').dataset.tek); return durumYap([{ anahtar: f.anahtar, tutar: f.net }], 'odendi', `${f.unvan}: tahsil edildi (${para(f.net)}).`); }
    if (t('[data-yok]')) { const f = faturalar.find((x) => x.anahtar === t('[data-yok]').dataset.yok); return durumYap([{ anahtar: f.anahtar }], 'tahsil_yok', `${f.unvan} ${f.belge_no || ''}: tahsil edilmeyecek olarak ayrıldı.`); }
    if (t('[data-geri]')) { const f = faturalar.find((x) => x.anahtar === t('[data-geri]').dataset.geri); return durumYap([{ anahtar: f.anahtar }], 'bekliyor', `${f.unvan} ${f.belge_no || ''}: yeniden bekleyenlere alındı.`); }
    if (t('[data-sec-esle]') || t('[data-sec-yok]')) {
      const fs = faturalar.filter((f) => secili.has(f.anahtar)); if (!fs.length) return;
      if (t('[data-sec-yok]')) return durumYap(fs.map((f) => ({ anahtar: f.anahtar })), 'tahsil_yok', `${fs.length} fatura tahsil edilmeyecek olarak ayrıldı.`);
      const kal = T > 0 ? dagit(fs, fs.map((f) => f.net), T) : fs.map((f) => ({ anahtar: f.anahtar, tutar: f.net }));
      return durumYap(kal, 'odendi', `${fs.length} fatura tahsil edildi${T > 0 ? ` (${para(T)})` : ''}.`);
    }
    const k = e.target.closest('[data-kopyala]'); if (k) { try { await navigator.clipboard.writeText(k.dataset.kopyala); k.textContent = 'Kopyalandı ✓'; } catch { /* */ } }
  });
  ciz(); el.querySelector('[name=tutar]')?.focus();
  yukle();
}
