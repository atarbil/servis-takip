// Yüz tanıma / parmak izi ile giriş (WebAuthn geçiş anahtarı): Face ID, Touch ID, Windows Hello, Android biyometri.
// Biyometri cihazdan çıkmaz; sunucu yalnız cihazın açık anahtarını tutar. Şifreyle giriş her zaman açık kalır.
import { api } from './api.js';
import { html, pencere, bildir, onayla, zaman } from './ui.js';

const b2a = (s) => { const b = atob(String(s).replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(String(s).length / 4) * 4, '=')); return Uint8Array.from(b, (c) => c.charCodeAt(0)).buffer; };
const a2b = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const BAYRAK = 'yuz-giris'; // bu cihazda kayıt var

export async function yuzDestek() {
  // IP adresli yerel adreste (masaüstü uygulaması 127.0.0.1) tarayıcı geçiş anahtarına izin vermez
  if (/^\d+\.\d+\.\d+\.\d+$|^\[/.test(location.hostname)) return false;
  try { return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); } catch { return false; }
}
export const yuzKayitli = () => { try { return localStorage.getItem(BAYRAK) === '1'; } catch { return false; } };
const cihazAdi = () => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) ? 'iPad' : /Android/.test(u) ? 'Android telefon' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows bilgisayar' : 'Bu cihaz'; };
const hataMetni = (err) => (err?.name === 'NotAllowedError' ? 'Yüz tanıma iptal edildi ya da zaman aşımı oldu.'
  : err?.name === 'InvalidStateError' ? 'Bu cihaz zaten kayıtlı.' : err?.name === 'SecurityError' ? 'Bu adreste yüz tanıma kullanılamıyor (güvenli bağlantı gerekli).' : err?.message || 'Olmadı.');

export async function yuzKaydet() {
  const o = await api.post('/webauthn/kayit-baslat', {});
  const c = await navigator.credentials.create({ publicKey: { ...o, challenge: b2a(o.challenge), user: { ...o.user, id: b2a(o.user.id) },
    excludeCredentials: (o.excludeCredentials || []).map((x) => ({ ...x, id: b2a(x.id) })) } });
  await api.post('/webauthn/kayit-bitir', { ad: cihazAdi(), yanit: { id: c.id, rawId: a2b(c.rawId), type: c.type,
    response: { clientDataJSON: a2b(c.response.clientDataJSON), attestationObject: a2b(c.response.attestationObject) } } });
  try { localStorage.setItem(BAYRAK, '1'); } catch { /* */ }
}

// mediation: 'conditional' → kullanıcı adı kutusunun otomatik doldurma önerisinden seçilince giriş
export async function yuzGirisYap({ sinyal, mediation } = {}) {
  const o = await api.post('/webauthn/giris-baslat', {});
  const c = await navigator.credentials.get({ publicKey: { challenge: b2a(o.challenge), rpId: o.rpId, userVerification: 'required', timeout: o.timeout },
    ...(mediation ? { mediation } : {}), ...(sinyal ? { signal: sinyal } : {}) });
  await api.post('/webauthn/giris-bitir', { yanit: { id: c.id, rawId: a2b(c.rawId), type: c.type, response: {
    clientDataJSON: a2b(c.response.clientDataJSON), authenticatorData: a2b(c.response.authenticatorData), signature: a2b(c.response.signature),
    userHandle: c.response.userHandle ? a2b(c.response.userHandle) : null } } });
  try { localStorage.setItem(BAYRAK, '1'); } catch { /* */ }
}
export { hataMetni as yuzHataMetni };

// Kişisel menü: kayıtlı cihazlar, bu cihazı ekle / kaldır
export async function yuzPenceresi() {
  const destek = await yuzDestek();
  const ciz = async (d) => {
    const l = await api.get('/webauthn/anahtarlar');
    d.querySelector('.yuz-icerik').innerHTML = String(html`
      <p class="soluk">Kayıtlı cihazlarda giriş ekranında <b>🙂 Yüz tanıma ile giriş</b>'e basınca telefonun Face ID / parmak izi ya da bilgisayarın
        Windows Hello'su sorulur, şifre yazmadan girilir. Yüz / parmak izi bilgisi cihazdan çıkmaz.</p>
      ${destek ? html`<button type="button" class="btn birincil" data-yuz-ekle>🙂 Bu cihazı ekle (${cihazAdi()})</button>`
    : html`<div class="uyari-kutu">${/^\d+\.\d+\.\d+\.\d+$/.test(location.hostname) ? 'Masaüstü uygulamasında kullanılamıyor; tarayıcıdan servis.atarbilisim.com adresinde açabilirsiniz (Windows Hello).' : 'Bu cihazda / tarayıcıda yüz tanıma ya da parmak izi bulunamadı.'}</div>`}
      <div class="yuz-liste">${l.length ? l.map((x) => html`<div class="yuz-satir"><span><b>${x.ad || 'Cihaz'}</b><small>${x.rp_id} · eklendi ${zaman(x.olusturma)}${x.son_kullanim ? ` · son giriş ${zaman(x.son_kullanim)}` : ''}</small></span>
        <button type="button" class="btn kucuk tehlike-cizgi" data-yuz-sil="${x.id}">Kaldır</button></div>`) : html`<p class="soluk">Henüz kayıtlı cihaz yok.</p>`}</div>`);
  };
  await pencere({ baslik: 'Yüz tanıma / parmak izi ile giriş', icerik: html`<div class="yuz-icerik"><p class="soluk">Yükleniyor…</p></div>`, kaydetMetin: '', iptalMetin: 'Kapat',
    acildi: (d) => {
      ciz(d);
      d.addEventListener('click', async (e) => {
        if (e.target.closest('[data-yuz-ekle]')) {
          try { await yuzKaydet(); bildir('Bu cihaz eklendi. Bir dahaki girişte yüz tanımayla girebilirsiniz.', 'basari', 6000); ciz(d); } catch (err) { bildir(hataMetni(err), 'hata', 6000); }
        }
        const s = e.target.closest('[data-yuz-sil]');
        if (s && await onayla('Bu cihazın yüz tanıma kaydı silinsin mi? (Şifreyle giriş etkilenmez.)')) {
          await api.del(`/webauthn/anahtarlar/${s.dataset.yuzSil}`); try { localStorage.removeItem(BAYRAK); } catch { /* */ } ciz(d);
        }
      });
    } });
}

// Şifreyle girdikten sonra bir kez teklif et
export async function yuzTeklif() {
  try {
    if (localStorage.getItem('yuz-teklif') !== '1') return;
    localStorage.removeItem('yuz-teklif');
    // Bu cihaz eklenene kadar şifreyle girişlerde en çok 3 kez sor
    const n = Number(localStorage.getItem('yuz-teklif-sayi')) || 0;
    if (yuzKayitli() || n >= 3 || !(await yuzDestek())) return;
    localStorage.setItem('yuz-teklif-sayi', String(n + 1));
  } catch { return; }
  bildir('Bir dahaki sefere şifre yazmadan, yüz tanıma / parmak iziyle girmek ister misiniz? (Sonra da Menü → Hesap → Yüz tanıma ile giriş)', 'bilgi', 20000, { eylem: { metin: '🙂 Aç', fn: async () => {
    try { await yuzKaydet(); bildir('Yüz tanımayla giriş açıldı.', 'basari'); } catch (err) { bildir(hataMetni(err), 'hata', 6000); }
  } } });
}
