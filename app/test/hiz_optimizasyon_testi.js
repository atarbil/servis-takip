// 19.12.2026 optimizasyonları: ürünler sayfası sayfa sayfa, fiyatlandırma sayfalı, panel özeti ön belleği + geçersizleme,
// ürün araması hazır sütunlar, havuz sınırı. Çok ürünlü veri hızlıca SQL ile eklenir.
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const { execFileSync } = require('child_process');
const psql = (sql) => execFileSync('psql', ['-h', '/tmp', '-p', '5544', '-U', 'postgres', '-d', 'servis', '-Atc', sql]).toString().trim();
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${k ? '' : ' ' + JSON.stringify(ek ?? '')}`); if (!k) hata++; };
(async () => {
  psql("INSERT INTO urunler (ad, tur, birim, onerilen_satis, kdv_orani, kod) SELECT 'Optim Ürün ' || lpad(g::text, 4, '0'), 'urun', 'Adet', 10, 20, 'OP' || g FROM generate_series(1, 750) g");
  const b = await chromium.launch(); const h = [];
  const p = await (await b.newContext({ viewport: { width: 1400, height: 900 } })).newPage(); p.on('pageerror', (e) => h.push(e.message));
  await p.goto('http://127.0.0.1:3100/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button'); await p.waitForTimeout(1500);
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  // Ürün araması
  const a1 = (await y('GET', '/urunler?q=optim%200421')).j;
  kontrol('arama hazır sütunla buluyor (kelimeler ayrı)', a1.length >= 1 && a1[0].ad === 'Optim Ürün 0421' && !('arama' in a1[0]), a1.slice(0, 2));
  kontrol('sıkışık arama (op421 → kod OP421)', (await y('GET', '/urunler?q=op421')).j.some((x) => x.kod === 'OP421'));
  const oz = (await y('GET', '/urunler?ozet=1')).j;
  kontrol('ürün özeti: toplam sayı', oz.toplam >= 750 && typeof oz.deger === 'number', oz);
  // Ürünler sayfası: önce 300, kaydırınca daha
  await p.goto('http://127.0.0.1:3100/#/urunler'); await p.waitForTimeout(1500);
  const n1 = (await p.$$('#liste tbody tr')).length;
  kontrol('ürünler sayfası ilk 300', n1 === 300, n1);
  kontrol('alt bilgi "300 / N ürün gösteriliyor"', /300 \/ \d+ ürün gösteriliyor/.test(await p.textContent('#liste tfoot')));
  await p.evaluate(() => document.querySelector('.liste-sonu').scrollIntoView()); await p.waitForTimeout(1200);
  const n2 = (await p.$$('#liste tbody tr')).length;
  kontrol('kaydırınca 300 daha', n2 === 600, n2);
  await p.fill('#q', 'optim 0750'); await p.waitForTimeout(1200);
  kontrol('arama sonrası tek ürün', (await p.$$('#liste tbody tr')).length === 1);
  // Panel özeti: ön bellek ve yazmada geçersizleme
  const o1 = (await y('GET', '/ozet')).j;
  psql("INSERT INTO notlar (metin, olusturan_id) VALUES ('ön bellek deneme', 1)"); // istek dışı değişiklik: 30 sn içinde yansımaz
  const c = await y('POST', '/cariler', { unvan: 'Ön Bellek Cari', tip: 'musteri' });
  await y('POST', '/finans/tahsilat', { cari_id: c.j.id, hesap_id: (await y('GET', '/hesaplar')).j[0].id, tutar: 50, aciklama: 'x' });
  const o2 = (await y('GET', '/ozet')).j;
  kontrol('yazma isteğinden sonra panel özeti yeniden hesaplandı', o2.son_tahsilatlar?.some((x) => x.unvan === 'Ön Bellek Cari'), o2.son_tahsilatlar);
  kontrol('özette havuz_isler (kullanılmayan) yok', !('havuz_isler' in o2) && 'vadesi_gecen' in o2 && Array.isArray(o2.vadesi_gecenler));
  void o1;
  // Fiyatlandırma sayfalı
  const fz = (await y('GET', '/fiyatlandirma?sayfali=1&limit=5')).j;
  kontrol('fiyatlandırma sayfalı yanıt', Array.isArray(fz.satirlar) && typeof fz.toplam === 'number' && 'maliyet' in fz, fz);
  await p.goto('http://127.0.0.1:3100/#/fiyatlandirma'); await p.waitForTimeout(1000);
  kontrol('fiyatlandırma sayfası açılıyor', /Fiyatlandırma bekleyen/.test(await p.textContent('#sayfa')));
  // Havuz sınırı
  kontrol('havuz limit parametresi', Array.isArray((await y('GET', '/havuz?limit=3')).j));
  kontrol('sayfa hatası yok', !h.length, h);
  await b.close(); process.exit(hata ? 1 : 0);
})();
