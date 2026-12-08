// Telefon bildirimleri (Web Push): bu cihazı aç / kapat, deneme bildirimi
import { api } from './api.js';
import { html, pencere, bildir } from './ui.js';

const destek = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const kurulu = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const anahtarBayt = (s) => { const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };

async function kayit() {
  const k = await navigator.serviceWorker.getRegistration();
  return k || navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready);
}
export async function buCihazAcikMi() {
  if (!destek() || Notification.permission !== 'granted') return false;
  const k = await navigator.serviceWorker.getRegistration(); if (!k) return false;
  return !!(await k.pushManager.getSubscription());
}
async function ac() {
  const izin = await Notification.requestPermission();
  if (izin !== 'granted') throw new Error(izin === 'denied' ? 'Bildirim izni reddedilmiş. Telefonun ayarlarından bu uygulamaya bildirim izni verin.' : 'Bildirim izni verilmedi.');
  const k = await kayit();
  const { anahtar } = await api.get('/bildirim/anahtar');
  let ab = await k.pushManager.getSubscription();
  if (ab && ab.options?.applicationServerKey && btoa(String.fromCharCode(...new Uint8Array(ab.options.applicationServerKey))) !== btoa(String.fromCharCode(...anahtarBayt(anahtar)))) { await ab.unsubscribe(); ab = null; }
  if (!ab) ab = await k.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: anahtarBayt(anahtar) });
  await api.post('/bildirim/abone', { ...ab.toJSON(), cihaz: navigator.userAgent.slice(0, 120) });
}
async function kapat() {
  const k = await navigator.serviceWorker.getRegistration();
  const ab = await k?.pushManager.getSubscription();
  if (ab) { await api.post('/bildirim/abone-sil', { endpoint: ab.endpoint }).catch(() => {}); await ab.unsubscribe().catch(() => {}); }
}

export async function bildirimPenceresi() {
  if (ios() && !kurulu()) {
    return pencere({ baslik: '🔔 Bildirimler', kaydetMetin: 'Tamam', icerik: html`<div class="bildirim-ipucu">
      <p>iPhone'da bildirim almak için programın <b>ana ekrana eklenmiş</b> olması gerekir (iOS 16.4 ve üstü).</p>
      <ol><li>Safari'de alttaki <b>Paylaş</b> düğmesine (□↑) dokunun.</li><li><b>Ana Ekrana Ekle</b>'yi seçin.</li>
      <li>Ana ekrandaki <b>Servis Takip</b> simgesinden açıp giriş yapın.</li><li>Kişisel menüden yine <b>🔔 Bildirimler</b>'e dokunun.</li></ol></div>`, kaydet: async () => {} });
  }
  if (!destek()) return pencere({ baslik: '🔔 Bildirimler', kaydetMetin: 'Tamam', icerik: html`<p>Bu tarayıcı bildirim desteklemiyor. Telefonda Chrome (Android) ya da ana ekrana eklenmiş uygulama (iPhone) ile açın.</p>`, kaydet: async () => {} });
  const acik = await buCihazAcikMi();
  const saat = await api.get('/bildirim/saat').catch(() => null);
  return pencere({
    baslik: '🔔 Bildirimler',
    kaydetMetin: acik ? 'Bu cihazda kapat' : 'Bu cihazda aç',
    tehlike: acik,
    icerik: html`<div class="bildirim-ipucu">
      <p>Durum: ${acik ? html`<b class="basari-yazi">Bu cihazda açık</b>` : html`<b>Bu cihazda kapalı</b>`}</p>
      <p class="soluk">Açıkken şunlar telefonunuza gelir (program kapalı olsa bile):</p>
      <ul><li>Havuza yeni iş eklendiğinde (işi siz eklediyseniz gelmez)</li><li>Ekibinize iş atandığında</li><li>Acil işler 🔴 işaretiyle</li></ul>
      ${saat ? html`<div class="bd-saat"><b>🕗 Bildirim saatleri: ${saat.bas} – ${saat.bit}</b>
        <small class="soluk">Bu saatler dışında oluşan bildirimler herkese ertesi sabah ${saat.bas}'da gider.${saat.bekleyen ? ` Şu an ${saat.bekleyen} bildirim sabahı bekliyor.` : ''}</small>
        ${saat.duzenleyebilir ? html`<div class="bd-saat-form"><input type="time" id="bd-bas" value="${saat.bas}" aria-label="Başlangıç"> – <input type="time" id="bd-bit" value="${saat.bit}" aria-label="Bitiş">
          <button type="button" class="btn ikincil kucuk" data-bd-saat>Saatleri kaydet</button></div>` : ''}</div>` : ''}
      ${acik ? html`<button type="button" class="btn ikincil kucuk" data-bd-dene>Deneme bildirimi gönder</button>` : ''}</div>`,
    acildi: (d) => {
      d.querySelector('[data-bd-saat]')?.addEventListener('click', async () => {
        try { await api.put('/bildirim/saat', { bas: d.querySelector('#bd-bas').value, bit: d.querySelector('#bd-bit').value }); bildir('Bildirim saatleri kaydedildi.', 'basari'); } catch (e) { bildir(e.message, 'hata', 6000); }
      });
      d.querySelector('[data-bd-dene]')?.addEventListener('click', async () => {
        try { await api.post('/bildirim/dene'); bildir('Deneme bildirimi gönderildi.', 'basari'); } catch (e) { bildir(e.message, 'hata', 6000); }
      });
    },
    kaydet: async () => {
      if (acik) { await kapat(); bildir('Bu cihazda bildirimler kapatıldı.', 'bilgi'); } else { await ac(); bildir('Bildirimler açıldı. Havuza iş düşünce bu telefona gelecek.', 'basari', 5000); }
    },
  });
}
