'use strict';
// Mysoft e-Belge API: gelen (alış) ve giden (satış) e-faturaları çekmek için.
// Kimlik: Mysoft Portal → Firma Bilgileri → Entegrasyon → Erişim Anahtarı (Client Id / Client Secret).
// OAuth 2.0 client_credentials; token 5 dk geçerli. Anahtarlar sistem_gizli'de (secret şifreli), masaüstüne eşitlenmez.
const { sifrele, coz } = require('./sifre');

const ADRES = { test: process.env.MYSOFT_TEST_ADRES || 'https://edocumentapi.mytest.tr', canli: process.env.MYSOFT_CANLI_ADRES || 'https://edocumentapi.mysoft.com.tr' };
const ANAHTARLAR = ['mysoft_ortam', 'mysoft_client_id', 'mysoft_client_secret', 'mysoft_son_cekim', 'mysoft_bildirilen', 'mysoft_son_kontrol', 'mysoft_yeni_sayi', 'mysoft_giden_bakildi'];

async function ayarlar(db) {
  const r = (await db.query('SELECT anahtar, deger FROM sistem_gizli WHERE anahtar = ANY(string_to_array($1, \',\'))', [ANAHTARLAR.join(',')])).rows;
  const a = Object.fromEntries(r.map((x) => [x.anahtar, x.deger]));
  return {
    ortam: a.mysoft_ortam === 'test' ? 'test' : 'canli',
    client_id: a.mysoft_client_id || '',
    secret_var: !!a.mysoft_client_secret,
    secret: a.mysoft_client_secret ? (() => { try { return coz(a.mysoft_client_secret); } catch { return ''; } })() : '',
    son_cekim: a.mysoft_son_cekim || null,
    son_kontrol: a.mysoft_son_kontrol || null,
    yeni_sayi: Number(a.mysoft_yeni_sayi) || 0,
    bildirilen: (() => { try { return JSON.parse(a.mysoft_bildirilen || '[]'); } catch { return []; } })(),
    gidenBakildi: (() => { try { return JSON.parse(a.mysoft_giden_bakildi || '{}'); } catch { return {}; } })(),
  };
}
async function yaz(db, anahtar, deger) {
  if (deger === null) return db.query('DELETE FROM sistem_gizli WHERE anahtar = $1', [anahtar]);
  return db.query('INSERT INTO sistem_gizli (anahtar, deger) VALUES ($1, $2) ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger', [anahtar, String(deger)]);
}
async function ayarKaydet(db, { ortam, client_id: id, client_secret: secret }) {
  if (ortam !== undefined) await yaz(db, 'mysoft_ortam', ortam === 'test' ? 'test' : 'canli');
  if (id !== undefined) await yaz(db, 'mysoft_client_id', String(id).trim() || null);
  if (secret) await yaz(db, 'mysoft_client_secret', sifrele(String(secret).trim()));
  if (id !== undefined || secret || ortam !== undefined) tokenOnbellek = null;
}
async function ayarSil(db) {
  await db.query('DELETE FROM sistem_gizli WHERE anahtar = ANY(string_to_array($1, \',\'))', [ANAHTARLAR.join(',')]);
  tokenOnbellek = null;
}

class MysoftHata extends Error {}
let tokenOnbellek = null;

async function token(a) {
  if (!a.client_id || !a.secret) throw new MysoftHata('Mysoft erişim anahtarı girilmemiş (Ayarlar → Mysoft e-Fatura).');
  const anahtar = `${a.ortam}|${a.client_id}`;
  if (tokenOnbellek && tokenOnbellek.anahtar === anahtar && tokenOnbellek.bitis > Date.now() + 20000) return tokenOnbellek.token;
  const govde = new URLSearchParams({ client_id: a.client_id, client_secret: a.secret, grant_type: 'client_credentials' });
  let r;
  try {
    r = await fetch(`${ADRES[a.ortam]}/oauth/token`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: govde, signal: AbortSignal.timeout(20000) });
  } catch (e) { throw new MysoftHata(`Mysoft'a bağlanılamadı (${e.cause?.code || e.message}).`); }
  const metin = await r.text();
  let j = null; try { j = JSON.parse(metin); } catch { /* */ }
  if (!r.ok || !j?.access_token) {
    const neden = j?.error_description || j?.error || j?.message || metin.slice(0, 200) || `HTTP ${r.status}`;
    throw new MysoftHata(`Mysoft anahtarı kabul etmedi: ${neden}${r.status === 401 || r.status === 400 ? ' (Client Id / Secret, ortam ya da IP kısıtını kontrol edin)' : ''}`);
  }
  tokenOnbellek = { anahtar, token: j.access_token, bitis: Date.now() + (Number(j.expires_in) || 300) * 1000 };
  return j.access_token;
}

