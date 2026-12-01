// İş eklerken telefon rehberinden numara: Android Chrome'da kişi seçici, iPhone'da kopyalanan numarayı yapıştırma
import { api } from './api.js';
import { html, $, bildir, sor } from './ui.js';

// 0532 111 22 33 biçimine çevirir (+90, 90, boşluk, tire, parantez temizlenir)
export function telefonDuzelt(s) {
  let r = String(s || '').replace(/\D/g, '');
  if (r.startsWith('0090')) r = r.slice(4); else if (r.startsWith('90') && r.length === 12) r = r.slice(2);
  if (r.length === 10) r = `0${r}`;
  if (r.length !== 11 || r[0] !== '0') return r.length >= 7 && r.length <= 13 ? r : '';
  return `${r.slice(0, 4)} ${r.slice(4, 7)} ${r.slice(7, 9)} ${r.slice(9)}`;
}

export const rehberDugmeleri = () => html`<div class="btn-grup hi-rehber"><button type="button" class="btn ikincil kucuk mb-kal" data-rehber hidden>📇 Rehberden</button><button type="button" class="btn ikincil kucuk mb-kal" data-yapistir>📋 Numara yapıştır</button></div>`;

export function rehberBagla(d, { teknisyen = false, cariVar = () => false, cariAyarla = () => {} } = {}) {
  const rehberBtn = $('[data-rehber]', d);
  if (!rehberBtn) return;
  if (navigator.contacts?.select) rehberBtn.hidden = false;
  const numaraEkle = async (ad, tel) => {
    const t = telefonDuzelt(tel);
    if (!t) { bildir('Geçerli bir telefon numarası bulunamadı.', 'hata'); return; }
    const ta = $('textarea[name=mesaj]', d);
    if (!ta.value.includes(t)) ta.value = `${ta.value.trim()}${ta.value.trim() ? ' ' : ''}${[ad, t].filter(Boolean).join(' ')}`;
    if (!cariVar()) {
      const l = await (teknisyen ? api.get('/cariler/ara', { q: t }) : api.get('/cariler', { q: t, limit: 3 })).catch(() => []);
      if (l.length === 1) { cariAyarla(l[0]); bildir(`Kayıtlı cari bulundu: ${l[0].unvan}`, 'basari'); ta.focus(); return; }
    }
    bildir(cariVar() ? 'Numara eklendi.' : 'Numara eklendi; kayıtlı cari bulunamadı — cari seçin ya da "Yeni cari" ile açın.', 'bilgi', 4500);
    ta.focus();
  };
  rehberBtn.onclick = async () => {
    try {
      const [k] = await navigator.contacts.select(['name', 'tel'], { multiple: false });
      if (k) await numaraEkle(k.name?.[0] || '', (k.tel || [])[0] || '');
    } catch (e) { bildir(`Rehber açılamadı: ${e.message}`, 'hata'); }
  };
  $('[data-yapistir]', d).onclick = async () => {
    let m = '';
    try { m = await navigator.clipboard.readText(); } catch { /* izin yok */ }
    if (!telefonDuzelt(m)) {
      m = await sor('Numara yapıştır', 'Telefon (iPhone: Kişiler → numaraya basılı tut → Kopyala, sonra buraya yapıştır)', { zorunlu: true });
      if (!m) return;
    }
    await numaraEkle('', m);
  };
}
