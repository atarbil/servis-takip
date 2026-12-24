// Not defteri: herkesin yazıp herkesin gördüğü ortak notlar (telefonda alt menüde "Not").
// Her not yazıldığı tarih/saat ve yazan kişiyle görünür; "yapıldı" işaretlenir ya da iş olarak eklenip o işe bağlanır.
import { api } from '../api.js';
import { sesliYaz } from '../sesliYaz.js';
import { html, $, bildir, onayla, saat, tarih, bugunStr, gorselKucult } from '../ui.js';

const EN_COK_FOTO = 10;
// Anlık fotoğraf: galeri yok, doğrudan arka kamera açılır (bir çekim). Çekilen dosya ya da null döner.
function fotoCek() {
  return new Promise((coz) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.setAttribute('capture', 'environment');
    inp.onchange = () => coz(inp.files[0] || null);
    inp.addEventListener('cancel', () => coz(null));
    inp.click();
  });
}

const BOLUMLER = [{ k: 'acik', ad: 'Açık' }, { k: 'yapildi', ad: 'Yapıldı' }, { k: 'hepsi', ad: 'Tümü' }];

// Kart altındaki kısa tarih: bugün → saat, dün → "Dün 17:57", bu yıl → "22.12 12:19", eski → "22.12.2025"
function kisaZaman(t) {
  const d = new Date(t); const gun = bugunStr(d);
  const dun = new Date(); dun.setDate(dun.getDate() - 1);
  if (gun === bugunStr()) return saat(t);
  if (gun === bugunStr(dun)) return `Dün ${saat(t)}`;
  if (d.getFullYear() === new Date().getFullYear()) return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')} ${saat(t)}`;
  return tarih(t);
}

