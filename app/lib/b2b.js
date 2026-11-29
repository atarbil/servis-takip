'use strict';
// Tedarikçi bayi panellerinden (ivent2b.com, pcbayi.com) stok ve fiyat listesini çeker.
// Sunucudaki başsız Chromium ile bayi hesabıyla giriş yapılır; şifreler lib/sifre.js ile şifreli saklanır.
// Her gün 08:00'den sonra bir kez kendiliğinden, ayrıca PC toplama sayfasındaki "Şimdi güncelle" ile çalışır.
const cdp = require('./cdp');
const { coz } = require('./sifre');
const { bugun } = require('./yardim');

const stokSayi = (s) => { const n = parseInt(String(s || '').replace(/[^\d]/g, ''), 10); return Number.isFinite(n) ? n : 0; };
const fiyatSayi = (s) => { const t = String(s || '').replace(/[^\d.,]/g, ''); if (!t) return null; const n = parseFloat(t.includes(',') ? t.replace(/\./g, '').replace(',', '.') : t); return Number.isFinite(n) ? n : null; };

// ---------- ivent2b.com ----------
const IVENT = process.env.IVENT_URL || 'https://ivent2b.com'; // testte sahte sunucu
const PCBAYI = process.env.PCBAYI_URL || 'https://www.pcbayi.com';
const IVENT_KATEGORI = [
  ['islemci', 52328], ['sogutucu', 52331], ['anakart', 52333], ['anakart', 52335], ['ekran_karti', 52337], ['ekran_karti', 52338],
  ['ram', 52362], ['ssd', 52351], ['kasa', 52365], ['guc', 52366],
];
// Ürün tablosunu okuyan sayfa betiği (Livewire ile yüklenen satırlar)
const IVENT_OKU = `return [...document.querySelectorAll('.table-row[wire\\\\:key]')].map((x) => {
  const h = x.querySelectorAll(':scope > .table-cell'); const a = h[3] && h[3].querySelector('a');
  return { no: x.getAttribute('wire:key'), ad: a ? a.textContent.trim() : '', kod: ((h[3] && h[3].querySelector('small') || {}).textContent || '').replace('Üretici Kodu:', '').trim(),
    stok: (h[4] && h[4].textContent || '').trim(), fiyat: (h[5] && h[5].textContent || '').trim(), url: a ? a.href : null };
}).filter((x) => x.ad);`;

async function ivent(t, { kullanici, sifre }, log) {
  await t.git(`${IVENT}/login`);
  const form = await t.bekle(`document.querySelector('input[name=email]') && document.querySelector('input[name=password]')`, 20000);
  if (!form) throw new Error('ivent giriş sayfası açılamadı.');
  const yuklendi = t.olay('Page.loadEventFired', 40000);
  await t.degerlendir(`const e = document.querySelector('input[name=email]'), p = document.querySelector('input[name=password]');
    e.value = ${JSON.stringify(kullanici)}; p.value = ${JSON.stringify(sifre)}; p.form.submit(); return 1;`);
  await yuklendi;
  const hesap = await t.degerlendir(`const r = await fetch('/account', { credentials: 'include' }); return r.url;`);
  if (/\/login/.test(hesap)) {
    const mesaj = await t.degerlendir(`return (document.querySelector('.invalid-feedback, .alert, .text-red-500, [role=alert]') || {}).textContent || '';`).catch(() => '');
    throw new Error(`ivent girişi başarısız${mesaj.trim() ? `: ${mesaj.trim().slice(0, 120)}` : ' (e-posta ya da şifre hatalı olabilir)'}.`);
  }
  log('ivent: giriş yapıldı');
  const kur = await t.degerlendir(`const m = document.body.innerText.match(/USD\\s*([\\d.,]+)/); return m ? m[1] : null;`).catch(() => null);
  const urunler = [];
  for (const [kategori, c] of IVENT_KATEGORI) {
    for (let sayfa = 1; sayfa <= 10; sayfa++) {
      await t.git(`${IVENT}/products?c=${c}&stock=0&view=2&sort=price&min=0&max=0&direction=asc&page_size=500&page=${sayfa}`);
      await t.bekle(`document.querySelector('.table-row[wire\\\\:key]') || /Ürün bulunamadı/.test(document.body.innerText)`, 25000);
      const l = (await t.degerlendir(IVENT_OKU)) || [];
      for (const x of l) {
        const fiyat = fiyatSayi(x.fiyat); if (fiyat == null) continue;
        urunler.push({ urun_no: String(x.no), kategori, kod: x.kod || null, ad: x.ad.replace(/\s+/g, ' '), stok_metin: x.stok || null, stok: stokSayi(x.stok), fiyat, para: /€/.test(x.fiyat) ? 'EUR' : /₺|TL/.test(x.fiyat) ? 'TRY' : 'USD', url: x.url });
      }
      const sonraki = await t.degerlendir(`return !![...document.querySelectorAll('a[href*="page="], button[wire\\\\:click*="gotoPage"]')].some((a) => (a.getAttribute('href') || a.getAttribute('wire:click') || '').match(/page[=(',]+\\s*${sayfa + 1}\\b/));`).catch(() => false);
      if (!l.length || !sonraki) break;
    }
    log(`ivent: ${kategori} (${c}) okundu`);
  }
  return { urunler, kur: fiyatSayi(kur) };
}

