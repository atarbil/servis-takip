'use strict';
// Saklanan gizli bilgiler (tedarikçi bayi paneli şifreleri) için AES-256-GCM.
// Anahtar: OTURUM_GIZLI ortam değişkeninden türetilir; yoksa dosya klasöründe bir kez üretilen anahtar dosyası kullanılır.
// Böylece veritabanı yedeği tek başına şifreleri açığa çıkarmaz.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

let anahtar = null;
function anahtarAl(klasor) {
  if (anahtar) return anahtar;
  let kok = process.env.OTURUM_GIZLI;
  if (!kok) {
    const yol = path.join(klasor || process.env.DOSYA_KLASOR || '/data/dosyalar', '.gizli-anahtar');
    try { kok = fs.readFileSync(yol, 'utf8').trim(); } catch {
      kok = crypto.randomBytes(32).toString('hex');
      fs.mkdirSync(path.dirname(yol), { recursive: true });
      fs.writeFileSync(yol, kok, { mode: 0o600 });
    }
  }
  anahtar = crypto.createHash('sha256').update('servis-takip/b2b/' + kok).digest();
  return anahtar;
}

function sifrele(metin, klasor) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', anahtarAl(klasor), iv);
  const v = Buffer.concat([c.update(String(metin), 'utf8'), c.final()]);
  return ['v1', iv.toString('base64'), c.getAuthTag().toString('base64'), v.toString('base64')].join('.');
}

function coz(paket, klasor) {
  const [s, iv, etiket, v] = String(paket || '').split('.');
  if (s !== 'v1') throw new Error('Saklanan şifre okunamadı; tedarikçi kartından şifreyi yeniden girin.');
  const d = crypto.createDecipheriv('aes-256-gcm', anahtarAl(klasor), Buffer.from(iv, 'base64'));
  d.setAuthTag(Buffer.from(etiket, 'base64'));
  return Buffer.concat([d.update(Buffer.from(v, 'base64')), d.final()]).toString('utf8');
}

module.exports = { sifrele, coz };
