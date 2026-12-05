// 52: cari borç / alacak fişi; telefonda cari ekranı (⋯ menüsü), ekstre ekrana sığar (zincir sonrası)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const { execFileSync } = require('child_process');
const T = process.argv[2] || 'http://127.0.0.1:3100';
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
const psql = (sql) => execFileSync('psql', ['-h', '/tmp', '-p', '5544', '-U', 'postgres', '-d', 'servis', '-Atc', sql]).toString().trim();
const bakiye = (id) => Number(psql(`SELECT coalesce(sum(borc - alacak), 0) FROM cari_hareketler WHERE cari_id = ${id} AND NOT iptal`));
(async () => {
  const cid = Number(psql("SELECT min(id) FROM cariler WHERE tip = 'musteri' AND aktif"));
  const b = await chromium.launch(); const hatalar = [];
  const ac = async (tel) => {
    const c = await b.newContext(tel ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } : { viewport: { width: 1400, height: 900 } });
    const p = await c.newPage(); p.on('pageerror', (e) => hatalar.push(e.message));
    await p.goto(T); await p.fill('[name=kullanici_adi]', 'patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button');
    await p.waitForSelector(tel ? '.mk-alt' : '.ust-cubuk'); await p.goto(`${T}/#/cari/${cid}`); await p.waitForSelector(tel ? '#sayfa .mk-sekme-dugme [data-sekme]' : '#sayfa .sekmeler [data-sekme]'); return p;
  };
  // Bilgisayar: düğme, KDV'li borç fişi
  const m = await ac(false);
  const b0 = bakiye(cid);
  await m.click('[data-a=borcalacak]');
  let d = m.locator('dialog[open]').last();
  kontrol('Pencere: tür, tutar, KDV kutusu, açıklama', await d.locator('[name=tur]').count() === 2 && await d.locator('[name=kdv][type=checkbox]').count() === 1 && await d.locator('textarea[name=aciklama]').count() === 1);
  await d.locator('[name=tutar]').fill('1000'); await d.locator('[name=kdv]').check(); await d.locator('[name=aciklama]').fill('Ekim bakım ücreti');
  kontrol('Toplam önizleme KDV dahil', /1\.200,00/.test(await d.locator('[data-ba-toplam]').textContent()));
  await d.locator('button[type=submit]').click(); await m.waitForTimeout(1200);
  kontrol('Borç fişi: bakiye 1.200 arttı', Math.abs(bakiye(cid) - b0 - 1200) < 0.01, { once: b0, sonra: bakiye(cid) });
  const no = psql(`SELECT belge_no || '|' || aciklama FROM cari_hareketler WHERE cari_id = ${cid} AND belge_tip = 'borc_fisi' ORDER BY id DESC LIMIT 1`);
  kontrol('Numara BF-yıl-0001, açıklamada KDV notu', /^BF-\d{4}-\d{4}\|Ekim bakım ücreti · KDV %20 dahil/.test(no), no);
  // Alacak fişi (KDV'siz)
  await m.click('[data-a=borcalacak]'); d = m.locator('dialog[open]').last();
  await d.locator('label:has-text("Alacak fişi")').click(); await d.locator('[name=tutar]').fill('300');
  await d.locator('button[type=submit]').click(); await m.waitForTimeout(1200);
  kontrol('Alacak fişi: bakiye 300 azaldı', Math.abs(bakiye(cid) - b0 - 900) < 0.01);
  // Ekstrede görünür ve silinir
  await m.click('[data-sekme=ekstre]'); await m.waitForSelector('[data-ba-sil]');
  kontrol('Ekstrede "Borç fişi" / "Alacak fişi" yazar', /Borç fişi/.test(await m.textContent('#icerik')) && /Alacak fişi/.test(await m.textContent('#icerik')));
  await m.locator('[data-ba-sil^="AF-"]').first().click();
  await m.locator('dialog[open]').last().locator('button[type=submit]').click(); await m.waitForTimeout(1200);
  kontrol('Alacak fişi silinince bakiye geri döner', Math.abs(bakiye(cid) - b0 - 1200) < 0.01);
  kontrol('Kasa etkilenmez', psql("SELECT count(*) FROM finans_hareketleri WHERE aciklama LIKE '%bakım ücreti%'") === '0');
  // Telefon
  const t = await ac(true);
  const gorunen = await t.$$eval('#sayfa .btn-grup.cari-mobil-dugme .btn', (l) => l.map((x) => x.textContent.trim()));
  kontrol('Telefonda üstte yalnız Tahsilat al', gorunen.length === 1 && /Tahsilat/.test(gorunen[0]), gorunen);
  kontrol('Telefonda sekmeler kaydırmasız, sarılan düğmeler; tahsilatın altında', await t.evaluate(() => { const g = document.querySelector('#sayfa .mk-sekme-dugme'); const kap = document.querySelector('#sayfa').getBoundingClientRect();
    return !document.querySelector('#sayfa .sekmeler') && document.querySelector('.cari-mobil-dugme').nextElementSibling === g && g.scrollWidth <= g.clientWidth + 1 && [...g.children].every((b) => b.getBoundingClientRect().right <= kap.right + 1) && g.children.length >= 9; }));
  await t.click('#mk-eylem button');
  const menu = await t.locator('dialog.mk-sayfacik [data-k]').allTextContents();
  kontrol('⋯ menüsünde Borç / alacak fişi, Yeni iş, Satış fişi, Teklif, Proforma, Devir, Düzenle, Sil', ['Borç / alacak', 'Yeni iş', 'Satış fişi', 'Teklif', 'Proforma', 'Devir', 'Düzenle', 'Sil'].every((x) => menu.some((m2) => m2.includes(x))), menu);
  await t.locator('dialog.mk-sayfacik [data-k=borcalacak]').click();
  kontrol('Telefonda ⋯ → Borç / alacak fişi penceresi açılır', await t.locator('dialog[open] [name=tutar]').count() === 1);
  await t.keyboard.press('Escape'); await t.waitForTimeout(300);
  kontrol('Açık sekme mavi', await t.evaluate(() => document.querySelector('.mk-sekme-dugme .aktif')?.dataset.sekme === 'detayli'));
  await t.click('#sayfa .mk-sekme-dugme [data-sekme=ekstre]'); await t.waitForSelector('#icerik table');
  kontrol('Ekstre düğmesi Ekstre\'yi açar', await t.evaluate(() => document.querySelector('.mk-sekme-dugme .aktif')?.dataset.sekme === 'ekstre'));
  await t.click('#sayfa .mk-sekme-dugme [data-sekme=detayli]');
  await t.waitForSelector('.dek-kagit .dekstre'); await t.waitForTimeout(300);
  const sig = await t.evaluate(() => { const k = document.querySelector('.dek-kagit'); const d2 = document.querySelector('.dekstre'); const r = d2.getBoundingClientRect(); const kr = k.getBoundingClientRect(); return { sag: r.right, kSag: kr.right, zoom: d2.style.zoom }; });
  kontrol('Telefonda detaylı ekstre ekrana sığar', sig.sag <= sig.kSag + 1 && Number(sig.zoom) < 1, sig);
  await t.screenshot({ path: '/tmp/cari_tel.png' });
  kontrol('Sayfa hatası yok', !hatalar.length, hatalar);
  await b.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI'); process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