// Mysoft yanıtı { succeed/success, message, data } biçiminde; farklı yazımları tolere et
const alan = (o, ...adlar) => { if (!o || typeof o !== 'object') return undefined; for (const k of Object.keys(o)) if (adlar.includes(k.toLowerCase())) return o[k]; return undefined; };
function basariMi(j) {
  const b = alan(j, 'succeed', 'success', 'issucceed', 'issuccess', 'issucceeded');
  return b === undefined ? true : !!b;
}

async function istek(a, yol, { method = 'GET', govde, ham = false } = {}) {
  const t = await token(a);
  let r;
  try {
    r = await fetch(`${ADRES[a.ortam]}${yol}`, {
      method, headers: { authorization: `Bearer ${t}`, ...(govde ? { 'content-type': 'application/json' } : {}) },
      body: govde ? JSON.stringify(govde) : undefined, signal: AbortSignal.timeout(60000),
    });
  } catch (e) { throw new MysoftHata(`Mysoft'a bağlanılamadı (${e.cause?.code || e.message}).`); }
  const tur = r.headers.get('content-type') || '';
  const buf = Buffer.from(await r.arrayBuffer());
  if (ham && !/json|text/.test(tur)) { if (!r.ok) throw new MysoftHata(`Mysoft: HTTP ${r.status}`); return { buf }; }
  const metin = buf.toString('utf8');
  let j; try { j = JSON.parse(metin); } catch { j = null; }
  if (r.status === 401) { tokenOnbellek = null; throw new MysoftHata('Mysoft oturumu reddetti (yetki / IP kısıtı).'); }
  if (!r.ok || (j && !basariMi(j))) {
    const m = (j && (alan(j, 'message', 'errormessage', 'error') || JSON.stringify(j).slice(0, 200))) || metin.slice(0, 200) || `HTTP ${r.status}`;
    throw new MysoftHata(`Mysoft: ${typeof m === 'string' ? m : JSON.stringify(m)}`);
  }
  if (j === null) throw new MysoftHata(`Mysoft beklenmeyen yanıt verdi: ${metin.slice(0, 120)}`);
  return { json: j, veri: alan(j, 'data', 'result') ?? j };
}

// Liste yanıtından fatura satırlarını ve ETTN'yi bul
function liste(veri) {
  if (Array.isArray(veri)) return veri;
  if (veri && typeof veri === 'object') for (const v of Object.values(veri)) if (Array.isArray(v)) return v;
  return [];
}
function ettnBul(o) {
  for (const [k, v] of Object.entries(o || {})) if (/ettn|uuid/i.test(k) && typeof v === 'string' && /^[0-9a-f-]{32,36}$/i.test(v.trim())) return v.trim().toLowerCase();
  for (const v of Object.values(o || {})) if (typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)) return v.toLowerCase();
  return null;
}
// Liste satırındaki alanları adından tahmin et (Mysoft alan adları belgelenmemiş)
function sec(o, desen, tercih) {
  const ad = Object.keys(o || {}).filter((k) => desen.test(k) && o[k] !== null && o[k] !== '' && typeof o[k] !== 'object');
  if (tercih) { const t = ad.find((k) => tercih.test(k)); if (t) return o[t]; }
  return ad.length ? o[ad[0]] : null;
}
const ozet = (o, yon = 'gelen') => {
  const tutar = sec(o, /payable|total|amount|tutar/i, /payable/i);
  return {
    ettn: ettnBul(o),
    no: sec(o, /^(doc|invoice|document)?(no|number|id)$|docno|invoiceno|documentno|invoicenumber|belgeno|faturano/i, /docno|invoiceno|documentno|invoicenumber/i),
    unvan: yon === 'gelen' ? sec(o, /title|name|unvan/i, /sender|supplier|from|party/i) : sec(o, /title|name|unvan/i, /receiver|customer|buyer|to/i),
    vkn: yon === 'gelen' ? sec(o, /vkn|tckn|identifier|taxnumber/i, /sender|supplier/i) : sec(o, /vkn|tckn|identifier|taxnumber/i, /receiver|customer/i),
    tarih: sec(o, /date|tarih/i, /doc|issue|invoice|belge/i),
    tutar: tutar === null || tutar === undefined ? null : Number(String(tutar).replace(',', '.')) || null,
    doviz: sec(o, /currency|doviz/i) || null,
  };
};

