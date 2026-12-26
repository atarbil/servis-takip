'use strict';
const { zorunlu, metin } = require('../lib/yardim');

const crypto = require('crypto');
const bildirim = require('../lib/bildirim');

module.exports = (r, { db, web, oturum, AYAR, G, telegram }) => {
  const kullaniciSayisi = async () => (await db.query('SELECT count(*)::int AS n FROM kullanicilar')).rows[0].n;

  r.get('/durum', async (req) => ({
    kurulum_gerekli: (await kullaniciSayisi()) === 0,
    kullanici: req.kullanici,
    firma_adi: (await db.query("SELECT deger FROM ayarlar WHERE anahtar = 'firma_adi'")).rows[0]?.deger || null,
  }));

  // İlk açılış: yönetici hesabı + varsayılan ekipler ve kasa
  r.post('/ilk-kurulum', async (req, res) => {
    const b = req.body;
    zorunlu(b, { ad_soyad: 'Ad soyad', kullanici_adi: 'Kullanıcı adı', sifre: 'Şifre' });
    if (String(b.sifre).length < 8) throw web.hata(400, 'Şifre en az 8 karakter olmalı.');
    const id = await db.islem(null, async (q) => {
      await q('LOCK TABLE kullanicilar IN EXCLUSIVE MODE');
      if ((await q.bir('SELECT count(*)::int AS n FROM kullanicilar')).n > 0) throw web.hata(400, 'Kurulum zaten yapılmış.');
      const k = await q.bir(`INSERT INTO kullanicilar (ad_soyad, kullanici_adi, sifre_hash, rol)
        VALUES ($1, lower($2), $3, 'yonetici') RETURNING id`,
        [metin(b.ad_soyad), metin(b.kullanici_adi), oturum.sifreOzet(String(b.sifre))]);
      await q(`INSERT INTO ekipler (ad, renk) VALUES ('1. Ekip', '#2563eb'), ('2. Ekip', '#16a34a') ON CONFLICT DO NOTHING`);
      await q(`INSERT INTO hesaplar (ad, tip) VALUES ('Merkez Kasa', 'kasa'), ('Banka', 'banka'), ('POS', 'pos') ON CONFLICT DO NOTHING`);
      if (metin(b.firma_adi)) await q(`UPDATE ayarlar SET deger = $1 WHERE anahtar = 'firma_adi'`, [metin(b.firma_adi)]);
      return k.id;
    });
    oturum.cerezYaz(res, await oturum.oturumAc(db, id, req.ip, req.headers['user-agent']), AYAR.guvenliCerez);
    return { tamam: true };
  });

  r.post('/giris', async (req, res) => {
    const kadi = String(req.body.kullanici_adi || '').trim().toLowerCase();
    const sifre = String(req.body.sifre || '');
    const anahtar = `${req.ip}|${kadi}`;
    if (oturum.girisEngelli(anahtar)) throw web.hata(429, 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.');
    const k = (await db.query('SELECT id, sifre_hash FROM kullanicilar WHERE kullanici_adi = $1 AND aktif', [kadi])).rows[0];
    if (!k || !oturum.sifreDogru(sifre, k.sifre_hash)) {
      oturum.hataliGiris(anahtar);
      throw web.hata(401, 'Kullanıcı adı veya şifre hatalı.');
    }
    oturum.basariliGiris(anahtar);
    const token = await oturum.oturumAc(db, k.id, req.ip, req.headers['user-agent']);
    oturum.cerezYaz(res, token, AYAR.guvenliCerez);
    return { kullanici: await oturum.oturumBul(db, token), tamam: true };
  });

  // ---------- Şifremi unuttum ----------
  // Telegram'ı bağlı kullanıcıya 6 haneli kod gider (10 dk, 5 deneme). Bağlı değilse yöneticilere bildirim düşer,
  // yönetici Ayarlar → Kullanıcılar'dan yeni şifre verir. Kullanıcının var olup olmadığı yanıttan anlaşılmaz.
  const ozet = (kod) => crypto.createHash('sha256').update(`sifirla|${kod}`).digest('hex');
  const ipSayac = new Map(); // ip → [zamanlar]
  const ipEngelli = (ip) => {
    const simdi = Date.now(); const l = (ipSayac.get(ip) || []).filter((t) => simdi - t < 15 * 60000);
    ipSayac.set(ip, l); if (l.length >= 10) return true; l.push(simdi); return false;
  };
  r.post('/sifre-unuttum', async (req) => {
    const kadi = String(req.body?.kullanici_adi || '').trim().toLowerCase();
    if (!kadi) throw web.hata(400, 'Kullanıcı adınızı yazın.');
    if (ipEngelli(req.ip)) throw web.hata(429, 'Çok fazla istek. 15 dakika sonra tekrar deneyin.');
    const yanit = { tamam: true };
    const k = (await db.query('SELECT id, ad_soyad, kullanici_adi, telegram_id FROM kullanicilar WHERE kullanici_adi = $1 AND aktif', [kadi])).rows[0];
    if (!k) return yanit;
    const sonSaat = Number((await db.query("SELECT count(*) AS n FROM sifre_sifirlama WHERE kullanici_id = $1 AND olusturma > now() - interval '1 hour'", [k.id])).rows[0].n);
    if (sonSaat >= 3) return yanit; // saatte en çok 3 istek (sessizce)
    if (telegram && k.telegram_id) {
      const kod = String(crypto.randomInt(100000, 1000000));
      await db.query('UPDATE sifre_sifirlama SET kullanildi = true WHERE kullanici_id = $1 AND NOT kullanildi', [k.id]);
      await db.query("INSERT INTO sifre_sifirlama (kullanici_id, kod_ozet, son_zaman, ip) VALUES ($1, $2, now() + interval '10 minutes', $3)", [k.id, ozet(kod), req.ip]);
      telegram.gonder(k.telegram_id, `🔐 <b>Şifre sıfırlama kodunuz: ${kod}</b>\n10 dakika geçerli. Kodu giriş ekranındaki "Şifremi unuttum" penceresine yazın.\n\nBu isteği siz yapmadıysanız bu mesajı dikkate almayın; şifreniz değişmez.`);
    } else {
      // Kod gönderilemiyor: kayıt (sayaç için) + yöneticilere haber
      await db.query("INSERT INTO sifre_sifirlama (kullanici_id, kod_ozet, son_zaman, kullanildi, ip) VALUES ($1, '-', now(), true, $2)", [k.id, req.ip]);
      const yon = (await db.query("SELECT id, telegram_id FROM kullanicilar WHERE aktif AND rol = 'yonetici' AND id <> $1", [k.id])).rows;
      const metin_ = `🔑 ${k.ad_soyad} (${k.kullanici_adi}) şifresini unuttuğunu bildirdi. Ayarlar → Kullanıcılar'dan yeni şifre verebilirsiniz.`;
      bildirim.gonder(db, yon.map((x) => x.id), { baslik: '🔑 Şifre yenileme isteği', govde: metin_, url: '/#/ayarlar', etiket: `sifre-${k.id}` }).catch(() => {});
      if (telegram) for (const y of yon) if (y.telegram_id) telegram.gonder(y.telegram_id, metin_);
    }
    return yanit;
  });
  r.post('/sifre-sifirla', async (req, res) => {
    const kadi = String(req.body?.kullanici_adi || '').trim().toLowerCase();
    const kod = String(req.body?.kod || '').replace(/\D/g, '');
    const yeni = String(req.body?.yeni || '');
    if (yeni.length < 8) throw web.hata(400, 'Yeni şifre en az 8 karakter olmalı.');
    const anahtar = `sifirla|${req.ip}|${kadi}`;
    if (oturum.girisEngelli(anahtar)) throw web.hata(429, 'Çok fazla hatalı deneme. 15 dakika sonra tekrar deneyin.');
    const hatali = () => { oturum.hataliGiris(anahtar); return web.hata(400, 'Kod hatalı ya da süresi dolmuş.'); };
    const k = (await db.query('SELECT id FROM kullanicilar WHERE kullanici_adi = $1 AND aktif', [kadi])).rows[0];
    if (!k || kod.length !== 6) throw hatali();
    const s = (await db.query(`SELECT id, kod_ozet, deneme FROM sifre_sifirlama WHERE kullanici_id = $1 AND NOT kullanildi AND son_zaman > now()
      ORDER BY id DESC LIMIT 1`, [k.id])).rows[0];
    if (!s) throw hatali();
    const dogru = crypto.timingSafeEqual(Buffer.from(s.kod_ozet), Buffer.from(ozet(kod)));
    if (!dogru) {
      await db.query('UPDATE sifre_sifirlama SET deneme = deneme + 1, kullanildi = (deneme + 1 >= 5) WHERE id = $1', [s.id]);
      throw hatali();
    }
    await db.islem(k.id, async (q) => {
      await q('UPDATE sifre_sifirlama SET kullanildi = true WHERE kullanici_id = $1', [k.id]);
      await q('UPDATE kullanicilar SET sifre_hash = $1 WHERE id = $2', [oturum.sifreOzet(yeni), k.id]);
      await q('DELETE FROM oturumlar WHERE kullanici_id = $1', [k.id]);
    });
    oturum.basariliGiris(anahtar);
    const token = await oturum.oturumAc(db, k.id, req.ip, req.headers['user-agent']);
    oturum.cerezYaz(res, token, AYAR.guvenliCerez);
    return { tamam: true };
  });

  r.post('/cikis', async (req, res) => {
    await oturum.oturumKapat(db, req.token);
    oturum.cerezYaz(res, null, AYAR.guvenliCerez);
    return { tamam: true };
  });

  r.get('/ben', G, async (req) => req.kullanici);

  // Panel kart düzeni: { sutunlar: [[kart, …], [..], [..]], gizli: [kart, …] } — kullanıcıya özel
  r.get('/ben/panel', G, async (req) => (await db.query('SELECT panel_duzeni AS d FROM kullanicilar WHERE id = $1', [req.kullanici.id])).rows[0].d || null);
  r.put('/ben/panel', G, async (req) => {
    const ad = (x) => (typeof x === 'string' && /^[a-z_]{2,30}$/.test(x) ? x : null);
    const liste = (l) => (Array.isArray(l) ? [...new Set(l.map(ad).filter(Boolean))].slice(0, 40) : []);
    const b = req.body || {};
    const d = b.sifirla ? null : { sutunlar: (Array.isArray(b.sutunlar) ? b.sutunlar : []).slice(0, 3).map(liste), gizli: liste(b.gizli) };
    await db.query('UPDATE kullanicilar SET panel_duzeni = $2 WHERE id = $1', [req.kullanici.id, d]);
    return d;
  });

  r.post('/sifre-degistir', G, async (req, res) => {
    const { eski, yeni } = req.body;
    if (String(yeni || '').length < 8) throw web.hata(400, 'Yeni şifre en az 8 karakter olmalı.');
    const k = (await db.query('SELECT sifre_hash FROM kullanicilar WHERE id = $1', [req.kullanici.id])).rows[0];
    if (!oturum.sifreDogru(String(eski || ''), k.sifre_hash)) throw web.hata(400, 'Mevcut şifre hatalı.');
    await db.islem(req.kullanici.id, async (q) => {
      await q('UPDATE kullanicilar SET sifre_hash = $1 WHERE id = $2', [oturum.sifreOzet(String(yeni)), req.kullanici.id]);
      await q('DELETE FROM oturumlar WHERE kullanici_id = $1', [req.kullanici.id]);
    });
    oturum.cerezYaz(res, await oturum.oturumAc(db, req.kullanici.id, req.ip, req.headers['user-agent']), AYAR.guvenliCerez);
    return { tamam: true };
  });
};