export default async function (el, _p, ctx) {
  ctx.baslik('Notlar');
  let bolum = ['acik', 'yapildi', 'hepsi'].includes(ctx.sorgu?.b) ? ctx.sorgu.b : 'acik';
  const benimId = Number(ctx.kullanici.id);
  const yetkili = (n) => Number(n.olusturan_id) === benimId || ctx.yonetici;

  el.innerHTML = String(html`<div class="not-sayfa">
    ${ctx.mobil ? '' : html`<div class="sayfa-ust"><h2>Notlar</h2><span class="alt">Herkesin yazıp gördüğü ortak not defteri</span></div>`}
    <form class="not-yaz kart" id="not-form">
      <div class="not-yaz-satir">
        <textarea name="metin" rows="2" placeholder="Not yazın…" aria-label="Yeni not"></textarea>
        <button type="submit" class="btn birincil">Ekle</button>
      </div>
    </form>
    <div class="not-bolumler" role="tablist">${BOLUMLER.map((b) => html`<button type="button" role="tab" data-bolum="${b.k}">${b.ad} <b data-sayi="${b.k}"></b></button>`)}</div>
    <div id="not-liste"><div class="yukleniyor"><span></span></div></div>
  </div>`);

  const form = $('#not-form', el);
  const alan = form.metin;
  const ses = sesliYaz(alan);
  // Yeni not yalnız yazıyla eklenir; fotoğraf notun altındaki "📷 Fotoğraf çek" ile eklenir (45. derleme)
  const ekleBtn = $('button[type=submit]', form);
  const boyutla = () => { alan.style.height = 'auto'; alan.style.height = `${Math.min(alan.scrollHeight + 2, 220)}px`; };
  alan.addEventListener('input', boyutla);
  alan.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); } });
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (ekleBtn.disabled) return;
    const metin = alan.value.trim();
    if (!metin) { alan.focus(); return; }
    ses?.durdur({ yazma: false });
    ekleBtn.disabled = true; ekleBtn.textContent = 'Kaydediliyor…';
    try {
      const { id, _kuyrukta } = await api.post('/not-defteri', { metin, fotolar: [] });
      alan.value = ''; boyutla();
      if (!_kuyrukta) bildir('Not eklendi ✓ Fotoğraf için notun altındaki 📷 Fotoğraf çek\'e basın.', 'basari', 3500);
      if (bolum === 'yapildi') bolum = 'acik';
      await ciz(id);
      ctx.sayacYenile?.();
    } catch (err) {
      bildir(`${err.message} Not kaydedilmedi, tekrar deneyin.`, 'hata', 6000);
    } finally {
      ekleBtn.disabled = false; ekleBtn.textContent = 'Ekle';
    }
  };

  el.querySelector('.not-bolumler').onclick = (e) => {
    const b = e.target.closest('[data-bolum]'); if (!b) return;
    bolum = b.dataset.bolum; ciz();
  };

  let satirlar = [];
  async function ciz(vurgula = null) {
    el.querySelectorAll('[data-bolum]').forEach((b) => { const s = b.dataset.bolum === bolum; b.classList.toggle('aktif', s); b.setAttribute('aria-selected', s); });
    let v;
    try { v = await api.get(`/not-defteri?durum=${bolum}`); } catch (err) {
      $('#not-liste', el).innerHTML = String(html`<div class="bos-durum hata"><b>Notlar yüklenemedi</b><p>${err.message}</p></div>`); return;
    }
    satirlar = v.satirlar;
    $('[data-sayi="acik"]', el).textContent = v.sayi.acik || '';
    $('[data-sayi="yapildi"]', el).textContent = v.sayi.yapildi || '';
    if (!satirlar.length) {
      $('#not-liste', el).innerHTML = String(html`<div class="bos-durum"><b>${bolum === 'yapildi' ? 'Yapılmış not yok' : 'Açık not yok'}</b>
        <p>${bolum === 'yapildi' ? 'İşaretlenen notlar burada görünür.' : 'Gün içinde aklınıza gelenleri yukarıya yazın.'}</p></div>`);
      return;
    }
    // Gün gün ayırmadan, tarih sırasıyla yan yana (en yeni başta); tarih kartın altında
    $('#not-liste', el).innerHTML = String(html`<div class="not-izgara">
      ${satirlar.map((n) => html`<article class="not-kart kart ${n.yapildi ? 'yapildi' : ''} ${String(n.id) === String(vurgula) ? 'yeni' : ''}" data-not="${n.id}" tabindex="0" aria-label="Notu aç">
        <label class="not-tik" title="${n.yapildi ? 'Yapılmadı olarak işaretle' : 'Yapıldı olarak işaretle'}">
          <input type="checkbox" data-tik ${n.yapildi ? 'checked' : ''} aria-label="Yapıldı"></label>
        ${n.metin ? html`<p class="not-metin">${n.metin}</p>` : html`<p class="not-metin soluk">(yalnız fotoğraf)</p>`}
        ${n.fotograflar.length ? html`<div class="not-kapak"><img src="/dosya/${n.fotograflar[0].dosya_yolu}" loading="lazy" alt="">${n.fotograflar.length > 1 ? html`<b>+${n.fotograflar.length - 1}</b>` : ''}</div>` : ''}
        <div class="not-bilgi"><span title="${tarih(n.olusturma)} ${saat(n.olusturma)}">${kisaZaman(bolum === 'yapildi' ? (n.yapildi_zamani || n.olusturma) : n.olusturma)}</span><span class="not-yazan">${(n.olusturan_ad || '—').split(' ')[0]}</span>
          ${n.fotograflar.length ? html`<span class="not-foto-sayi">📷 ${n.fotograflar.length}</span>` : ''}${n.is_id ? html`<span class="not-is-rozet">🔗 İş</span>` : ''}</div>
      </article>`)}</div>`);
    if (balonId) { const k = el.querySelector(`[data-not="${balonId}"]`); if (k) balonAc(k, true); else balonKapat(); }
  }

  const notBul = (id) => satirlar.find((x) => String(x.id) === String(id));
  const fotolarHtml = (n, silinebilir) => html`<div class="not-fotolar">${n.fotograflar.map((f) => html`<span class="not-foto">
    <a href="/dosya/${f.dosya_yolu}" target="_blank" rel="noopener"><img src="/dosya/${f.dosya_yolu}" loading="lazy" alt="Not fotoğrafı"></a>
    ${silinebilir && (yetkili(n) || Number(f.ekleyen_id) === benimId) ? html`<button type="button" data-foto-sil="${f.id}" aria-label="Fotoğrafı sil">✕</button>` : ''}</span>`)}</div>`;
  const ayrintiHtml = (n) => html`<div class="not-ayrinti">
    <span>🕒 ${tarih(n.olusturma)} ${saat(n.olusturma)}</span><span>✍ ${n.olusturan_ad || '—'}</span>
    ${n.guncelleme ? html`<span>✎ düzenlendi ${tarih(n.guncelleme)} ${saat(n.guncelleme)}</span>` : ''}
    ${n.is_id ? html`<span class="not-is">🔗 İş: ${ctx.yonetici ? html`<a href="#/is/${n.is_id}">${n.is_baslik || `İş #${n.is_id}`}</a>` : html`<b>${n.is_baslik || `İş #${n.is_id}`}</b>`}</span>` : ''}
    ${n.yapildi && !n.is_id ? html`<span class="not-yapan">✓ Yapıldı · ${tarih(n.yapildi_zamani)} ${saat(n.yapildi_zamani)}${n.yapan_ad ? ` · ${n.yapan_ad}` : ''}</span>` : ''}</div>`;

  // ---------- Üzerine gelince ayrıntı (fare ile) ----------
  const fareVar = matchMedia('(hover: hover) and (pointer: fine)').matches;
  let detay = null; let detayZaman = null;
  function detayGizle() { clearTimeout(detayZaman); detay?.remove(); detay = null; }
  function detayGoster(kart) {
    const n = notBul(kart.dataset.not); if (!n || balonId) return;
    detayGizle();
    detay = document.createElement('div'); detay.className = 'not-detay'; detay.setAttribute('role', 'tooltip');
    detay.innerHTML = String(html`${n.metin ? html`<p class="not-detay-metin">${n.metin}</p>` : ''}${n.fotograflar.length ? fotolarHtml(n, false) : ''}${ayrintiHtml(n)}
      <small class="not-detay-ipucu">Düzenlemek için tıklayın</small>`);
    document.body.append(detay);
    const r = kart.getBoundingClientRect(); const w = detay.offsetWidth; const h = detay.offsetHeight;
    let x = r.right + 10; if (x + w > innerWidth - 8) x = r.left - w - 10; if (x < 8) x = Math.max(8, Math.min(r.left, innerWidth - w - 8));
    let y = r.top; if (y + h > innerHeight - 8) y = Math.max(8, innerHeight - h - 8);
    detay.style.left = `${x + scrollX}px`; detay.style.top = `${y + scrollY}px`;
  }
  if (fareVar) {
    $('#not-liste', el).addEventListener('mouseover', (e) => {
      const k = e.target.closest('.not-kart'); if (!k || k.contains(e.relatedTarget)) return;
      clearTimeout(detayZaman); detayZaman = setTimeout(() => detayGoster(k), 350);
    });
    $('#not-liste', el).addEventListener('mouseout', (e) => { const k = e.target.closest('.not-kart'); if (k && !k.contains(e.relatedTarget)) detayGizle(); });
  }

  // ---------- Tıklayınca düzenleme balonu ----------
  let balon = null; let balonId = null; let perde = null;
  const balonAlttan = () => ctx.mobil || innerWidth <= 760;
  function balonKapat({ kaydetme = false } = {}) {
    if (!balon) return;
    const n = notBul(balonId); const a = balon.querySelector('textarea');
    const id = balonId; const metin = a?.value ?? '';
    balon.remove(); perde?.remove(); balon = null; perde = null; balonId = null;
    el.querySelectorAll('.not-kart.secili').forEach((k) => k.classList.remove('secili'));
    // Dışarı tıklayınca değişiklik kaybolmasın: kaydet
    if (!kaydetme && n && yetkili(n) && metin.trim() !== (n.metin || '').trim() && (metin.trim() || n.fotograflar.length)) {
      api.put(`/not-defteri/${id}`, { metin }).then(() => { bildir('Not kaydedildi.', 'basari', 1800); ciz(); }).catch((err) => bildir(err.message, 'hata'));
    }
  }
  function balonKonumla(kart) {
    if (!balon) return;
    if (balonAlttan()) { balon.classList.add('alttan'); return; }
    const r = kart.getBoundingClientRect(); const w = balon.offsetWidth; const h = balon.offsetHeight;
    let x = Math.min(Math.max(8, r.left + r.width / 2 - w / 2), innerWidth - w - 8);
    let alta = r.bottom + h + 14 < innerHeight || r.top - h - 14 < 0;
    const y = alta ? r.bottom + 12 : r.top - h - 12;
    balon.classList.toggle('ustte', !alta);
    balon.style.left = `${x + scrollX}px`; balon.style.top = `${y + scrollY}px`;
    balon.style.setProperty('--ok', `${Math.min(Math.max(18, r.left + r.width / 2 - x), w - 18)}px`);
  }
  function balonAc(kart, yenile = false) {
    const n = notBul(kart.dataset.not); if (!n) return;
    detayGizle();
    const taslak = yenile && balon?.querySelector('textarea') ? balon.querySelector('textarea').value : null;
    if (balon && !yenile) balonKapat();
    balon?.remove(); perde?.remove();
    balonId = n.id;
    el.querySelectorAll('.not-kart.secili').forEach((k) => k.classList.remove('secili')); kart.classList.add('secili');
    if (balonAlttan()) { perde = document.createElement('div'); perde.className = 'not-perde'; perde.onclick = () => balonKapat(); document.body.append(perde); }
    balon = document.createElement('div'); balon.className = 'not-balon'; balon.setAttribute('role', 'dialog'); balon.setAttribute('aria-label', 'Notu düzenle'); balon.dataset.balon = n.id;
    const duz = yetkili(n);
    balon.innerHTML = String(html`<div class="not-balon-ust"><b>${duz ? 'Notu düzenle' : 'Not'}</b>
        <label class="not-balon-tik"><input type="checkbox" data-b-tik ${n.yapildi ? 'checked' : ''}> Yapıldı</label>
        <button type="button" class="not-balon-kapat" data-b-kapat aria-label="Kapat">✕</button></div>
      <textarea data-b-metin rows="4" ${duz ? '' : 'readonly'} aria-label="Not metni" placeholder="Not…">${n.metin || ''}</textarea>
      ${n.fotograflar.length ? fotolarHtml(n, true) : ''}
      ${ayrintiHtml(n)}
      <div class="not-balon-eylem">
        ${n.fotograflar.length < EN_COK_FOTO ? html`<button type="button" class="btn ikincil kucuk" data-b-foto>📷 Fotoğraf</button>` : ''}
        ${n.is_id ? '' : html`<button type="button" class="btn ikincil kucuk" data-b-is>＋ İş olarak ekle</button>`}
        ${duz ? html`<button type="button" class="btn ikincil kucuk not-sil" data-b-sil>🗑 Sil</button><span class="bosluk"></span>
          <button type="button" class="btn birincil kucuk" data-b-kaydet>Kaydet</button>` : ''}
      </div>`);
    document.body.append(balon);
    const a = balon.querySelector('textarea');
    if (taslak != null) a.value = taslak;
    const boyut = () => { a.style.height = 'auto'; a.style.height = `${Math.min(a.scrollHeight + 4, innerHeight * 0.5)}px`; };
    a.addEventListener('input', boyut);
    if (duz) { sesliYaz(a); a.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); kaydetBalon(); } }); }
    boyut(); balonKonumla(kart);
    if (!yenile && duz && !balonAlttan()) { a.focus(); a.setSelectionRange(a.value.length, a.value.length); }
    balon.addEventListener('click', balonTik);
  }
  async function kaydetBalon() {
    const n = notBul(balonId); const metin = balon.querySelector('textarea').value;
    if (!metin.trim() && !n.fotograflar.length) { bildir('Not boş olamaz.', 'hata'); return; }
    try { await api.put(`/not-defteri/${n.id}`, { metin }); balonKapat({ kaydetme: true }); bildir('Not kaydedildi.', 'basari', 1800); await ciz(); }
    catch (err) { bildir(err.message, 'hata'); }
  }
  async function balonTik(e) {
    const n = notBul(balonId); if (!n) return;
    try {
      if (e.target.closest('[data-b-kapat]')) return balonKapat();
      if (e.target.closest('[data-b-kaydet]')) return kaydetBalon();
      if (e.target.closest('[data-b-tik]')) {
        const ok = e.target.closest('[data-b-tik]').checked;
        await api.put(`/not-defteri/${n.id}`, { yapildi: ok });
        if (ok) bildir('Yapıldı olarak işaretlendi.', 'basari', 2000);
        balonKapat(); await ciz(); ctx.sayacYenile?.(); return;
      }
      if (e.target.closest('[data-b-sil]')) {
        if (!(await onayla('Bu not silinsin mi?', { baslik: 'Notu sil', evet: 'Sil', tehlike: true }))) return;
        await api.del(`/not-defteri/${n.id}`); balonKapat({ kaydetme: true });
        bildir('Not silindi.', 'basari', 2000); await ciz(); ctx.sayacYenile?.(); return;
      }
      if (e.target.closest('[data-b-is]')) { balonKapat(); return isOlarakEkle(n); }
      if (e.target.closest('[data-foto-sil]')) {
        if (!(await onayla('Bu fotoğraf silinsin mi?', { baslik: 'Fotoğrafı sil', evet: 'Sil', tehlike: true }))) return;
        await api.del(`/not-defteri/foto/${e.target.closest('[data-foto-sil]').dataset.fotoSil}`);
        return ciz();
      }
      if (e.target.closest('[data-b-foto]')) {
        const btn = e.target.closest('[data-b-foto]');
        const dosya = await fotoCek(); if (!dosya) return;
        btn.disabled = true; btn.textContent = 'Yükleniyor…';
        try {
          const veri = await gorselKucult(dosya);
          await api.post(`/not-defteri/${n.id}/foto`, { veri });
          bildir('Fotoğraf nota eklendi ✓', 'basari', 2500);
          await ciz(n.id);
        } catch (err) { btn.disabled = false; btn.textContent = '📷 Tekrar çek'; bildir(`Fotoğraf yüklenemedi: ${err.message}`, 'hata', 6000); }
      }
    } catch (err) { bildir(err.message, 'hata'); }
  }
  // Dışarı tıklayınca / Esc ile kapanır
  const disariTik = (e) => {
    if (!balon || balon.contains(e.target) || e.target.closest('.not-kart') || e.target.closest('dialog') || e.target.closest('#bildirimler')) return;
    if (!document.body.contains(el)) { balonKapat(); document.removeEventListener('pointerdown', disariTik, true); return; }
    balonKapat();
  };
  document.addEventListener('pointerdown', disariTik, true);
  const tusDinle = (e) => { if (e.key === 'Escape' && balon) { balonKapat({ kaydetme: true }); } };
  document.addEventListener('keydown', tusDinle);
  addEventListener('hashchange', () => { balonKapat(); detayGizle(); document.removeEventListener('keydown', tusDinle); }, { once: true });
  addEventListener('resize', () => { if (balon) { const k = el.querySelector(`[data-not="${balonId}"]`); if (k) balonKonumla(k); } });

  $('#not-liste', el).addEventListener('click', async (e) => {
    const kart = e.target.closest('[data-not]'); if (!kart) return;
    const n = notBul(kart.dataset.not); if (!n) return;
    if (e.target.closest('.not-tik')) {
      if (!e.target.closest('[data-tik]')) return;
      try {
        await api.put(`/not-defteri/${n.id}`, { yapildi: e.target.checked });
        if (e.target.checked) bildir('Yapıldı olarak işaretlendi.', 'basari', 2000);
        await ciz(); ctx.sayacYenile?.();
      } catch (err) { bildir(err.message, 'hata'); ciz(); }
      return;
    }
    if (String(balonId) === String(n.id)) return balonKapat();
    balonAc(kart);
  });
  $('#not-liste', el).addEventListener('keydown', (e) => { const k = e.target.closest('.not-kart'); if (k && e.key === 'Enter' && e.target === k) { e.preventDefault(); balonAc(k); } });

  // Not metniyle "İş ekle" penceresi açılır; kaydedilince not o işe bağlanır ve yapıldı sayılır
  async function isOlarakEkle(n) {
    const bagla = async (r) => {
      const isId = r?.id || r?.is_id;
      if (!isId) return;
      await api.put(`/not-defteri/${n.id}`, { is_id: isId });
      ctx.sayacYenile?.();
      if (/^#\/notlar/.test(location.hash)) await ciz();
    };
    if (ctx.yonetici) {
      const { hizliIs } = await import('./havuz.js');
      hizliIs(ctx, { mesaj: n.metin, eklendi: bagla });
    } else {
      const { teknisyenIsEkle } = await import('./islerim.js');
      const r = await teknisyenIsEkle(ctx, { mesaj: n.metin });
      if (r) await bagla(r);
    }
  }

  await ciz();
  if (!ctx.mobil) alan.focus();
}
