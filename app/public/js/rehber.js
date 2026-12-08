// İş eklerken telefon rehberinden numara: telefonun kendi kişi seçicisi (Android Chrome; iPhone'da Safari
// "Contact Picker API" özellik bayrağı açıksa). Yoksa ad + numara penceresi (iPhone'da bayrağı açma tarifiyle).
import { api } from './api.js';
import { html, $, bildir, pencere } from './ui.js';

// 0532 111 22 33 biçimine çevirir (+90, 90, boşluk, tire, parantez temizlenir)
export function telefonDuzelt(s) {
  let r = String(s || '').replace(/\D/g, '');
  if (r.startsWith('0090')) r = r.slice(4); else if (r.startsWith('90') && r.length === 12) r = r.slice(2);
  if (r.length === 10) r = `0${r}`;
  if (r.length !== 11 || r[0] !== '0') return r.length >= 7 && r.length <= 13 ? r : '';
  return `${r.slice(0, 4)} ${r.slice(4, 7)} ${r.slice(7, 9)} ${r.slice(9)}`;
}

const ios = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export const rehberDugmeleri = () => html`<div class="btn-grup hi-rehber"><button type="button" class="btn ikincil kucuk mb-kal" data-rehber>📇 Rehberden</button></div>`;

// Rehber penceresi: Ad + Telefon alanları tarayıcının kişi otomatik doldurmasına açık (iPhone: klavyenin üstünde
// "Kişiyi Otomatik Doldur" → listeden kişi seçilir, ad ve numara kendiliğinden dolar). Elle yazmak / yapıştırmak da olur.
async function kisiPenceresi() {
  let pano = '';
  try { pano = telefonDuzelt(await navigator.clipboard.readText()) ? await navigator.clipboard.readText() : ''; } catch { /* izin yok */ }
  return pencere({
    baslik: '📇 Rehberden kişi',
    kaydetMetin: 'Ekle',
    icerik: html`${ios() ? html`<div class="rehber-kurulum">
        <b>📇 iPhone'da rehberi açmak için bir kerelik ayar</b>
        <ol><li><b>Ayarlar</b> → <b>Uygulamalar</b> → <b>Safari</b> → en altta <b>Gelişmiş</b></li>
          <li><b>Özellik Bayrakları</b> (Feature Flags) → <b>Contact Picker API</b>'yi açın</li>
          <li>Servis Takip'i tamamen kapatıp yeniden açın</li></ol>
        <small class="soluk">Bundan sonra "📇 Rehberden" doğrudan telefonun kişi listesini açar, kişiye dokununca ad ve numara gelir.
          iOS 17 ve öncesinde yol: Ayarlar → Safari → Gelişmiş → Deneysel Özellikler.</small></div>
        <p class="soluk rehber-ipucu">Şimdilik numarayı aşağıya yazabilir ya da yapıştırabilirsiniz.</p>`
      : html`<p class="soluk rehber-ipucu">Telefon kutusuna dokunun; klavyenin önerdiği kişiyi seçin ya da numarayı yazın.</p>`}
      <label class="alan"><span>Ad</span><input name="ad" autocomplete="name" placeholder="Kişinin adı"></label>
      <label class="alan"><span>Telefon *</span><input name="tel" type="tel" autocomplete="tel" inputmode="tel" placeholder="05xx xxx xx xx" value="${pano}"></label>`,
    acildi: (d) => { const t = $('[name=tel]', d); t.focus(); },
    kaydet: (v) => { if (!telefonDuzelt(v.tel)) throw new Error('Geçerli bir telefon numarası girin.'); return v; },
  });
}

export function rehberBagla(d, { teknisyen = false, cariVar = () => false, cariAyarla = () => {} } = {}) {
  const rehberBtn = $('[data-rehber]', d);
  if (!rehberBtn) return;
  const numaraEkle = async (ad, tel) => {
    const t = telefonDuzelt(tel);
    if (!t) { bildir('Geçerli bir telefon numarası bulunamadı.', 'hata'); return; }
    const ta = $('textarea[name=mesaj]', d);
    if (!ta.value.includes(t)) ta.value = `${ta.value.trim()}${ta.value.trim() ? ' ' : ''}${[String(ad || '').trim(), t].filter(Boolean).join(' ')}`;
    if (!cariVar()) {
      const l = await (teknisyen ? api.get('/cariler/ara', { q: t }) : api.get('/cariler', { q: t, limit: 3 })).catch(() => []);
      if (l.length === 1) { cariAyarla(l[0]); bildir(`Kayıtlı cari bulundu: ${l[0].unvan}`, 'basari'); ta.focus(); return; }
    }
    bildir(cariVar() ? 'Numara eklendi.' : 'Numara eklendi; kayıtlı cari bulunamadı — cari seçin ya da "Yeni cari" ile açın.', 'bilgi', 4500);
    ta.focus();
  };
  rehberBtn.onclick = async () => {
    // Android Chrome (ve iPhone'da Safari ayarlarından açıldıysa): telefonun kendi kişi seçicisi
    if (navigator.contacts?.select) {
      try {
        const [k] = await navigator.contacts.select(['name', 'tel'], { multiple: false });
        if (k) await numaraEkle(k.name?.[0] || '', (k.tel || [])[0] || '');
        return;
      } catch { /* desteklenmiyorsa pencereye düş */ }
    }
    const v = await kisiPenceresi();
    if (v) await numaraEkle(v.ad, v.tel);
  };
}
