// Not defteri: herkesin yazıp herkesin gördüğü ortak notlar (telefonda alt menüde "Not").
// Her not yazıldığı tarih/saat ve yazan kişiyle görünür; "yapıldı" işaretlenir ya da iş olarak eklenip o işe bağlanır.
import { api } from '../api.js';
import { html, $, bildir, pencere, onayla, saat, tarih, gunAdi, bugunStr, gorselKucult } from '../ui.js';

const EN_COK_FOTO = 10;
// Fotoğraf seçtirir (telefonda kamera ya da galeri sorulur); küçültülmüş dataURL listesi döner
function fotoSec(enCok = EN_COK_FOTO) {
  return new Promise((coz) => {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = 'image/*'; inp.multiple = true;
    inp.onchange = async () => {
      const dosyalar = [...inp.files].slice(0, enCok);
      if (inp.files.length > enCok) bildir(`En çok ${enCok} fotoğraf eklenebilir.`, 'uyari');
      const sonuc = [];
      for (const d of dosyalar) { try { sonuc.push(await gorselKucult(d)); } catch (e) { bildir(e.message, 'hata'); } }
      coz(sonuc);
    };
    inp.addEventListener('cancel', () => coz([]));
    inp.click();
  });
}

const BOLUMLER = [{ k: 'acik', ad: 'Açık' }, { k: 'yapildi', ad: 'Yapıldı' }, { k: 'hepsi', ad: 'Tümü' }];

