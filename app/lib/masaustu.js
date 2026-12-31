'use strict';
// Masaüstü (Windows) uygulamasında çalışan yerel sunucu (55. derleme).
//  - Sunucuya ulaşılabiliyorsa: her istek ana sunucuya aktarılır (telefonlarla aynı canlı veri, en güncel arayüz).
//  - Arka planda tüm veriler (tablolar + dosyalar) bilgisayardaki PostgreSQL'e sürekli eşitlenir.
//  - Ulaşılamıyorsa: aynı program bilgisayardaki kopyadan çalışır; okumalar yereldir ("x-cevrimdisi" başlığı ile,
//    arayüz "Bağlantı yok" şeridini gösterir), yazmalar 503 döner → arayüzün kuyruğu güvenli olanları bekletir.
const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');

function masaustuKur({ db, AYAR, web }) {
  const UZAK = new URL(process.env.MASAUSTU_UZAK);
  const istemci = UZAK.protocol === 'https:' ? https : http;
  const durum = { cevrimici: false, sonEsitleme: null, sonDeneme: null, sira: null, hata: null, kopyaHazir: false, token: null,
    dosyaSon: null, esitleniyor: false, surum: okuSurum(), uzakSurum: null, guncellemeIndirildi: false };

  // ---------- Kalıcı yerel durum (eşitleme sırası, oturum) ----------
  async function sahip(fn) {
    const b = await db.ham();
    try { if (b.rol) { await b.query('RESET ROLE'); b.rol = null; } return await fn((sql, p) => b.query(sql, p), b); } finally { db.birak(b); }
  }
  const yerelOku = async (k) => (await sahip((q) => q('SELECT deger FROM masaustu_durum WHERE anahtar = $1', [k]))).rows[0]?.deger ?? null;
  const yerelYaz = (k, v) => sahip((q) => q('INSERT INTO masaustu_durum (anahtar, deger) VALUES ($1, $2) ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger', [k, v == null ? null : String(v)]));

  async function hazirla() {
    await sahip(async (q) => {
      await q('CREATE TABLE IF NOT EXISTS masaustu_durum (anahtar text PRIMARY KEY, deger text)');
      await q('DROP TRIGGER IF EXISTS es_kaydet ON masaustu_durum');
    });
    durum.sira = Number(await yerelOku('sira')) || null;
    durum.sonEsitleme = Number(await yerelOku('son_esitleme')) || null;
    durum.token = await yerelOku('token');
    durum.dosyaSon = Number(await yerelOku('dosya_son')) || null;
    durum.kopyaHazir = (await yerelOku('kopya_hazir')) === '1';
  }

  // ---------- Ana sunucuya istek ----------
  function uzakIstek(yontem, yol, { basliklar = {}, govde = null, zamanAsimi = 15000 } = {}) {
    return new Promise((coz, red) => {
      const u = new URL(yol, UZAK);
      const r = istemci.request(u, { method: yontem, headers: { ...basliklar, host: UZAK.host }, timeout: zamanAsimi }, coz);
      r.on('timeout', () => r.destroy(new Error('Sunucu yanıt vermiyor')));
      r.on('error', red);
      if (govde) r.end(govde); else r.end();
    });
  }
  const oku = (r) => new Promise((coz, red) => { const p = []; r.on('data', (d) => p.push(d)); r.on('end', () => coz(Buffer.concat(p))); r.on('error', red); });
  async function uzakJson(yol) {
    const r = await uzakIstek('GET', yol, { basliklar: { 'x-istek': '1', cookie: `oturum=${durum.token}`, 'accept-encoding': 'gzip' } });
    let g = await oku(r);
    if (r.headers['content-encoding'] === 'gzip') g = zlib.gunzipSync(g);
    if (r.statusCode === 401 || r.statusCode === 403) { const e = new Error('Eşitleme için yönetici girişi gerekli'); e.yetki = true; throw e; }
    if (r.statusCode >= 500) throw Object.assign(new Error(`Sunucu ${r.statusCode}`), { ag: true });
    if (r.statusCode !== 200) throw new Error(`Sunucu yanıtı ${r.statusCode}`);
    return JSON.parse(g.toString('utf8'));
  }
  const sunucuYok = (s) => [502, 503, 504].includes(s);

  // ---------- Vekil: istek ana sunucuya ----------
  async function aktar(req, res, govde) {
    const b = { ...req.headers };
    delete b.host; delete b.connection; delete b['content-length'];
    b.origin &&= UZAK.origin; if (b.referer) b.referer = UZAK.origin + new URL(b.referer, 'http://x').pathname;
    b['x-forwarded-for'] = '127.0.0.1';
    if (govde?.length) b['content-length'] = String(govde.length);
    const r = await uzakIstek(req.method, req.url, { basliklar: b, govde, zamanAsimi: 20000 });
    if (sunucuYok(r.statusCode)) { r.resume(); throw Object.assign(new Error(`Sunucu ${r.statusCode}`), { ag: true }); }
    const cikis = { ...r.headers };
    // Çerez yerel adrese yazılsın (Secure / Domain kaldırılır); oturum eşitleme için de saklanır
    if (cikis['set-cookie']) cikis['set-cookie'] = [].concat(cikis['set-cookie']).map((c) => c.replace(/;\s*Secure/gi, '').replace(/;\s*Domain=[^;]*/gi, ''));
    delete cikis['strict-transport-security'];
    res.writeHead(r.statusCode, cikis);
    r.pipe(res);
    // Yönetici oturumu: eşitleme bununla yapılır
    const token = web.cerezler(req).oturum;
    if (req.url.startsWith('/api/durum') && r.statusCode === 200 && token && token !== durum.token) tokenDene(token);
    const yeni = [].concat(r.headers['set-cookie'] || []).map((c) => c.match(/^oturum=([^;]*)/)?.[1]).find((x) => x);
    if (yeni) tokenDene(yeni);
    if (!durum.cevrimici) { durum.cevrimici = true; setTimeout(esitle, 100); }
  }
  async function tokenDene(t) {
    try {
      const r = await uzakIstek('GET', '/api/durum', { basliklar: { 'x-istek': '1', cookie: `oturum=${t}` } });
      const j = JSON.parse((await oku(r)).toString('utf8'));
      if (j?.kullanici?.rol === 'yonetici') { durum.token = t; durum.hata = null; await yerelYaz('token', t); setTimeout(esitle, 50); }
    } catch { /* sonra */ }
  }

  // ---------- Eşitleme ----------
  let tabloBilgi = null;
  async function yerelSutunlar(q) {
    if (tabloBilgi) return tabloBilgi;
    const r = (await q(`SELECT table_name AS t, column_name AS c FROM information_schema.columns
      WHERE table_schema = 'public' AND is_generated = 'NEVER' ORDER BY ordinal_position`)).rows;
    tabloBilgi = new Map();
    for (const x of r) { if (!tabloBilgi.has(x.t)) tabloBilgi.set(x.t, []); tabloBilgi.get(x.t).push(x.c); }
    return tabloBilgi;
  }
  const kim = (s) => `"${String(s).replace(/"/g, '""')}"`;
  async function uygula(q, tablo, pk, satirlar) {
    const s = (await yerelSutunlar(q)).get(tablo); if (!s || !satirlar.length) return;
    const ortak = s.filter((c) => c in satirlar[0] || pk.includes(c));
    const guncel = ortak.filter((c) => !pk.includes(c));
    const sql = `INSERT INTO ${kim(tablo)} (${ortak.map(kim).join(', ')}) OVERRIDING SYSTEM VALUE
      SELECT ${ortak.map((c) => `x.${kim(c)}`).join(', ')} FROM jsonb_populate_recordset(NULL::${kim(tablo)}, $1::jsonb) x
      ON CONFLICT (${pk.map(kim).join(', ')}) DO ${guncel.length ? `UPDATE SET ${guncel.map((c) => `${kim(c)} = EXCLUDED.${kim(c)}`).join(', ')}` : 'NOTHING'}`;
    for (let i = 0; i < satirlar.length; i += 500) await q(sql, [JSON.stringify(satirlar.slice(i, i + 500))]);
  }
  async function sil(q, tablo, pk, anahtarlar) {
    if (!anahtarlar.length || !(await yerelSutunlar(q)).has(tablo)) return;
    await q(`DELETE FROM ${kim(tablo)} t USING jsonb_populate_recordset(NULL::${kim(tablo)}, $1::jsonb) k WHERE ${pk.map((c) => `t.${kim(c)} = k.${kim(c)}`).join(' AND ')}`, [JSON.stringify(anahtarlar)]);
  }

  async function ilkKopya() {
    const d = await uzakJson('/api/es/durum');
    const baslangic = d.son;
    await sahip(async (q) => {
      await q('BEGIN');
      try {
        await q("SET LOCAL session_replication_role = 'replica'");
        const yerel = await yerelSutunlar(q);
        const ortak = d.tablolar.filter((t) => yerel.has(t.ad));
        await q(`TRUNCATE ${ortak.map((t) => kim(t.ad)).join(', ')} CASCADE`);
        for (const t of ortak) {
          let sonra = null;
          for (;;) {
            const p = await uzakJson(`/api/es/tablo/${encodeURIComponent(t.ad)}?limit=2000${sonra ? `&sonra=${encodeURIComponent(JSON.stringify(sonra))}` : ''}`);
            await uygula(q, t.ad, t.pk, p.satirlar);
            if (p.son || !p.satirlar.length) break;
            const s = p.satirlar[p.satirlar.length - 1]; sonra = Object.fromEntries(t.pk.map((k) => [k, s[k]]));
          }
        }
        await q('COMMIT');
      } catch (e) { await q('ROLLBACK').catch(() => {}); throw e; }
    });
    durum.tablolar = d.tablolar;
    durum.sira = baslangic; durum.kopyaHazir = true;
    await yerelYaz('sira', baslangic); await yerelYaz('kopya_hazir', '1');
  }

  async function degisiklikler() {
    durum.tablolar ||= (await uzakJson('/api/es/durum')).tablolar;
    for (let tur = 0; tur < 20; tur++) {
      // Biraz geriden sor: aynı anda biten işlemler kaçmasın (uygulama tekrarlanabilir)
      const d = await uzakJson(`/api/es/degisiklik?son=${Math.max(0, durum.sira - 300)}`);
      if (d.en_eski && durum.sira < d.en_eski - 1) { await ilkKopya(); return; }
      if (d.degisiklik.length) {
        await sahip(async (q) => {
          await q('BEGIN');
          try {
            await q("SET LOCAL session_replication_role = 'replica'");
            const gruplar = new Map();
            for (const x of d.degisiklik) { if (!gruplar.has(x.tablo)) gruplar.set(x.tablo, { var: [], yok: [] }); gruplar.get(x.tablo)[x.satir ? 'var' : 'yok'].push(x.satir || x.anahtar); }
            for (const [tablo, g] of gruplar) {
              const t = durum.tablolar.find((y) => y.ad === tablo); if (!t) continue;
              await sil(q, tablo, t.pk, g.yok);
              await uygula(q, tablo, t.pk, g.var);
            }
            await q('COMMIT');
          } catch (e) { await q('ROLLBACK').catch(() => {}); throw e; }
        });
      }
      if (d.son > durum.sira) { durum.sira = d.son; await yerelYaz('sira', d.son); }
      if (!d.devam) break;
    }
  }

  async function dosyalar() {
    const liste = await uzakJson('/api/es/dosyalar');
    let n = 0;
    for (const f of liste) {
      const hedef = web.guvenliYol(AYAR.dosyaKlasor, f.yol); if (!hedef) continue;
      let st = null; try { st = fs.statSync(hedef); } catch { /* yok */ }
      if (st && st.size === f.boyut) continue;
      const r = await uzakIstek('GET', `/api/es/dosya?yol=${encodeURIComponent(f.yol)}`, { basliklar: { 'x-istek': '1', cookie: `oturum=${durum.token}` }, zamanAsimi: 60000 });
      const g = await oku(r);
      if (r.statusCode !== 200) continue;
      fs.mkdirSync(path.dirname(hedef), { recursive: true });
      fs.writeFileSync(`${hedef}.indiriliyor`, g); fs.renameSync(`${hedef}.indiriliyor`, hedef);
      n++;
    }
    durum.dosyaSon = Date.now(); await yerelYaz('dosya_son', durum.dosyaSon);
    return n;
  }

  async function esitle({ dosyaZorla = false } = {}) {
    if (durum.esitleniyor || !durum.token) return;
    durum.esitleniyor = true; durum.sonDeneme = Date.now();
    try {
      if (!durum.kopyaHazir || !durum.sira) await ilkKopya(); else await degisiklikler();
      durum.cevrimici = true; durum.hata = null;
      durum.sonEsitleme = Date.now(); await yerelYaz('son_esitleme', durum.sonEsitleme);
      if (dosyaZorla || !durum.dosyaSon || Date.now() - durum.dosyaSon > 5 * 60 * 1000) await dosyalar();
    } catch (e) {
      durum.hata = e.message;
      if (e.yetki) { durum.token = null; await yerelYaz('token', null); }
      if (e.ag || /ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNRESET|yanıt vermiyor|socket/i.test(e.message)) durum.cevrimici = false;
      else console.error('[masaüstü] eşitleme:', e.message);
    } finally { durum.esitleniyor = false; }
  }

  // Bağlantı yoklama: çevrimdışıyken 10 sn'de bir; çevrimiçiyken 4 sn'de bir eşitleme
  async function yokla() {
    try {
      const r = await uzakIstek('GET', '/saglik', { zamanAsimi: 6000 }); r.resume();
      const once = durum.cevrimici; durum.cevrimici = !sunucuYok(r.statusCode);
      if (durum.cevrimici && !once) console.log('[masaüstü] sunucuya yeniden bağlanıldı');
    } catch { durum.cevrimici = false; }
  }
  async function dongu() {
    if (!durum.cevrimici) await yokla();
    if (durum.cevrimici) await esitle();
    // Sunucudaki sürüm 10 dk'da bir yoklanır (uygulama açık kalsa da yeni derleme görülür)
    if (durum.cevrimici && (!durum.uzakSurum || Date.now() - (durum.uzakSurumZaman || 0) > 10 * 60000)) {
      durum.uzakSurumZaman = Date.now();
      uzakJson('/api/masaustu/surum').then((x) => { durum.uzakSurum = x.surum; }).catch(() => {});
    }
    setTimeout(dongu, durum.cevrimici ? 4000 : 10000).unref?.();
  }

  // ---------- Uygulamayı güncelle: yeni paket indirilir, başlatıcı (çıkış kodu 10) değiştirip yeniden açar ----------
  async function guncelle() {
    const r = await uzakIstek('GET', '/api/masaustu/paket', { zamanAsimi: 120000 });
    if (r.statusCode !== 200) { r.resume(); throw new Error(`Paket indirilemedi (${r.statusCode})`); }
    const g = await oku(r);
    const hedef = process.env.MASAUSTU_GUNCELLEME || path.join(AYAR.dosyaKlasor, '..', 'guncelleme.tar.gz');
    fs.writeFileSync(hedef, g);
    durum.guncellemeIndirildi = true;
    return { surum: r.headers['x-surum'] || null, boyut: g.length, hedef };
  }

  // ---------- İstek işleyici (server.js'in başında çağrılır). true dönerse istek karşılanmıştır. ----------
  async function isle(req, res, yol) {
    if (yol.startsWith('/yerel/')) {
      if (yol === '/yerel/durum') return web.json(res, 200, { masaustu: true, cevrimici: durum.cevrimici, son_esitleme: durum.sonEsitleme, esitleniyor: durum.esitleniyor,
        kopya_hazir: durum.kopyaHazir, hata: durum.hata, oturum: !!durum.token, surum: durum.surum, uzak_surum: durum.uzakSurum, sunucu: UZAK.origin }), true;
      if (yol === '/yerel/esitle' && req.method === 'POST') { await esitle({ dosyaZorla: true }); return web.json(res, 200, { tamam: !durum.hata, hata: durum.hata, son_esitleme: durum.sonEsitleme }), true; }
      if (yol === '/yerel/guncelle' && req.method === 'POST') {
        try {
          const s = await guncelle();
          web.json(res, 200, { tamam: true, ...s });
          setTimeout(() => process.exit(10), 400); // başlatıcı yeni sürümü kurup açar
        } catch (e) { web.json(res, 502, { hata: e.message }); }
        return true;
      }
      return web.json(res, 404, { hata: 'Bulunamadı' }), true;
    }
    if (durum.cevrimici) {
      const govde = req.method === 'GET' || req.method === 'HEAD' ? null : await hamGovde(req);
      try { await aktar(req, res, govde); return true; } catch (e) {
        durum.cevrimici = false; console.log('[masaüstü] sunucuya ulaşılamadı, bilgisayardaki kopyaya geçildi:', e.message);
        if (res.headersSent) { res.end(); return true; }
        if (govde !== null) req.hamGovde = govde; // yerel işleyici gövdeyi yeniden okuyamaz
      }
    }
    // Çevrimdışı: bilgisayardaki kopya
    if (yol.startsWith('/api/')) {
      if (!durum.kopyaHazir) return web.json(res, 503, { hata: 'Bağlantı yok ve bu bilgisayarda henüz veri kopyası yok. İlk açılışta internet gerekir.', kod: 'CEVRIMDISI' }), true;
      const izinli = req.method === 'GET' || /^\/api\/(giris|cikis)$/.test(yol);
      if (!izinli) { res.setHeader('x-cevrimdisi', '1'); return web.json(res, 503, { hata: 'Bağlantı yok: bu işlem bağlantı gelince yapılabilir.', kod: 'CEVRIMDISI' }), true; }
      res.setHeader('x-cevrimdisi', '1');
      if (durum.sonEsitleme) res.setHeader('x-onbellek-zaman', String(durum.sonEsitleme));
    }
    return false;
  }
  const hamGovde = (req) => new Promise((coz, red) => { const p = []; let n = 0;
    req.on('data', (d) => { n += d.length; if (n > AYAR.govdeSiniri) { red(web.hata(413, 'Çok büyük')); req.destroy(); } else p.push(d); });
    req.on('end', () => coz(Buffer.concat(p))); req.on('error', red); });

  return { durum, hazirla, isle, esitle, dongu, guncelle };
}

function okuSurum() { return require('./surum')(); }

module.exports = { masaustuKur };
