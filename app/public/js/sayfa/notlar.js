// Not defteri: herkesin yazıp herkesin gördüğü ortak notlar (telefonda alt menüde "Not").
// Her not yazıldığı tarih/saat ve yazan kişiyle görünür; "yapıldı" işaretlenir ya da iş olarak eklenip o işe bağlanır.
import { api } from '../api.js';
import { html, $, bildir, pencere, onayla, saat, tarih, gunAdi, bugunStr, gorselKucult, ham } from '../ui.js';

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
        <textarea name="metin" rows="2" placeholder="Not yazın ya da 📷 ile fotoğraf çekin…" aria-label="Yeni not"></textarea>
        <button type="button" class="btn ikincil not-foto-dugme" id="not-foto" title="Fotoğraf çek" aria-label="Fotoğraf çek">📷</button>
        <button type="submit" class="btn birincil">Ekle</button>
      </div>
      <div class="not-onizleme-kutu" id="not-onizleme-kutu" hidden>
        <div class="not-onizleme-baslik" id="not-onizleme-baslik"></div>
        <div class="not-onizleme" id="not-onizleme"></div>
      </div>
    </form>
    <div class="not-bolumler" role="tablist">${BOLUMLER.map((b) => html`<button type="button" role="tab" data-bolum="${b.k}">${b.ad} <b data-sayi="${b.k}"></b></button>`)}</div>
    <div id="not-liste"><div class="yukleniyor"><span></span></div></div>
  </div>`);

  const form = $('#not-form', el);
  const alan = form.metin;
  // Eklenecek notun fotoğrafları. durum: hazirlaniyor → hazir → yukleniyor → tamam | hata
  let yeniFotolar = [];
  let bekleyenNotId = null; // not kaydedildi ama bazı fotoğraflar yüklenemedi: "Tekrar dene" bu nota yükler
  const ekleBtn = $('button[type=submit]', form);
  const DURUM_ISARET = { hazirlaniyor: '<i class="not-donen"></i>', yukleniyor: '<i class="not-donen"></i>', tamam: '<b class="not-ok">✓</b>', hata: '<b class="not-hata">!</b>' };
  const onizle = (ilerleme = '') => {
    const kutu = $('#not-onizleme-kutu', el);
    kutu.hidden = !yeniFotolar.length;
    const hata = yeniFotolar.filter((f) => f.durum === 'hata').length;
    const hazirlaniyor = yeniFotolar.some((f) => f.durum === 'hazirlaniyor');
    $('#not-onizleme-baslik', el).innerHTML = String(hata
      ? html`<span class="not-hata-yazi">⚠ ${hata} fotoğraf yüklenemedi${bekleyenNotId ? ' (not kaydedildi)' : ''}. İnternet bağlantısını kontrol edip <b>Tekrar dene</b>'ye basın.</span>`
      : html`📷 <b>${yeniFotolar.length} fotoğraf</b> çekildi · ${hazirlaniyor ? 'hazırlanıyor…' : ilerleme || 'Ekle\'ye basınca notla birlikte kaydedilecek'}`);
    $('#not-onizleme', el).innerHTML = String(html`${yeniFotolar.map((f, i) => html`<span class="not-foto ${f.durum}">
      ${f.veri ? html`<img src="${f.veri}" alt="Çekilen fotoğraf ${i + 1}">` : ''}
      ${DURUM_ISARET[f.durum] ? html`<span class="not-foto-durum">${ham(DURUM_ISARET[f.durum])}</span>` : ''}
      ${['hazir', 'hata'].includes(f.durum) && !ekleBtn.disabled ? html`<button type="button" data-onizleme-sil="${i}" aria-label="Fotoğrafı çıkar">✕</button>` : ''}</span>`)}`);
    const d = $('#not-foto', el);
    d.classList.toggle('dolu', yeniFotolar.length > 0);
    d.innerHTML = yeniFotolar.length ? `📷<b class="not-rozet">${yeniFotolar.length}</b>` : '📷';
    if (!ekleBtn.disabled) ekleBtn.textContent = hata ? 'Tekrar dene' : 'Ekle';
  };
  $('#not-foto', el).onclick = async () => {
    if (yeniFotolar.length >= EN_COK_FOTO) { bildir(`Bir nota en çok ${EN_COK_FOTO} fotoğraf eklenebilir.`, 'uyari'); return; }
    const dosya = await fotoCek(); if (!dosya) return;
    const f = { durum: 'hazirlaniyor', veri: null };
    yeniFotolar.push(f); onizle();
    try { f.veri = await gorselKucult(dosya); f.durum = 'hazir'; } catch (err) { yeniFotolar.splice(yeniFotolar.indexOf(f), 1); bildir(err.message, 'hata'); }
    onizle();
  };
  $('#not-onizleme', el).onclick = (e) => {
    const b = e.target.closest('[data-onizleme-sil]'); if (!b) return;
    yeniFotolar.splice(Number(b.dataset.onizlemeSil), 1);
    if (!yeniFotolar.length && bekleyenNotId) { bekleyenNotId = null; alan.value = ''; }
    onizle();
  };
  const boyutla = () => { alan.style.height = 'auto'; alan.style.height = `${Math.min(alan.scrollHeight + 2, 220)}px`; };
  alan.addEventListener('input', boyutla);
  alan.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); form.requestSubmit(); } });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const metin = alan.value.trim();
    if (!metin && !yeniFotolar.length) { alan.focus(); return; }
    if (yeniFotolar.some((f) => f.durum === 'hazirlaniyor')) { bildir('Fotoğraf hazırlanıyor, bir saniye…', 'uyari', 2000); return; }
    const gidecek = yeniFotolar.filter((f) => f.durum !== 'tamam');
    const toplam = gidecek.length;
    let bitti = 0;
    const durumYaz = () => { ekleBtn.textContent = toplam ? `Kaydediliyor ${bitti}/${toplam}` : 'Kaydediliyor…'; onizle(toplam ? `yükleniyor ${bitti}/${toplam}` : ''); };
    ekleBtn.disabled = true; $('#not-foto', el).disabled = true; durumYaz();
    let notId = bekleyenNotId;
    try {
      // Not ilk fotoğrafla birlikte oluşturulur; kalanlar tek tek yüklenir (her birinin sonucu görünür)
      if (!notId) {
        const ilk = gidecek[0];
        if (ilk) { ilk.durum = 'yukleniyor'; durumYaz(); }
        try {
          notId = (await api.post('/not-defteri', { metin, fotolar: ilk ? [ilk.veri] : [] })).id;
        } catch (err) { if (ilk) ilk.durum = 'hata'; throw err; }
        if (ilk) { ilk.durum = 'tamam'; bitti++; durumYaz(); }
      }
      for (const f of gidecek) {
        if (f.durum === 'tamam') continue;
        f.durum = 'yukleniyor'; durumYaz();
        try { await api.post(`/not-defteri/${notId}/foto`, { veri: f.veri }); f.durum = 'tamam'; bitti++; } catch { f.durum = 'hata'; }
        durumYaz();
      }
      const hata = yeniFotolar.filter((f) => f.durum === 'hata').length;
      const yuklenen = yeniFotolar.filter((f) => f.durum === 'tamam').length;
      if (hata) {
        // Not kaydedildi, yüklenemeyenler kutuda kalır
        bekleyenNotId = notId;
        yeniFotolar = yeniFotolar.filter((f) => f.durum === 'hata');
        alan.value = ''; boyutla(); // yazı nota kaydedildi; kutuda yalnız yüklenemeyen fotoğraflar kalır
        bildir(`Not kaydedildi ama ${hata} fotoğraf yüklenemedi. "Tekrar dene"ye basın.`, 'hata', 6000);
      } else {
        const onceki = bekleyenNotId;
        bekleyenNotId = null; yeniFotolar = [];
        document.querySelectorAll('#bildirimler .bildirim.hata').forEach((b) => b.remove()); // eski "yüklenemedi" uyarısı kalkar
        alan.value = ''; boyutla();
        bildir(onceki ? `Kalan ${yuklenen} fotoğraf da yüklendi ✓` : (yuklenen ? `Not ${yuklenen} fotoğrafla eklendi ✓` : 'Not eklendi ✓'), 'basari', 3000);
      }
      if (bolum === 'yapildi') bolum = 'acik';
      await ciz(notId);
      ctx.sayacYenile?.();
    } catch (err) {
      bildir(`${err.message} Not kaydedilmedi, tekrar deneyin.`, 'hata', 6000);
    }
    ekleBtn.disabled = false; $('#not-foto', el).disabled = false; onizle();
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
    // Yazıldığı güne göre gruplar
    const gruplar = [];
    for (const n of satirlar) {
      const g = gunBasligi(bolum === 'yapildi' ? (n.yapildi_zamani || n.olusturma) : n.olusturma);
      if (!gruplar.length || gruplar[gruplar.length - 1].g !== g) gruplar.push({ g, l: [] });
      gruplar[gruplar.length - 1].l.push(n);
    }
    $('#not-liste', el).innerHTML = String(html`${gruplar.map((gr) => html`<section class="not-grup"><h4>${gr.g}</h4>
      ${gr.l.map((n) => html`<article class="not-kart kart ${n.yapildi ? 'yapildi' : ''} ${String(n.id) === String(vurgula) ? 'yeni' : ''}" data-not="${n.id}">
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
            ${n.fotograflar.length ? html`<span class="not-foto-sayi">📷 ${n.fotograflar.length}</span>` : ''}
            ${n.guncelleme ? html`<span title="${tarih(n.guncelleme)} ${saat(n.guncelleme)}">(düzenlendi)</span>` : ''}
          </div>
          ${n.is_id ? html`<div class="not-is">🔗 İş olarak eklendi: ${ctx.yonetici ? html`<a href="#/is/${n.is_id}">${n.is_baslik || `İş #${n.is_id}`}</a>` : html`<b>${n.is_baslik || `İş #${n.is_id}`}</b>`}</div>` : ''}
          ${n.yapildi && !n.is_id ? html`<div class="not-yapan">✓ Yapıldı · ${tarih(n.yapildi_zamani)} ${saat(n.yapildi_zamani)}${n.yapan_ad ? ` · ${n.yapan_ad}` : ''}</div>` : ''}
          <div class="not-eylem">
            ${n.is_id ? '' : html`<button type="button" class="btn ikincil kucuk" data-is>＋ İş olarak ekle</button>`}
            ${n.fotograflar.length < EN_COK_FOTO ? html`<button type="button" class="btn ikincil kucuk" data-foto-ekle>📷 Fotoğraf çek</button>` : ''}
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
        const dosya = await fotoCek(); if (!dosya) return;
        // Kartta yükleniyor kutucuğu, bitince ✓ ya da hata
        let izg = kart.querySelector('.not-fotolar');
        if (!izg) { izg = document.createElement('div'); izg.className = 'not-fotolar'; kart.querySelector('.not-bilgi').before(izg); }
        const yer = document.createElement('span'); yer.className = 'not-foto yukleniyor';
        yer.innerHTML = '<span class="not-foto-durum"><i class="not-donen"></i></span>';
        izg.append(yer);
        const btn = e.target.closest('[data-foto-ekle]'); btn.disabled = true; btn.textContent = 'Yükleniyor…';
        try {
          const veri = await gorselKucult(dosya);
          yer.insertAdjacentHTML('afterbegin', `<img src="${veri}" alt="">`);
          await api.post(`/not-defteri/${n.id}/foto`, { veri });
          yer.className = 'not-foto tamam'; yer.querySelector('.not-foto-durum').innerHTML = '<b class="not-ok">✓</b>';
          bildir('Fotoğraf nota eklendi ✓', 'basari', 2500);
          await new Promise((r) => setTimeout(r, 700));
          await ciz(n.id);
        } catch (err) {
          yer.className = 'not-foto hata'; yer.querySelector('.not-foto-durum').innerHTML = '<b class="not-hata">!</b>';
          btn.disabled = false; btn.textContent = '📷 Tekrar çek';
          bildir(`Fotoğraf yüklenemedi: ${err.message}`, 'hata', 6000);
        }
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
