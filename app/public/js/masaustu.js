// Masaüstü (Windows) uygulaması: eşitleme durumu, Şimdi eşitle, Uygulamayı güncelle
import { html, pencere, bildir } from './ui.js';

export async function masaustuDurum() {
  try { const r = await fetch('/yerel/durum', { cache: 'no-store' }); if (!r.ok) return null; const j = await r.json(); return j.masaustu ? j : null; } catch { return null; }
}
const zaman = (z) => (z ? new Date(z).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—');

export async function masaustuPenceresi() {
  let d = await masaustuDurum();
  if (!d) return indirmePenceresi();
  const govde = () => html`<dl class="masaustu-dl">
      <dt>Bağlantı</dt><dd>${d.cevrimici ? html`<b class="basari-yazi">● Sunucuya bağlı</b> <small class="soluk">${d.sunucu}</small>` : html`<b class="hata-yazi">● Bağlantı yok — bilgisayardaki kopya kullanılıyor</b>`}</dd>
      <dt>Son eşitleme</dt><dd>${zaman(d.son_esitleme)}${d.esitleniyor ? ' · eşitleniyor…' : ''}</dd>
      <dt>Bilgisayardaki kopya</dt><dd>${d.kopya_hazir ? 'Hazır (tüm veriler ve dosyalar)' : 'Henüz yok — internet varken yönetici hesabıyla girin'}</dd>
      ${d.hata ? html`<dt>Son hata</dt><dd class="hata-yazi">${d.hata}</dd>` : ''}
      ${!d.oturum ? html`<dt>Not</dt><dd class="hata-yazi">Eşitleme için yönetici hesabıyla giriş yapın.</dd>` : ''}
      <dt>Uygulama sürümü</dt><dd>${d.surum}${d.uzak_surum && d.uzak_surum !== d.surum ? html` → <b>${d.uzak_surum} hazır</b>` : d.uzak_surum ? ' (güncel)' : ''}</dd>
    </dl>
    <div class="btn-grup"><button type="button" class="btn ikincil" data-me="esitle" ${d.cevrimici ? '' : 'disabled'}>⟳ Şimdi eşitle</button>
      <button type="button" class="btn birincil" data-me="guncelle" ${d.cevrimici ? '' : 'disabled'}>⬇ Uygulamayı güncelle</button></div>
    <p class="soluk" style="margin-bottom:0;font-size:.85rem">Güncelleme ana sunucudaki son sürümü indirir; uygulama kapanıp birkaç saniyede yeniden açılır.</p>`;
  await pencere({
    baslik: '🖥 Masaüstü uygulaması',
    kaydetMetin: 'Kapat',
    icerik: html`<div data-me-govde>${govde()}</div>`,
    acildi: (dlg) => dlg.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-me]'); if (!b) return;
      b.disabled = true;
      if (b.dataset.me === 'esitle') {
        b.textContent = '⟳ Eşitleniyor…';
        const r = await fetch('/yerel/esitle', { method: 'POST' }).then((x) => x.json()).catch(() => ({ hata: 'Yerel sunucuya ulaşılamadı' }));
        bildir(r.tamam ? 'Eşitlendi.' : `Eşitlenemedi: ${r.hata}`, r.tamam ? 'basari' : 'hata');
      } else {
        b.textContent = '⬇ İndiriliyor…';
        const r = await fetch('/yerel/guncelle', { method: 'POST' }).then((x) => x.json()).catch(() => ({ hata: 'Yerel sunucuya ulaşılamadı' }));
        if (r.tamam) {
          bildir('Güncelleme indirildi; uygulama yeniden açılıyor…', 'basari', 8000);
          // Başlatıcı yeni sürümü kurup yerel sunucuyu yeniden açar; açılınca sayfa yenilenir
          const t0 = Date.now();
          const bekle = async () => { try { const x = await fetch('/yerel/durum', { cache: 'no-store' }); if (x.ok && Date.now() - t0 > 3000) return location.reload(); } catch { /* */ } if (Date.now() - t0 < 120000) setTimeout(bekle, 1500); };
          setTimeout(bekle, 2000);
          return;
        }
        bildir(`Güncellenemedi: ${r.hata}`, 'hata');
      }
      d = (await masaustuDurum()) || d;
      dlg.querySelector('[data-me-govde]').innerHTML = String(govde());
    }),
    kaydet: async () => {},
  });
}

// Masaüstü uygulamasında sunucuda yeni sürüm varsa uyar (oturum başına bir kez; 15 dk'da bir bakılır)
let uyarildi = false;
export async function guncellemeUyarisi() {
  const d = await masaustuDurum();
  if (!d || uyarildi) return;
  if (d.uzak_surum && d.uzak_surum !== d.surum && d.cevrimici) {
    uyarildi = true;
    bildir(`Masaüstü uygulamasının yeni sürümü hazır (${d.uzak_surum}). Yeni özellikler bu bilgisayarda güncelleyince görünür.`, 'bilgi', 60000,
      { eylem: { metin: 'Şimdi güncelle', fn: () => masaustuPenceresi() } });
    return;
  }
  setTimeout(guncellemeUyarisi, 15 * 60000);
}

// Tarayıcıdan: masaüstü uygulamasını indirme
export const KURULUM_ADRESI = 'https://github.com/atarbil/servis-takip/releases/download/masaustu/ServisTakipKurulum.exe';
function indirmePenceresi() {
  return pencere({
    baslik: '🖥 Masaüstü uygulaması (Windows)',
    kaydetMetin: 'Kapat',
    icerik: html`<p style="margin-top:0">Servis Takip'i Windows bilgisayarınıza kurar. İnternet varken bu sunucuya bağlı çalışır ve <b>tüm verileri (fotoğraflar dahil) bilgisayarınıza da eşitler</b>. İnternet ya da sunucu giderse bilgisayardaki kopyayla devam eder: her şeyi görür, rapor ve ekstre alırsınız; iş, not, tahsilat gibi işlemler bekletilip bağlantı gelince gönderilir.</p>
      <ol class="masaustu-adim"><li><a class="btn birincil" href="${KURULUM_ADRESI}" target="_blank" rel="noopener">⬇ Kurulum dosyasını indir</a></li>
        <li>İndirilen <b>ServisTakipKurulum.exe</b>'yi çalıştırın. Windows "bilinmeyen yayımcı" derse <b>Ek bilgi → Yine de çalıştır</b>.</li>
        <li>İlk açılışta Node.js ve veritabanı indirilir (birkaç dakika, internet gerekir).</li>
        <li>Açılan pencerede <b>yönetici</b> hesabınızla giriş yapın; veriler eşitlenmeye başlar.</li></ol>
      <p class="soluk" style="margin-bottom:0;font-size:.85rem">Güncellemeler masaüstü uygulamasının içinden yapılır: Menü → Masaüstü uygulaması → Uygulamayı güncelle.</p>`,
    kaydet: async () => {},
  });
}
