// Web Push şifreleme: RFC 8291 Ek A test vektörü + VAPID imzası + sahte push sunucusuna gönderim
const crypto = require('crypto'); const http = require('http');
const wp = require('../lib/webpush');
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
// RFC 8291 Appendix A
const sonuc = wp.sifrele('When I grow up, I want to be a watermelon', {
  p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg',
}, { asOzel: wp.b64uCoz('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'), tuz: wp.b64uCoz('DGv6ra1nlYgDCS1FRnbzlw') });
const BEKLENEN = 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN';
kontrol('RFC 8291 test vektörü birebir aynı', wp.b64u(sonuc) === BEKLENEN, wp.b64u(sonuc));
// Gerçek alıcı gibi çöz: kendi anahtarımızla şifrele, alıcı tarafında aç
const ua = crypto.createECDH('prime256v1'); ua.generateKeys(); const auth = crypto.randomBytes(16);
const abone = { p256dh: wp.b64u(ua.getPublicKey()), auth: wp.b64u(auth) };
const coz = (govde) => {
  const salt = govde.subarray(0, 16); const idlen = govde[20]; const asAcik = govde.subarray(21, 21 + idlen); const veri = govde.subarray(21 + idlen);
  const h = (k, v) => crypto.createHmac('sha256', k).update(v).digest();
  const ortak = ua.computeSecret(asAcik);
  const ikm = h(h(auth, ortak), Buffer.concat([Buffer.from('WebPush: info\0'), ua.getPublicKey(), asAcik, Buffer.from([1])]));
  const prk = h(salt, ikm);
  const cek = h(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16); const nonce = h(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);
  const d = crypto.createDecipheriv('aes-128-gcm', cek, nonce); d.setAuthTag(veri.subarray(-16));
  const acik = Buffer.concat([d.update(veri.subarray(0, -16)), d.final()]); return acik.subarray(0, acik.lastIndexOf(2)).toString();
};
const vapid = wp.vapidUret();
const srv = http.createServer((q, s) => { const p = []; q.on('data', (d) => p.push(d)); q.on('end', () => {
  const g = Buffer.concat(p); const yetki = q.headers.authorization || '';
  const [, jwt] = yetki.match(/t=([^,]+)/) || []; const [, k] = yetki.match(/k=(\S+)/) || [];
  const [b, gv, im] = (jwt || '').split('.');
  const anahtar = crypto.createPublicKey({ key: { kty: 'EC', crv: 'P-256', x: wp.b64u(wp.b64uCoz(k).subarray(1, 33)), y: wp.b64u(wp.b64uCoz(k).subarray(33)) }, format: 'jwk' });
  const imzaOk = crypto.verify('sha256', Buffer.from(`${b}.${gv}`), { key: anahtar, dsaEncoding: 'ieee-p1363' }, wp.b64uCoz(im));
  const claims = JSON.parse(wp.b64uCoz(gv).toString());
  srv.son = { imzaOk, claims, encoding: q.headers['content-encoding'], ttl: q.headers.ttl, metin: coz(g) };
  s.writeHead(q.url === '/gitti' ? 410 : 201); s.end(); }); });
(async () => {
  await new Promise((r) => srv.listen(3199, '127.0.0.1', r));
  const r1 = await wp.gonder({ ...abone, endpoint: 'http://127.0.0.1:3199/abone/1' }, { baslik: 'Yeni iş', govde: 'Çaykur — kamera arızası' }, { ...vapid, konu: 'mailto:info@ornek.com' });
  kontrol('Gönderim kabul edildi (201)', r1.durum === 201, r1);
  kontrol('VAPID imzası doğru, aud = push sunucusu', srv.son.imzaOk && srv.son.claims.aud === 'http://127.0.0.1:3199' && srv.son.claims.sub === 'mailto:info@ornek.com', srv.son.claims);
  kontrol('aes128gcm başlıkları', srv.son.encoding === 'aes128gcm' && Number(srv.son.ttl) > 0);
  kontrol('Alıcı içeriği çözer (Türkçe dahil)', JSON.parse(srv.son.metin).govde === 'Çaykur — kamera arızası', srv.son.metin);
  const r2 = await wp.gonder({ ...abone, endpoint: 'http://127.0.0.1:3199/gitti' }, 'x', vapid);
  kontrol('410: abonelik geçersiz sayılır', r2.gecersiz);
  srv.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI'); process.exit(hata ? 1 : 0);
})();
