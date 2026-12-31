// Yeni dönem temizliği (136): düğme yok; db/055 güncellemede bir kez çalışır. Cari kartlar + notlar kalır, gerisi silinir, arşiv_2026 şemasına kopyalanır
const fs = require('fs'); const zlib = require('zlib');
const { execSync } = require('child_process');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
const DOSYA = process.env.DOSYA_KLASOR || '/tmp/st_dosya';
let hata = 0; const kontrol = (ad, k, ek) => { console.log(`${k ? '✓' : '✗'} ${ad}${!k && ek !== undefined ? ' → ' + JSON.stringify(ek) : ''}`); if (!k) hata++; };
const psql = (sql) => execSync(`psql -h /tmp -p 5544 -U postgres -d servis -qAtc "${sql}"`).toString().trim();
(async () => {
  const b = await chromium.launch(); const hatalar = [];
  const giris = async (c, ad, sifre) => {
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', ad); await p.fill('[name=sifre]', sifre); await p.click('#giris-form button');
    await p.waitForTimeout(1500); return p;
  };
  const p = await giris(await b.newContext({ viewport: { width: 1280, height: 900 } }), 'patron', '12345678');
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  const tamam = (r, ad) => { if (r.s >= 300) console.log('  (tohum)', ad, r.s, JSON.stringify(r.j).slice(0, 160)); return r.j; };
  // ---- Tohum veri ----
  const c1 = tamam(await y('POST', '/cariler', { unvan: 'Deneme Kırtasiye', tip: 'musteri', devir_bakiye: 1500, devir_tarih: '2026-01-01' }), 'cari1');
  const c2 = tamam(await y('POST', '/cariler', { unvan: 'Toptan Bilgisayar', tip: 'tedarikci' }), 'cari2');
  const u = tamam(await y('POST', '/urunler', { ad: 'HP 106A Toner', kod: 'W1106A', birim: 'Adet', onerilen_satis: 900, alis_fiyat: 600, acilis_stok: 10 }), 'urun');
  const f = tamam(await y('POST', '/fisler', { cari_id: c1.id }), 'fis');
  tamam(await y('PUT', `/fisler/${f.id}`, { satirlar: [{ tip: 'urun', urun_id: u.id, aciklama: u.ad, miktar: 2, birim: 'Adet', birim_fiyat: 900, kdv_orani: 20 }] }), 'fis satır');
  tamam(await y('POST', `/fisler/${f.id}/onayla`, {}), 'fis onay');
  tamam(await y('POST', '/alislar', { cari_id: c2.id, belge_no: 'ALS-1', satirlar: [{ urun_id: u.id, aciklama: u.ad, miktar: 5, birim: 'Adet', birim_fiyat: 600, kdv_orani: 20 }] }), 'alış');
  tamam(await y('POST', '/teklifler', { cari_id: c1.id, satirlar: [{ tip: 'urun', urun_id: u.id, aciklama: u.ad, miktar: 1, birim: 'Adet', birim_fiyat: 900, kdv_orani: 20 }] }), 'teklif');
  const hesap = (await y('GET', '/hesaplar')).j[0] || tamam(await y('POST', '/hesaplar', { ad: 'Kasa', tur: 'kasa' }), 'hesap');
  tamam(await y('POST', '/finans/tahsilat', { cari_id: c1.id, hesap_id: hesap.id, tutar: 500 }), 'tahsilat');
  const is1 = tamam(await y('POST', '/isler', { baslik: 'Yazıcı bakımı', cari_id: c1.id }), 'iş');
  tamam(await y('POST', `/isler/${is1.id}/malzeme`, { urun_id: u.id, miktar: 1 }), 'malzeme');
  const veri = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 200; c.height = 150; const x = c.getContext('2d'); x.fillStyle = '#09f'; x.fillRect(0, 0, 200, 150); return c.toDataURL('image/jpeg', .8); });
  tamam(await y('POST', `/isler/${is1.id}/foto`, { veri, foto: veri }), 'iş foto');
  tamam(await y('POST', '/dis-servis', { cari_id: c1.id, cihaz: 'Epson L3150', servis_yeri: 'Epson yetkili' }), 'dış servis');
  tamam(await y('POST', '/envanter', { cari_id: c1.id, tur: 'Yazıcı', marka: 'HP', model: 'M28' }), 'envanter');
  const n1 = tamam(await y('POST', '/not-defteri', { metin: 'Bağlı not', fotolar: [] }), 'not');
  tamam(await y('POST', `/not-defteri/${n1.id}/foto`, { veri }), 'not foto');
  await y('POST', '/not-defteri', { metin: 'İkinci not', fotolar: [] });
  psql(`UPDATE notlar SET is_id = ${is1.id} WHERE id = ${n1.id}`);
  await y('POST', '/teklif-calisma', { ad: 'Kalem', a_fiyat: 10 });
  await y('POST', '/uyumluluk', { cihaz: 'HP M28', urun_id: u.id });
  psql("INSERT INTO resmi_faturalar (yon, belge_no, tarih, karsi_unvan, toplam) VALUES ('alis', 'ABC2026000000001', current_date, 'Tedarikçi AŞ', 1200)");
  const isFoto = psql(`SELECT dosya_yolu FROM is_fotograflari LIMIT 1`);
  const notFoto = psql(`SELECT dosya_yolu FROM not_fotograflari LIMIT 1`);
  const say = () => JSON.parse(psql(`SELECT row_to_json(x) FROM (SELECT (SELECT count(*) FROM urunler) AS urun, (SELECT count(*) FROM cari_hareketler) AS cari_hareket,
      (SELECT count(*) FROM isler) AS is, (SELECT count(*) FROM satis_fisleri) AS fis, (SELECT count(*) FROM alis_faturalari) AS alis,
      (SELECT count(*) FROM teklifler) AS teklif, (SELECT count(*) FROM finans_hareketleri) AS finans, (SELECT count(*) FROM resmi_faturalar) AS efatura,
      (SELECT count(*) FROM envanter) AS cihaz, (SELECT count(*) FROM cariler) AS cari, (SELECT count(*) FROM notlar) AS notlar,
      (SELECT count(*) FROM dis_servis) + (SELECT count(*) FROM teklif_calisma) + (SELECT count(*) FROM urun_uyumluluk) AS diger) x`));
  const once = say();
  kontrol('tohum veri hazır', once.urun >= 1 && once.cari_hareket >= 2 && once.is >= 1 && once.fis >= 1 && once.finans >= 1 && once.cihaz >= 1 && once.efatura >= 1, once);
  kontrol('ayarlarda düğme / sekme yok', !(await p.evaluate(async () => { location.hash = '#/ayarlar'; await new Promise((r) => setTimeout(r, 900)); return !!document.querySelector('[data-s="yeni-donem"]'); })));
  kontrol('temizlik adresi yok', (await y('POST', '/bakim/temiz-baslangic', { sifre: '12345678', onay: 'TEMİZLE' })).s === 404);
  const ekip = (await y('GET', '/ekipler')).j[0];
  await y('POST', '/kullanicilar', { ad_soyad: 'Mehmet Usta', kullanici_adi: 'mehmet', sifre: 'usta1234', rol: 'teknisyen', ekip_id: ekip.id });
  await y('POST', '/kullanicilar', { ad_soyad: 'Ayşe Muhasebe', kullanici_adi: 'ayse', sifre: 'ayse1234', rol: 'muhasebe' });
  kontrol('gizli anahtar dosyası web\'den indirilemez', (await p.evaluate(async () => (await fetch('/dosya/.gizli-anahtar')).status)) === 404);
  // ---- Güncelleme: 055 bir kez çalışır (ilk kurulumda boş veritabanında çalışmıştı; yeniden uygulatıyoruz) ----
  psql("DELETE FROM sema_gecmisi WHERE dosya = '055_yeni_donem_temizligi.sql'");
  execSync('bash /tmp/koru.sh');
  const z = say();
  kontrol('stok, cari hareket, iş, fiş, alış, teklif, kasa, e-fatura, cihaz, diğerleri sıfır', [z.urun, z.cari_hareket, z.is, z.fis, z.alis, z.teklif, z.finans, z.efatura, z.cihaz, z.diger].every((x) => x === 0), z);
  kontrol('cari kartlar kaldı', z.cari === once.cari, [z.cari, once.cari]);
  kontrol('notlar kaldı (iş bağlantısı kalktı)', z.notlar === once.notlar && psql('SELECT count(*) FROM notlar WHERE is_id IS NOT NULL') === '0');
  kontrol('not fotoğrafı kaydı ve dosyası duruyor', psql('SELECT count(*) FROM not_fotograflari') === '1' && fs.existsSync(`${DOSYA}/${notFoto}`));
  kontrol('kullanıcılar ve kasa tanımı duruyor', Number(psql('SELECT count(*) FROM kullanicilar')) === 3 && Number(psql('SELECT count(*) FROM hesaplar')) >= 1);
  kontrol('tetikleyiciler yeniden açık', psql("SELECT count(*) FROM pg_trigger WHERE tgenabled = 'D' AND NOT tgisinternal") === '0');
  kontrol('arşiv şemasında silinenler duruyor', Number(psql('SELECT count(*) FROM arsiv_2026.urunler')) === once.urun && Number(psql('SELECT count(*) FROM arsiv_2026.cari_hareketler')) === once.cari_hareket && psql('SELECT count(*) FROM arsiv_2026.notlar_is_baglari') === '1');
  kontrol('masaüstü baştan kopyalayacak (eşitleme günlüğü sıfırlandı)', Number(psql('SELECT count(*) FROM es_gunluk')) <= 3);
  kontrol('bir daha çalışmaz (sema_gecmisi kaydı)', psql("SELECT count(*) FROM sema_gecmisi WHERE dosya = '055_yeni_donem_temizligi.sql'") === '1');
  await y('POST', '/urunler', { ad: 'Yeni kart', birim: 'Adet' });
  execSync('bash /tmp/koru.sh');
  kontrol('yeniden başlatınca yeni veri silinmez', psql("SELECT count(*) FROM urunler WHERE ad = 'Yeni Kart' OR ad = 'Yeni kart'") === '1');
  await p.reload(); await p.waitForTimeout(1500);
  // Sonrası: devir ve yeni kayıtlar
  const cari = (await y('GET', `/cariler/${c1.id}`)).j;
  kontrol('cari bakiyesi sıfır', Number(cari.bakiye ?? cari.cari?.bakiye ?? 0) === 0, cari.bakiye ?? cari.cari?.bakiye);
  kontrol('devir girilebiliyor', (await y('POST', `/cariler/${c1.id}/devir`, { tutar: 2750, tarih: '2026-12-31' })).s === 200);
  const yeniU = (await y('POST', '/urunler', { ad: 'Yeni Toner', birim: 'Adet' })).j;
  const yf = (await y('POST', '/fisler', { cari_id: c1.id })).j;
  await y('PUT', `/fisler/${yf.id}`, { satirlar: [{ tip: 'urun', urun_id: yeniU.id, aciklama: 'Yeni Toner', miktar: 1, birim: 'Adet', birim_fiyat: 100, kdv_orani: 20 }] });
  const onay = (await y('POST', `/fisler/${yf.id}/onayla`, {})).j;
  const fno = (await y('GET', `/fisler/${yf.id}`)).j.fis_no;
  kontrol('fiş numarası baştan başladı', /0*1$/.test(String(fno)), [fno, onay]);
  kontrol('sayfa hatası yok', !hatalar.length, hatalar);
  await b.close(); process.exit(hata ? 1 : 0);
})();
