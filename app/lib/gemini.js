'use strict';
// Teknik asistan için Google Gemini (AI Studio ücretsiz anahtarı). Anahtar sistem_gizli'de şifreli, geri gösterilmez,
// masaüstüne eşitlenmez. Google araması (grounding) açılır; ücretsiz hesapta kapalıysa aramasız yanıta düşülür.
// Gönderilen: yalnız soru (+ varsa cihaz modeli). Müşteri bilgisi, maliyet, kâr gönderilmez.
const { sifrele, coz } = require('./sifre');

const ADRES = process.env.GEMINI_ADRES || 'https://generativelanguage.googleapis.com';
// Hız için hafif model (Flash-Lite) önce; takma ad, model adı değişince bozulmasın. Eski varsayılan (flash-latest) de buna çevrilir.
const VARSAYILAN_MODEL = 'gemini-flash-lite-latest';
const ESKI_VARSAYILAN = 'gemini-flash-latest';
// Ana model yoğunsa sırayla denenecek yedekler (ücretsiz hesapta da açık Flash / Flash-Lite modelleri)
const YEDEK_MODELLER = ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-flash-latest'];
const GUNLUK_SINIR = Number(process.env.ASISTAN_GUNLUK) || 200; // tüm kullanıcılar toplamı (ücretsiz kotayı korumak için)

class AsistanHata extends Error {}

async function ayarlar(db) {
  const r = (await db.query("SELECT anahtar, deger FROM sistem_gizli WHERE anahtar IN ('gemini_anahtar', 'gemini_model', 'gemini_arama')")).rows;
  const a = Object.fromEntries(r.map((x) => [x.anahtar, x.deger]));
  let anahtar = '';
  if (a.gemini_anahtar) { try { anahtar = coz(a.gemini_anahtar); } catch { anahtar = ''; } }
  return { anahtar, tanimli: !!anahtar, model: !a.gemini_model || a.gemini_model === ESKI_VARSAYILAN ? VARSAYILAN_MODEL : a.gemini_model, arama: a.gemini_arama !== 'kapali' };
}
const yaz = (db, k, v) => (v === null ? db.query('DELETE FROM sistem_gizli WHERE anahtar = $1', [k])
  : db.query('INSERT INTO sistem_gizli (anahtar, deger) VALUES ($1, $2) ON CONFLICT (anahtar) DO UPDATE SET deger = EXCLUDED.deger', [k, String(v)]));
async function ayarKaydet(db, { anahtar, model, sil }) {
  if (sil) { await db.query("DELETE FROM sistem_gizli WHERE anahtar IN ('gemini_anahtar', 'gemini_model', 'gemini_arama')"); onbellek.clear(); return; }
  if (anahtar) await yaz(db, 'gemini_anahtar', sifrele(String(anahtar).trim()));
  if (model !== undefined) await yaz(db, 'gemini_model', /^[a-z0-9.\-]{3,60}$/i.test(String(model).trim()) ? String(model).trim() : null);
  if (anahtar) await yaz(db, 'gemini_arama', null); // yeni anahtarla aramayı yeniden dene
}

// Sayaç ve önbellek (bellekte; sunucu yeniden başlayınca sıfırlanır)
let gun = ''; let sayac = 0;
const onbellek = new Map(); // soru → yanıt (aynı soru tekrar sorulursa kota harcanmaz)
const normal = (s) => String(s).toLocaleLowerCase('tr').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

const SISTEM = 'Sen bir bilişim/teknik servis firmasının teknik asistanısın. Yazıcı-toner-kartuş-drum uyumluluğu, bilgisayar/sunucu RAM-disk-işlemci ' +
  'desteği, yedek parça, kablo, kamera/NVR gibi sorulara Türkçe, kısa ve net yanıt ver. Web araması yap; emin olmadığın bilgiyi uydurma, belirt. ' +
  'Uyumlu orijinal ve muadil parça kodlarını madde madde yaz (varsa sayfa kapasitesi). Yanıtın EN SONUNA tek satır olarak ' +
  '"KODLAR: kod1, kod2, ..." yaz (yalnız parça/model kodları; yoksa "KODLAR: -").';

