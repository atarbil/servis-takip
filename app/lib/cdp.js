'use strict';
// Başsız Chromium'u DevTools protokolüyle (boru üzerinden) sürmek için küçük yardımcı. Bağımlılık yok.
// pdf.js ağ kapalı kullanır; b2b.js (bayi panelleri) ağ açık kullanır.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ADAYLAR = [process.env.CHROMIUM_YOL, '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome'].filter(Boolean);
const tarayiciYolu = () => ADAYLAR.find((y) => { try { fs.accessSync(y, fs.constants.X_OK); return true; } catch { return false; } });

// Yeni, ayrı profilli bir Chromium açar ve bir sekmeye bağlanır.
async function ac({ sure = 120000 } = {}) {
  const yol = tarayiciYolu();
  if (!yol) throw Object.assign(new Error('Sunucuda Chromium kurulu değil. Programı güncelleyin.'), { durum: 503 });
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'st-cdp-'));
  const c = spawn(yol, ['--headless=new', '--remote-debugging-pipe', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--mute-audio', '--hide-scrollbars',
    '--lang=tr-TR', '--window-size=1400,1000', `--user-data-dir=${profil}`, 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  const yaz = c.stdio[3]; const oku = c.stdio[4];
  // Tarayıcı kapanınca borular ECONNRESET/EPIPE verebilir: sunucuyu düşürmesin
  for (const b of c.stdio) b?.on?.('error', () => {});
  let no = 0; const bekleyen = new Map(); const dinleyici = new Set(); let tampon = Buffer.alloc(0); let hataMetni = ''; let bitti = false;
  c.stderr.on('data', (d) => { hataMetni = (hataMetni + d).slice(-2000); });
  oku.on('data', (d) => {
    tampon = Buffer.concat([tampon, d]);
    let i;
    while ((i = tampon.indexOf(0)) >= 0) {
      let m; try { m = JSON.parse(tampon.subarray(0, i).toString('utf8')); } catch { m = {}; }
      tampon = tampon.subarray(i + 1);
      if (m.id) { const b = bekleyen.get(m.id); if (b) { bekleyen.delete(m.id); if (m.error) b.red(new Error(m.error.message)); else b.coz(m.result); } } else if (m.method) for (const f of dinleyici) f(m);
    }
  });
  const kapan = new Promise((coz) => c.on('exit', () => { bitti = true; for (const b of bekleyen.values()) b.red(new Error(`Tarayıcı kapandı. ${hataMetni.split('\n').filter(Boolean).slice(-1)[0] || ''}`)); bekleyen.clear(); coz(); }));
  c.on('error', () => {});
  const gonder = (method, params = {}, sessionId) => new Promise((coz, red) => {
    if (bitti) { red(new Error('Tarayıcı kapalı.')); return; }
    const id = ++no; bekleyen.set(id, { coz, red });
    yaz.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
  });
  const zaman = setTimeout(() => { try { c.kill('SIGKILL'); } catch { /* */ } }, sure);
  const kapat = async () => {
    clearTimeout(zaman);
    try { await Promise.race([gonder('Browser.close'), new Promise((r) => setTimeout(r, 1500))]); } catch { /* */ }
    try { c.kill('SIGKILL'); } catch { /* */ }
    await Promise.race([kapan, new Promise((r) => setTimeout(r, 2000))]);
    fs.rm(profil, { recursive: true, force: true }, () => {});
  };
  try {
    const { targetId } = await gonder('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await gonder('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => gonder(m, p, sessionId);
    await s('Page.enable'); await s('Runtime.enable');
    const olay = (ad, ms = 30000) => new Promise((coz) => {
      const f = (m) => { if (m.sessionId === sessionId && m.method === ad) { dinleyici.delete(f); clearTimeout(t); coz(m.params); } };
      const t = setTimeout(() => { dinleyici.delete(f); coz(null); }, ms);
      dinleyici.add(f);
    });
    // Sayfayı açar, yüklenmesini bekler
    const git = async (url, ms = 45000) => {
      const yuklendi = olay('Page.loadEventFired', ms);
      const r = await s('Page.navigate', { url });
      if (r.errorText) throw new Error(`${url} açılamadı (${r.errorText}).`);
      await yuklendi;
    };
    // Sayfada ifade çalıştırır (await destekli), sonucu JSON olarak döndürür
    const degerlendir = async (ifade, ms = 30000) => {
      const r = await s('Runtime.evaluate', { expression: `(async () => { ${ifade} })()`, awaitPromise: true, returnByValue: true, timeout: ms });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0] || r.exceptionDetails.text || 'Sayfa betiği hata verdi.');
      return r.result?.value;
    };
    // Koşul sağlanana kadar bekler (ör. ürün satırları yüklenene kadar)
    const bekle = async (ifade, ms = 20000) => {
      const son = Date.now() + ms;
      while (Date.now() < son) { if (await degerlendir(`return !!(${ifade});`).catch(() => false)) return true; await new Promise((r) => setTimeout(r, 400)); }
      return false;
    };
    return { s, git, degerlendir, bekle, olay, kapat, url: () => degerlendir('return location.href;') };
  } catch (e) { await kapat(); throw e; }
}

module.exports = { ac, tarayiciYolu };
