// Teknik asistan + Gemini (taklit sunucu): Ayarlar'dan anahtar, aramalı yanıt, kodların stokta aranması,
// aramasız hesaba düşme, hatalı anahtar, anahtarın geri gösterilmemesi. Sunucu GEMINI_ADRES=http://127.0.0.1:3198 ile çalışmalı.
const http = require('http');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const ADRES = process.env.ADRES || 'http://localhost:3100';
let hata = 0; const kontrol = (ad, k) => { console.log(`${k ? '✓' : '✗'} ${ad}`); if (!k) hata++; };
const istekler = [];
const mock = http.createServer((req, res) => {
  let g = ''; req.on('data', (c) => { g += c; }); req.on('end', () => {
    const b = JSON.parse(g || '{}'); const key = req.headers['x-goog-api-key'];
    if (req.url.startsWith('/openai/')) { // Groq taklidi
      const k = String(req.headers.authorization || '').replace('Bearer ', '');
      istekler.push({ yol: req.url, groq: true, key: k, model: b.model, reasoning: b.reasoning_effort });
      res.writeHead(k === 'gsk_GECERLI_ANAHTAR_123456789012' ? 200 : 401, { 'content-type': 'application/json' });
      return res.end(JSON.stringify(k === 'gsk_GECERLI_ANAHTAR_123456789012'
        ? { choices: [{ message: { content: 'Samsung M2070: **MLT-D111S** toner kullanır.\nKODLAR: MLT-D111S' } }] } : { error: { message: 'Invalid API Key' } }));
    }
    const resimli = (b.contents?.[0]?.parts || []).some((x) => x.inline_data);
    istekler.push({ resimli, mime: (b.contents?.[0]?.parts || []).find((x) => x.inline_data)?.inline_data.mime_type, yol: req.url, key, arama: !!b.tools, soru: (b.contents?.[0]?.parts || []).find((x) => x.text)?.text, dusunmeKapali: b.generationConfig?.thinkingConfig?.thinkingBudget === 0 });
    const yaz = (d, j) => { res.writeHead(d, { 'content-type': 'application/json' }); res.end(JSON.stringify(j)); };
    if (key === 'AIzaYAVAS_ARAMA_000000000000000000' && b.tools) return setTimeout(() => { try { yaz(200, {}); } catch { /* */ } }, 4000);
    if (key === 'AIzaYOGUN_MODEL_00000000000000000000' && /flash-lite-latest/.test(req.url)) return yaz(503, { error: { code: 503, status: 'UNAVAILABLE', message: 'This model is currently experiencing high demand. Spikes in demand are usually temporary. Please try again later.' } });
    if (key === 'AIzaHEP_YOGUN_0000000000000000000000') return yaz(503, { error: { code: 503, status: 'UNAVAILABLE', message: 'This model is currently experiencing high demand.' } });
    if (key === 'AIzaGECERSIZ_ANAHTAR_000000000000') return yaz(400, { error: { code: 400, message: 'API key not valid. Please pass a valid API key.' } });
    if (key === 'AIzaARAMASIZ_HESAP_00000000000000' && b.tools) return yaz(400, { error: { code: 400, message: 'Search Grounding is not supported for this tier.' } });
    if (resimli) return yaz(200, { candidates: [{ content: { parts: [{ text: 'Cihaz: **Samsung Xpress M2070**\nBu yazıcı **MLT-D111S** toner kullanır.\nKODLAR: MLT-D111S, M2070' }] }, groundingMetadata: { groundingChunks: [] } }] });
    yaz(200, { candidates: [{ content: { parts: [{ text: '**Samsung M2070** için uyumlu toner:\n- Orijinal: **MLT-D111S** (1.000 sayfa)\n- Yüksek kapasite: MLT-D111L\n\nKODLAR: MLT-D111S, MLT-D111L' }] },
      ...(b.tools ? { groundingMetadata: { groundingChunks: [{ web: { uri: 'https://www.samsung.com/toner', title: 'samsung.com' } }] } } : {}) }] });
  });
}).listen(3198);
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1500, height: 950 } })).newPage();
  const hatalar = []; p.on('pageerror', (e) => hatalar.push(e.message));
  await p.goto(ADRES + '/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1200);
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  await y('POST', '/urunler', { ad: 'Samsung MLT-D111S Muadil Toner', kod: 'TNR-111S', marka: 'Samsung' });
  await y('POST', '/urunler', { ad: 'Samsung MLT-D111L Yüksek Kapasite Toner', kod: 'TNR-111L', marka: 'Samsung' });
  kontrol('anahtar yokken sor → açıklayıcı hata', (await y('POST', '/asistan/sor', { soru: 'deneme sorusu' })).j?.hata?.includes('Ayarlar'));
  // Ayarlar → Yapay zekâ
  await p.goto(ADRES + '/#/ayarlar/yapay-zeka'); await p.waitForTimeout(1000);
  await p.fill('#ai-form [name=anahtar]', 'AIzaGECERSIZ_ANAHTAR_000000000000'); await p.click('#ai-form button.birincil'); await p.waitForTimeout(1500);
  kontrol('geçersiz anahtar: deneme uyarı veriyor', /geçersiz/.test(await p.textContent('#ai-sonuc')));
  await p.fill('#ai-form [name=anahtar]', 'AIzaGECERLI_ANAHTAR_1234567890abcd'); await p.click('#ai-form button.birincil'); await p.waitForTimeout(1500);
  kontrol('geçerli anahtar: bağlantı çalışıyor, arama açık', /Bağlantı çalışıyor/.test(await p.textContent('#ai-sonuc')) && /Google araması açık/.test(await p.textContent('#ai-sonuc')));
  const durum = await y('GET', '/asistan/durum');
  kontrol('anahtar geri gönderilmiyor', !JSON.stringify(durum.j).includes('AIza'));
  kontrol('Gemini\'ye anahtar başlıkta, arama aracıyla gitti', istekler.at(-1).key === 'AIzaGECERLI_ANAHTAR_1234567890abcd' && istekler.at(-1).arama);
  kontrol('hafif model ve düşünme kapalı (hızlı)', /flash-lite-latest/.test(istekler.at(-1).yol) && istekler.at(-1).dusunmeKapali);
  await p.screenshot({ path: '/tmp/ai_ayar.png' });
  // Biçim esnekliği: boşluk / satır sonu / tırnakla yapıştırılan ve yeni biçimli anahtarlar kabul edilir
  kontrol('başında-sonunda boşluk, tırnak, satır sonu olan anahtar kabul', (await y('POST', '/asistan/ayar', { anahtar: ' "AIzaGECERLI_ANAHTAR_1234567890abcd"\n' })).s === 200);
  await y('POST', '/asistan/sor', { soru: 'temizlenen anahtar denemesi' });
  kontrol('temizlenmiş anahtar gönderildi', istekler.at(-1).key === 'AIzaGECERLI_ANAHTAR_1234567890abcd');
  kontrol('yeni biçimli (noktalı) anahtar kabul', (await y('POST', '/asistan/ayar', { anahtar: 'AQ.Ab8RN6Kx-yz_0123456789.abcDEF' })).s === 200);
  kontrol('Türkçe harfli metin reddediliyor', (await y('POST', '/asistan/ayar', { anahtar: 'anahtarım şudur' })).s === 400);
  await y('POST', '/asistan/ayar', { anahtar: 'AIzaGECERLI_ANAHTAR_1234567890abcd' });
  // Groq anahtarı
  await p.fill('#gq-form [name=anahtar]', 'gsk_YANLIS_ANAHTAR_00000000000000'); await p.click('#gq-form button.birincil'); await p.waitForTimeout(1200);
  kontrol('Groq yanlış anahtar uyarısı', /geçersiz/.test(await p.textContent('#gq-sonuc')));
  await p.fill('#gq-form [name=anahtar]', 'gsk_GECERLI_ANAHTAR_123456789012'); await p.click('#gq-form button.birincil'); await p.waitForTimeout(1200);
  kontrol('Groq çalışıyor', /Groq çalışıyor/.test(await p.textContent('#gq-sonuc')));
  kontrol('Groq gpt-oss düşük akıl yürütmeyle', istekler.at(-1).groq && istekler.at(-1).model === 'openai/gpt-oss-120b' && istekler.at(-1).reasoning === 'low');
  kontrol('Groq anahtarı geri gönderilmiyor', !JSON.stringify((await y('GET', '/asistan/durum')).j).includes('gsk_'));
  await p.screenshot({ path: '/tmp/ai_ayar2.png', fullPage: true });
  // Widget
  await p.goto(ADRES + '/#/panel'); await p.waitForTimeout(1200);
  await p.fill('#ta-panel textarea', 'Samsung M2070 hangi toner?'); await p.press('#ta-panel textarea', 'Enter'); await p.waitForTimeout(2000);
  const t = await p.textContent('#ta-panel .ta-yanit');
  kontrol('yanıt kutuda, Google aramalı', /MLT-D111S/.test(t) && /Google aramalı/.test(t));
  kontrol('Groq ön yanıtı da aynı anda geldi', /hızlı ön yanıt/.test(await p.textContent('#ta-panel .ta-yanit.groq')) && /teyit/.test(await p.textContent('#ta-panel .ta-yanit.groq')));
  kontrol('KODLAR satırı metinden çıkarıldı, çip oldu', !/KODLAR:/.test(await p.textContent('#ta-panel .ta-metin')) && (await p.$$('#ta-panel .ta-yanit.gemini .ta-kod')).length === 2);
  kontrol('kaynak bağlantısı', (await p.getAttribute('#ta-panel .ta-kaynak a', 'href')) === 'https://www.samsung.com/toner');
  kontrol('yanıttaki kodlar stokta bulundu', /MLT-D111S/.test(await p.textContent('#ta-panel .ta-liste')) && /MLT-D111L/.test(await p.textContent('#ta-panel .ta-liste')));
  await p.screenshot({ path: '/tmp/ai_widget.png' });
  // Fotoğrafla sor (soru boş)
  await p.click('#ta-panel [data-ta-kapat]'); await p.waitForTimeout(200);
  const groqOnce = istekler.filter((x) => x.groq).length;
  await p.setInputFiles('#ta-panel [data-ta-dosya]', '/tmp/etiket.png'); await p.waitForTimeout(600);
  kontrol('fotoğraf önizlemesi', await p.isVisible('#ta-panel .ta-ek img'));
  await p.click('#ta-panel [data-ta-sor]'); await p.waitForTimeout(2000);
  const rq = istekler.filter((x) => !x.groq).at(-1);
kontrol('fotoğraf Gemini\'ye JPEG olarak gitti', rq.resimli && rq.mime === 'image/jpeg' && /Fotoğraftaki cihaz/.test(rq.soru));
  kontrol('Groq fotoğraflı soruda çağrılmadı', istekler.filter((x) => x.groq).length === groqOnce);
  kontrol('tanınan cihaz gösteriliyor', /Samsung Xpress M2070/.test(await p.textContent('#ta-panel .ta-cihaz')));
  kontrol('tanınan cihaza göre stokta toner bulundu', /MLT-D111S/.test(await p.textContent('#ta-panel .ta-liste')));
  await p.screenshot({ path: '/tmp/ai_foto.png' });
  await p.click('#ta-panel [data-ta-foto-sil]'); await p.waitForTimeout(200);
  kontrol('fotoğraf kaldırılabiliyor', !(await p.$('#ta-panel .ta-ek')));
  kontrol('desteklenmeyen biçim reddediliyor', (await y('POST', '/asistan/sor', { soru: 'x', resim: { mime: 'application/pdf', veri: 'AAAA' } })).s === 400);
  await p.fill('#ta-panel textarea', 'Samsung M2070 hangi toner?'); await p.press('#ta-panel textarea', 'Enter'); await p.waitForTimeout(1500);
  const once = istekler.length;
  await p.fill('#ta-panel textarea', 'samsung m2070 hangi toner'); await p.press('#ta-panel textarea', 'Enter'); await p.waitForTimeout(1500);
  kontrol('aynı soru tekrar: Gemini\'ye gitmedi (kota harcanmadı)', istekler.length === once && /daha önce soruldu/.test(await p.textContent('#ta-panel .ta-yanit')));
  // Aramasız hesap
  await y('POST', '/asistan/ayar', { anahtar: 'AIzaARAMASIZ_HESAP_00000000000000' });
  const r2 = await y('POST', '/asistan/sor', { soru: 'Brother DCP-L2550 drum' });
  kontrol('arama desteklenmeyen hesapta aramasız yanıta düşüyor', r2.s === 200 && r2.j.arama === false);
  const n = istekler.length;
  await y('POST', '/asistan/sor', { soru: 'HP M404 toner' });
  kontrol('sonraki soruda arama boşuna denenmiyor', istekler.length === n + 1 && !istekler.at(-1).arama);
  // Aramalı yanıt gecikirse aramasız yanıta düşer
  await y('POST', '/asistan/ayar', { anahtar: 'AIzaYAVAS_ARAMA_000000000000000000' });
  const ry = await y('POST', '/asistan/sor', { soru: 'Kyocera 2040 toner' });
  kontrol('arama zaman aşımında aramasız yanıt geliyor', ry.s === 200 && ry.j.arama === false && /MLT-D111S/.test(ry.j.metin));
  // Model yoğun (503): yedek modele geçer
  await y('POST', '/asistan/ayar', { anahtar: 'AIzaYOGUN_MODEL_00000000000000000000' });
  const rm = await y('POST', '/asistan/sor', { soru: 'Lexmark MX722 hangi toner' });
  kontrol('yoğun modelde yedek modelle yanıt (aramalı)', rm.s === 200 && rm.j.model === 'gemini-2.5-flash-lite' && rm.j.arama === true);
  await y('POST', '/asistan/ayar', { anahtar: 'AIzaHEP_YOGUN_0000000000000000000000' });
  const rh = await y('POST', '/asistan/sor', { soru: 'Lexmark MX 711 toner' });
  kontrol('hepsi yoğunsa Türkçe açıklama', rh.s === 400 && /çok yoğun/.test(rh.j.hata));
  await y('POST', '/asistan/ayar', { anahtar: 'AIzaGECERLI_ANAHTAR_1234567890abcd' });
  // Teknisyen de sorabilir ama ayar yapamaz
  const ekip = await y('POST', '/ekipler', { ad: 'Saha 1' });
  await y('POST', '/kullanicilar', { ad_soyad: 'Tek Nisyen', kullanici_adi: 'tek1', sifre: '12345678', rol: 'teknisyen', ekip_id: ekip.j?.id });
  const p2 = await (await b.newContext()).newPage();
  await p2.goto(ADRES + '/'); await p2.fill('[name=kullanici_adi]', 'tek1'); await p2.fill('[name=sifre]', '12345678'); await p2.click('#giris-form button'); await p2.waitForTimeout(1200);
  const yt = (m, yol, g) => p2.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { s: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  kontrol('teknisyen soru sorabiliyor', (await yt('POST', '/asistan/sor', { soru: 'Canon 725 toner hangi yazıcı' })).s === 200);
  kontrol('teknisyen anahtarı değiştiremiyor', (await yt('POST', '/asistan/ayar', { sil: true })).s === 403);
  kontrol('sayfa hatası yok', !hatalar.length); if (hatalar.length) console.log(hatalar);
  await b.close(); mock.close(); process.exit(hata ? 1 : 0);
})();