function gunBasligi(t) {
  const d = new Date(t);
  const gun = bugunStr(d);
  const dun = new Date(); dun.setDate(dun.getDate() - 1);
  if (gun === bugunStr()) return 'Bugün';
  if (gun === bugunStr(dun)) return 'Dün';
  return `${tarih(t)} ${gunAdi(t)}`;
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
        <textarea name="metin" rows="2" placeholder="Not yazın ya da 📷 ile fotoğraf ekleyin…" aria-label="Yeni not"></textarea>
        <button type="button" class="btn ikincil not-foto-dugme" id="not-foto" title="Fotoğraf ekle" aria-label="Fotoğraf ekle">📷</button>
        <button type="submit" class="btn birincil">Ekle</button>
      </div>
      <div class="not-onizleme" id="not-onizleme" hidden></div>
    </form>
    <div class="not-bolumler" role="tablist">${BOLUMLER.map((b) => html`<button type="button" role="tab" data-bolum="${b.k}">${b.ad} <b data-sayi="${b.k}"></b></button>`)}</div>
    <div id="not-liste"><div class="yukleniyor"><span></span></div></div>
  </div>`);

  const form = $('#not-form', el);
  const alan = form.metin;
  // Eklenecek notun fotoğrafları (kaydetmeden önce önizleme)
  let yeniFotolar = [];
  const onizle = () => {
    const k = $('#not-onizleme', el);
    k.hidden = !yeniFotolar.length;
    k.innerHTML = String(html`${yeniFotolar.map((v, i) => html`<span class="not-foto"><img src="${v}" alt=""><button type="button" data-onizleme-sil="${i}" aria-label="Fotoğrafı çıkar">✕</button></span>`)}`);
    $('#not-foto', el).textContent = yeniFotolar.length ? `📷 ${yeniFotolar.length}` : '📷';
  };
  $('#not-foto', el).onclick = async () => {
    const yer = EN_COK_FOTO - yeniFotolar.length;
    if (yer <= 0) { bildir(`En çok ${EN_COK_FOTO} fotoğraf eklenebilir.`, 'uyari'); return; }
    yeniFotolar.push(...(await fotoSec(yer))); onizle();
  };
  $('#not-onizleme', el).onclick = (e) => {
    const b = e.target.closest('[data-onizleme-sil]'); if (!b) return;
    yeniFotolar.splice(Number(b.dataset.onizlemeSil), 1); onizle();
  };
  const boyutla = () => { alan.style.height = 'auto'; alan.style.height = `${Math.min(alan.scrollHeight + 2, 220)}px`; };
  alan.addEventListener('input', boyutla);
  alan.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); } });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const metin = alan.value.trim();
    if (!metin && !yeniFotolar.length) { alan.focus(); return; }
    const btn = $('button[type=submit]', form); btn.disabled = true;
    try {
      await api.post('/not-defteri', { metin, fotolar: yeniFotolar });
      alan.value = ''; boyutla(); yeniFotolar = []; onizle();
      bildir('Not eklendi.', 'basari', 2000);
      if (bolum === 'yapildi') bolum = 'acik';
      await ciz();
      ctx.sayacYenile?.();
    } catch (err) { bildir(err.message, 'hata'); }
    btn.disabled = false;
  };

  el.querySelector('.not-bolumler').onclick = (e) => {
    const b = e.target.closest('[data-bolum]'); if (!b) return;
    bolum = b.dataset.bolum; ciz();
  };

  let satirlar = [];
  async function ciz() {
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
    // Yazıldığı güne göre gruplar
    const gruplar = [];
    for (const n of satirlar) {
      const g = gunBasligi(bolum === 'yapildi' ? (n.yapildi_zamani || n.olusturma) : n.olusturma);
      if (!gruplar.length || gruplar[gruplar.length - 1].g !== g) gruplar.push({ g, l: [] });
      gruplar[gruplar.length - 1].l.push(n);
    }
    $('#not-liste', el).innerHTML = String(html`${gruplar.map((gr) => html`<section class="not-grup"><h4>${gr.g}</h4>
      ${gr.l.map((n) => html`<article class="not-kart kart ${n.yapildi ? 'yapildi' : ''}" data-not="${n.id}">
        <label class="not-tik" title="${n.yapildi ? 'Yapılmadı olarak işaretle' : 'Yapıldı olarak işaretle'}">
          <input type="checkbox" data-tik ${n.yapildi ? 'checked' : ''} aria-label="Yapıldı"></label>
        <div class="not-govde">
          ${n.metin ? html`<p class="not-metin">${n.metin}</p>` : ''}
          ${n.fotograflar.length ? html`<div class="not-fotolar">${n.fotograflar.map((f) => html`<span class="not-foto">
            <a href="/dosya/${f.dosya_yolu}" target="_blank" rel="noopener"><img src="/dosya/${f.dosya_yolu}" loading="lazy" alt="Not fotoğrafı"></a>
            ${yetkili(n) || Number(f.ekleyen_id) === benimId ? html`<button type="button" data-foto-sil="${f.id}" aria-label="Fotoğrafı sil">✕</button>` : ''}</span>`)}</div>` : ''}
          <div class="not-bilgi">
            <span title="Yazıldığı zaman">🕒 ${tarih(n.olusturma)} ${saat(n.olusturma)}</span>
            <span>✍ ${n.olusturan_ad || '—'}</span>
            ${n.guncelleme ? html`<span title="${tarih(n.guncelleme)} ${saat(n.guncelleme)}">(düzenlendi)</span>` : ''}
          </div>
          ${n.is_id ? html`<div class="not-is">🔗 İş olarak eklendi: ${ctx.yonetici ? html`<a href="#/is/${n.is_id}">${n.is_baslik || `İş #${n.is_id}`}</a>` : html`<b>${n.is_baslik || `İş #${n.is_id}`}</b>`}</div>` : ''}
          ${n.yapildi && !n.is_id ? html`<div class="not-yapan">✓ Yapıldı · ${tarih(n.yapildi_zamani)} ${saat(n.yapildi_zamani)}${n.yapan_ad ? ` · ${n.yapan_ad}` : ''}</div>` : ''}
          <div class="not-eylem">
            ${n.is_id ? '' : html`<button type="button" class="btn ikincil kucuk" data-is>＋ İş olarak ekle</button>`}
            ${n.fotograflar.length < EN_COK_FOTO ? html`<button type="button" class="btn ikincil kucuk" data-foto-ekle>📷 Fotoğraf</button>` : ''}
            ${yetkili(n) ? html`<button type="button" class="btn ikincil kucuk" data-duzenle>✎ Düzenle</button>
              <button type="button" class="btn ikincil kucuk not-sil" data-sil aria-label="Sil">🗑 Sil</button>` : ''}
          </div>
        </div>
      </article>`)}</section>`)}`);
  }

  $('#not-liste', el).addEventListener('click', async (e) => {
    const kart = e.target.closest('[data-not]'); if (!kart) return;
    const n = satirlar.find((x) => String(x.id) === kart.dataset.not); if (!n) return;
    try {
      if (e.target.closest('[data-tik]')) {
        await api.put(`/not-defteri/${n.id}`, { yapildi: e.target.checked });
        if (e.target.checked) bildir('Yapıldı olarak işaretlendi.', 'basari', 2000);
        await ciz(); ctx.sayacYenile?.();
      } else if (e.target.closest('[data-foto-ekle]')) {
        const fotolar = await fotoSec(EN_COK_FOTO - n.fotograflar.length);
        if (!fotolar.length) return;
        bildir(`${fotolar.length} fotoğraf yükleniyor…`);
        let ok = 0;
        for (const veri of fotolar) { try { await api.post(`/not-defteri/${n.id}/foto`, { veri }); ok++; } catch (err) { bildir(err.message, 'hata'); } }
        if (ok) bildir(`${ok} fotoğraf eklendi.`, 'basari', 2500);
        await ciz();
      } else if (e.target.closest('[data-foto-sil]')) {
        if (!(await onayla('Bu fotoğraf silinsin mi?', { baslik: 'Fotoğrafı sil', evet: 'Sil', tehlike: true }))) return;
        await api.del(`/not-defteri/foto/${e.target.closest('[data-foto-sil]').dataset.fotoSil}`);
        await ciz();
      } else if (e.target.closest('[data-duzenle]')) {
        const r = await pencere({
          baslik: 'Notu düzenle',
          icerik: html`<label class="alan"><span>Not</span><textarea name="metin" rows="5">${n.metin}</textarea></label>`,
          kaydet: (v) => { if (!String(v.metin || '').trim() && !n.fotograflar.length) throw new Error('Not boş olamaz.'); return api.put(`/not-defteri/${n.id}`, { metin: v.metin || '' }); },
        });
        if (r) await ciz();
      } else if (e.target.closest('[data-sil]')) {
        if (!(await onayla('Bu not silinsin mi?', { baslik: 'Notu sil', evet: 'Sil', tehlike: true }))) return;
        await api.del(`/not-defteri/${n.id}`);
        bildir('Not silindi.', 'basari', 2000);
        await ciz(); ctx.sayacYenile?.();
      } else if (e.target.closest('[data-is]')) {
        await isOlarakEkle(n);
      }
    } catch (err) { bildir(err.message, 'hata'); if (e.target.closest('[data-tik]')) ciz(); }
  });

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