// Zip (Base64 metin, bayt dizisi ya da doğrudan dosya) → Buffer
function zipBuf(sonuc) {
  if (sonuc.buf) return sonuc.buf;
  const ara = (v, d = 0) => {
    if (typeof v === 'string' && v.length > 40) { const b = Buffer.from(v.replace(/^data:[^,]*,/, ''), 'base64'); if (b[0] === 0x50 && b[1] === 0x4b) return b; if (b.toString('utf8', 0, 5) === '<?xml' || b.includes('<Invoice')) return b; }
    if (Array.isArray(v) && v.length > 40 && typeof v[0] === 'number') return Buffer.from(v);
    if (v && typeof v === 'object' && d < 3) for (const x of Object.values(v)) { const b = ara(x, d + 1); if (b) return b; }
    return null;
  };
  const b = ara(sonuc.veri) || ara(sonuc.json);
  if (!b) throw new MysoftHata('Mysoft fatura dosyasını göndermedi.');
  return b;
}

// Mysoft tarihleri Türkiye saatiyle (UTC yerine İstanbul günü; gece 00:00–03:00 arası önceki güne kaymasın)
const gun = (d, ekGun = 0) => new Date(new Date(d).getTime() + ekGun * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' });

async function gelenler(a, bas, bit) {
  const s = await istek(a, '/api/InvoiceInbox/getInvoiceInboxWithHeaderInfoListForPeriod', { method: 'POST',
    govde: { startDate: `${gun(bas)} 00:00:00`, endDate: `${gun(bit)} 23:59:59`, afterValue: 0, limit: 0, tenantIdentifierNumber: null } });
  return liste(s.veri).map((x) => ozet(x, 'gelen')).filter((x) => x.ettn);
}
async function gidenler(a, bas, bit) {
  const s = await istek(a, '/api/InvoiceOutbox/getInvoiceOutboxWithHeaderInfoList', { method: 'POST',
    // Bitiş tarihi saatsiz yazılınca Mysoft onu o günün 00:00'ı sayıyor: bugün kesilenler gelmiyordu. Bitiş ertesi gün verilir.
    govde: { startDate: gun(bas), endDate: gun(bit, 1), eDocumentType: null, afterValue: 0, limit: 0, tenantIdentifierNumber: null } });
  return liste(s.veri).map((x) => ozet(x, 'giden')).filter((x) => x.ettn);
}
const gelenXml = async (a, ettn) => zipBuf(await istek(a, `/api/InvoiceInbox/getInvoiceInboxUBLXMLAsZip?invoiceETTN=${encodeURIComponent(ettn)}`, { ham: true }));
const gidenXml = async (a, ettn) => zipBuf(await istek(a, `/api/InvoiceOutbox/getInvoiceOutboxXMLAsZip?invoiceETTN=${encodeURIComponent(ettn)}`, { ham: true }));

// Bağlantı denemesi: token + firma bilgisi; yanıtın biçimini de gösterir (ilk kurulumda ayar için)
async function dene(db) {
  const a = await ayarlar(db);
  await token(a);
  const f = await istek(a, '/api/GeneralCard/getUserCompanyInfo');
  const v = f.veri || {};
  let gelen = null; let hata = null; let ornek = [];
  try {
    const h = await istek(a, '/api/InvoiceInbox/getInvoiceInboxWithHeaderInfoListForPeriod', { method: 'POST',
      govde: { startDate: `${gun(Date.now() - 30 * 864e5)} 00:00:00`, endDate: `${gun(Date.now())} 23:59:59`, afterValue: 0, limit: 0, tenantIdentifierNumber: null } });
    const l = liste(h.veri);
    ornek = l[0] ? Object.keys(l[0]).slice(0, 40) : [];
    gelen = l.map((x) => ozet(x, 'gelen')).filter((x) => x.ettn && new Date(x.tarih || Date.now()) > Date.now() - 7 * 864e5);
  } catch (e) { hata = e.message; }
  return {
    firma: alan(v, 'title', 'companyname', 'name', 'unvan') || null,
    vkn: alan(v, 'vkntckn', 'identifiernumber', 'vkn', 'taxnumber') || null,
    gelen_7gun: gelen ? gelen.length : null,
    liste_hatasi: hata,
    yanit_alanlari: Object.keys(v).slice(0, 25),
    liste_alanlari: ornek,
  };
}

// Giden faturalar: alıcının vergi numarası bir cariyle uyuşuyorsa resmi satış faturası olarak kendiliğinden kaydedilir
// (carinin "Resmi faturalar" sekmesine düşer). Uyuşmayanın vergi no'su hatırlanır; o VKN sonradan bir cariye girilirse yine alınır.
let gidenCalisiyor = null;
function gidenOtomatikAktar(db, secenek = {}) {
  if (!gidenCalisiyor) gidenCalisiyor = gidenAktar(db, secenek).finally(() => { gidenCalisiyor = null; });
  return gidenCalisiyor;
}
async function gidenAktar(db, { bas = Date.now() - 35 * 864e5, bit = Date.now(), sinir = 60 } = {}) {
  const a = await ayarlar(db);
  if (!a.client_id || !a.secret) return { eklenen: 0 };
  const { efaturaOku } = require('./efatura');
  const { zipAc } = require('./zip');
  const { dosyaMetni } = require('./efaturaEslestir');
  const { resmiEkle, cariBul, vknSade } = require('./resmiFatura');
  const fv = vknSade((await db.query("SELECT deger FROM ayarlar WHERE anahtar = 'firma_vergi_no'")).rows[0]?.deger);
  const l = await gidenler(a, bas, bit);
  const kayitli = new Set((await db.query('SELECT lower(ettn) AS e FROM resmi_faturalar WHERE ettn IS NOT NULL')).rows.map((x) => x.e));
  const cariVkn = new Set((await db.query("SELECT regexp_replace(coalesce(vergi_no, ''), '\\D', '', 'g') AS v FROM cariler WHERE vergi_no IS NOT NULL AND silindi IS NULL")).rows.map((x) => x.v).filter(Boolean));
  const bakildi = a.gidenBakildi;
  // Hiç bakılmamış ya da bakılmış ama VKN'si artık bir caride olan faturalar
  const aday = l.filter((x) => !kayitli.has(x.ettn) && (!(x.ettn in bakildi) || (bakildi[x.ettn] && cariVkn.has(bakildi[x.ettn])))).slice(0, sinir);
  if (!aday.length) return { eklenen: 0 };
  const yonetici = (await db.query("SELECT id FROM kullanicilar WHERE rol = 'yonetici' AND aktif ORDER BY id LIMIT 1")).rows[0]?.id;
  let eklenen = 0;
  for (const x of aday) {
    try {
      const buf = await gidenXml(a, x.ettn);
      const xml = buf[0] === 0x50 && buf[1] === 0x4b ? zipAc(buf).find((z) => /\.xml$/i.test(z.ad))?.icerik : buf;
      const f = efaturaOku(dosyaMetni(xml));
      await require('./efaturaIcerik').icerikKaydet(db, x.ettn, 'giden', f);
      const satici = vknSade(f.tedarikci?.vkn || f.tedarikci?.tckn);
      const alici = vknSade(f.alici?.vkn || f.alici?.tckn);
      if (fv && satici && satici !== fv) { bakildi[x.ettn] = ''; continue; }
      if (f.doviz !== 'TRY' && !f.kur) { bakildi[x.ettn] = alici; continue; } // kur yoksa elle aktarılsın
      const eklendi = await db.islem(yonetici, async (q) => {
        if (await q.bir('SELECT 1 AS v FROM resmi_faturalar WHERE ettn IS NOT NULL AND lower(ettn) = $1', [f.ettn || x.ettn])) return false;
        const c = alici ? await cariBul(q, alici, null) : null;
        if (!c) return null;
        await resmiEkle(q, { yon: 'satis', f, kullanici: yonetici, cari_id: c.id });
        return true;
      });
      if (eklendi) { eklenen++; delete bakildi[x.ettn]; } else bakildi[x.ettn] = eklendi === false ? '' : alici;
    } catch { /* indirilemeyen sonra yeniden denenir */ }
  }
  const sakla = Object.entries(bakildi).slice(-3000);
  await yaz(db, 'mysoft_giden_bakildi', JSON.stringify(Object.fromEntries(sakla)));
  return { eklenen };
}

// Mysoft'tan faturayı indirip okur (zip ya da XML)
async function faturaOkuMysoft(a, yon, ettn) {
  const { efaturaOku } = require('./efatura'); const { zipAc } = require('./zip'); const { dosyaMetni } = require('./efaturaEslestir');
  const buf = await (yon === 'giden' ? gidenXml(a, ettn) : gelenXml(a, ettn));
  const xml = buf[0] === 0x50 && buf[1] === 0x4b ? zipAc(buf).find((z) => /\.xml$/i.test(z.ad))?.icerik : buf;
  if (!xml) throw new MysoftHata('Mysoft dosyasında fatura XML\'i yok.');
  return { f: efaturaOku(dosyaMetni(xml)), buf };
}

// İçerik dizini: verilen faturalardan dizinde olmayanları (önce programdaki kayıtlardan, sonra Mysoft'tan) doldurur
async function dizinTamamla(db, yon, ettnler, { sinir = 150, paralel = 4 } = {}) {
  const { icerikKaydet, yereldenDoldur } = require('./efaturaIcerik');
  const var_ = async () => new Set((await db.query("SELECT ettn FROM efatura_icerik WHERE ettn = ANY(string_to_array($1, ','))", [ettnler.join(',')])).rows.map((x) => x.ettn));
  let olan = await var_();
  let eksik = ettnler.filter((e) => !olan.has(e));
  if (eksik.length) { await yereldenDoldur(db, eksik); olan = await var_(); eksik = ettnler.filter((e) => !olan.has(e)); }
  const a = await ayarlar(db);
  if (!eksik.length || !a.client_id || !a.secret) return { taranamayan: eksik.length };
  const kuyruk = eksik.slice(0, sinir); let hata = 0;
  await Promise.all(Array.from({ length: paralel }, async () => {
    for (let e = kuyruk.shift(); e; e = kuyruk.shift()) {
      try { const { f } = await faturaOkuMysoft(a, yon, e); await icerikKaydet(db, e, yon, f); } catch { hata++; }
    }
  }));
  return { taranamayan: Math.max(0, eksik.length - sinir) + hata };
}

// Arka plan: 30 dk'da bir yeni gelen faturaları say, yöneticilere bildirim gönder
function zamanlayiciBaslat(db, log = () => {}) {
  const kontrol = async () => {
    const a = await ayarlar(db);
    if (!a.client_id || !a.secret) return;
    try {
      const l = await gelenler(a, Date.now() - 15 * 864e5, Date.now());
      const bilinen = new Set((await db.query(`SELECT lower(ettn) AS e FROM resmi_faturalar WHERE ettn IS NOT NULL
        UNION SELECT lower(ettn) FROM alis_faturalari WHERE ettn IS NOT NULL`)).rows.map((x) => x.e));
      const yeni = l.filter((x) => !bilinen.has(x.ettn));
      await yaz(db, 'mysoft_yeni_sayi', yeni.length);
      await dizinTamamla(db, 'gelen', l.map((x) => x.ettn), { sinir: 40, paralel: 2 }).catch(() => {}); // içerikte arama hazır olsun
      await yaz(db, 'mysoft_son_kontrol', new Date().toISOString());
      const bildirilen = new Set(a.bildirilen);
      const haber = yeni.filter((x) => !bildirilen.has(x.ettn));
      if (haber.length) {
        const yon = (await db.query("SELECT id FROM kullanicilar WHERE rol = 'yonetici' AND aktif")).rows.map((x) => x.id);
        const ilk = haber[0];
        await require('./bildirim').gonder(db, yon, {
          baslik: `🧾 ${haber.length} yeni gelen e-fatura`,
          govde: haber.length === 1 ? `${ilk.unvan || 'Tedarikçi'}${ilk.no ? ' · ' + ilk.no : ''}` : haber.slice(0, 3).map((x) => x.unvan || x.no || '').filter(Boolean).join(', '),
          url: '/#/efatura?mysoft=1', etiket: 'mysoft-gelen',
        }).catch(() => {});
        await yaz(db, 'mysoft_bildirilen', JSON.stringify([...haber.map((x) => x.ettn), ...a.bildirilen].slice(0, 1000)));
        log(`[mysoft] ${haber.length} yeni gelen fatura`);
      }
    } catch (e) { log(`[mysoft] kontrol: ${e.message}`); }
    try { const g = await gidenOtomatikAktar(db); if (g.eklenen) log(`[mysoft] ${g.eklenen} giden fatura carilere işlendi`); } catch (e) { log(`[mysoft] giden: ${e.message}`); }
  };
  setTimeout(kontrol, 60 * 1000).unref();
  setInterval(kontrol, 30 * 60 * 1000).unref();
}

module.exports = { dizinTamamla, faturaOkuMysoft, gidenOtomatikAktar, ayarlar, ayarKaydet, ayarSil, dene, gelenler, gidenler, gelenXml, gidenXml, MysoftHata, zamanlayiciBaslat, yaz };
