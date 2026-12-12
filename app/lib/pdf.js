'use strict';
// Belgeyi (yazdırma görünümündeki HTML) PDF'e çevirir: başsız Chromium, DevTools protokolü boru (pipe) üzerinden.
// Bağımlılık yok; konteynerde chromium + yazı tipi paketleri kurulu olmalı (Dockerfile).
// Güvenlik: sayfada betik çalışmaz, dış adreslere istek atılamaz (yalnız data: görseller), her iş ayrı geçici profil.
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ADAYLAR = [process.env.CHROMIUM_YOL, '/usr/bin/chromium-browser', '/usr/bin/chromium', '/opt/pw-browsers/chromium-1243/chrome-linux64/chrome'].filter(Boolean);
const tarayici = () => ADAYLAR.find((y) => { try { fs.accessSync(y, fs.constants.X_OK); return true; } catch { return false; } });
const hazirMi = () => !!tarayici();

let kuyruk = Promise.resolve();
// Aynı anda tek PDF (sunucu belleği için); sıradakiler bekler
function htmlPdf(html, sure = 45000) {
  const is = kuyruk.then(() => uret(html, sure));
  kuyruk = is.catch(() => {});
  return is;
}

function uret(html, sure) {
  const yol = tarayici();
  if (!yol) return Promise.reject(Object.assign(new Error('PDF çevirici sunucuda kurulu değil. Programı güncelleyin.'), { durum: 503 }));
  const profil = fs.mkdtempSync(path.join(os.tmpdir(), 'st-pdf-'));
  const c = spawn(yol, ['--headless=new', '--remote-debugging-pipe', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-background-networking', '--disable-sync',
    '--mute-audio', '--hide-scrollbars', `--user-data-dir=${profil}`, 'about:blank'],
  { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  const yaz = c.stdio[3]; const oku = c.stdio[4];
  // Tarayıcı kapanınca borular ECONNRESET/EPIPE verebilir: sunucuyu düşürmesin
  for (const b of c.stdio) b?.on?.('error', () => {});
  let no = 0; const bekleyen = new Map(); let tampon = Buffer.alloc(0); let hataMetni = '';
  c.stderr.on('data', (d) => { hataMetni = (hataMetni + d).slice(-2000); });
  oku.on('data', (d) => {
    tampon = Buffer.concat([tampon, d]);
    let i;
    while ((i = tampon.indexOf(0)) >= 0) {
      const m = JSON.parse(tampon.subarray(0, i).toString('utf8')); tampon = tampon.subarray(i + 1);
      const b = m.id && bekleyen.get(m.id);
      if (b) { bekleyen.delete(m.id); if (m.error) b.red(new Error(m.error.message)); else b.coz(m.result); }
    }
  });
  const gonder = (method, params = {}, sessionId) => new Promise((coz, red) => {
    const id = ++no; bekleyen.set(id, { coz, red });
    yaz.write(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }) + '\0');
  });
  let zamanlayici;
  const bitir = () => {
    clearTimeout(zamanlayici);
    try { c.kill('SIGKILL'); } catch { /* */ }
    setTimeout(() => fs.rm(profil, { recursive: true, force: true }, () => {}), 500);
  };
  const is = (async () => {
    const { targetId } = await gonder('Target.createTarget', { url: 'about:blank' });
    const { sessionId } = await gonder('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => gonder(m, p, sessionId);
    await s('Network.enable');
    await s('Network.setBlockedURLs', { urls: ['http://*', 'https://*', 'file://*', 'ftp://*', 'ws://*', 'wss://*'] });
    await s('Emulation.setScriptExecutionDisabled', { value: true });
    await s('Page.enable');
    const { frameTree } = await s('Page.getFrameTree');
    await s('Page.setDocumentContent', { frameId: frameTree.frame.id, html });
    // Görseller (data:) ve yazı tipleri yüklensin
    await s('Runtime.evaluate', { expression: `Promise.race([Promise.all([document.fonts.ready, ...Array.from(document.images).map((i) => i.complete ? 0 : new Promise((r) => { i.onload = i.onerror = r; }))]), new Promise((r) => setTimeout(r, 5000))]).then(() => 1)`, awaitPromise: true }).catch(() => {});
    const { data } = await s('Page.printToPDF', { printBackground: true, preferCSSPageSize: true, displayHeaderFooter: false, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 });
    gonder('Browser.close').catch(() => {});
    return Buffer.from(data, 'base64');
  })();
  const zaman = new Promise((_, red) => { zamanlayici = setTimeout(() => red(new Error('PDF oluşturma zaman aşımına uğradı.')), sure); });
  const cikis = new Promise((_, red) => c.on('exit', (k) => red(new Error(`PDF çevirici kapandı (${k}). ${hataMetni.split('\n').filter(Boolean).slice(-2).join(' ')}`))));
  c.on('error', () => {});
  return Promise.race([is, zaman, cikis]).finally(bitir);
}

// Uygulamanın yazdırma stilleriyle tam sayfa: #yazdir-alani yazdırma kurallarıyla aynı görünür
let css = null;
function sayfa(govde, cssYolu, baslik = '') {
  if (css == null) { try { css = fs.readFileSync(cssYolu, 'utf8'); } catch { css = ''; } }
  const temiz = String(govde)
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${String(baslik).replace(/[<>&"]/g, '')}</title><style>${css}</style></head><body><div id="yazdir-alani">${temiz}</div></body></html>`;
}

module.exports = { htmlPdf, sayfa, hazirMi };
