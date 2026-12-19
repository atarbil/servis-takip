'use strict';
// Yüz tanıma / parmak izi ile giriş (WebAuthn geçiş anahtarı). Şifreyle giriş her zaman açık kalır.
const wa = require('../lib/webauthn');

module.exports = (r, { db, web, oturum, AYAR, G }) => {
  const rpId = (req) => String(req.headers['x-forwarded-host'] || req.headers.host || '').split(',')[0].trim().replace(/:\d+$/, '').toLowerCase();
  const hata = (e) => { throw web.hata(400, e.message || 'Doğrulanamadı'); };

  // Kayıt (giriş yapmış kullanıcı, bu cihazı ekler)
  r.post('/webauthn/kayit-baslat', G, async (req) => {
    const k = req.kullanici;
    const var_ = (await db.query('SELECT kimlik FROM webauthn_anahtar WHERE kullanici_id = $1 AND rp_id = $2', [k.id, rpId(req)])).rows;
    const challenge = wa.meydanOkuma({ tur: 'kayit', kullanici_id: k.id, rp: rpId(req) });
    return {
      challenge,
      rp: { name: 'Servis Takip', id: rpId(req) },
      user: { id: wa.b64u.yaz(Buffer.from(`st-${k.id}`)), name: k.kullanici_adi, displayName: k.ad_soyad },
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -8 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { authenticatorAttachment: 'platform', residentKey: 'required', requireResidentKey: true, userVerification: 'required' },
      attestation: 'none', timeout: 60000,
      excludeCredentials: var_.map((x) => ({ type: 'public-key', id: x.kimlik })),
    };
  });
  r.post('/webauthn/kayit-bitir', G, async (req) => {
    const y = req.body?.yanit || {};
    const ch = wa.challengeOku(y.response?.clientDataJSON);
    const bek = ch && wa.meydanOkumaAl(ch);
    if (!bek || bek.tur !== 'kayit' || bek.kullanici_id !== req.kullanici.id || bek.rp !== rpId(req)) throw web.hata(400, 'Süresi geçmiş istek; yeniden deneyin.');
    let s; try { s = wa.kayitDogrula({ yanit: y, challenge: ch, rpId: rpId(req) }); } catch (e) { hata(e); }
    const ad = String(req.body?.ad || '').trim().slice(0, 60) || null;
    await db.query(`INSERT INTO webauthn_anahtar (kullanici_id, kimlik, acik_anahtar, alg, sayac, rp_id, ad) VALUES ($1, $2, $3, $4, $5, $6, $7)
      ON CONFLICT (kimlik) DO NOTHING`, [req.kullanici.id, s.kimlik, s.acikAnahtar, s.alg, s.sayac, rpId(req), ad]);
    return { tamam: true };
  });

  // Giriş (oturum yok)
  r.post('/webauthn/giris-baslat', async (req) => ({ challenge: wa.meydanOkuma({ tur: 'giris', rp: rpId(req) }), rpId: rpId(req), userVerification: 'required', timeout: 60000 }));
  r.post('/webauthn/giris-bitir', async (req, res) => {
    const anahtarAd = `${req.ip}|yuz`;
    if (oturum.girisEngelli(anahtarAd)) throw web.hata(429, 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.');
    const y = req.body?.yanit || {};
    const ch = wa.challengeOku(y.response?.clientDataJSON);
    const bek = ch && wa.meydanOkumaAl(ch);
    if (!bek || bek.tur !== 'giris' || bek.rp !== rpId(req)) throw web.hata(400, 'Süresi geçmiş istek; yeniden deneyin.');
    const kayit = (await db.query(`SELECT a.*, k.aktif FROM webauthn_anahtar a JOIN kullanicilar k ON k.id = a.kullanici_id
      WHERE a.kimlik = $1 AND a.rp_id = $2`, [String(y.id || ''), rpId(req)])).rows[0];
    if (!kayit || !kayit.aktif) { oturum.hataliGiris(anahtarAd); throw web.hata(401, 'Bu cihaz için yüz tanıma kaydı bulunamadı. Şifreyle girip kişisel menüden yeniden ekleyin.'); }
    let s; try { s = wa.girisDogrula({ yanit: y, challenge: ch, rpId: rpId(req), kayit }); } catch (e) { oturum.hataliGiris(anahtarAd); hata(e); }
    oturum.basariliGiris(anahtarAd);
    await db.query('UPDATE webauthn_anahtar SET sayac = $2, son_kullanim = now() WHERE id = $1', [kayit.id, s.sayac]);
    const token = await oturum.oturumAc(db, kayit.kullanici_id, req.ip, req.headers['user-agent']);
    oturum.cerezYaz(res, token, AYAR.guvenliCerez);
    return { kullanici: await oturum.oturumBul(db, token), tamam: true };
  });

  // Kendi kayıtlı cihazlarım
  r.get('/webauthn/anahtarlar', G, async (req) => (await db.query(`SELECT id, ad, rp_id, olusturma, son_kullanim FROM webauthn_anahtar
    WHERE kullanici_id = $1 ORDER BY olusturma DESC`, [req.kullanici.id])).rows);
  r.delete('/webauthn/anahtarlar/:id', G, async (req) => {
    await db.query('DELETE FROM webauthn_anahtar WHERE id = $1 AND kullanici_id = $2', [Number(req.params.id) || 0, req.kullanici.id]);
    return { tamam: true };
  });
};
