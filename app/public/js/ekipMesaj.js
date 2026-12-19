// Ekip mesaj kutusu: herkese giden kısa mesajlar, kimin okuduğu görünür.
// Kutu ekranda görünürken gelen mesajlar "okundu" sayılır; 30 sn'de bir yenilenir.
import { html, bildir, pencere, onayla } from './ui.js';
import { api } from './api.js';
import { sesliYaz } from './sesliYaz.js';

const basHarf = (ad) => String(ad || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((x) => x[0]).join('').toLocaleUpperCase('tr');
const RENK = ['#2563eb', '#059669', '#d97706', '#7c3aed', '#db2777', '#0891b2', '#65a30d', '#dc2626'];
const renk = (id) => RENK[Number(id) % RENK.length];
function zamanMetni(t) {
  const d = new Date(t); const fark = (Date.now() - d) / 1000;
  if (fark < 60) return 'şimdi';
  if (fark < 3600) return `${Math.floor(fark / 60)} dk`;
  const bugun = new Date().toDateString() === d.toDateString();
  const saat = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
  if (bugun) return saat;
  const dun = new Date(Date.now() - 86400000).toDateString() === d.toDateString();
  return dun ? `dün ${saat}` : `${d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })} ${saat}`;
}
const tamZaman = (t) => new Date(t).toLocaleString('tr-TR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// Okuma bilgisi satırı: "✓✓ Herkes okudu" / "✓✓ 2 okudu · 1 okumadı"
function okumaHtml(m) {
  const ok = m.okuyanlar.length; const yok = m.okumayanlar.length;
  if (!ok && !yok) return '';
  const metin = !yok ? 'Herkes okudu' : !ok ? `Henüz okunmadı (${yok})` : `${ok} okudu · ${yok} okumadı`;
  return html`<button type="button" class="em-okuma ${!yok ? 'tam' : ok ? 'yarim' : ''}" data-em-okuma="${m.id}" title="${m.okuyanlar.map((x) => x.ad).join(', ')}">
    <span aria-hidden="true">${ok ? '✓✓' : '✓'}</span> ${metin}${ok && yok <= 3 && ok <= 3 ? html` <small>· ${m.okuyanlar.map((x) => x.ad.split(' ')[0]).join(', ')}</small>` : ''}</button>`;
}

function mesajHtml(m, ctx) {
  const ben = String(m.gonderen_id) === String(ctx.kullanici.id);
  return html`<li class="em-mesaj ${ben ? 'ben' : ''} ${yeniMi(m) ? 'yeni' : ''}" data-em="${m.id}">
    <span class="em-avatar" style="background:${renk(m.gonderen_id)}" aria-hidden="true">${basHarf(m.gonderen)}</span>
    <div class="em-govde">
      <div class="em-ust"><b>${ben ? 'Siz' : m.gonderen}</b><small>${zamanMetni(m.olusturma)}</small>
        ${ben || ctx.yonetici ? html`<button type="button" class="em-sil" data-em-sil="${m.id}" aria-label="Mesajı sil" title="Sil">✕</button>` : ''}</div>
      <div class="em-metin">${m.metin}</div>
      ${okumaHtml(m)}
    </div></li>`;
}

// Kim okudu / okumadı penceresi
function okumaPenceresi(m) {
  return pencere({ baslik: 'Mesajı kimler okudu', kaydetMetin: '', iptalMetin: 'Kapat', sinif: 'alt-pencere',
    icerik: html`<div class="em-detay-metin">${m.metin}<small>${m.gonderen} · ${tamZaman(m.olusturma)}</small></div>
      <div class="em-detay-bas">✓✓ Okuyanlar (${m.okuyanlar.length})</div>
      ${m.okuyanlar.length ? html`<ul class="em-kisi">${m.okuyanlar.map((k) => html`<li><span class="em-avatar kucuk" style="background:${renk(k.id)}">${basHarf(k.ad)}</span><b>${k.ad}</b><small>${tamZaman(k.zaman)}</small></li>`)}</ul>` : html`<p class="soluk">Henüz kimse okumadı.</p>`}
      ${m.okumayanlar.length ? html`<div class="em-detay-bas yok">Okumayanlar (${m.okumayanlar.length})</div>
        <ul class="em-kisi">${m.okumayanlar.map((k) => html`<li class="okumadi"><span class="em-avatar kucuk" style="background:#94a3b8">${basHarf(k.ad)}</span><b>${k.ad}</b><small>okumadı</small></li>`)}</ul>` : ''}` });
}

// Okunmamış gelen mesajlar ilk görüldükten sonra 2 dk "yeni" vurgulu kalır (okundu kaydı hemen düşülse de)
const yeniGorulen = new Map();
const yeniMi = (m) => { if (!m.okudum && !yeniGorulen.has(m.id)) yeniGorulen.set(m.id, Date.now()); const t = yeniGorulen.get(m.id); return !!t && Date.now() - t < 120000; };

export function ekipMesajKutusu(kap, ctx, { sinir = 4 } = {}) {
  let satirlar = []; let okunmamis = 0; let gonderiliyor = false; let zamanlayici = null;
  const iz = () => document.body.contains(kap);
  async function okunduYap() {
    const son = satirlar.find((m) => !m.okudum); if (!son || document.hidden || !iz()) return;
    const maks = Math.max(...satirlar.map((m) => Number(m.id)));
    await api.post('/mesajlar/okundu', { son_id: maks }).catch(() => {});
    // Görünüşü hemen değiştirme: "yeni" vurgusu bir sonraki yenilemede kalkar
  }
  async function yukle() {
    if (!iz()) { clearInterval(zamanlayici); return; }
    const r = await api.get('/mesajlar', { limit: sinir }).catch(() => null);
    if (!r) return;
    satirlar = r.satirlar; satirlar.forEach(yeniMi); okunmamis = Math.max(r.okunmamis, satirlar.filter(yeniMi).length);
    ciz(); okunduYap();
  }
  function ciz() {
    const odak = document.activeElement?.closest?.('.em-form') && kap.contains(document.activeElement);
    const taslak = kap.querySelector('.em-form textarea')?.value || '';
    kap.innerHTML = String(html`<div class="kart em-kart">
      <div class="kart-ust"><h3>💬 Ekip mesajları</h3>${okunmamis ? html`<span class="sayi-rozet em-yeni-rozet">${okunmamis} yeni</span>` : ''}<span class="bosluk"></span>
        <button type="button" class="btn ikincil kucuk" data-em-tumu>Tümü</button></div>
      <div class="kart-govde sifir">
        ${satirlar.length ? html`<ul class="em-liste">${[...satirlar].reverse().map((m) => mesajHtml(m, ctx))}</ul>` : html`<div class="mini-bos">Henüz mesaj yok. Ekibe ilk mesajı yazın.</div>`}
        <div class="em-form"><textarea name="metin" rows="1" maxlength="2000" placeholder="Ekibe mesaj yaz…" aria-label="Ekibe mesaj"></textarea>
          <button type="button" class="em-gonder" data-em-gonder aria-label="Gönder" title="Gönder"><svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M3.4 20.4l17.4-7.5c.8-.4.8-1.5 0-1.8L3.4 3.6c-.7-.3-1.4.3-1.3 1l1.2 6.1c.1.4.4.7.8.8l8 1.5-8 1.5c-.4.1-.7.4-.8.8l-1.2 6.1c-.1.7.6 1.3 1.3 1z"/></svg></button></div>
      </div></div>`);
    const a = kap.querySelector('.em-form textarea'); a.value = taslak; sesliYaz(a);
    if (odak) { a.focus(); a.setSelectionRange(a.value.length, a.value.length); }
  }
  async function gonder() {
    const a = kap.querySelector('.em-form textarea'); const metin = a.value.trim();
    if (!metin || gonderiliyor) return;
    gonderiliyor = true;
    try { await api.post('/mesajlar', { metin }); a.value = ''; await yukle(); kap.querySelector('.em-form textarea')?.focus(); }
    catch (err) { bildir(err.message, 'hata'); } finally { gonderiliyor = false; }
  }
  kap.addEventListener('keydown', (e) => { if (e.target.closest('.em-form') && e.key === 'Enter' && !e.shiftKey && !matchMedia('(pointer: coarse)').matches) { e.preventDefault(); gonder(); } });
  kap.addEventListener('input', (e) => { const a = e.target.closest('.em-form textarea'); if (a) { a.style.height = 'auto'; a.style.height = Math.min(120, a.scrollHeight) + 'px'; } });
  kap.addEventListener('click', async (e) => {
    if (e.target.closest('[data-em-gonder]')) return gonder();
    const ok = e.target.closest('[data-em-okuma]');
    if (ok) { const m = satirlar.find((x) => String(x.id) === ok.dataset.emOkuma); if (m) okumaPenceresi(m); return; }
    const sl = e.target.closest('[data-em-sil]');
    if (sl) { if (!(await onayla('Bu mesaj herkesten silinsin mi?', { evet: 'Sil', tehlike: true }))) return; await api.del(`/mesajlar/${sl.dataset.emSil}`).catch((err) => bildir(err.message, 'hata')); return yukle(); }
    if (e.target.closest('[data-em-tumu]')) { await tumMesajlar(ctx); return yukle(); }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && iz()) yukle(); });
  zamanlayici = setInterval(() => { if (!document.hidden) yukle(); }, 30000);
  ciz(); yukle();
}

// Tüm mesajlar (son 100) — aynı kutu, daha uzun liste
async function tumMesajlar(ctx) {
  await pencere({ baslik: '💬 Ekip mesajları', icerik: html`<div class="em-tum"></div>`, kaydetMetin: '', iptalMetin: 'Kapat', genis: true, sinif: 'em-pencere',
    acildi: (d) => { ekipMesajKutusu(d.querySelector('.em-tum'), ctx, { sinir: 100 }); setTimeout(() => { const l = d.querySelector('.em-liste'); if (l) l.scrollTop = l.scrollHeight; }, 400); } });
}
