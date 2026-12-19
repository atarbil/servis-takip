'use strict';
// WebAuthn (geçiş anahtarı) doğrulaması — bağımlılıksız. Kayıtta "none" tasdik: cihazın açık anahtarı saklanır;
// girişte imza, meydan okuma (challenge), köken (origin), alan adı özeti ve kullanıcı doğrulaması (UV: yüz / parmak izi) denetlenir.
const crypto = require('crypto');

const b64u = {
  yaz: (b) => Buffer.from(b).toString('base64url'),
  oku: (s) => Buffer.from(String(s || ''), 'base64url'),
};

// Küçük CBOR çözücü (WebAuthn'da geçen türler yeterli)
function cbor(buf, bas = 0) {
  let i = bas;
  const oku = () => {
    const ilk = buf[i++]; const tur = ilk >> 5; const ek = ilk & 31;
    let uz = ek;
    if (ek === 24) uz = buf[i++];
    else if (ek === 25) { uz = buf.readUInt16BE(i); i += 2; } else if (ek === 26) { uz = buf.readUInt32BE(i); i += 4; } else if (ek === 27) { uz = Number(buf.readBigUInt64BE(i)); i += 8; } else if (ek > 27) throw new Error('CBOR: belirsiz uzunluk desteklenmiyor');
    switch (tur) {
      case 0: return uz;
      case 1: return -1 - uz;
      case 2: { const v = buf.subarray(i, i + uz); i += uz; return v; }
      case 3: { const v = buf.subarray(i, i + uz).toString('utf8'); i += uz; return v; }
      case 4: { const a = []; for (let n = 0; n < uz; n++) a.push(oku()); return a; }
      case 5: { const m = new Map(); for (let n = 0; n < uz; n++) { const k = oku(); m.set(k, oku()); } return m; }
      case 6: return oku();
      case 7: return ek === 20 ? false : ek === 21 ? true : null;
      default: throw new Error('CBOR: bilinmeyen tür');
    }
  };
  const deger = oku();
  return { deger, son: i };
}

// COSE açık anahtar → Node KeyObject
function coseAnahtar(m) {
  const kty = m.get(1); const alg = m.get(3);
  let jwk;
  if (kty === 2 && m.get(-1) === 1) jwk = { kty: 'EC', crv: 'P-256', x: b64u.yaz(m.get(-2)), y: b64u.yaz(m.get(-3)) };
  else if (kty === 3) jwk = { kty: 'RSA', n: b64u.yaz(m.get(-1)), e: b64u.yaz(m.get(-2)) };
  else if (kty === 1 && m.get(-1) === 6) jwk = { kty: 'OKP', crv: 'Ed25519', x: b64u.yaz(m.get(-2)) };
  else throw new Error('Desteklenmeyen anahtar türü');
  return { anahtar: crypto.createPublicKey({ key: jwk, format: 'jwk' }), alg: alg ?? (kty === 2 ? -7 : kty === 3 ? -257 : -8) };
}

function authData(buf) {
  if (buf.length < 37) throw new Error('authenticatorData kısa');
  const o = { rpIdHash: buf.subarray(0, 32), bayrak: buf[32], sayac: buf.readUInt32BE(33) };
  o.UP = !!(o.bayrak & 0x01); o.UV = !!(o.bayrak & 0x04); o.AT = !!(o.bayrak & 0x40);
  if (o.AT) {
    const idUz = buf.readUInt16BE(53);
    o.kimlik = buf.subarray(55, 55 + idUz);
    o.cose = cbor(buf, 55 + idUz).deger;
  }
  return o;
}