// ---------- pcbayi.com ----------
// Sitede bot koruması var; sunucudan geçilebiliyorsa giriş yapılır. Ürün listesi yapısı henüz tanımlanmadı:
// giriş başarılıysa sayfadaki kategori bağlantıları teşhis olarak saklanır, sonraki sürümde okuyucu eklenir.
async function pcbayi(t, { kullanici, sifre, cari_kod: cariKod }, log) {
  await t.git(`${PCBAYI}/login`, 60000);
  const gecti = await t.bekle(`!/Bir dakika|Güvenlik doğrulaması|Just a moment/i.test(document.title + ' ' + document.body.innerText.slice(0, 400))`, 30000);
  if (!gecti) throw Object.assign(new Error('pcbayi bot koruması sunucudan girişi engelledi.'), { teshis: 'bot-koruma' });
  // "Cari Kod ile Giriş" sekmesi (SMS ile giriş değil)
  await t.degerlendir(`const b = [...document.querySelectorAll('button, a, [role=tab], li, label')].find((x) => /cari\\s*kod\\s*ile/i.test(x.textContent || ''));
    if (b) b.click(); return 1;`).catch(() => {});
  const form = await t.bekle(`document.querySelector('input[type=password]')`, 15000);
  if (!form) throw Object.assign(new Error('pcbayi giriş formu bulunamadı.'), { teshis: (await t.degerlendir('return document.title + " | " + location.href;').catch(() => '')) });
  const yuklendi = t.olay('Page.loadEventFired', 40000);
  const alanlar = await t.degerlendir(`const p = [...document.querySelectorAll('input[type=password]')].find((i) => i.offsetParent !== null) || document.querySelector('input[type=password]');
    const f = p.form || document;
    const gorunur = [...f.querySelectorAll('input')].filter((i) => i !== p && i.offsetParent !== null && /^(text|email|tel|number|)$/i.test(i.type));
    const etiket = (i) => [i.name, i.id, i.placeholder, i.getAttribute('aria-label'), i.closest('label')?.textContent, i.id && document.querySelector('label[for="' + i.id + '"]')?.textContent,
      i.parentElement?.previousElementSibling?.textContent, i.closest('div')?.previousElementSibling?.textContent].filter(Boolean).join(' ').toLocaleLowerCase('tr-TR');
    const kod = gorunur.find((i) => /cari|kod|code|musteri|müşteri|bayi/.test(etiket(i)) && !/posta|mail/.test(etiket(i)));
    const ep = gorunur.find((i) => i !== kod && (i.type === 'email' || /posta|mail|kullan|user/.test(etiket(i)))) || gorunur.find((i) => i !== kod);
    if (!ep) throw new Error('e-posta alanı yok');
    const yaz = (i, v) => { i.focus(); const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(i, v);
      i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); i.blur(); };
    if (kod) yaz(kod, ${JSON.stringify(cariKod || '')});
    yaz(ep, ${JSON.stringify(kullanici)}); yaz(p, ${JSON.stringify(sifre)});
    const b = [...f.querySelectorAll('button[type=submit], input[type=submit], button')].find((x) => x.offsetParent !== null && /giriş|giris|login|oturum/i.test(x.textContent || x.value || '')) || f.querySelector('button[type=submit], input[type=submit]');
    if (b) b.click(); else if (p.form) p.form.requestSubmit ? p.form.requestSubmit() : p.form.submit();
    return { kod: !!kod, alanSayisi: gorunur.length };`);
  if (!alanlar.kod && !cariKod) log('pcbayi: cari kod alanı bulunamadı');
  if (alanlar.kod && !cariKod) throw new Error('pcbayi girişi "Cari Kod" istiyor; tedarikçi kartındaki Bayi paneli\'ne cari kodu girin.');
  await yuklendi;
  await new Promise((r) => setTimeout(r, 2000));
  const durum = await t.degerlendir(`return { url: location.href, sifreVar: !!document.querySelector('input[type=password]'),
    baglantilar: [...document.querySelectorAll('a[href]')].map((a) => [a.textContent.trim().replace(/\\s+/g, ' ').slice(0, 40), a.getAttribute('href')]).filter((x) => x[0] && /işlemci|anakart|bellek|ram|ssd|ekran|kasa|güç|power|soğut|bileşen|kategori|ürün/i.test(x[0] + x[1])).slice(0, 60) };`);
  if (durum.sifreVar && /login|giris/i.test(durum.url)) throw new Error('pcbayi girişi başarısız (kullanıcı adı ya da şifre hatalı olabilir).');
  log('pcbayi: giriş yapıldı');
  throw Object.assign(new Error('pcbayi\'ye giriş yapıldı; ürün listesi okuyucusu henüz tanımlı değil (sonraki güncellemede eklenecek).'), { teshis: JSON.stringify(durum).slice(0, 4000), girisOk: true });
}

