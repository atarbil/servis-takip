// Mysoft bağlantısı: sahte Mysoft sunucusu (3196) ile ayar, deneme, çekme ve resmi fatura akışına aktarma
// Sunucu MYSOFT_CANLI_ADRES=http://127.0.0.1:3196 ile başlatılmış olmalı.
const http = require('http');
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const { ornekXml, zipYap } = require('./efatura_ornek');
const TABAN = process.env.TABAN || 'http://127.0.0.1:3100';
const FIRMA = '9876543210';
const GELEN = ['aaaaaaaa-1111-2222-3333-000000000001', 'aaaaaaaa-1111-2222-3333-000000000002'];
const GIDEN = 'bbbbbbbb-1111-2222-3333-000000000001';
const istekler = [];
const mock = http.createServer((req, res) => {
  let g = ''; req.on('data', (d) => { g += d; }); req.on('end', () => {
    istekler.push(`${req.method} ${req.url.split('?')[0]}`);
    const j = (o, k = 200) => { res.writeHead(k, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    if (req.url === '/oauth/token') return new URLSearchParams(g).get('client_secret') === 'gizli-secret' ? j({ access_token: 'TOK', token_type: 'bearer', expires_in: 300 }) : j({ error: 'invalid_client' }, 400);
    if (req.headers.authorization !== 'Bearer TOK') return j({ message: 'yetkisiz' }, 401);
    if (req.url.startsWith('/api/GeneralCard/getUserCompanyInfo')) return j({ succeed: true, data: { title: 'ATAR BİLİŞİM', vknTckn: FIRMA } });
    if (req.url.startsWith('/api/InvoiceInbox/getInvoiceInboxWithHeaderInfoListForPeriod')) return j({ succeed: true, data: GELEN.map((e, i) => ({ invoiceETTN: e, docNo: `GLN202600000000${i + 1}`, senderTitle: i ? 'Opet Akaryakıt' : 'Teknoloji Dağıtım A.Ş.', senderVknTckn: '1234567890', docDate: new Date().toISOString().slice(0, 10) + 'T10:00:00', payableAmount: i ? 2150 : 23460 })) });
    // Gerçek Mysoft gibi: saatsiz bitiş tarihi o günün 00:00'ı sayılır (bugün kesilen ancak bitiş = yarın verilirse gelir)
    if (req.url.startsWith('/api/InvoiceOutbox/getInvoiceOutboxWithHeaderInfoList') && JSON.parse(g || '{}').endDate <= new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Istanbul' })) return j({ succeed: true, data: [] });
    if (req.url.startsWith('/api/InvoiceOutbox/getInvoiceOutboxWithHeaderInfoList')) return j({ succeed: true, data: [{ invoiceETTN: GIDEN, docNo: 'ATR2026000000001', receiverTitle: 'Müşteri Ltd', docDate: new Date().toISOString().slice(0, 10), payableAmount: 1200 }] });
    const ettn = new URL(req.url, 'http://x').searchParams.get('invoiceETTN');
    if (req.url.startsWith('/api/InvoiceInbox/getInvoiceInboxUBLXMLAsZip')) {
      const i = GELEN.indexOf(ettn);
      return j({ succeed: true, data: zipYap([{ ad: `${ettn}.xml`, icerik: ornekXml({ no: `GLN202600000000${i + 1}`, ettn, aliciVkn: FIRMA }) }]).toString('base64') });
    }
    if (req.url.startsWith('/api/InvoiceOutbox/getInvoiceOutboxXMLAsZip')) {
      res.writeHead(200, { 'content-type': 'application/zip' });
      return res.end(zipYap([{ ad: 'f.xml', icerik: ornekXml({ no: 'ATR2026000000001', ettn: GIDEN, vkn: FIRMA, unvan: 'ATAR BİLİŞİM', aliciVkn: '1112223334' }) }]));
    }
    j({ message: 'yok' }, 404);
  });
}).listen(3196);

(async () => {
  const b = await chromium.launch(); const h = []; let hata = 0;
  const kontrol = (ad, k) => { console.log(`${k ? '✓' : '✗'} ${ad}`); if (!k) hata++; };
  const p = await b.newPage({ viewport: { width: 1300, height: 900 } }); p.on('pageerror', (e) => h.push(e.message));
  await p.goto(TABAN + '/'); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
  await p.waitForTimeout(1200);
  const y = (m, yol, g) => p.evaluate(async ([m, yol, g]) => { const r = await fetch('/api' + yol, { method: m, headers: { 'content-type': 'application/json', 'x-istek': '1' }, body: g ? JSON.stringify(g) : undefined }); return { k: r.status, j: await r.json().catch(() => null) }; }, [m, yol, g]);
  await y('PUT', '/ayarlar', { firma_vergi_no: FIRMA });
  await p.goto(TABAN + '/#/efatura'); await p.waitForTimeout(1200);
  kontrol('kurulmamışken "bağlantıyı kur" bağlantısı', !!(await p.$('a[href="#/ayarlar/mysoft"]')));
  await p.goto(TABAN + '/#/ayarlar/mysoft'); await p.waitForTimeout(1000);
  await p.fill('[name=client_id]', 'cid-123'); await p.fill('[name=client_secret]', 'yanlis');
  await p.click('#ms-form button.birincil'); await p.waitForTimeout(1500);
  kontrol('yanlış secret: hata gösterilir', /kabul etmedi/.test(await p.textContent('#ms-sonuc')));
  await p.fill('[name=client_secret]', 'gizli-secret'); await p.click('#ms-form button.birincil'); await p.waitForTimeout(1500);
  const sonuc = await p.textContent('#ms-sonuc');
  kontrol('doğru secret: bağlantı başarılı + firma adı + 7 gün sayısı', /başarılı/.test(sonuc) && /ATAR BİLİŞİM/.test(sonuc) && /: 2/.test(sonuc));
  const d = await y('GET', '/mysoft/durum');
  kontrol('durum: secret geri verilmez', d.j.tanimli && !JSON.stringify(d.j).includes('gizli-secret'));
  await p.goto(TABAN + '/#/efatura'); await p.waitForTimeout(2500);
  const satirlar = await p.$$eval('.efl-satir', (x) => x.map((l) => l.className + ' | ' + l.textContent.replace(/\s+/g, ' ').trim()));
  console.log(satirlar.join('\n'));
  kontrol('gelen: 2 yeni turuncu satır, tutar, firma ve VKN görünüyor', satirlar.filter((x) => x.includes('yeni') && /Opet|Teknoloji/.test(x) && /₺/.test(x) && /1234567890/.test(x)).length === 2);
  kontrol('satırlar ince (≤ 48px)', (await p.$$eval('.efl-satir', (x) => x.map((l) => l.getBoundingClientRect().height))).every((h) => h <= 48));
  kontrol('gelen sekmesinde yeni sayısı', /2 yeni/.test(await p.textContent('.efl-sekme')));
  await p.screenshot({ path: '/tmp/efl1.png' });
  // Ödendi işareti
  const ilkEttn = await p.getAttribute('.efl-satir:has-text("Teknoloji") [data-efl-ode]', 'data-efl-ode');
  await p.click('.efl-satir:has-text("Teknoloji") [data-efl-ode]'); await p.waitForTimeout(800);
  kontrol('ödendi işaretlendi', await p.$('.efl-satir:has-text("Teknoloji") .efl-ode.odendi') && /Ödendi/.test(await p.textContent('.efl-satir:has-text("Teknoloji") .efl-ode')));
  await p.click('[data-efl-odeme="odenmeyen"]'); await p.waitForTimeout(200);
  kontrol('Ödenmeyen kutusu: ödenen fatura listeden çıktı', !(await p.$('.efl-satir:has-text("Teknoloji")')));
  await p.screenshot({ path: '/tmp/efl_ode.png' });
  await p.click('[data-efl-odeme="tumu"]'); await p.waitForTimeout(200);
  await p.reload(); await p.waitForSelector('.efl-satir'); await p.waitForTimeout(800);
  kontrol('yenileyince ödendi işareti kalıyor', await p.$(`[data-efl-ode="${ilkEttn}"].odendi`));
  // 👁 üzerine gelince küçük önizleme
  await p.hover('.efl-satir:has-text("Teknoloji") .efl-goz'); await p.waitForTimeout(1500);
  kontrol('göz simgesi: üzerine gelince önizleme balonu (kalem + ödenecek)', /Ödenecek/.test(await p.textContent('.efl-balon').catch(() => '')) && (await p.$$('.efl-balon-kalem > div')).length > 0);
  await p.screenshot({ path: '/tmp/efl_balon.png' });
  await p.mouse.move(5, 5); await p.waitForTimeout(500);
  kontrol('fare çekilince balon kapanır', !(await p.$('.efl-balon')));
  // Arama yazdıkça süzer
  await p.fill('[data-efl-ara]', 'opet'); await p.waitForTimeout(200);
  kontrol('arama: yalnız Opet', (await p.$$('.efl-satir')).length === 1);
  // İçerikte arama: kalem adı / ürün kodu (faturalar Mysoft'tan okunup dizine alınır)
  await p.fill('[data-efl-ara]', 'montaj'); await p.waitForTimeout(3500);
  kontrol('içerikte arama: "montaj" kalemi geçen 2 fatura, 🔎 kalem adıyla', (await p.$$('.efl-satir')).length === 2 && (await p.$$('.efl-bulunan')).length === 2 && /Kurulum/.test(await p.textContent('.efl-liste')));
  await p.screenshot({ path: '/tmp/efl_icerik.png' });
  await p.fill('[data-efl-ara]', 'DS-2CD1043'); await p.waitForTimeout(1500);
  kontrol('içerikte arama: ürün kodu', (await p.$$('.efl-bulunan')).length === 2);
  await p.fill('[data-efl-ara]', 'buzdolabı'); await p.waitForTimeout(1500);
  kontrol('içerikte arama: geçmeyen sözcük → boş', (await p.$$('.efl-satir')).length === 0);
  await p.fill('[data-efl-ara]', ''); await p.waitForTimeout(200);
  // Filtre: firma
  await p.click('[data-efl-filtre]'); await p.waitForTimeout(400);
  await p.fill('dialog[open] [name=q]', 'opet'); await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(500);
  kontrol('filtre: yalnız Opet', (await p.$$('.efl-satir')).length === 1 && /Opet/.test(await p.textContent('.efl-liste')));
  await p.click('[data-efl-temizle]'); await p.waitForTimeout(1500);
  // ＋ ile önizleme → alış olarak aktar
  await p.click('.efl-satir:has-text("Teknoloji") [data-efl-onizle]'); await p.waitForTimeout(1500);
  const pen = await p.textContent('dialog[open]');
  kontrol('👁 büyük önizleme: firma, VKN, kalem, toplam', /Teknoloji/.test(pen) && /1234567890/.test(pen) && /Ödenecek/.test(pen) && (await p.$$('dialog[open] .efo-tablo tbody tr')).length > 0);
  await p.screenshot({ path: '/tmp/efo.png' });
  kontrol('önizlemede aktarım ekranı açılmadı', await p.$eval('#ef-on', (x) => x.hidden));
  await p.click('dialog[open] button[type=submit]'); await p.waitForTimeout(2500);
  kontrol('"Aktar" aktarım ekranını açtı', !(await p.$eval('#ef-on', (x) => x.hidden)) && /GLN2026000000001/.test(await p.textContent('#ef-on')));
  await p.click('[data-olustur]'); await p.waitForTimeout(2000);
  kontrol('tek fatura: taslak alışa gitti', /#\/alis\/\d+/.test(p.url()));
  await p.goto(TABAN + '/#/efatura'); await p.waitForTimeout(2500);
  const sonra = await p.$$eval('.efl-satir', (x) => x.map((l) => l.className + ' | ' + l.textContent.replace(/\s+/g, ' ').trim()));
  kontrol('aktarılan yeşil (alış) satıra döndü', sonra.some((x) => x.includes('alis') && x.includes('Teknoloji')) && sonra.filter((x) => x.includes('yeni')).length === 1);
  // Giden: alıcının vergi no'su cariyle uyuşan fatura kendiliğinden carinin resmi faturalarına düşer
  const mus = await y('POST', '/cariler', { unvan: 'Müşteri Ltd', tip: 'musteri', vergi_no: '1112223334' });
  await p.click('.efl-kutu.bekleyen'); await p.click('[data-efl-odeme="odenmeyen"]'); await p.waitForTimeout(200);
  await p.click('[data-efl-yon=giden]'); await p.waitForTimeout(3000);
  kontrol('Giden\'e geçince süzgeçler sıfırlandı, faturalar görünüyor', (await p.$$('.efl-satir')).length > 0 && !(await p.$('.efl-filtre-ozet')));
  const gid = await p.textContent('.efl-liste');
  kontrol('giden: VKN uyuşan fatura ＋\'ya basmadan KDV\'ye işlendi (gri)', /KDV'ye işlendi/.test(gid) && !(await p.$('.efl-satir.yeni')));
  const cr = await y('GET', `/resmi/cari/${mus.j.id}`);
  kontrol('carinin Resmi faturalar sekmesinde', JSON.stringify(cr.j).includes('ATR2026000000001'));
  const rf = await y('GET', '/resmi');
  kontrol('resmi satış kaydı tek (mükerrer yok)', (JSON.stringify(rf.j).match(/ATR2026000000001/g) || []).length === 1);
  const ikinci = await y('POST', '/mysoft/cek', {});
  kontrol('ikinci çekişte giden tekrar gelmez', !ikinci.j.dosyalar.some((x) => x.ad.includes('ATR2026')));
  const ms = await y('POST', '/mysoft/dene', {});
  kontrol('teknisyen olmayan yönetici deneyebilir', ms.k === 200);
  console.log('mock istekleri:', [...new Set(istekler)].join(' | '));
  kontrol('sayfa hatası yok', !h.length); if (h.length) console.log(h);
  await b.close(); mock.close();
  console.log(hata ? `${hata} KONTROL BAŞARISIZ` : 'TÜM KONTROLLER BAŞARILI');
  process.exit(hata ? 1 : 0);
})();
