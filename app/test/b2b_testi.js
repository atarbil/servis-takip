// Bayi paneli çekici: sahte ivent sunucusuna sunucudaki Chromium ile giriş, Livewire tablosunu okuma, sayfalama, hatalı şifre
const http = require('http');
const PORT = 3198;
process.env.IVENT_URL = `http://127.0.0.1:${PORT}`;
process.env.PCBAYI_URL = `http://127.0.0.1:${PORT}/pcb`;
const cdp = require('../lib/cdp');
const { ADAPTOR } = require('../lib/b2b');
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
const satir = (no, ad, kod, stok, fiyat) => `<div wire:key="${no}" class="table-row"><div class="table-cell"></div><div class="table-cell"></div><div class="table-cell"></div>
  <div class="table-cell"><a href="/products/x-${no}">${ad}</a><small class="block">Üretici Kodu: ${kod} </small></div><div class="table-cell">${stok}</div><div class="table-cell"><span>${fiyat}</span></div></div>`;
const VERI = {
  52328: [[[1, 'Intel Core i5-14400F LGA1700 İşlemci (Tray)', 'i5-14400F', '+5', '164,00$'], [2, 'AMD Ryzen 5 5600 AM4 İşlemci', '5600', '2', '136,00$']], [[3, 'Intel Core i7-14700 LGA1700 İşlemci (Tray)', 'i7-14700', '1', '1.375,50$']]],
  52362: [[[10, 'TwinMOS 8GB 3200MHz DDR4 DIMM Ram', 'MDD48GB3200D', '+20', '80,00$'], [11, 'Tükenen RAM', 'X', '<i class="feather-phone"></i>', '50,00$']]],
};
const srv = http.createServer((q, s) => {
  const u = new URL(q.url, 'http://x'); const giris = /oturum=1/.test(q.headers.cookie || '');
  const gonder = (kod, govde, ek = {}) => { s.writeHead(kod, { 'content-type': 'text/html; charset=utf-8', ...ek }); s.end(govde); };
  // pcbayi benzeri: sekmeli giriş, etiketler alanların üstünde, giriş betikle yapılır
  if (u.pathname === '/pcb/login') return gonder(200, `<html><head><title>Giriş</title></head><body>
    <div><button type="button" id="t1" onclick="document.getElementById('f').hidden=false">Cari Kod ile Giriş</button><button type="button" onclick="document.getElementById('f').hidden=true">SMS ile Giriş</button></div>
    <form id="f" hidden onsubmit="event.preventDefault();const v=(n)=>this.querySelector('[data-n='+n+']').value;
      if(v('k')==='C-123'&&v('e')==='info@ornek.com'&&v('p')==='S1fre!'){document.cookie='pcb=1;path=/';location.href='/pcb/panel'}else{document.getElementById('h').textContent='Hatalı giriş'}">
      <div>Cari Kod</div><div><input data-n="k" placeholder="Cari Kod"></div>
      <div>E-posta</div><div><input data-n="e" placeholder="E-posta" type="email"></div>
      <div>Şifre</div><div><input data-n="p" type="password"></div><button type="submit">Giriş Yap</button><div id="h"></div></form></body></html>`);
  if (u.pathname === '/pcb/panel') return /pcb=1/.test(q.headers.cookie || '') ? gonder(200, '<html><body><a href="/pcb/kategori/islemci">İşlemci</a><a href="/pcb/kategori/anakart">Anakart</a></body></html>') : gonder(302, '', { location: '/pcb/login' });
  if (u.pathname === '/login' && q.method === 'POST') {
    let b = ''; q.on('data', (d) => { b += d; }); q.on('end', () => { const p = new URLSearchParams(b);
      if (p.get('email') === 'bayi@ornek.com' && p.get('password') === 'Gizli"Şifre1' && p.get('_token') === 'tk') gonder(302, '', { location: '/', 'set-cookie': 'oturum=1; Path=/' });
      else gonder(200, '<html><body><div class="invalid-feedback">Bu bilgiler kayıtlarımızla eşleşmiyor.</div><form method="post" action="/login"><input name="_token" type="hidden" value="tk"><input type="email" name="email"><input type="password" name="password"></form></body></html>'); });
    return;
  }
  if (u.pathname === '/login') return gonder(200, '<html><body><form method="post" action="/login"><input name="_token" type="hidden" value="tk"><input type="email" name="email"><input type="password" name="password"><button type="submit">Giriş Yap</button></form></body></html>');
  if (u.pathname === '/account') return giris ? gonder(200, 'hesap') : gonder(302, '', { location: '/login' });
  if (u.pathname === '/') return gonder(200, '<html><body>USD 50,8634 Anasayfa</body></html>');
  if (u.pathname === '/products') {
    if (!giris) return gonder(302, '', { location: '/login' });
    const sayfalar = VERI[u.searchParams.get('c')] || [];
    const no = Number(u.searchParams.get('page') || 1); const l = sayfalar[no - 1] || [];
    const icerik = l.length ? l.map((x) => satir(...x)).join('') : '';
    const sonraki = no < sayfalar.length ? `<a href="/products?c=${u.searchParams.get('c')}&page=${no + 1}">${no + 1}</a>` : '';
    // Livewire benzeri: satırlar sayfa açıldıktan sonra yüklenir
    return gonder(200, `<html><body><div id="t" class="table-row-group"></div>${sonraki}<script>setTimeout(()=>{document.getElementById('t').innerHTML=${JSON.stringify(icerik || 'Ürün bulunamadı.')};if(!${l.length})document.body.append('Ürün bulunamadı.')},400)</script></body></html>`);
  }
  gonder(404, 'yok');
});
(async () => {
  await new Promise((r) => srv.listen(PORT, '127.0.0.1', r));
  let t = await cdp.ac();
  try {
    const r = await ADAPTOR.ivent(t, { kullanici: 'bayi@ornek.com', sifre: 'Gizli"Şifre1' }, () => {});
    const cpu = r.urunler.filter((x) => x.kategori === 'islemci');
    kontrol('Giriş yapıldı, işlemciler 2 sayfadan okundu', cpu.length === 3, cpu.map((x) => x.ad));
    const i7 = cpu.find((x) => /i7/.test(x.ad));
    kontrol('Binlik ayraçlı fiyat (1.375,50$)', i7 && i7.fiyat === 1375.5 && i7.para === 'USD', i7);
    kontrol('Stok "+5" → 5, telefon simgesi → 0', cpu[0].stok === 5 && r.urunler.find((x) => x.ad === 'Tükenen RAM')?.stok === 0, r.urunler.map((x) => [x.ad, x.stok]));
    kontrol('Üretici kodu ve ürün no', cpu[0].kod === 'i5-14400F' && cpu[0].urun_no === '1');
    kontrol('Kur okundu', r.kur === 50.8634, r.kur);
  } catch (e) { kontrol('ivent çekimi', false, e.message); } finally { await t.kapat(); }
  t = await cdp.ac();
  try { await ADAPTOR.ivent(t, { kullanici: 'bayi@ornek.com', sifre: 'yanlis' }, () => {}); kontrol('Hatalı şifre reddedilir', false); }
  catch (e) { kontrol('Hatalı şifre anlaşılır mesajla reddedilir', /başarısız/.test(e.message) && /eşleşmiyor/.test(e.message), e.message); } finally { await t.kapat(); }
  t = await cdp.ac();
  try { await ADAPTOR.pcbayi(t, { kullanici: 'info@ornek.com', sifre: 'S1fre!', cari_kod: 'C-123' }, () => {}); kontrol('pcbayi', false); }
  catch (e) { kontrol('pcbayi: cari kod + e-posta + şifre ile giriş yapılır', e.girisOk && /giriş yapıldı/.test(e.message) && /İşlemci/.test(e.teshis), [e.message, e.teshis]); } finally { await t.kapat(); }
  t = await cdp.ac();
  try { await ADAPTOR.pcbayi(t, { kullanici: 'info@ornek.com', sifre: 'S1fre!', cari_kod: null }, () => {}); kontrol('pcbayi kodsuz', false); }
  catch (e) { kontrol('pcbayi: cari kod girilmemişse anlaşılır uyarı', /Cari Kod/.test(e.message), e.message); } finally { await t.kapat(); }
  srv.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI');
  process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
