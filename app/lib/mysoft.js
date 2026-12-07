'use strict';
// Mysoft e-Belge API: gelen (alış) ve giden (satış) e-faturaları çekmek için.
// Kimlik: Mysoft Portal → Firma Bilgileri → Entegrasyon → Erişim Anahtarı (Client Id / Client Secret).
// OAuth 2.0 client_credentials; token 5 dk geçerli. Anahtarlar sistem_gizli'de (secret şifreli), masaüstüne eşitlenmez.
const { sifrele, coz } = require('./sifre');

const ADRES = { test: process.env.MYSOFT_TEST_ADRES || 'https://edocumentapi.mytest.tr', canli: process.env.MYSOFT_CANLI_ADRES || 'https://edocumentapi.mysoft.com.tr' };
const ANAHTARLAR = ['mysoft_ortam', 'mysoft_client_id', 'mysoft_client_secret', 'mysoft_son_cekim', 'mysoft_bildirilen', 'mysoft_son_kontrol', 'mysoft_yeni_sayi'];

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

const gun = (d) => new Date(d).toISOString().slice(0, 10);

async function gelenler(a, bas, bit) {
  const s = await istek(a, '/api/InvoiceInbox/getInvoiceInboxWithHeaderInfoListForPeriod', { method: 'POST',
    govde: { startDate: `${gun(bas)} 00:00:00`, endDate: `${gun(bit)} 23:59:59`, afterValue: 0, limit: 0, tenantIdentifierNumber: null } });
  return liste(s.veri).map((x) => ozet(x, 'gelen')).filter((x) => x.ettn);
}
async function gidenler(a, bas, bit) {
  const s = await istek(a, '/api/InvoiceOutbox/getInvoiceOutboxWithHeaderInfoList', { method: 'POST',
    govde: { startDate: gun(bas), endDate: gun(bit), eDocumentType: null, afterValue: 0, limit: 0, tenantIdentifierNumber: null } });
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
  };
  setTimeout(kontrol, 60 * 1000).unref();
  setInterval(kontrol, 30 * 60 * 1000).unref();
}

module.exports = { ayarlar, ayarKaydet, ayarSil, dene, gelenler, gidenler, gelenXml, gidenXml, MysoftHata, zamanlayiciBaslat, yaz };
