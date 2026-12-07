'use strict';
// Masaüstü uygulaması eşitlemesi (55. derleme): bilgisayardaki kopya buradan dolar ve güncel tutulur.
// Yalnız yönetici. Silinmiş (30 gün içinde geri alınabilir) kayıtlar da gider; görünürlüğü yerel kopyada aynı kurallar belirler.
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

const KOK = path.join(__dirname, '..');
const bul = (ad) => [path.join(KOK, ad), path.join(KOK, '..', ad)].find((x) => fs.existsSync(x));

module.exports = (r, { db, web, AYAR, G }) => {
  const yoneticiMi = (req) => { G(req); if (req.kullanici.rol !== 'yonetici') throw web.hata(403, 'Masaüstü eşitlemesi yalnız yönetici içindir.'); };

  // Sahip rolüyle (satır güvenliği olmadan) sorgu: silinmiş kayıtlar da eşitlenir
  async function sahip(fn) {
    const b = await db.ham();
    try { if (b.rol) { await b.query('RESET ROLE'); b.rol = null; } return await fn((sql, p) => b.query(sql, p)); } finally { db.birak(b); }
  }
  let tabloOnbellek = null;
  const tablolar = () => (tabloOnbellek ||= sahip(async (q) => (await q(`
      SELECT c.relname AS ad, array_to_json(array_agg(a.attname::text ORDER BY array_position(i.indkey::int2[], a.attnum))) AS pk
      FROM pg_class c JOIN pg_namespace s ON s.oid = c.relnamespace AND s.nspname = 'public'
      JOIN pg_index i ON i.indrelid = c.oid AND i.indisprimary JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum = ANY(i.indkey)
      WHERE c.relkind = 'r' AND NOT es_disarida(c.relname) GROUP BY c.relname ORDER BY c.relname`)).rows)
    .catch((e) => { tabloOnbellek = null; throw e; }));
  const tabloBul = async (ad) => { const t = (await tablolar()).find((x) => x.ad === ad); if (!t) throw web.hata(404, 'Tablo eşitlenmiyor.'); return t; };
  const kimlik = (s) => `"${String(s).replace(/"/g, '""')}"`;

  r.get('/es/durum', yoneticiMi, async () => sahip(async (q) => {
    const x = (await q('SELECT coalesce(max(sira), 0)::bigint AS son, coalesce(min(sira), 0)::bigint AS en_eski FROM es_gunluk')).rows[0];
    return { son: Number(x.son), en_eski: Number(x.en_eski), tablolar: await tablolar() };
  }));

  // İlk kopya: tablo sayfa sayfa (birincil anahtara göre)
  r.get('/es/tablo/:ad', yoneticiMi, async (req) => {
    const t = await tabloBul(req.params.ad);
    const limit = Math.min(5000, Number(req.query.limit) || 2000);
    const sonra = req.query.sonra ? JSON.parse(req.query.sonra) : null;
    const pk = t.pk.map(kimlik).join(', ');
    return sahip(async (q) => {
      const kosul = sonra ? `WHERE (${pk}) > (SELECT ${t.pk.map((k) => `x.${kimlik(k)}`).join(', ')} FROM jsonb_populate_record(NULL::${kimlik(t.ad)}, $1::jsonb) x)` : '';
      const satirlar = (await q(`SELECT to_jsonb(t) AS s FROM ${kimlik(t.ad)} t ${kosul} ORDER BY ${pk} LIMIT ${limit}`, sonra ? [JSON.stringify(sonra)] : [])).rows.map((x) => x.s);
      return { satirlar, son: satirlar.length < limit };
    });
  });

  // Değişiklikler: verilen sıradan sonra değişen kayıtların güncel hali (silinmişse satir: null)
  r.get('/es/degisiklik', yoneticiMi, async (req) => {
    const son = Number(req.query.son) || 0;
    return sahip(async (q) => {
      const g = (await q(`SELECT sira, tablo, anahtar FROM es_gunluk WHERE sira > $1 AND zaman < clock_timestamp() - interval '2 seconds'
        ORDER BY sira LIMIT 3000`, [son])).rows;
      const enEski = Number((await q('SELECT coalesce(min(sira), 0)::bigint AS m FROM es_gunluk')).rows[0].m);
      const tekil = new Map();
      for (const x of g) tekil.set(`${x.tablo}|${JSON.stringify(x.anahtar)}`, x);
      const gruplar = new Map();
      for (const x of tekil.values()) { if (!gruplar.has(x.tablo)) gruplar.set(x.tablo, []); gruplar.get(x.tablo).push(x.anahtar); }
      const degisiklik = [];
      for (const [tablo, anahtarlar] of gruplar) {
        const t = (await tablolar()).find((x) => x.ad === tablo); if (!t) continue;
        const bulunan = (await q(`SELECT to_jsonb(t) AS s FROM ${kimlik(tablo)} t JOIN jsonb_populate_recordset(NULL::${kimlik(tablo)}, $1::jsonb) k USING (${t.pk.map(kimlik).join(', ')})`,
          [JSON.stringify(anahtarlar)])).rows.map((x) => x.s);
        const anahtarOf = (s) => JSON.stringify(Object.fromEntries(t.pk.map((k) => [k, s[k]])));
        const var_ = new Map(bulunan.map((s) => [anahtarOf(s), s]));
        for (const a of anahtarlar) degisiklik.push({ tablo, anahtar: a, satir: var_.get(anahtarOf(a)) || null });
      }
      return { son: g.length ? Number(g[g.length - 1].sira) : son, en_eski: enEski, devam: g.length === 3000, degisiklik };
    });
  });

  // Dosyalar (fotoğraflar, imzalar, logo, belgeler): liste + tek tek indirme
  const DOSYA_DISI = /(^|\/)\.gizli-anahtar$/;
  r.get('/es/dosyalar', yoneticiMi, async () => {
    const liste = [];
    const gez = (kok, onek) => {
      let d; try { d = fs.readdirSync(kok, { withFileTypes: true }); } catch { return; }
      for (const x of d) {
        const yol = `${onek}${x.name}`;
        if (x.isDirectory()) gez(path.join(kok, x.name), `${yol}/`);
        else if (x.isFile() && !DOSYA_DISI.test(yol)) { const st = fs.statSync(path.join(kok, x.name)); liste.push({ yol, boyut: st.size, zaman: Math.floor(st.mtimeMs) }); }
      }
    };
    gez(AYAR.dosyaKlasor, '');
    return liste;
  });
  r.get('/es/dosya', yoneticiMi, async (req, res) => {
    const yol = String(req.query.yol || '');
    if (!yol || DOSYA_DISI.test(yol)) throw web.hata(404, 'Bulunamadı');
    const d = web.guvenliYol(AYAR.dosyaKlasor, yol);
    if (!d || !fs.existsSync(d)) throw web.hata(404, 'Bulunamadı');
    // Başlık hemen yazılır (yönlendirici "yanıt gönderildi" görür), gövde akıtılır
    const st = fs.statSync(d);
    res.writeHead(200, { 'content-type': 'application/octet-stream', 'content-length': st.size, 'cache-control': 'no-store' });
    await new Promise((coz) => fs.createReadStream(d).on('end', coz).on('error', () => { res.destroy(); coz(); }).pipe(res));
  });

  // Masaüstü uygulamasının sürümü ve paketi (uygulama kodu; sır içermez — ayarlar ortam değişkenlerinden)
  const surum = () => { try { return fs.readFileSync(path.join(bul('masaustu'), 'SURUM'), 'utf8').trim(); } catch { return '0'; } };
  r.get('/masaustu/surum', async () => ({ surum: surum() }));
  r.get('/masaustu/paket', async (req, res) => {
    const parcalar = [];
    const ekle = (gercek, ad) => {
      const st = fs.statSync(gercek);
      if (st.isDirectory()) { for (const x of fs.readdirSync(gercek)) if (x !== 'node_modules' && x !== 'test' && !x.startsWith('.')) ekle(path.join(gercek, x), `${ad}/${x}`); return; }
      parcalar.push(tarBaslik(ad, st.size, st.mtimeMs), fs.readFileSync(gercek), Buffer.alloc((512 - (st.size % 512)) % 512));
    };
    // Paket düzeni: app/ (sunucu), db/ (şema), masaustu/ (başlatıcı)
    for (const k of ['server.js', 'package.json', 'lib', 'routes', 'public']) { const g = path.join(KOK, k); if (fs.existsSync(g)) ekle(g, `app/${k}`); }
    ekle(AYAR.dbKlasor, 'db');
    if (bul('masaustu')) ekle(bul('masaustu'), 'masaustu');
    parcalar.push(Buffer.alloc(1024));
    const gz = zlib.gzipSync(Buffer.concat(parcalar), { level: 6 });
    res.writeHead(200, { 'content-type': 'application/gzip', 'content-length': gz.length, 'content-disposition': `attachment; filename="servis-takip-${surum()}.tar.gz"`, 'x-surum': surum() });
    res.end(gz);
  });
};

// Basit ustar başlığı (Windows'taki tar.exe ve GNU tar açar)
function tarBaslik(ad, boyut, mtimeMs) {
  const b = Buffer.alloc(512);
  let onek = '';
  let isim = ad;
  if (Buffer.byteLength(isim) > 100) { const i = isim.lastIndexOf('/', isim.length - 1); onek = isim.slice(0, i); isim = isim.slice(i + 1); }
  b.write(isim, 0, 100, 'utf8');
  b.write('0000644\0', 100); b.write('0000000\0', 108); b.write('0000000\0', 116);
  b.write(`${boyut.toString(8).padStart(11, '0')}\0`, 124);
  b.write(`${Math.floor(mtimeMs / 1000).toString(8).padStart(11, '0')}\0`, 136);
  b.write('        ', 148); b.write('0', 156); b.write('ustar\0', 257); b.write('00', 263);
  b.write(onek, 345, 155, 'utf8');
  let t = 0; for (let i = 0; i < 512; i++) t += b[i];
  b.write(`${t.toString(8).padStart(6, '0')}\0 `, 148);
  return b;
}
