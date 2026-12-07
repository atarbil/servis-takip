// 55: masaüstü uygulaması — yerel sunucu ana sunucuya aktarır, tüm verileri bilgisayara eşitler, sunucu kapanınca kopyadan çalışır
// Ana sunucu: 3100 (zincir sonrası). Yerel: 3199, veritabanı "yerel" (aynı PostgreSQL'de, süper kullanıcı).
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const { execFileSync, spawn } = require('child_process');
const fs = require('fs');
const UZAK = 'http://127.0.0.1:3100'; const YEREL = 'http://127.0.0.1:3199';
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
const psql = (db, sql) => execFileSync('psql', ['-h', '/tmp', '-p', '5544', '-U', 'postgres', '-d', db, '-Atc', sql]).toString().trim();
const bekle = (ms) => new Promise((r) => setTimeout(r, ms));
const bekleKadar = async (fn, sure = 20000) => { const t = Date.now(); while (Date.now() - t < sure) { try { if (await fn()) return true; } catch { /* */ } await bekle(500); } return false; };
const yerelBaslat = (ek = {}) => {
  const p = spawn('node', ['server.js'], { cwd: __dirname + '/..', env: { ...process.env, PORT: '3199', DATABASE_URL: 'postgres://masaustu:yerel123@127.0.0.1:5544/yerel', DOSYA_KLASOR: '/tmp/yerel-dosya',
    MASAUSTU_UZAK: UZAK, GUVENLI_CEREZ: '0', PC_ZAMANLAYICI: '0', MASAUSTU_GUNCELLEME: '/tmp/yerel-guncelleme.tar.gz', ...ek }, stdio: ['ignore', 'pipe', 'pipe'] });
  p.stdout.on('data', (d) => fs.appendFileSync('/tmp/yerel.log', d)); p.stderr.on('data', (d) => fs.appendFileSync('/tmp/yerel.log', d));
  return p;
};
const uzakPid = () => execFileSync('bash', ['-c', "pgrep -f 'node server.js' | while read p; do if tr '\\0' '\\n' < /proc/$p/environ | grep -q '^PORT=3100$'; then echo $p; fi; done"]).toString().trim();
(async () => {
  fs.rmSync('/tmp/yerel-dosya', { recursive: true, force: true }); fs.writeFileSync('/tmp/yerel.log', '');
  try { psql('postgres', 'DROP DATABASE IF EXISTS yerel'); } catch { /* */ }
  psql('postgres', 'CREATE DATABASE yerel');
  fs.mkdirSync('/tmp/dosyalar/es', { recursive: true }); fs.writeFileSync('/tmp/dosyalar/es/deneme.txt', 'eşitlenecek dosya');
  let yerel = yerelBaslat();
  process.on('exit', () => { try { yerel.kill('SIGKILL'); } catch { /* */ } });
  kontrol('Yerel sunucu açıldı', await bekleKadar(async () => (await fetch(`${YEREL}/yerel/durum`)).ok, 30000));
  const b = await chromium.launch(); const hatalar = [];
  const c = await b.newContext({ viewport: { width: 1400, height: 900 } }); const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
  await p.goto(YEREL); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForSelector('.ust-cubuk');
  kontrol('Giriş ana sunucuya aktarıldı (çevrimiçi)', (await (await fetch(`${YEREL}/yerel/durum`)).json()).cevrimici);
  kontrol('İlk kopya tamamlandı', await bekleKadar(async () => (await (await fetch(`${YEREL}/yerel/durum`)).json()).kopya_hazir, 60000), fs.readFileSync('/tmp/yerel.log', 'utf8').slice(-600));
  for (const t of ['cariler', 'urunler', 'isler', 'cari_hareketler', 'satis_fisleri', 'kullanicilar', 'ayarlar', 'notlar']) {
    const u = psql('servis', `SELECT count(*) FROM ${t}`); const y = psql('yerel', `SELECT count(*) FROM ${t}`);
    kontrol(`Kopya: ${t} (${u})`, u === y, { u, y });
  }
  kontrol('Silinmiş (geri alınabilir) kayıtlar da kopyada', psql('servis', 'SELECT count(*) FROM cariler WHERE silindi IS NOT NULL') === psql('yerel', 'SELECT count(*) FROM cariler WHERE silindi IS NOT NULL'));
  kontrol('Sunucu sırları kopyalanmaz', psql('yerel', 'SELECT count(*) FROM sistem_gizli') === '0');
  // Sürekli eşitleme: ana sunucuda değişiklik → birkaç saniyede bilgisayarda
  const api = (m, y, g) => p.evaluate(async ([m2, y2, g2]) => { const r = await fetch('/api' + y2, { method: m2, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g2 ? JSON.stringify(g2) : undefined }); return r.json(); }, [m, y, g]);
  const yeni = await api('POST', '/cariler', { unvan: 'Masaüstü Eşitleme Deneme Ltd', tip: 'musteri', telefon: '05321112233' });
  kontrol('Yeni cari birkaç saniyede bilgisayarda', await bekleKadar(() => psql('yerel', `SELECT count(*) FROM cariler WHERE id = ${yeni.id}`) === '1', 20000));
  psql('servis', `UPDATE cariler SET telefon = '05329998877' WHERE id = ${yeni.id}`);
  kontrol('Değişiklik eşitlenir', await bekleKadar(() => psql('yerel', `SELECT telefon FROM cariler WHERE id = ${yeni.id}`) === '05329998877', 20000));
  const silinecek = psql('servis', "INSERT INTO takvim_notlari (baslik, baslangic) VALUES ('silinecek not', now()) RETURNING id").split('\n')[0];
  await bekleKadar(() => psql('yerel', `SELECT count(*) FROM takvim_notlari WHERE id = ${silinecek}`) === '1', 15000);
  psql('servis', `DELETE FROM takvim_notlari WHERE id = ${silinecek}`);
  kontrol('Silme eşitlenir', await bekleKadar(() => psql('yerel', `SELECT count(*) FROM takvim_notlari WHERE id = ${silinecek}`) === '0', 20000));
  await fetch(`${YEREL}/yerel/esitle`, { method: 'POST' });
  kontrol('Dosyalar da bilgisayarda', fs.existsSync('/tmp/yerel-dosya/es/deneme.txt') && fs.readFileSync('/tmp/yerel-dosya/es/deneme.txt', 'utf8') === 'eşitlenecek dosya');
  // Menü → Masaüstü uygulaması penceresi
  await p.click('#kullanici-dugme, [data-menu-kullanici], .kullanici-dugme').catch(() => {});
  await p.evaluate(async () => { const m = await import('/js/masaustu.js'); m.masaustuPenceresi(); });
  const md = p.locator('dialog[open]').last(); await md.waitFor();
  const mt = await md.innerText();
  kontrol('Masaüstü penceresi: bağlı, son eşitleme, Şimdi eşitle, Uygulamayı güncelle', /Sunucuya bağlı/.test(mt) && /Son eşitleme/.test(mt) && /Şimdi eşitle/.test(mt) && /Uygulamayı güncelle/.test(mt), mt);
  await md.locator('[data-me=esitle]').click(); await bekle(1500);
  await p.screenshot({ path: '/tmp/masaustu_pencere.png' });
  await p.keyboard.press('Escape');
  // ---- Ana sunucu kapanır ----
  const pid = uzakPid(); process.kill(Number(pid), 'SIGKILL'); await bekle(1000);
  await p.reload(); await p.waitForSelector('.ust-cubuk', { timeout: 20000 }).catch(() => {});
  kontrol('Sunucu kapalıyken program bilgisayardaki kopyadan açılır', await p.isVisible('.ust-cubuk'));
  await p.waitForSelector('#baglanti-serit:not([hidden])', { timeout: 10000 }).catch(() => {});
  kontrol('"Bağlantı yok" şeridi', /Bağlantı yok/.test(await p.textContent('#baglanti-serit').catch(() => '')));
  await p.goto(`${YEREL}/#/cariler`); await p.waitForSelector('#liste tbody tr', { timeout: 15000 }).catch(() => {});
  kontrol('Cariler (yeni eklenen dahil) görünür', (await p.textContent('#liste').catch(() => '')).includes('Masaüstü Eşitleme Deneme'));
  await p.goto(`${YEREL}/#/cari/${yeni.id}`); await p.waitForSelector('.sekmeler [data-sekme]', { timeout: 15000 }).catch(() => {});
  await p.screenshot({ path: '/tmp/masaustu_cevrimdisi.png' });
  kontrol('Cari ekranı ve ekstre açılır', (await p.textContent('#sayfa').catch(() => '')).includes('Masaüstü Eşitleme Deneme'), (await p.textContent('#sayfa').catch(() => '')).slice(0, 200));
  const yaz = await p.evaluate(async () => { const m = await import('/js/api.js'); return m.api.post('/not-defteri', { metin: 'Sunucu kapalıyken masaüstünden not', fotolar: [] }); });
  kontrol('Yazma işlemi kuyruğa alınır', yaz._kuyrukta === true);
  const fis = await p.evaluate(async () => { const m = await import('/js/api.js'); try { await m.api.post('/fisler', {}); return 'gitti'; } catch (e) { return e.message; } });
  kontrol('Fiş gibi işlemler kesintide reddedilir (açıklamayla)', /Bağlantı yok/.test(fis), fis);
  // ---- Sunucu geri gelir ----
  spawn('node', ['server.js'], { cwd: __dirname + '/..', detached: true, stdio: 'ignore', env: { ...process.env, DATABASE_URL: 'postgres://servis:Gizli-%C5%9E1fre@127.0.0.1:5544/servis', DOSYA_KLASOR: '/tmp/dosyalar',
    KUR_URL: 'http://127.0.0.1:3197/tcmb_today.xml', GUVENLI_CEREZ: '0', PORT: '3100', PC_ZAMANLAYICI: '0' } }).unref();
  kontrol('Sunucu dönünce yeniden çevrimiçi', await bekleKadar(async () => (await (await fetch(`${YEREL}/yerel/durum`)).json()).cevrimici, 30000));
  await p.evaluate(() => dispatchEvent(new Event('online')));
  kontrol('Bekleyen not ana sunucuya bir kez gitti', await bekleKadar(() => psql('servis', "SELECT count(*) FROM notlar WHERE metin = 'Sunucu kapalıyken masaüstünden not'") === '1', 30000));
  await bekle(1500);
  kontrol('...ve bilgisayara geri eşitlendi', await bekleKadar(() => psql('yerel', "SELECT count(*) FROM notlar WHERE metin = 'Sunucu kapalıyken masaüstünden not'") === '1', 20000));
  // Uygulamayı güncelle: paket iner, yerel sunucu 10 koduyla çıkar (başlatıcı yenisini açar)
  const cikis = new Promise((r) => yerel.on('exit', r));
  const g = await (await fetch(`${YEREL}/yerel/guncelle`, { method: 'POST' })).json();
  kontrol('Güncelleme paketi indi', g.tamam && fs.statSync('/tmp/yerel-guncelleme.tar.gz').size > 100000, g);
  const icerik = execFileSync('tar', ['-tzf', '/tmp/yerel-guncelleme.tar.gz']).toString();
  kontrol('Paket: app/server.js, app/public, db/*.sql, masaustu/', ['app/server.js', 'app/public/js/app.js', 'db/034_esitleme.sql', 'masaustu/SURUM'].every((x) => icerik.includes(x)), icerik.split('\n').slice(0, 5));
  kontrol('Yerel sunucu 10 koduyla çıktı', (await cikis) === 10);
  kontrol('Sayfa hatası yok', !hatalar.filter((x) => !/Failed to fetch|NetworkError/.test(x)).length, hatalar);
  await b.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI'); process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
