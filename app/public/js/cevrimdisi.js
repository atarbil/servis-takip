// Çevrimdışı çalışma: üstte sarı şerit (bağlantı yok / bekleyen işlemler), bekleyenler listesi, bağlantı gelince gönderme
import { api, baglanti, kuyruk, kuyruguGonder, kuyrukSil, kuyrukYenidenDene } from './api.js';
import { html, bildir, pencere, para, onayla } from './ui.js';

const saat = (z) => new Date(z).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
const kisa = (s, n = 70) => { const t = String(s || '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

// Kuyruktaki işlemin insan diliyle adı
export function islemAdi(k) {
  const g = k.govde || {}; let m;
  if (/^\/isler\/(hizli|teknisyen)$/.test(k.yol)) return `İş ekle: ${kisa(g.mesaj)}`;
  if (k.yol === '/not-defteri') return `Not: ${kisa(g.metin)}`;
  if (/^\/not-defteri\/\d+$/.test(k.yol)) return g.yapildi ? 'Not: yapıldı olarak işaretle' : 'Not güncelle';
  if ((m = k.yol.match(/^\/isler\/(\d+)\/(\w[\w-]*)$/))) {
    const ad = { baslat: 'İşe başla', malzeme: 'Malzeme ekle', tamamla: 'İşi tamamla', teslim: 'Müşteri onayı / imza', 'ben-aliyorum': 'Bu işi ben alıyorum', birak: 'İşi havuza bırak' }[m[2]] || m[2];
    return `${ad} · İş #${m[1]}${m[2] === 'malzeme' && g.miktar ? ` (${g.miktar})` : ''}`;
  }
  if ((m = k.yol.match(/^\/finans\/(tahsilat|odeme)$/))) return `${m[1] === 'tahsilat' ? 'Tahsilat' : 'Ödeme'}: ${para(Number(g.tutar) || 0)}`;
  return `${k.yontem} ${k.yol}`;
}

let serit = null;
function seritCiz() {
  if (!serit) return;
  const l = kuyruk(); const hatali = l.filter((x) => x.hata).length;
  if (!baglanti.cevrimdisi && !l.length) { serit.hidden = true; document.body.classList.remove('serit-var'); return; }
  serit.hidden = false; document.body.classList.add('serit-var');
  serit.classList.toggle('hatali', !!hatali && !baglanti.cevrimdisi);
  const parca = [];
  if (baglanti.cevrimdisi) parca.push(`⚠ Bağlantı yok${baglanti.veriZamani ? ` — ${saat(baglanti.veriZamani)}'deki veriler gösteriliyor` : ''}`);
  if (l.length) parca.push(`${hatali && !baglanti.cevrimdisi ? `${hatali} işlem gönderilemedi` : `Gönderilmeyi bekleyen ${l.length} işlem`}`);
  serit.innerHTML = String(html`<span>${parca.join(' · ')}</span>${l.length ? html`<button type="button" data-kuyruk-ac>Göster</button>` : ''}`);
}

export async function kuyrukPenceresi() {
  const satirlar = () => kuyruk().map((k) => html`<li class="${k.hata ? 'hatali' : ''}" data-k="${k.kimlik}">
      <div><b>${islemAdi(k)}</b><small>${new Date(k.zaman).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}${k.hata ? html` · <span class="hata-yazi">${k.hata}</span>` : ''}</small></div>
      <div class="btn-grup">${k.hata ? html`<button type="button" class="btn ikincil kucuk" data-kk="dene">Yeniden dene</button>` : ''}<button type="button" class="btn-ikon" data-kk="sil" title="Sil" aria-label="Sil">🗑</button></div></li>`);
  await pencere({
    baslik: 'Bekleyen işlemler',
    kaydetMetin: 'Şimdi gönder',
    icerik: html`<p class="soluk" style="margin-top:0">Bağlantı yokken yaptığınız işlemler bu cihazda bekliyor. Bağlantı gelince kendiliğinden gönderilir.</p>
      <ul class="kuyruk-liste">${satirlar()}</ul>`,
    acildi: (d) => d.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-kk]'); if (!b) return;
      const kimlik = b.closest('[data-k]').dataset.k;
      if (b.dataset.kk === 'sil') {
        if (!(await onayla('Bu işlem gönderilmeden silinsin mi? Sunucuya hiç gitmez.', { evet: 'Sil', tehlike: true }))) return;
        kuyrukSil(kimlik);
      } else kuyrukYenidenDene(kimlik);
      d.querySelector('.kuyruk-liste').innerHTML = String(html`${satirlar()}`);
    }),
    kaydet: async () => {
      const s = await kuyruguGonder();
      if (s?.kalan) throw new Error(baglanti.cevrimdisi ? 'Hâlâ bağlantı yok; bağlantı gelince kendiliğinden gönderilecek.' : `${s.hatali} işlem sunucuda reddedildi; kırmızı olanlara bakın.`);
      if (s?.gonderilen) bildir(`${s.gonderilen} işlem gönderildi.`, 'basari');
    },
  });
}

let zaman = null;
async function dene() {
  if (!kuyruk().some((x) => !x.hata)) return;
  const s = await kuyruguGonder();
  if (s?.gonderilen) bildir(`Bağlantı geldi: ${s.gonderilen} bekleyen işlem gönderildi.`, 'basari', 5000);
  if (s?.hatali) bildir(`${s.hatali} işlem sunucuda reddedildi. Üstteki şeritten bakın.`, 'hata', 7000);
}

export function cevrimdisiBaslat({ yenile } = {}) {
  if (!serit) {
    serit = document.createElement('div'); serit.id = 'baglanti-serit'; serit.hidden = true; serit.setAttribute('role', 'status');
    serit.addEventListener('click', (e) => { if (e.target.closest('[data-kuyruk-ac]')) kuyrukPenceresi(); });
    document.body.prepend(serit);
    addEventListener('baglanti-degisti', seritCiz);
    addEventListener('kuyruk-degisti', seritCiz);
    addEventListener('kuyruga-alindi', () => setTimeout(() => bildir('Bağlantı yok: işlem bu cihazda bekletiliyor, bağlantı gelince gönderilecek.', 'uyari', 6000), 50));
    addEventListener('online', () => setTimeout(dene, 1500));
    addEventListener('baglanti-geldi', async () => { await dene(); yenile?.(); });
    // 20 sn'de bir: bekleyen varsa göndermeyi dene; çevrimdışıysa sunucu geri geldi mi bak (gelirse sayfa tazelenir)
    zaman = setInterval(async () => {
      if (kuyruk().some((x) => !x.hata)) await dene();
      if (baglanti.cevrimdisi) api.get('/durum').catch(() => {});
    }, 20000);
  } else if (!document.body.contains(serit)) document.body.prepend(serit);
  seritCiz();
  setTimeout(dene, 2000);
}
