// PC toplama: tedarikçi (ivent, pcbayi) stok listesinden istenen bilgisayarı toplar, teklife aktarır (39. derleme)
import { api } from '../api.js';
import { html, $, $$, tarih, pencere, bildir, sayiCoz } from '../ui.js';
import { cariSecici, cariYeniYakala } from '../bilesen.js';

const KATEGORI = { islemci: 'İşlemci', sogutucu: 'Soğutucu', anakart: 'Anakart', ram: 'RAM', ssd: 'SSD', ekran_karti: 'Ekran kartı', guc: 'Güç kaynağı', kasa: 'Kasa' };
const ORNEK = ['i7 16 GB RAM 512 GB SSD', 'Ofis bilgisayarı, en uygun', 'Muhasebe, 2 monitör', '1080p oyun', '1440p oyun, güçlü', '60 bin TL bütçe oyun', 'Render / tasarım iş istasyonu'];
const usd = (n) => `${Number(n || 0).toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
const tl = (n) => `${Math.round(n || 0).toLocaleString('tr-TR')} ₺`;
const zaman = (z) => (z ? new Date(z).toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : '');
const yerel = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* */ } return null; };

// Tedarikçi carisinin bayi paneli girişi (cari sayfasından da açılır)
export async function bayiPaneliPenceresi(cari) {
  const { hesap: h, kaynaklar } = await api.get(`/cariler/${cari.id}/b2b`);
  const sonuc = await pencere({
    baslik: `Bayi paneli — ${cari.unvan}`,
    icerik: html`<div class="bilgi-kutu">PC toplama, bu firmanın bayi panelinden stok ve fiyat listesini sizin hesabınızla çeker. Şifre sunucuda şifrelenmiş saklanır ve bir daha gösterilmez.</div>
      <label class="alan"><span>Panel</span><select name="kaynak">${Object.entries(kaynaklar).map(([k, ad]) => html`<option value="${k}" ${h?.kaynak === k || (!h && new RegExp(k, 'i').test(cari.unvan)) ? 'selected' : ''}>${ad}</option>`)}</select></label>
      <label class="alan" id="b2b-kod" ${(h?.kaynak || (/pcbayi/i.test(cari.unvan) ? 'pcbayi' : '')) === 'pcbayi' ? '' : 'hidden'}><span>Cari kod</span><input name="cari_kod" value="${h?.cari_kod || ''}" autocomplete="off" placeholder="pcbayi girişindeki Cari Kod"></label>
      <label class="alan"><span>Kullanıcı adı / e-posta</span><input name="kullanici" value="${h?.kullanici || ''}" autocomplete="off" required></label>
      <label class="alan"><span>Şifre</span><input name="sifre" type="password" autocomplete="new-password" placeholder="${h ? 'Değiştirmek için yazın' : ''}" ${h ? '' : 'required'}></label>
      <label class="kutu-sec"><input type="checkbox" name="aktif" ${!h || h.aktif ? 'checked' : ''}> Her sabah listeyi güncelle</label>
      ${h ? html`<p class="soluk" style="font-size:.86rem">Son başarılı: ${h.son_basari ? `${zaman(h.son_basari)} · ${h.urun_sayisi || 0} ürün` : 'henüz yok'}${h.son_hata ? html`<br><span style="color:var(--kirmizi)">Son hata: ${h.son_hata}</span>` : ''}</p>` : ''}`,
    altBilgi: h ? html`<button type="button" class="btn tehlike-cizgi" id="b2b-kaldir">Bağlantıyı kaldır</button>` : '',
    acildi: (d, kapat) => { const sec = $('[name=kaynak]', d); const kodAlan = () => { $('#b2b-kod', d).hidden = sec.value !== 'pcbayi'; }; sec.onchange = kodAlan; kodAlan();
      const b = $('#b2b-kaldir', d); if (b) b.onclick = async () => { await api.del(`/cariler/${cari.id}/b2b`); bildir('Bayi paneli bağlantısı kaldırıldı.', 'basari'); kapat('silindi'); }; },
    kaydet: async (v) => { await api.put(`/cariler/${cari.id}/b2b`, { kaynak: v.kaynak, kullanici: v.kullanici, sifre: v.sifre || null, aktif: !!v.aktif, cari_kod: v.kaynak === 'pcbayi' ? (v.cari_kod || null) : null }); return true; },
  });
  if (sonuc === true) bildir('Kaydedildi. PC toplama sayfasından "Şimdi güncelle" ile listeyi çekebilirsiniz.', 'basari', 6000);
  return sonuc;
}

export default async function (el, _p, ctx) {
  ctx.baslik('PC toplama');
  let durum = null; let son = null; let istek = ''; let izle = null;
  el.innerHTML = String(html`
    <div class="sayfa-ust"><h2>PC toplama</h2><span class="alt" id="pc-durum">Tedarikçi listesi yükleniyor…</span><span class="bosluk"></span>
      <button class="btn ikincil" id="pc-hesap">Bayi panelleri</button><button class="btn ikincil" id="pc-guncelle">⟳ Şimdi güncelle</button></div>
    <div id="pc-uyari"></div>
    <div class="kart"><div class="kart-govde">
      <label class="alan" style="margin:0"><span>Ne toplayalım?</span>
        <textarea id="pc-istek" rows="2" placeholder="Örn: i7 16 GB RAM 512 GB SSD makine topla" style="font-size:1.05rem"></textarea></label>
      <div class="pc-ornek">${ORNEK.map((o) => html`<button type="button" class="btn ikincil kucuk" data-ornek="${o}">${o}</button>`)}</div>
      <div class="filtre" style="margin:0;align-items:end">
        <label>Dolar kuru <input id="pc-kur" inputmode="decimal" style="width:7rem;text-align:right"></label>
        <label>Satış kârı % <input id="pc-kar" inputmode="decimal" style="width:5rem;text-align:right"></label>
        <span class="bosluk"></span><button class="btn birincil" id="pc-topla">Topla</button>
      </div>
    </div></div>
    <div id="pc-sonuc"></div>`);
  const kurEl = $('#pc-kur', el); const karEl = $('#pc-kar', el);
  karEl.value = yerel('pcKar') ?? '15';

  async function durumYukle() {
    durum = await api.get('/pc-toplama/durum');
    if (!kurEl.value) kurEl.value = String(durum.kur).replace('.', ',');
    const bilgi = durum.hesap.map((h) => {
      const k = durum.katalog.find((x) => x.kaynak === h.kaynak);
      return `${durum.kaynaklar[h.kaynak]}: ${k ? `${k.stoklu} stoklu ürün · ${zaman(k.guncelleme)}` : 'liste yok'}${h.son_hata ? ' ⚠' : ''}`;
    });
    $('#pc-durum', el).textContent = durum.calisiyor ? 'Tedarikçi listeleri güncelleniyor…' : bilgi.join(' · ') || 'Bayi paneli bağlı değil';
    $('#pc-guncelle', el).disabled = durum.calisiyor || !durum.hesap.length;
    const u = $('#pc-uyari', el);
    if (!durum.hesap.length) {
      u.innerHTML = String(html`<div class="bilgi-kutu">Henüz bayi paneli bağlı değil. <b>Bayi panelleri</b>'ne basıp ivent ya da pcbayi'nin tedarikçi carisini seçin, kullanıcı adı ve şifrenizi girin; ardından <b>Şimdi güncelle</b>.</div>`);
    } else {
      const hatali = durum.hesap.filter((h) => h.son_hata);
      u.innerHTML = hatali.length ? String(html`<div class="bilgi-kutu uyari">${hatali.map((h) => html`<div><b>${durum.kaynaklar[h.kaynak]}:</b> ${h.son_hata}</div>`)}</div>`) : '';
    }
    if (durum.calisiyor && !izle) izle = setInterval(async () => { if (!el.isConnected) { clearInterval(izle); izle = null; return; } const once = durum.calisiyor; await durumYukle(); if (once && !durum.calisiyor) { clearInterval(izle); izle = null; bildir('Tedarikçi listeleri güncellendi.', 'basari'); } }, 4000);
  }
  await durumYukle().catch((e) => { $('#pc-durum', el).textContent = e.message; });

  async function topla(secenek = null) {
    const metin = secenek ? istek : $('#pc-istek', el).value.trim();
    if (!metin) { bildir('Ne toplanacağını yazın.', 'hata'); $('#pc-istek', el).focus(); return; }
    istek = metin;
    const btn = $('#pc-topla', el); btn.disabled = true;
    try {
      son = await api.post('/pc-toplama/topla', { istek: metin, secenek, onceki: son ? { marka: son.marka } : null, kur: sayiCoz(kurEl.value) });
      ciz();
    } catch (e) { $('#pc-sonuc', el).innerHTML = String(html`<div class="kart"><div class="kart-govde" style="color:var(--kirmizi)">${e.message}</div></div>`); }
    finally { btn.disabled = false; }
  }

  function hesap() {
    const kur = sayiCoz(kurEl.value) || son.kur; const kar = (sayiCoz(karEl.value) || 0) / 100;
    const top = son.parcalar.reduce((a, p) => a + p.usd * p.adet, 0);
    return { kur, kar, top, maliyetTl: top * kur, satisTl: top * kur * (1 + kar), satisKdvli: top * kur * (1 + kar) * 1.2 };
  }

  function ciz() {
    if (!son) return;
    const h = hesap();
    $('#pc-sonuc', el).innerHTML = String(html`<div class="kart pc-sonuc"><div class="kart-govde">
      <div class="pc-bas"><div><h3>${son.baslik}</h3><div class="soluk">İstek: ${istek}</div></div>
        <div class="pc-rakam"><b>${tl(h.satisKdvli)}</b><span>satış, KDV dahil${h.kar ? ` (%${Math.round(h.kar * 100)} kâr)` : ''}</span>
          <span class="kar-bilgi kar-her">Maliyet ${usd(h.top)} · ${tl(h.maliyetTl)} + KDV</span></div></div>
      <div class="tablo-kap"><table class="tablo"><thead><tr><th>Parça</th><th>Ürün</th><th>Tedarikçi</th><th class="sayi">Adet</th><th class="sayi kar-bilgi kar-her">Birim</th><th class="sayi kar-bilgi kar-her">Tutar</th><th class="sayi">Stok</th></tr></thead>
        <tbody>${son.parcalar.map((p) => html`<tr><td class="nowrap">${KATEGORI[p.kategori] || p.kategori}</td>
          <td>${p.url ? html`<a href="${p.url}" target="_blank" rel="noopener">${p.ad}</a>` : p.ad}<div class="alt-satir">${[p.kod, p.neden].filter(Boolean).join(' · ')}</div></td>
          <td class="nowrap">${durum?.kaynaklar?.[p.kaynak] || p.kaynak}${p.digerKaynak ? html`<div class="alt-satir">${durum?.kaynaklar?.[p.digerKaynak] || p.digerKaynak}'dan ucuz</div>` : ''}</td>
          <td class="sayi">${p.adet}</td><td class="sayi kar-bilgi kar-her">${usd(p.usd)}</td><td class="sayi kar-bilgi kar-her">${usd(p.usd * p.adet)}</td><td class="sayi">${p.stok_metin || ''}</td></tr>`)}</tbody>
        <tfoot class="kar-bilgi kar-her"><tr><td colspan="5">Toplam maliyet (KDV hariç)</td><td class="sayi">${usd(h.top)}</td><td></td></tr></tfoot></table></div>
      ${son.uyarilar.length ? html`<div class="bilgi-kutu uyari" style="margin-top:.8rem">${son.uyarilar.map((u) => html`<div>• ${u}</div>`)}</div>` : ''}
      <div class="btn-grup" style="margin-top:1rem">
        <button class="btn birincil" data-pc="teklif">📄 Teklif oluştur</button>
        <button class="btn ikincil" data-pc="ucuz">Daha ucuz</button><button class="btn ikincil" data-pc="guclu">Daha güçlü</button><button class="btn ikincil" data-pc="baska">Başka seçenek</button>
        <button class="btn ikincil" data-pc="kopyala">Listeyi kopyala</button>
      </div></div></div>`);
  }

  async function teklifOlustur() {
    let secilen = null;
    const cari = await pencere({
      baslik: 'Teklif — cari seçin',
      icerik: html`<label class="alan"><span>Cari *</span><input id="c" placeholder="Ara: ünvan, telefon…" autofocus></label>
        <p class="soluk" style="font-size:.86rem">Listede yoksa "oluştur" ile yeni cari açabilirsiniz. Programda olmayan parçaların stok kartları kendiliğinden açılır.</p>`,
      acildi: (d) => { const i = $('#c', d); const s = (c) => { secilen = c; i.value = c.unvan; }; cariSecici(i, s); cariYeniYakala(d, s); },
      kaydetMetin: 'Teklifi oluştur',
      kaydet: () => { if (!secilen) throw new Error('Cari seçin.'); return secilen; },
    });
    if (!cari) return;
    const h = hesap();
    const { kartlar } = await api.post('/pc-toplama/kartlar', { parcalar: son.parcalar, kur: h.kur });
    const satirlar = son.parcalar.map((p, i) => ({ tip: 'urun', urun_id: kartlar[i].urun_id, aciklama: kartlar[i].ad, miktar: p.adet, birim: 'Adet',
      birim_fiyat: Math.round(p.usd * h.kur * (1 + h.kar) * 100) / 100, iskonto_orani: 0, kdv_orani: 20 }));
    const t = await api.post('/teklifler', { tur: 'teklif', cari_id: cari.id, aciklama: `${son.baslik} — ${istek}`, satirlar });
    bildir('Teklif oluşturuldu.', 'basari');
    ctx.git(`teklif/${t.id}`);
  }

  el.addEventListener('click', async (e) => {
    const o = e.target.closest('[data-ornek]'); if (o) { $('#pc-istek', el).value = o.dataset.ornek; $('#pc-istek', el).focus(); return; }
    const a = e.target.closest('[data-pc]')?.dataset.pc;
    try {
      if (a === 'ucuz' || a === 'guclu' || a === 'baska') await topla(a);
      else if (a === 'teklif') await teklifOlustur();
      else if (a === 'kopyala') {
        const h = hesap();
        const m = [son.baslik, ...son.parcalar.map((p) => `- ${KATEGORI[p.kategori]}: ${p.ad}${p.adet > 1 ? ` ×${p.adet}` : ''}`), `Fiyat: ${tl(h.satisKdvli)} (KDV dahil)`].join('\n');
        await navigator.clipboard.writeText(m); bildir('Liste kopyalandı.', 'basari');
      }
    } catch (err) { bildir(err.message, 'hata'); }
  });
  $('#pc-topla', el).onclick = () => topla();
  $('#pc-istek', el).addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); topla(); } });
  karEl.addEventListener('input', () => { yerel('pcKar', karEl.value); ciz(); });
  kurEl.addEventListener('input', () => ciz());
  $('#pc-guncelle', el).onclick = async () => {
    try { await api.post('/pc-toplama/guncelle', {}); bildir('Tedarikçi listeleri güncelleniyor; birkaç dakika sürebilir.', 'bilgi', 5000); await durumYukle(); } catch (err) { bildir(err.message, 'hata'); }
  };
  $('#pc-hesap', el).onclick = async () => {
    let secilen = null;
    const c = await pencere({
      baslik: 'Bayi paneli — tedarikçi seçin',
      icerik: html`<label class="alan"><span>Tedarikçi carisi (ör. İvent, PcBayi)</span><input id="c" placeholder="Ara…" autofocus></label>
        ${durum?.hesap?.length ? html`<div style="margin-top:.6rem">${durum.hesap.map((h) => html`<div class="soluk" style="font-size:.88rem">${durum.kaynaklar[h.kaynak]} → ${h.unvan}</div>`)}</div>` : ''}`,
      acildi: (d) => { const i = $('#c', d); const s = (x) => { secilen = x; i.value = x.unvan; }; cariSecici(i, s, { tip: 'tedarikci' }); cariYeniYakala(d, s); },
      kaydetMetin: 'Devam',
      kaydet: () => { if (!secilen) throw new Error('Tedarikçi carisini seçin.'); return secilen; },
    });
    if (c && await bayiPaneliPenceresi(c)) await durumYukle();
  };
}