const ADAPTOR = { ivent, pcbayi };

// ---------- Güncelleme ----------
let calisan = null;
async function guncelle(db, { kaynak = null, log = () => {} } = {}) {
  if (calisan) return calisan;
  calisan = (async () => {
    const hesaplar = (await db.query(`SELECT * FROM tedarikci_b2b WHERE aktif ${kaynak ? 'AND kaynak = $1' : ''} ORDER BY kaynak`, kaynak ? [kaynak] : [])).rows;
    const sonuc = [];
    for (const h of hesaplar) {
      await db.query('UPDATE tedarikci_b2b SET son_deneme = now() WHERE cari_id = $1', [h.cari_id]);
      let t = null;
      try {
        const sifre = coz(h.sifre_sifreli);
        t = await cdp.ac({ sure: 10 * 60 * 1000 });
        const r = await ADAPTOR[h.kaynak](t, { kullanici: h.kullanici, sifre, cari_kod: h.cari_kod }, log);
        if (!r.urunler.length) throw new Error('Hiç ürün okunamadı; site yapısı değişmiş olabilir.');
        await db.islem(null, async (q) => {
          await q('DELETE FROM pc_katalog WHERE kaynak = $1', [h.kaynak]);
          const gorulen = new Set();
          for (const u of r.urunler) {
            if (gorulen.has(u.urun_no)) continue; gorulen.add(u.urun_no);
            await q(`INSERT INTO pc_katalog (kaynak, urun_no, kategori, kod, ad, stok_metin, stok, fiyat, para, url) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
              [h.kaynak, u.urun_no, u.kategori, u.kod, u.ad, u.stok_metin, u.stok, u.fiyat, u.para, u.url]);
          }
          await q('UPDATE tedarikci_b2b SET son_basari = now(), son_hata = NULL, teshis = NULL, urun_sayisi = $2 WHERE cari_id = $1', [h.cari_id, gorulen.size]);
          if (r.kur) await q(`INSERT INTO ayarlar (anahtar, deger) VALUES ('pc_kur', $1) ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger`, [String(r.kur)]);
        });
        sonuc.push({ kaynak: h.kaynak, tamam: true, urun: r.urunler.length });
      } catch (e) {
        await db.query('UPDATE tedarikci_b2b SET son_hata = $2, teshis = coalesce($3, teshis) WHERE cari_id = $1', [h.cari_id, String(e.message).slice(0, 500), e.teshis || null]);
        sonuc.push({ kaynak: h.kaynak, tamam: false, hata: e.message });
      } finally { if (t) await t.kapat(); }
    }
    return sonuc;
  })();
  try { return await calisan; } finally { calisan = null; }
}
const calisiyor = () => !!calisan;

// Her gün 08:00'den sonra bir kez (sunucu açıksa)
function zamanlayiciBaslat(db, log) {
  const SAAT = new Intl.DateTimeFormat('tr-TR', { timeZone: process.env.YEREL_SAAT_DILIMI || 'Europe/Istanbul', hour: '2-digit', hour12: false });
  const kontrol = async () => {
    if (Number(SAAT.format(new Date())) < 8 || calisan) return;
    const r = await db.query(`SELECT 1 FROM tedarikci_b2b WHERE aktif AND (son_deneme IS NULL OR (son_deneme AT TIME ZONE 'Europe/Istanbul')::date < $1::date) LIMIT 1`, [bugun()]);
    if (r.rows.length) await guncelle(db, { log }).then((s) => log(`[pc-toplama] günlük güncelleme: ${JSON.stringify(s)}`));
  };
  const z = setInterval(() => kontrol().catch((e) => log(`[pc-toplama] zamanlayıcı: ${e.message}`)), 10 * 60 * 1000);
  z.unref?.();
  setTimeout(() => kontrol().catch(() => {}), 60 * 1000).unref?.();
}

module.exports = { guncelle, calisiyor, zamanlayiciBaslat, ADAPTOR, stokSayi, fiyatSayi };
