'use strict';
// Web Push (bağımlılıksız): RFC 8291 (aes128gcm içerik şifreleme) + RFC 8292 (VAPID).
// Telefon / tarayıcı bildirim aboneliğine (endpoint, p256dh, auth) uygulama kapalıyken bile bildirim gönderir.
const crypto = require('crypto');

const b64u = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64uCoz = (s) => Buffer.from(String(s).replace(/-/g, '+').replace(/_/g, '/'), 'base64');
const hmac = (anahtar, veri) => crypto.createHmac('sha256', anahtar).update(veri).digest();

// VAPID anahtar çifti (P-256). ozel: PKCS8 PEM, acik: sıkıştırılmamış nokta (65 bayt) base64url
function vapidUret() {
  const { privateKey, publicKey } = crypto.generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const jwk = publicKey.export({ format: 'jwk' });
  const acik = Buffer.concat([Buffer.from([4]), b64uCoz(jwk.x), b64uCoz(jwk.y)]);
  return { ozel: privateKey.export({ format: 'pem', type: 'pkcs8' }), acik: b64u(acik) };
}

// RFC 8291 §3: içerik şifreleme. test için asOzel (ham 32 bayt) ve tuz verilebilir.
function sifrele(veri, { p256dh, auth }, { asOzel = null, tuz = null } = {}) {
  const uaAcik = b64uCoz(p256dh); const authSir = b64uCoz(auth);
  const ecdh = crypto.createECDH('prime256v1');
  if (asOzel) ecdh.setPrivateKey(asOzel); else ecdh.generateKeys();
  const asAcik = ecdh.getPublicKey();
  const ortak = ecdh.computeSecret(uaAcik);
  const salt = tuz || crypto.randomBytes(16);
  // IKM = HKDF(auth_secret, ecdh_secret, "WebPush: info\0" || ua_public || as_public, 32)
  const prkKey = hmac(authSir, ortak);
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from('WebPush: info\0'), uaAcik, asAcik, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: aes128gcm\0'), Buffer.from([1])])).subarray(0, 16);
  const nonce = hmac(prk, Buffer.concat([Buffer.from('Content-Encoding: nonce\0'), Buffer.from([1])])).subarray(0, 12);
  const c = crypto.createCipheriv('aes-128-gcm', cek, nonce);
  const sifreli = Buffer.concat([c.update(Buffer.concat([Buffer.from(veri), Buffer.from([2])])), c.final(), c.getAuthTag()]);
  const rs = Buffer.alloc(4); rs.writeUInt32BE(4096);
  return Buffer.concat([salt, rs, Buffer.from([asAcik.length]), asAcik, sifreli]);
}

// RFC 8292: VAPID JWT (ES256)
function vapidBaslik(endpoint, { ozel, acik, konu }) {
  const aud = new URL(endpoint).origin;
  const bas = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const govde = b64u(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: konu || 'mailto:info@example.com' }));
  const imza = crypto.sign('sha256', Buffer.from(`${bas}.${govde}`), { key: ozel, dsaEncoding: 'ieee-p1363' });
  return `vapid t=${bas}.${govde}.${b64u(imza)}, k=${acik}`;
}

// Gönderir. Dönen: { durum } — 404/410 abonelik artık geçersiz (silinmeli) demektir.
async function gonder(abone, yuk, vapid, { ttl = 24 * 3600, aciliyet = 'high', zamanAsimi = 15000 } = {}) {
  const govde = sifrele(typeof yuk === 'string' ? yuk : JSON.stringify(yuk), abone);
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), zamanAsimi);
  try {
    const r = await fetch(abone.endpoint, {
      method: 'POST', signal: ac.signal, body: govde,
      headers: { 'content-type': 'application/octet-stream', 'content-encoding': 'aes128gcm', ttl: String(ttl), urgency: aciliyet, authorization: vapidBaslik(abone.endpoint, vapid) },
    });
    return { durum: r.status, gecersiz: r.status === 404 || r.status === 410, metin: r.ok ? '' : (await r.text().catch(() => '')).slice(0, 200) };
  } finally { clearTimeout(t); }
}

module.exports = { vapidUret, sifrele, vapidBaslik, gonder, b64u, b64uCoz };