// Yanıtın sonundaki "KODLAR: a, b" satırını ayır
function kodlariAyir(metin) {
  const km = metin.match(/\n?\s*\**KODLAR\**\s*:\s*(.*)\s*$/i);
  if (!km) return { metin, kodlar: [] };
  return { metin: metin.slice(0, km.index).trim(), kodlar: km[1].split(/[,;]/).map((x) => x.replace(/[*`]/g, '').trim()).filter((x) => x && x !== '-' && x.length <= 40).slice(0, 12) };
}

const SISTEM_RESIM = ' Kullanıcı bir fotoğraf eklediyse: önce fotoğraftaki cihazın (etiket, ön panel, logo, model plakası) marka ve modelini oku/tanı; ' +
  'yanıtın İLK satırına "Cihaz: <marka model>" yaz (okuyamadıysan "Cihaz: okunamadı" yaz ve ne görmen gerektiğini söyle), sonra o cihaz için soruyu yanıtla; ' +
  'soru yoksa uyumlu sarf malzemesi / yedek parçaları öner. Fotoğrafta parça (toner, RAM, adaptör) varsa üzerindeki kodu oku ve uyumlu cihazları söyle. ' +
  'Bulduğun cihaz modelini de KODLAR satırına ekle.';
async function istek(a, soru, arama, dusunme = false, resim = null) {
  const govde = {
    systemInstruction: { parts: [{ text: SISTEM + (resim ? SISTEM_RESIM : '') }] },
    contents: [{ role: 'user', parts: [...(resim ? [{ inline_data: { mime_type: resim.mime, data: resim.veri } }] : []), { text: soru }] }],
    // Kısa teknik soru: "düşünme" adımı kapalı (yanıt saniyeler içinde); model desteklemezse açık haliyle yeniden denenir
    generationConfig: { temperature: 0.2, maxOutputTokens: 1200, ...(dusunme ? {} : { thinkingConfig: { thinkingBudget: 0 } }) },
    ...(arama ? { tools: [{ google_search: {} }] } : {}),
  };
  let r;
  const sure = arama ? (Number(process.env.GEMINI_ARAMA_SURE) || 60000) : (Number(process.env.GEMINI_SURE) || 35000);
  for (let deneme = 1; ; deneme++) {
    try {
      r = await fetch(`${ADRES}/v1beta/models/${encodeURIComponent(a.model)}:generateContent`, {
        method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': a.anahtar }, body: JSON.stringify(govde), signal: AbortSignal.timeout(sure) });
      break;
    } catch (e) {
      const zaman = e?.name === 'TimeoutError' || e?.name === 'AbortError';
      const kod = e?.cause?.code || e?.cause?.name || e?.code || e?.name || 'bilinmiyor';
      console.warn(`[asistan] Gemini isteği başarısız (deneme ${deneme}, arama ${arama ? 'açık' : 'kapalı'}): ${kod}`);
      if (zaman) return { durum: 0, zamanAsimi: true, j: {} };
      if (deneme < 2) { await new Promise((ok) => setTimeout(ok, 800)); continue; } // anlık bağlantı kopması: bir kez daha
      throw new AsistanHata(`Gemini'ye ulaşılamadı (ağ hatası: ${kod}). Sunucunun internet / DNS bağlantısını kontrol edin.`);
    }
  }
  const j = await r.json().catch(() => ({}));
  return { durum: r.status, j };
}

async function sor(db, soru, resim = null) {
  const a = await ayarlar(db);
  if (!a.tanimli) throw new AsistanHata('Gemini anahtarı girilmemiş (Ayarlar → Yapay zekâ).');
  // Fotoğraflı soruda önbellek anahtarı fotoğrafın özeti
  const n = normal(soru) + (resim ? `#${require('crypto').createHash('sha1').update(resim.veri).digest('hex')}` : '');
  if (onbellek.has(n)) return { ...onbellek.get(n), onbellekten: true };
  const bugun = new Date().toISOString().slice(0, 10);
  if (gun !== bugun) { gun = bugun; sayac = 0; }
  if (sayac >= GUNLUK_SINIR) throw new AsistanHata(`Bugünkü soru sınırı (${GUNLUK_SINIR}) doldu; yarın yeniden açılır.`);
  sayac++;
  // Bir modelle dene (arama → gerekirse aramasız)
  async function modelle(model) {
    const am = { ...a, model };
    let arama = a.arama;
    let dusunme = false;
    let { durum, j, zamanAsimi } = await istek(am, soru, arama, false, resim);
    if (durum === 400 && /thinking/i.test(j?.error?.message || '')) { dusunme = true; ({ durum, j, zamanAsimi } = await istek(am, soru, arama, true, resim)); }
    // Google aramalı yanıt çok uzun sürdüyse aramasız hızlı yanıt iste
    if (zamanAsimi && arama) { ({ durum, j, zamanAsimi } = await istek(am, soru, false, dusunme, resim)); if (durum === 200) arama = false; }
    if (zamanAsimi) return { durum: 0, j: {}, arama };
    // Ücretsiz hesapta Google araması kapalı / kotası dolu olabilir: aramasız dene
    if (arama && (durum === 429 || durum === 400 || durum === 403) && !/API key/i.test(j?.error?.message || '')) {
      const ilkHata = JSON.stringify(j?.error || '');
      ({ durum, j } = await istek(am, soru, false, dusunme, resim));
      if (durum === 200) {
        arama = false;
        // Arama ücretsiz hesapta hiç yoksa sonraki sorularda boşuna denenmesin (anahtar yeniden girilince sıfırlanır)
        if (/search|grounding|tool/i.test(ilkHata) && !/quota|rate|exhausted/i.test(ilkHata)) await yaz(db, 'gemini_arama', 'kapali');
      }
    }
    return { durum, j, arama };
  }
  // Model yoğun / geçici hata (503 "high demand", 500, 502, 504) ya da yedek model yoksa (404): sıradaki modele geç
  const modeller = [...new Set([a.model, ...YEDEK_MODELLER])];
  let durum; let j; let arama; let kullanilan = a.model;
  for (let i = 0; i < modeller.length; i++) {
    kullanilan = modeller[i];
    ({ durum, j, arama } = await modelle(kullanilan));
    const gecici = [500, 502, 503, 504].includes(durum) || /high demand|overloaded|UNAVAILABLE/i.test(j?.error?.message || j?.error?.status || '');
    if (durum === 200 || !(gecici || durum === 404 || (durum === 429 && i < modeller.length - 1))) break;
    console.warn(`[asistan] ${kullanilan}: ${durum} ${String(j?.error?.message || '').slice(0, 80)} → sıradaki model`);
  }
  if (durum !== 200) {
    const m = j?.error?.message || `HTTP ${durum}`;
    if (durum === 0) throw new AsistanHata('Gemini zamanında yanıt vermedi (zaman aşımı). Biraz sonra yeniden deneyin.');
    if (durum === 429) throw new AsistanHata('Gemini ücretsiz kullanım sınırı doldu; biraz sonra yeniden deneyin.');
    if ([500, 502, 503, 504].includes(durum) || /high demand|overloaded/i.test(m)) throw new AsistanHata('Gemini şu an çok yoğun (Google tarafı, geçici). Birkaç dakika sonra yeniden deneyin; bu arada Claude / Google düğmelerini kullanabilirsiniz.');
    if (/API key/i.test(m) || durum === 401 || durum === 403) throw new AsistanHata('Gemini anahtarı geçersiz. Ayarlar → Yapay zekâ ekranından yeniden girin.');
    if (durum === 404) throw new AsistanHata(`Model bulunamadı (${a.model}). Ayarlar → Yapay zekâ ekranından model adını değiştirin.`);
    throw new AsistanHata(`Gemini yanıt vermedi: ${m.slice(0, 200)}`);
  }
  const aday = j.candidates?.[0];
  let metin = (aday?.content?.parts || []).map((p) => p.text || '').join('').trim();
  if (!metin) throw new AsistanHata('Gemini boş yanıt döndürdü; soruyu farklı yazmayı deneyin.');
  let kodlar;
  ({ metin, kodlar } = kodlariAyir(metin));
  const cm = metin.match(/^\s*\**Cihaz\**\s*:\s*\**(.+?)\**\s*$/im);
  const cihaz = cm && !/okunamad/i.test(cm[1]) ? cm[1].replace(/[*`]/g, '').trim().slice(0, 80) : null;
  if (cihaz) metin = metin.replace(cm[0], '').trim(); // ekranda ayrıca gösteriliyor
  const kaynaklar = [];
  for (const c of aday?.groundingMetadata?.groundingChunks || []) {
    const u = c.web?.uri; if (u && !kaynaklar.some((k) => k.adres === u) && /^https?:\/\//.test(u)) kaynaklar.push({ adres: u, baslik: c.web?.title || u });
  }
  const sonuc = { metin, kodlar, cihaz, resimli: !!resim, kaynaklar: kaynaklar.slice(0, 6), arama: !!aday?.groundingMetadata || (arama && kaynaklar.length > 0), model: kullanilan };
  onbellek.set(n, sonuc); if (onbellek.size > 300) onbellek.delete(onbellek.keys().next().value);
  return sonuc;
}

module.exports = { SISTEM, kodlariAyir, normal, ayarlar, ayarKaydet, sor, AsistanHata, VARSAYILAN_MODEL, sayacBilgi: () => ({ gun, sayac, sinir: GUNLUK_SINIR }) };
