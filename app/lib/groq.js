'use strict';
// Teknik asistan "hızlı yanıt": Groq (ücretsiz anahtar, çok hızlı). Web araması YOK — model hafızasından yanıt verir,
// ekranda "teyit edin" uyarısıyla Gemini'nin aramalı yanıtının yanında gösterilir. Anahtar sistem_gizli'de şifreli.
const { sifrele, coz } = require('./sifre');
const { SISTEM, kodlariAyir, normal, AsistanHata } = require('./gemini');

const ADRES = process.env.GROQ_ADRES || 'https://api.groq.com';
const VARSAYILAN_MODEL = 'openai/gpt-oss-120b';
const YEDEK_MODELLER = ['openai/gpt-oss-20b', 'llama-3.3-70b-versatile', 'qwen/qwen3-32b'];
const GUNLUK_SINIR = Number(process.env.ASISTAN_GUNLUK) || 200;
const SISTEM_HIZLI = SISTEM.replace('Web araması yap; ', '') + ' Web araması yapamıyorsun; bildiklerine dayan, emin değilsen açıkça "emin değilim" de.';

async function ayarlar(db) {
  const r = (await db.query("SELECT anahtar, deger FROM sistem_gizli WHERE anahtar IN ('groq_anahtar', 'groq_model')")).rows;
  const a = Object.fromEntries(r.map((x) => [x.anahtar, x.deger]));
  let anahtar = '';
  if (a.groq_anahtar) { try { anahtar = coz(a.groq_anahtar); } catch { anahtar = ''; } }
  return { anahtar, tanimli: !!anahtar, model: a.groq_model || VARSAYILAN_MODEL };
}
const yaz = (db, k, v) => (v === null ? db.query('DELETE FROM sistem_gizli WHERE anahtar = $1', [k])
  : db.query('INSERT INTO sistem_gizli (anahtar, deger) VALUES ($1, $2) ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger', [k, String(v)]));
async function ayarKaydet(db, { anahtar, model, sil }) {
  if (sil) { await db.query("DELETE FROM sistem_gizli WHERE anahtar IN ('groq_anahtar', 'groq_model')"); onbellek.clear(); return; }
  if (anahtar) await yaz(db, 'groq_anahtar', sifrele(String(anahtar).trim()));
  if (model !== undefined) await yaz(db, 'groq_model', /^[a-z0-9./_\-]{3,80}$/i.test(String(model).trim()) ? String(model).trim() : null);
}

let gun = ''; let sayac = 0;
const onbellek = new Map();

async function istek(a, model, soru) {
  const govde = { model, temperature: 0.2, max_completion_tokens: 900,
    messages: [{ role: 'system', content: SISTEM_HIZLI }, { role: 'user', content: soru }],
    ...(/^openai\/gpt-oss/.test(model) ? { reasoning_effort: 'low' } : {}) };
  try {
    const r = await fetch(`${ADRES}/openai/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${a.anahtar}` },
      body: JSON.stringify(govde), signal: AbortSignal.timeout(Number(process.env.GROQ_SURE) || 20000) });
    return { durum: r.status, j: await r.json().catch(() => ({})) };
  } catch (e) {
    const kod = e?.name === 'TimeoutError' ? 'zaman aşımı' : (e?.cause?.code || e?.name || 'ağ hatası');
    return { durum: 0, j: { error: { message: kod } } };
  }
}

async function sor(db, soru) {
  const a = await ayarlar(db);
  if (!a.tanimli) throw new AsistanHata('Groq anahtarı girilmemiş (Ayarlar → Yapay zekâ).');
  const n = normal(soru);
  if (onbellek.has(n)) return { ...onbellek.get(n), onbellekten: true };
  const bugun = new Date().toISOString().slice(0, 10);
  if (gun !== bugun) { gun = bugun; sayac = 0; }
  if (sayac >= GUNLUK_SINIR) throw new AsistanHata(`Groq bugünkü soru sınırı (${GUNLUK_SINIR}) doldu.`);
  sayac++;
  let durum; let j; let kullanilan;
  for (const model of [...new Set([a.model, ...YEDEK_MODELLER])]) {
    kullanilan = model;
    ({ durum, j } = await istek(a, model, soru));
    // Model kaldırılmış / yoğun / o modelin sınırı dolmuş: sıradakini dene
    if (durum === 200 || ![404, 400, 429, 500, 502, 503, 504, 0].includes(durum) || /invalid api key/i.test(j?.error?.message || '')) break;
  }
  if (durum !== 200) {
    const m = j?.error?.message || `HTTP ${durum}`;
    if (durum === 401 || /invalid api key/i.test(m)) throw new AsistanHata('Groq anahtarı geçersiz. Ayarlar → Yapay zekâ ekranından yeniden girin.');
    if (durum === 429) throw new AsistanHata('Groq ücretsiz kullanım sınırı doldu; biraz sonra yeniden deneyin.');
    throw new AsistanHata(`Groq yanıt vermedi: ${String(m).slice(0, 160)}`);
  }
  const ham = String(j.choices?.[0]?.message?.content || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
  if (!ham) throw new AsistanHata('Groq boş yanıt döndürdü.');
  const { metin, kodlar } = kodlariAyir(ham);
  const sonuc = { metin, kodlar, kaynaklar: [], arama: false, model: kullanilan, motor: 'groq' };
  onbellek.set(n, sonuc); if (onbellek.size > 300) onbellek.delete(onbellek.keys().next().value);
  return sonuc;
}

module.exports = { ayarlar, ayarKaydet, sor, VARSAYILAN_MODEL };
