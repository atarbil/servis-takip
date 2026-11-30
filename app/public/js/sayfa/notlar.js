// Not defteri: herkesin yazıp herkesin gördüğü ortak notlar (telefonda alt menüde "Not").
// Her not yazıldığı tarih/saat ve yazan kişiyle görünür; "yapıldı" işaretlenir ya da iş olarak eklenip o işe bağlanır.
import { api } from '../api.js';
import { html, $, bildir, pencere, onayla, saat, tarih, gunAdi, bugunStr } from '../ui.js';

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
      <textarea name="metin" rows="2" placeholder="Not yazın… (örn: Ahmet Bey'e toner fiyatı dönülecek)" aria-label="Yeni not"></textarea>
      <button type="submit" class="btn birincil">Ekle</button>
    </form>
    <div class="not-bolumler" role="tablist">${BOLUMLER.map((b) => html`<button type="button" role="tab" data-bolum="${b.k}">${b.ad} <b data-sayi="${b.k}"></b></button>`)}</div>
    <div id="not-liste"><div class="yukleniyor"><span></span></div></div>
  </div>`);

  const form = $('#not-form', el);
  const alan = form.metin;
  const boyutla = () => { alan.style.height = 'auto'; alan.style.height = `${Math.min(alan.scrollHeight + 2, 220)}px`; };
  alan.addEventListener('input', boyutla);
  alan.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); } });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const metin = alan.value.trim();
    if (!metin) { alan.focus(); return; }
    const btn = $('button[type=submit]', form); btn.disabled = true;
    try {
      await api.post('/not-defteri', { metin });
      alan.value = ''; boyutla();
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
          <p class="not-metin">${n.metin}</p>
          <div class="not-bilgi">
            <span title="Yazıldığı zaman">🕒 ${tarih(n.olusturma)} ${saat(n.olusturma)}</span>
            <span>✍ ${n.olusturan_ad || '—'}</span>
            ${n.guncelleme ? html`<span title="${tarih(n.guncelleme)} ${saat(n.guncelleme)}">(düzenlendi)</span>` : ''}
          </div>
          ${n.is_id ? html`<div class="not-is">🔗 İş olarak eklendi: ${ctx.yonetici ? html`<a href="#/is/${n.is_id}">${n.is_baslik || `İş #${n.is_id}`}</a>` : html`<b>${n.is_baslik || `İş #${n.is_id}`}</b>`}</div>` : ''}
          ${n.yapildi && !n.is_id ? html`<div class="not-yapan">✓ Yapıldı · ${tarih(n.yapildi_zamani)} ${saat(n.yapildi_zamani)}${n.yapan_ad ? ` · ${n.yapan_ad}` : ''}</div>` : ''}
          <div class="not-eylem">
            ${n.is_id ? '' : html`<button type="button" class="btn ikincil kucuk" data-is>＋ İş olarak ekle</button>`}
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
      } else if (e.target.closest('[data-duzenle]')) {
        const r = await pencere({
          baslik: 'Notu düzenle',
          icerik: html`<label class="alan"><span>Not</span><textarea name="metin" rows="5" required>${n.metin}</textarea></label>`,
          kaydet: (v) => { if (!String(v.metin || '').trim()) throw new Error('Not boş olamaz.'); return api.put(`/not-defteri/${n.id}`, { metin: v.metin }); },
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
