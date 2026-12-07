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
    if (req.url.startsWith('/api/InvoiceInbox/getInvoiceInboxWithHeaderInfoListForPeriod')) return j({ succeed: true, data: GELEN.map((e, i) => ({ invoiceETTN: e, docNo: `GLN202600000000${i + 1}`, senderTitle: 'Teknoloji Dağıtım A.Ş.' })) });
    if (req.url.startsWith('/api/InvoiceOutbox/getInvoiceOutboxWithHeaderInfoList')) return j({ succeed: true, data: [{ invoiceETTN: GIDEN, docNo: 'ATR2026000000001' }] });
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
  await p.goto(TABAN + '/#/efatura'); await p.waitForTimeout(1200);
  await p.click('[data-mysoft-cek]'); await p.waitForTimeout(3500);
  const metin = await p.textContent('#sayfa');
  kontrol('gelen 2 alış önizlemeye düştü', (await p.$$('.efatura-sekme')).length === 2 || /GLN2026000000001/.test(metin));
  const rf = await y('GET', '/resmi');
  kontrol('giden fatura resmi satışa yazıldı', JSON.stringify(rf.j).includes('ATR2026000000001'));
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