function istemciVerisi(clientDataJSON, tur, challenge, rpId) {
  const ham = b64u.oku(clientDataJSON);
  let c; try { c = JSON.parse(ham.toString('utf8')); } catch { throw new Error('clientDataJSON okunamadı'); }
  if (c.type !== tur) throw new Error('Yanlış istek türü');
  if (c.challenge !== challenge) throw new Error('Süresi geçmiş ya da geçersiz istek; yeniden deneyin.');
  let k; try { k = new URL(c.origin); } catch { throw new Error('Köken geçersiz'); }
  const yerel = ['localhost', '127.0.0.1'].includes(k.hostname);
  if (k.hostname !== rpId || (k.protocol !== 'https:' && !yerel)) throw new Error('Köken uyuşmuyor');
  return ham;
}

const ozet = (b) => crypto.createHash('sha256').update(b).digest();

// Kayıt: { kimlik, acikAnahtar(PEM), alg, sayac }
function kayitDogrula({ yanit, challenge, rpId }) {
  istemciVerisi(yanit.response?.clientDataJSON, 'webauthn.create', challenge, rpId);
  const att = cbor(b64u.oku(yanit.response?.attestationObject)).deger;
  const ad = authData(att.get('authData'));
  if (!ad.rpIdHash.equals(ozet(rpId))) throw new Error('Alan adı uyuşmuyor');
  if (!ad.UP || !ad.UV) throw new Error('Yüz tanıma / parmak izi doğrulaması yapılmadı');
  if (!ad.AT || !ad.kimlik) throw new Error('Anahtar bilgisi yok');
  const { anahtar, alg } = coseAnahtar(ad.cose);
  if (![-7, -8, -257].includes(alg)) throw new Error('Desteklenmeyen imza türü');
  return { kimlik: b64u.yaz(ad.kimlik), acikAnahtar: anahtar.export({ type: 'spki', format: 'pem' }), alg, sayac: ad.sayac };
}

// Giriş: imza doğrula, yeni sayacı döndür
function girisDogrula({ yanit, challenge, rpId, kayit }) {
  const cd = istemciVerisi(yanit.response?.clientDataJSON, 'webauthn.get', challenge, rpId);
  const adHam = b64u.oku(yanit.response?.authenticatorData);
  const ad = authData(adHam);
  if (!ad.rpIdHash.equals(ozet(rpId))) throw new Error('Alan adı uyuşmuyor');
  if (!ad.UP || !ad.UV) throw new Error('Yüz tanıma / parmak izi doğrulaması yapılmadı');
  const veri = Buffer.concat([adHam, ozet(cd)]);
  const imza = b64u.oku(yanit.response?.signature);
  const anahtar = crypto.createPublicKey(kayit.acik_anahtar);
  const tamam = kayit.alg === -8 ? crypto.verify(null, veri, anahtar, imza)
    : kayit.alg === -7 ? crypto.verify('sha256', veri, { key: anahtar, dsaEncoding: 'der' }, imza)
      : crypto.verify('sha256', veri, anahtar, imza);
  if (!tamam) throw new Error('İmza doğrulanamadı');
  if (Number(kayit.sayac) > 0 && ad.sayac !== 0 && ad.sayac <= Number(kayit.sayac)) throw new Error('Anahtar sayacı geride (kopyalanmış olabilir)');
  return { sayac: ad.sayac };
}

// Meydan okumalar (5 dk, tek kullanımlık)
const bekleyen = new Map();
function meydanOkuma(veri) {
  const c = b64u.yaz(crypto.randomBytes(32));
  bekleyen.set(c, { ...veri, zaman: Date.now() });
  for (const [k, v] of bekleyen) if (Date.now() - v.zaman > 5 * 60000) bekleyen.delete(k);
  return c;
}
function meydanOkumaAl(c) { const v = bekleyen.get(c); bekleyen.delete(c); return v && Date.now() - v.zaman <= 5 * 60000 ? v : null; }
function challengeOku(clientDataJSON) { try { return JSON.parse(b64u.oku(clientDataJSON).toString('utf8')).challenge; } catch { return null; } }

module.exports = { b64u, kayitDogrula, girisDogrula, meydanOkuma, meydanOkumaAl, challengeOku, cbor };
