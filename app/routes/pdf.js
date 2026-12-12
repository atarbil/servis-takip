'use strict';
// Belgeyi PDF dosyası olarak verir (WhatsApp vb. ile paylaşmak için). HTML'i tarayıcı yazdırma görünümüyle üretir;
// sunucu yalnız PDF'e çevirir. Görseller tarayıcıda data: adresine çevrilip gönderilir (sunucu dışarıya istek atmaz).
const path = require('path');
const pdf = require('../lib/pdf');

module.exports = (r, { AYAR, web, G }) => {
  const cssYolu = path.join(AYAR.public, 'css', 'app.css');
  r.get('/pdf/durum', G, async () => ({ hazir: pdf.hazirMi() }));
  r.post('/pdf', G, async (req, res) => {
    const html = String(req.body?.html || '');
    if (!html.trim()) throw web.hata(400, 'Belge boş.');
    const ad = (String(req.body?.ad || 'belge').replace(/[\\/:*?"<>|\r\n]+/g, ' ').trim().slice(0, 120) || 'belge') + '.pdf';
    let b;
    try { b = await pdf.htmlPdf(pdf.sayfa(html, cssYolu, ad.replace(/\.pdf$/, ''))); } catch (e) { throw web.hata(e.durum || 500, e.message); }
    res.writeHead(200, {
      'content-type': 'application/pdf',
      'content-length': b.length,
      'content-disposition': `attachment; filename="belge.pdf"; filename*=UTF-8''${encodeURIComponent(ad)}`,
      'cache-control': 'no-store',
    });
    res.end(b);
  });
};
