import { goz } from '../belgeGoz.js';
import { api } from '../api.js';
import { html, $, $$, para, paraSade, tarih, bakiyeHucre, bakiyeAciklama, durumRozet, telLink, csvIndir, pencere, bildir, sayiCoz, sayiGiris, bugunStr, onayla, r2 } from '../ui.js';
import { cariFormu, finansPenceresi, yeniIsPenceresi, silOnay } from '../bilesen.js';
import { ekstreYazdir, BELGE, detayliEkstreHtml, detayliEkstreYazdir } from '../belgeler.js';
import { resmiTablo, resmiDetay, elleKayit } from '../resmi.js';

export default async function (el, [id], ctx) {
  const c = await api.get(`/cariler/${id}`);
  ctx.baslik(c.unvan);
  // Telefon: seyrek kullanılan işlemler üst çubuktaki ⋯ menüsünde
  if (ctx.mobil && ctx.ustEylem) {
    const { islemListesi, ustDugme, tetikle } = await import('../m/ortak.js');
    ctx.ustEylem(ustDugme('⋯', async () => {
      const k = await islemListesi(c.unvan, [
        { k: 'borcalacak', ad: '± Borç / alacak fişi' },
        c.tip !== 'tedarikci' && { k: 'is', ad: '+ Yeni iş' },
        c.tip !== 'tedarikci' && { k: 'fis', ad: '+ Satış fişi' },
        c.tip !== 'musteri' && { k: 'alis', ad: '+ Alış faturası' },
        c.tip !== 'tedarikci' && { k: 'teklif', ad: '+ Teklif' },
        c.tip !== 'tedarikci' && { k: 'proforma', ad: '+ Proforma' },
        c.tip !== 'musteri' && { k: 'b2b', ad: 'Bayi paneli' },
        { k: 'devir', ad: 'Devir / düzeltme' },
        { k: 'duzenle', ad: '✎ Düzenle' },
        { k: 'sil', ad: '🗑 Sil', tehlike: true },
      ]);
      if (k === 'alis') ctx.git(`alis/yeni?cari=${c.id}`);
      else if (k) tetikle(el, 'data-a', k);
    }, { etiket: 'Diğer işlemler' }));
  }
  const yil = new Date().getFullYear();
  let sekme = ctx.sorgu.sekme || 'detayli';
  let resmiYil = '';
  let resmiTip = 'tum';
  const aralik = { bas: `${yil}-01-01`, bit: bugunStr() };
  const aralikD = { bas: `${yil}-01-01`, bit: bugunStr() };

  const SEKMELER = [['detayli', 'Detaylı ekstre'], ['ekstre', 'Ekstre'], ['isler', `İşler (${c.isler.length})`], ['envanter', 'Envanter'], ['disservis', 'Dış servis'], ['fisler', 'Satış fişleri'], ['resmi', 'Resmi faturalar'], ['yillik', 'Yıllık özet'], ['bilgi', 'Bilgiler']];
  el.innerHTML = String(html`
    <div class="detay-ust">
      <div style="flex:1;min-width:240px"><a href="#/cariler" class="btn-metin">← Cariler</a>
        <h2>${c.unvan}</h2>
        ${c.kod ? html`<div class="soluk">${c.kod}</div>` : ''}
        <dl class="cari-kunye">
          <dt>Vergi dairesi</dt><dd>${c.vergi_dairesi || '-'}</dd>
          <dt>Vergi / TC no</dt><dd>${c.vergi_no || '-'}</dd>
          <dt>Yetkili</dt><dd>${c.yetkili || '-'}</dd>
          <dt>Telefon</dt><dd>${c.telefon ? telLink(c.telefon) : '-'}${c.telefon2 ? html` · ${telLink(c.telefon2)}` : ''}</dd>
          <dt>E-posta</dt><dd>${c.eposta ? html`<a href="mailto:${c.eposta}">${c.eposta}</a>` : '-'}</dd>
          <dt>Adres</dt><dd>${[c.adres, [c.ilce, c.il].filter(Boolean).join(' / ')].filter(Boolean).join(' ') || '-'}</dd>
        </dl></div>
      <div class="kart" style="margin:0;min-width:220px"><div class="kart-govde" style="padding:.7rem 1rem">
        <small>${bakiyeAciklama(c.bakiye)}</small><div style="font-size:1.5rem;font-weight:800">${bakiyeHucre(c.bakiye)}</div>
        ${c.vadesi_gecen ? html`<small style="color:var(--kirmizi)">Vadesi geçen: ${para(c.vadesi_gecen.gecikmis_tutar)} (${c.vadesi_gecen.gecikme_gun} gün)</small>` : ''}
      </div></div>
    </div>
    <div class="btn-grup ${ctx.mobil ? 'cari-mobil-dugme' : ''}" style="margin-bottom:1rem">
      ${c.tip !== 'tedarikci' ? html`<button class="btn birincil" data-a="tahsilat">💰 Tahsilat al</button>` : ''}
      ${c.tip !== 'musteri' ? html`<button class="btn birincil" data-a="odeme">Ödeme yap</button>` : ''}
      ${ctx.mobil ? '' : html`
      ${c.tip !== 'tedarikci' ? html`<button class="btn ikincil" data-a="is">+ Yeni iş</button><button class="btn ikincil" data-a="fis">+ Satış fişi</button>` : ''}
      ${c.tip !== 'musteri' ? html`<a class="btn ikincil" href="#/alis/yeni?cari=${c.id}">+ Alış faturası</a>` : ''}
      ${c.tip !== 'tedarikci' ? html`<button class="btn ikincil" data-a="teklif">+ Teklif</button><button class="btn ikincil" data-a="proforma">+ Proforma</button>` : ''}
      <button class="btn ikincil" data-a="borcalacak">± Borç / alacak fişi</button>
      <button class="btn ikincil" data-a="devir">Devir / düzeltme</button>
      <button class="btn ikincil" data-a="duzenle">Düzenle</button>
      <button class="btn tehlike-cizgi" data-a="sil" title="Cari ve tüm hareketleri silinir (30 gün geri alınabilir)">🗑 Sil</button>`}
    </div>
    ${ctx.mobil
      // Telefon: sekmeler yana kaydırmalı şerit değil, alt alta sarılan düğmeler (eski işlem düğmeleri gibi)
      ? html`<div class="btn-grup mk-sekme-dugme">${SEKMELER.map(([k, a]) => html`<button type="button" class="btn ikincil" data-sekme="${k}">${a}</button>`)}</div>`
      : html`<div class="sekmeler">${SEKMELER.map(([k, a]) => html`<button data-sekme="${k}">${a}</button>`)}</div>`}
    <div id="icerik"></div>`);

  async function ciz() {
    $$('[data-sekme]', el).forEach((b) => b.classList.toggle('aktif', b.dataset.sekme === sekme));
    const k = $('#icerik', el);
    if (sekme === 'ekstre') {
      const e = await api.get(`/cariler/${c.id}/ekstre`, aralik);
      const tb = e.satirlar.reduce((a, s) => a + Number(s.borc), 0);
      const ta = e.satirlar.reduce((a, s) => a + Number(s.alacak), 0);
      k.innerHTML = String(html`<div class="filtre">
        <label>Başlangıç <input type="date" id="e-bas" value="${aralik.bas}"></label><label>Bitiş <input type="date" id="e-bit" value="${aralik.bit}"></label>
        <button class="btn ikincil kucuk" data-ar="bu-yil">Bu yıl</button><button class="btn ikincil kucuk" data-ar="gecen-yil">Geçen yıl</button><button class="btn ikincil kucuk" data-ar="tumu">Tümü</button>
        <span class="bosluk"></span><button class="btn ikincil mb-kal" id="e-yazdir">🖨 Yazdır / PDF</button><button class="btn ikincil" id="e-csv">Excel</button></div>
        <div class="kart"><div class="tablo-kap"><table class="tablo"><thead><tr><th>Tarih</th><th>Belge</th><th>Açıklama</th><th>Vade</th><th class="sayi">Borç</th><th class="sayi">Alacak</th><th class="sayi">Bakiye</th></tr></thead>
        <tbody>${e.satirlar.map((s) => html`<tr class="${s.belge_tip === 'satis_fisi' || s.belge_tip === 'alis_faturasi' ? 'tikla' : ''}" data-belge="${s.belge_tip}" data-no="${s.belge_no || ''}">
          <td class="nowrap">${tarih(s.tarih)}</td><td class="nowrap">${BELGE[s.belge_tip] || s.belge_tip}<div class="alt-satir">${s.belge_no || ''}${s.belge_tip === 'satis_fisi' && s.belge_no ? html` ${goz('fisno', s.belge_no)}` : ''}${(s.belge_tip === 'borc_fisi' || s.belge_tip === 'alacak_fisi') && s.belge_no ? html` <button type="button" class="btn-ikon kucuk" data-ba-sil="${s.belge_no}" title="Bu fişi sil" aria-label="Bu fişi sil">🗑</button>` : ''}${s.belge_tip === 'devir' ? html` <button type="button" class="btn-metin" style="color:var(--ana)" data-devir-duz="">✎ düzelt</button>` : ''}</div></td>
          <td>${s.aciklama || ''}</td><td class="nowrap">${s.vade ? tarih(s.vade) : ''}</td>
          <td class="sayi">${s.borc ? paraSade(s.borc) : ''}</td><td class="sayi">${s.alacak ? paraSade(s.alacak) : ''}</td><td class="sayi">${bakiyeHucre(s.bakiye)}</td></tr>`)}</tbody>
        <tfoot><tr><td colspan="4">Dönem toplamı</td><td class="sayi">${paraSade(tb)}</td><td class="sayi">${paraSade(ta)}</td><td class="sayi">${bakiyeHucre(e.satirlar.at(-1)?.bakiye || 0)}</td></tr></tfoot></table></div></div>`);
      const yenidenAralik = () => { aralik.bas = $('#e-bas', k).value; aralik.bit = $('#e-bit', k).value; ciz(); };
      $('#e-bas', k).onchange = yenidenAralik; $('#e-bit', k).onchange = yenidenAralik;
      k.onclick = async (ev) => {
        const ar = ev.target.closest('[data-ar]')?.dataset.ar;
        if (ar) {
          if (ar === 'bu-yil') Object.assign(aralik, { bas: `${yil}-01-01`, bit: `${yil}-12-31` });
          if (ar === 'gecen-yil') Object.assign(aralik, { bas: `${yil - 1}-01-01`, bit: `${yil - 1}-12-31` });
          if (ar === 'tumu') Object.assign(aralik, { bas: '2000-01-01', bit: `${yil + 1}-12-31` });
          return ciz();
        }
        const dd = ev.target.closest('[data-devir-duz]'); if (dd) return devirPenceresi(dd.dataset.devirDuz);
        const satir = ev.target.closest('[data-belge]');
        if (satir?.dataset.no && satir.dataset.belge === 'satis_fisi') {
          const f = (await api.get('/fisler', { q: satir.dataset.no })).find((x) => x.fis_no === satir.dataset.no);
          if (f) ctx.git(`fis/${f.id}`);
        }
      };
      $('#e-yazdir', k).onclick = () => ekstreYazdir(ctx, e);
      $('#e-csv', k).onclick = () => csvIndir(`ekstre-${c.unvan}`, ['Tarih', 'Belge', 'Belge no', 'Açıklama', 'Vade', 'Borç', 'Alacak', 'Bakiye'],
        e.satirlar.map((s) => [tarih(s.tarih), BELGE[s.belge_tip] || s.belge_tip, s.belge_no, s.aciklama, s.vade ? tarih(s.vade) : '', Number(s.borc), Number(s.alacak), Number(s.bakiye)]));
    } else if (sekme === 'detayli') {
      const e = await api.get(`/cariler/${c.id}/detayli-ekstre`, aralikD);
      const bugun = bugunStr(); const ay = bugun.slice(0, 7);
      const oncekiAy = (() => { const d = new Date(`${ay}-01T12:00:00`); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 7); })();
      const ayBitis = (m) => { const d = new Date(`${m}-01T12:00:00`); d.setMonth(d.getMonth() + 1); d.setDate(0); return d.toISOString().slice(0, 10); };
      k.innerHTML = String(html`<div class="filtre dek-filtre">
        <label>Başlangıç <input type="date" id="d-bas" value="${aralikD.bas}"></label><label>Bitiş <input type="date" id="d-bit" value="${aralikD.bit}"></label>
        <button class="btn ikincil kucuk" data-dar="${ay}-01|${ayBitis(ay)}">Bu ay</button><button class="btn ikincil kucuk" data-dar="${oncekiAy}-01|${ayBitis(oncekiAy)}">Geçen ay</button>
        <button class="btn ikincil kucuk" data-dar="${yil}-01-01|${yil}-12-31">Bu yıl</button><button class="btn ikincil kucuk" data-dar="2000-01-01|${yil + 1}-12-31">Tümü</button>
        <span class="bosluk"></span><button class="btn ikincil mb-kal" id="d-yazdir">🖨 Yazdır / PDF</button><button class="btn ikincil wp-dugme mb-kal" id="d-wp" title="Ekstreyi PDF olarak WhatsApp'tan gönder">WhatsApp'tan gönder</button><button class="btn ikincil" id="d-csv">Excel</button></div>
        <div class="dek-kagit">${detayliEkstreHtml(ctx, e)}</div>`);
      // Telefonda ekstre kâğıdı ekrana sığacak kadar küçültülür (yana kaydırma / kesilme olmasın)
      if (ctx.mobil) {
        const kg = $('.dek-kagit', k); const d = $('.dekstre', kg);
        if (kg && d) { d.style.zoom = ''; const cs = getComputedStyle(kg); const w = kg.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight) - 1; const dw = d.scrollWidth; if (dw > w) d.style.zoom = String(Math.max(0.45, w / dw)); }
      }
      // Fiş onaylanınca buraya gelindiyse işlenen satır ortaya kaydırılıp vurgulanır (son kontrol)
      const hedefFis = ctx.sorgu.fis;
      if (hedefFis) {
        const satir = $(`tr[data-fis="${hedefFis}"]`, k);
        if (satir) {
          satir.classList.add('dek-vurgu');
          const kalem = satir.nextElementSibling?.classList.contains('dek-kalem-satir') ? satir.nextElementSibling : null;
          kalem?.classList.add('dek-vurgu');
          setTimeout(() => satir.scrollIntoView({ block: 'center', behavior: 'smooth' }), 150);
        }
        ctx.sorgu.fis = null; // tarih değişip yeniden çizilince tekrar kaydırmasın
      }
      const yeni = () => { aralikD.bas = $('#d-bas', k).value; aralikD.bit = $('#d-bit', k).value; ciz(); };
      $('#d-bas', k).onchange = yeni; $('#d-bit', k).onchange = yeni;
      k.onclick = (ev) => {
        const d = ev.target.closest('[data-dar]');
        if (d) { const [b1, b2] = d.dataset.dar.split('|'); Object.assign(aralikD, { bas: b1, bit: b2 }); ciz(); return; }
        const f = ev.target.closest('[data-fis]'); if (f) { ctx.git(`fis/${f.dataset.fis}`); return; }
        const al = ev.target.closest('[data-alis]'); if (al) ctx.git(`alis/${al.dataset.alis}`);
      };
      $('#d-yazdir', k).onclick = () => detayliEkstreYazdir(ctx, e);
      $('#d-wp', k).onclick = () => {
        const firma = ctx.ayarlar?.firma_unvan || ctx.ayarlar?.firma_adi || '';
        const gun = tarih(new Date().toISOString());
        detayliEkstreYazdir(ctx, e, {
          ad: `Ekstre - ${c.unvan} - ${gun}`,
          mesaj: `Merhaba, ${gun} tarihli güncel hesap ekstreniz ektedir.${firma ? ` ${firma}` : ''}`,
          tel: c.telefon || c.telefon2,
        });
      };
      $('#d-csv', k).onclick = () => {
        const sat = [['', 'Devir', '', '', e.devir > 0 ? e.devir : 0, e.devir < 0 ? -e.devir : 0, e.devir]];
        for (const s of e.satirlar) {
          sat.push([tarih(s.tarih), BELGE[s.belge_tip] || s.belge_tip, s.belge_no || '', s.aciklama || '', s.borc, s.alacak, s.bakiye]);
          for (const kl of s.kalemler) sat.push(['', '', '', `   ${kl.ad} — ${kl.miktar} ${kl.birim || ''} × ${kl.birim_fiyat} (KDV %${kl.kdv_orani}) = ${kl.kdvli}`, '', '', '']);
        }
        csvIndir(`detayli-ekstre-${c.unvan}`, ['Tarih', 'Belge', 'Belge no', 'Açıklama', 'Borç', 'Alacak', 'Bakiye'], sat);
      };
    } else if (sekme === 'isler') {
      k.innerHTML = String(html`<div class="kart"><div class="tablo-kap"><table class="tablo mobil-kart"><thead><tr><th>No</th><th>İş</th><th>Durum</th><th>Tarih</th><th class="sayi">Satış</th><th class="sayi kar-bilgi">Kâr</th></tr></thead><tbody>
        ${c.isler.length ? c.isler.map((i) => html`<tr class="tikla" data-git="is/${i.id}"><td data-et="No">#${i.id}</td><td class="ana-hucre" data-et="">${i.baslik}</td><td data-et="Durum">${durumRozet(i.durum)}</td>
          <td data-et="Tarih">${tarih(i.plan_baslangic || i.olusturma)}</td><td data-et="Satış" class="sayi">${i.satis_kdv_haric != null ? para(i.satis_kdv_haric) : ''}</td>
          <td data-et="Kâr" class="sayi kar-bilgi">${i.kar != null && i.satis_kdv_haric != null ? para(i.kar) : ''}</td></tr>`) : html`<tr><td colspan="6" class="bos-durum">İş yok</td></tr>`}</tbody></table></div></div>`);
    } else if (sekme === 'envanter') {
      const { envanterTablosu, envanterFormu } = await import('./envanter.js');
      const liste = await api.get('/envanter', { cari_id: c.id, tumu: '1' });
      k.innerHTML = String(html`<div class="sayfa-ust"><span class="soluk">${liste.length} cihaz kayıtlı</span><span class="bosluk"></span>
        <button class="btn birincil" id="env-yeni">+ Cihaz ekle</button></div>
        <div class="kart"><div class="tablo-kap">${envanterTablosu(liste, { bosMetin: 'Bu kurum için kayıtlı cihaz yok.' })}</div></div>`);
      $('#env-yeni', k).onclick = async () => { if (await envanterFormu(null, { cari: c })) { bildir('Cihaz eklendi.', 'basari'); ciz(); } };
      k.onclick = async (ev) => { const t = ev.target.closest('[data-env]'); if (t && await envanterFormu({ id: Number(t.dataset.env) }, { cari: c })) ciz(); };
    } else if (sekme === 'disservis') {
      const { disServisTablosu, disServisFormu } = await import('./disservis.js');
      const liste = await api.get('/dis-servis', { cari_id: c.id });
      k.innerHTML = String(html`<div class="sayfa-ust"><span class="soluk">${liste.length} kayıt</span><span class="bosluk"></span>
        <button class="btn birincil" id="ds-yeni">+ Dış servise gönder</button></div>
        <div class="kart"><div class="tablo-kap">${disServisTablosu(liste)}</div></div>`);
      $('#ds-yeni', k).onclick = async () => { if (await disServisFormu(null, { cari: c, ctx })) ciz(); };
      k.onclick = async (ev) => { const t = ev.target.closest('[data-ds]'); if (t && await disServisFormu({ id: Number(t.dataset.ds) }, { cari: c, ctx })) ciz(); };
    } else if (sekme === 'fisler') {
      const fl = await api.get(`/cariler/${c.id}/fisler`);
      k.innerHTML = String(html`<div class="kart"><div class="tablo-kap"><table class="tablo mobil-kart"><thead><tr><th>Fiş no</th><th>Tarih</th><th>Durum</th><th class="sayi">Tutar</th><th class="sayi kar-bilgi">Kâr</th></tr></thead><tbody>
        ${fl.length ? fl.map((f) => html`<tr class="tikla ${f.durum === 'iptal' ? 'iptal' : ''}" data-git="fis/${f.id}"><td class="ana-hucre" data-et="">${f.fis_no} ${goz('fis', f.id)}</td><td data-et="Tarih">${tarih(f.tarih)}</td>
          <td data-et="Durum">${durumRozet(f.durum)}</td><td class="sayi" data-et="Tutar">${para(f.genel_toplam)}</td><td class="sayi kar-bilgi" data-et="Kâr">${para(f.ara_toplam - f.maliyet_toplam)}</td></tr>`)
          : html`<tr><td colspan="5" class="bos-durum">Fiş yok</td></tr>`}</tbody></table></div></div>`);
    } else if (sekme === 'resmi') {
      const yil = resmiYil || String(new Date().getFullYear());
      const hepsi = await api.get(`/resmi/cari/${c.id}`, { yil: yil === 'tum' ? undefined : yil });
      const liste = resmiTip === 'tum' ? hepsi : hepsi.filter((x) => (resmiTip === 'satis' ? x.tur === 'satis' : x.tur !== 'satis'));
      const yillar = Array.from({ length: 6 }, (_, i) => String(new Date().getFullYear() - i));
      const top = liste.reduce((t, x) => { t.m += x.matrah; t.k += x.kdv; t.t += x.toplam; return t; }, { m: 0, k: 0, t: 0 });
      const TIP = { satis: 'Satış faturası', stoklu: 'Alış faturası', gider: 'Alış faturası' };
      k.innerHTML = String(html`<div class="rf-cari-ust">
          <label>İşlem tipi <select id="rf-tip"><option value="tum" ${resmiTip === 'tum' ? 'selected' : ''}>Tümü</option><option value="alis" ${resmiTip === 'alis' ? 'selected' : ''}>Alış faturası</option><option value="satis" ${resmiTip === 'satis' ? 'selected' : ''}>Satış faturası</option></select></label>
          <label>Yıl <select id="rf-yil">${yillar.map((y) => html`<option ${y === yil ? 'selected' : ''}>${y}</option>`)}<option value="tum" ${yil === 'tum' ? 'selected' : ''}>Tüm yıllar</option></select></label>
          <span class="rf-renk"><i class="stoklu"></i>Stoklu <i class="gider"></i>Stoksuz / gider</span>
          <span class="bosluk"></span><a class="btn ikincil kucuk" href="#/resmi-yukle">📄 XML yükle</a><button class="btn ikincil kucuk" data-resmi-elle>+ Elle kayıt</button></div>
        <div class="kart"><div class="tablo-kap"><table class="tablo rf-tablo rf-cari-tablo"><thead><tr><th>Tarih</th><th>Fatura no</th><th>İşlem tipi</th><th class="sayi">Fatura tutarı</th><th class="sayi">KDV tutarı</th><th class="sayi">Toplam tutar</th></tr></thead>
          <tbody>${liste.map((x) => html`<tr class="tikla ${x.tur === 'gider' ? 'rf-satir-gider' : x.tur === 'stoklu' ? 'rf-satir-stoklu' : ''}" ${x.tur === 'stoklu' ? html`data-git="alis/${x.id}"` : html`data-resmi="${x.id}"`}>
              <td>${tarih(x.tarih)}</td>
              <td>${x.belge_no || '—'} ${goz(x.tur === 'stoklu' ? 'alis' : 'resmi', x.id)}${x.kaynak === 'elle' ? html` <span class="rozet">elle</span>` : ''}${x.tip && x.tip !== 'SATIS' ? html` <span class="rozet">${x.tip}</span>` : ''}</td>
              <td><b>${TIP[x.tur]}</b>${x.tur === 'stoklu' ? html`<small class="rf-vkn-yazi">stoklu${x.durum ? ` · ${x.durum === 'onaylandi' ? 'onaylı' : x.durum}` : ''}</small>` : x.tur === 'gider' ? html`<small class="rf-vkn-yazi">gider${x.gider_turu ? ` · ${x.gider_turu}` : ''}</small>` : ''}</td>
              <td class="sayi">${para(x.matrah)}</td><td class="sayi">${para(x.kdv)}</td><td class="sayi"><b>${para(x.toplam)}</b></td></tr>`)}
            ${!liste.length ? html`<tr><td colspan="6" class="bos-durum">Bu seçimde resmi fatura yok.</td></tr>` : ''}</tbody>
          <tfoot><tr><td colspan="3"><b>${liste.length} fatura</b></td><td class="sayi"><b>${para(r2(top.m))}</b></td><td class="sayi"><b>${para(r2(top.k))}</b></td><td class="sayi"><b>${para(r2(top.t))}</b></td></tr></tfoot></table></div></div>
        <p class="soluk" style="font-size:.8rem">Resmi faturalar bilgi amaçlıdır; ekstreyi ve cari bakiyesini etkilemez.</p>`);
      $('#rf-yil', k).onchange = (e) => { resmiYil = e.target.value; ciz(); };
      $('#rf-tip', k).onchange = (e) => { resmiTip = e.target.value; ciz(); };
    } else if (sekme === 'yillik') {
      k.innerHTML = String(html`<div class="kart"><div class="tablo-kap"><table class="tablo mobil-kart"><thead><tr><th>Yıl</th><th class="sayi">İş</th><th class="sayi">Ciro (KDV hariç)</th><th class="sayi kar-bilgi">Maliyet</th><th class="sayi kar-bilgi">Kâr</th><th class="sayi">Tahsilat</th><th class="sayi">Yıl sonu bakiye</th></tr></thead><tbody>
        ${c.yillik.length ? c.yillik.map((y) => html`<tr><td class="ana-hucre" data-et="">${y.yil}</td><td class="sayi" data-et="İş">${y.is_sayisi}</td><td class="sayi" data-et="Ciro">${para(y.ciro_kdv_haric)}</td>
          <td class="sayi kar-bilgi" data-et="Maliyet">${para(y.maliyet)}</td><td class="sayi kar-bilgi" data-et="Kâr">${para(y.kar)}</td><td class="sayi" data-et="Tahsilat">${para(y.tahsilat)}</td><td class="sayi" data-et="Bakiye">${bakiyeHucre(y.yil_sonu_bakiye)}</td></tr>`)
          : html`<tr><td colspan="7" class="bos-durum">Henüz satış yok</td></tr>`}</tbody></table></div></div>`);
    } else {
      k.innerHTML = String(html`<div class="kart"><div class="kart-govde"><dl class="bilgi-liste">
        <dt>Ünvan</dt><dd>${c.unvan}</dd><dt>Tür</dt><dd>${{ musteri: 'Müşteri', tedarikci: 'Tedarikçi', her_ikisi: 'Müşteri + Tedarikçi' }[c.tip]}</dd>
        <dt>Yetkili</dt><dd>${c.yetkili || '-'}</dd><dt>Telefon</dt><dd>${telLink(c.telefon) || '-'} ${c.telefon2 ? html` · ${telLink(c.telefon2)}` : ''}</dd>
        <dt>E-posta</dt><dd>${c.eposta || '-'}</dd><dt>Adres</dt><dd>${c.adres || '-'} ${[c.ilce, c.il].filter(Boolean).join(' / ')}</dd>
        <dt>Vergi</dt><dd>${[c.vergi_dairesi, c.vergi_no].filter(Boolean).join(' · ') || '-'}</dd><dt>Notlar</dt><dd style="white-space:pre-wrap">${c.notlar || '-'}</dd>
        <dt>Toplam borç</dt><dd>${para(c.toplam_borc)}</dd><dt>Toplam alacak</dt><dd>${para(c.toplam_alacak)}</dd>
        <dt>Son tahsilat</dt><dd>${c.son_tahsilat ? tarih(c.son_tahsilat) : '-'}</dd></dl></div></div>`);
    }
  }

  el.addEventListener('click', async (e) => {
    const s = e.target.closest('[data-sekme]');
    if (s) { sekme = s.dataset.sekme; return ciz(); }
    const rs = e.target.closest('[data-resmi]');
    if (rs) { if (await resmiDetay(Number(rs.dataset.resmi))) ciz(); return; }
    if (e.target.closest('[data-resmi-elle]')) { if (await elleKayit({ yon: 'satis', cari: c })) { bildir('Kaydedildi.', 'basari'); ciz(); } return; }
    const bs = e.target.closest('[data-ba-sil]');
    if (bs) {
      e.stopPropagation();
      if (!(await onayla(html`<b>${bs.dataset.baSil}</b> silinsin mi? Cari bakiyesinden düşülür.`, { evet: 'Sil', tehlike: true }))) return;
      try { await api.del(`/cariler/${c.id}/borc-alacak/${encodeURIComponent(bs.dataset.baSil)}`); bildir('Fiş silindi.', 'basari'); ctx.yenile(); } catch (err) { bildir(err.message, 'hata'); }
      return;
    }
    const g = e.target.closest('[data-git]');
    if (g) return ctx.git(g.dataset.git);
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    try {
      if (a === 'tahsilat' || a === 'odeme') { if (await finansPenceresi(a, { cari: c })) ctx.yenile(); }
      else if (a === 'duzenle') { if (await cariFormu(c)) ctx.yenile(); }
      else if (a === 'sil') { if (await silOnay('cari', c.id)) ctx.kapatVeGit('cariler'); }
      else if (a === 'is') { const r = await yeniIsPenceresi(ctx, { cari: c, havuza: true }); if (r) ctx.git(`is/${r.id}`); }
      else if (a === 'b2b') { const { bayiPaneliPenceresi } = await import('./pctoplama.js'); await bayiPaneliPenceresi(c); }
      else if (a === 'fis') { const r = await api.post('/fisler', { cari_id: c.id }); ctx.git(`fis/${r.id}`); }
      else if (a === 'teklif' || a === 'proforma') { const { yeniBelge } = await import('./teklifler.js'); yeniBelge(ctx, a, c); }
      else if (a === 'borcalacak') {
        const r = await pencere({
          baslik: '± Borç / alacak fişi',
          kaydetMetin: 'Kaydet',
          icerik: html`<div class="ba-tur" role="radiogroup" aria-label="Fiş türü">
              <label><input type="radio" name="tur" value="borc" ${c.tip !== 'tedarikci' ? 'checked' : ''}><span><b>Borç fişi</b><small>Cari size borçlanır</small></span></label>
              <label><input type="radio" name="tur" value="alacak" ${c.tip === 'tedarikci' ? 'checked' : ''}><span><b>Alacak fişi</b><small>Cari alacaklanır</small></span></label></div>
            <div class="satir2"><label class="alan"><span>Tutar</span><input name="tutar" inputmode="decimal" placeholder="0,00" required autofocus></label>
              <label class="alan"><span>Tarih</span><input type="date" name="tarih" value="${bugunStr()}"></label></div>
            <label class="kutu-sec"><input type="checkbox" name="kdv" value="1"> + KDV (%20)</label>
            <label class="alan"><span>Açıklama</span><textarea name="aciklama" rows="3" placeholder="Örn: Ekim ayı bakım ücreti"></textarea></label>
            <div class="ba-toplam soluk" data-ba-toplam></div>`,
          acildi: (d) => {
            const g = () => { const t = sayiCoz(d.querySelector('[name=tutar]').value); const k = d.querySelector('[name=kdv]').checked;
              const tur = d.querySelector('[name=tur]:checked')?.value;
              d.querySelector('[data-ba-toplam]').innerHTML = t ? `${tur === 'alacak' ? 'Cari alacaklanacak' : 'Cari borçlanacak'}: <b>${para(k ? t * 1.2 : t)}</b>${k ? ` (KDV ${para(t * 0.2)})` : ''}` : ''; };
            d.addEventListener('input', g); d.addEventListener('change', g);
          },
          kaydet: async (v) => {
            const t = sayiCoz(v.tutar); if (!t || t <= 0) throw new Error('Tutar girin.');
            return api.post(`/cariler/${c.id}/borc-alacak`, { tur: v.tur, tutar: t, tarih: v.tarih, kdv: !!v.kdv, aciklama: v.aciklama });
          },
        });
        if (r) { bildir(`${r.belge_no} kaydedildi.`, 'basari'); ctx.yenile(); }
      }
      else if (a === 'devir') await devirPenceresi();
    } catch (err) { bildir(err.message, 'hata'); }
  });

  // Devir / düzeltme: girilmiş devirler listelenir (✎ düzelt, 🗑 sil), altta yeni devir
  async function devirPenceresi(duzenleId = null) {
    let liste = await api.get(`/cariler/${c.id}/devirler`);
    let degisti = false;
    let duzenle = duzenleId ? liste.find((x) => String(x.id) === String(duzenleId)) : null;
    const formHtml = () => html`<div class="satir2"><label class="alan"><span>${duzenle ? 'Doğru tutar' : 'Tutar'}</span><input name="tutar" inputmode="decimal" placeholder="Örn: 1.500 veya -250" value="${duzenle ? sayiGiris(duzenle.tutar) : ''}" required></label>
        <label class="alan"><span>Tarih</span><input type="date" name="tarih" value="${duzenle ? String(duzenle.tarih).slice(0, 10) : bugunStr()}"></label></div>
      <label class="alan"><span>Açıklama</span><input name="aciklama" value="${duzenle ? duzenle.aciklama || '' : 'Devir bakiyesi'}"></label>`;
    const listeHtml = () => (liste.length ? html`<div class="devir-liste"><b>Girilmiş devirler</b>${liste.map((x) => html`<div class="devir-satir ${duzenle && duzenle.id === x.id ? 'secili' : ''}">
        <span>${tarih(x.tarih)}</span><span class="soluk">${x.aciklama || ''}</span><b class="${Number(x.tutar) >= 0 ? '' : 'negatif'}">${Number(x.tutar) >= 0 ? '+' : '−'}${paraSade(Math.abs(Number(x.tutar)))}</b>
        <button type="button" class="btn ikincil kucuk" data-dv-duz="${x.id}" title="Düzelt">✎ Düzelt</button><button type="button" class="btn-ikon" data-dv-sil="${x.id}" title="Sil" aria-label="Sil">🗑</button></div>`)}</div>` : '');
    const ciz2 = (d) => {
      d.querySelector('[data-dv-liste]').innerHTML = String(listeHtml());
      d.querySelector('[data-dv-form]').innerHTML = String(formHtml());
      d.querySelector('[data-dv-baslik]').textContent = duzenle ? `${tarih(duzenle.tarih)} tarihli devri düzelt` : 'Yeni devir / düzeltme';
      const k = d.querySelector('button[type=submit]'); if (k) k.textContent = duzenle ? 'Düzeltmeyi kaydet' : 'Kaydet';
    };
    const r = await pencere({
      baslik: 'Devir / bakiye düzeltme', kaydetMetin: duzenle ? 'Düzeltmeyi kaydet' : 'Kaydet',
      icerik: html`<div class="bilgi-kutu">Eski programdan açılış bakiyesi. <b>+</b> tutar: cari size borçlanır, <b>−</b> tutar: cari alacaklanır. Yanlış girdiğiniz devri listeden <b>✎ Düzelt</b> ya da <b>🗑</b> ile düzeltin.</div>
        <div data-dv-liste>${listeHtml()}</div><h4 class="devir-baslik" data-dv-baslik>${duzenle ? 'Devri düzelt' : 'Yeni devir / düzeltme'}</h4><div data-dv-form>${formHtml()}</div>`,
      acildi: (d) => {
        if (duzenle) ciz2(d);
        d.addEventListener('click', async (e) => {
          const dz = e.target.closest('[data-dv-duz]');
          if (dz) { duzenle = liste.find((x) => String(x.id) === dz.dataset.dvDuz); ciz2(d); d.querySelector('[name=tutar]').focus(); d.querySelector('[name=tutar]').select(); return; }
          const sl = e.target.closest('[data-dv-sil]');
          if (sl) {
            const x = liste.find((y) => String(y.id) === sl.dataset.dvSil);
            if (!(await onayla(`${tarih(x.tarih)} tarihli ${paraSade(Math.abs(Number(x.tutar)))} ₺ devir silinsin mi? Bakiye buna göre değişir.`, { evet: 'Sil', tehlike: true }))) return;
            try { await api.del(`/cariler/${c.id}/devir/${x.id}`); degisti = true; bildir('Devir silindi.', 'basari', 2000); }
            catch (err) { return bildir(err.message, 'hata'); }
            liste = await api.get(`/cariler/${c.id}/devirler`); if (duzenle?.id === x.id) duzenle = null; ciz2(d);
          }
        });
      },
      kaydet: async (v) => {
        const t = sayiCoz(v.tutar); if (!t) throw new Error('Tutar girin.');
        if (duzenle) await api.put(`/cariler/${c.id}/devir/${duzenle.id}`, { ...v, tutar: t });
        else await api.post(`/cariler/${c.id}/devir`, { ...v, tutar: t });
        return true;
      },
    });
    if (r) bildir(duzenle ? 'Devir düzeltildi.' : 'Kaydedildi.', 'basari');
    if (r || degisti) ctx.yenile();
  }
  await ciz();
}
