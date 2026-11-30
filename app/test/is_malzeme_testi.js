// İş ekle → ekibe verilecek malzeme: stokta olmayan ürün yazılınca yeni stok kartı (barkodlu) açılır (api_testi sonrası)
const { chromium } = require(process.env.PLAYWRIGHT || '/opt/npm-tools/node_modules/playwright');
const T = process.argv[2] || 'http://127.0.0.1:3100';
let hata = 0;
const kontrol = (ad, ok, ek) => { console.log(ok ? 'OK  ' : 'HATA', ad, ok ? '' : JSON.stringify(ek ?? '')); if (!ok) hata++; };
(async () => {
  const b = await chromium.launch(); const p = await (await b.newContext({ viewport: { width: 1366, height: 900 } })).newPage();
  const D = () => p.locator('dialog[open]').last();
  const hatalar = []; p.on('pageerror', (e) => hatalar.push(e.message));
  await p.goto(T); await p.fill('[name=kullanici_adi]', 'Patron'); await p.fill('[name=sifre]', '12345678'); await p.click('#giris-form button'); await p.waitForTimeout(700);
  await p.click('#btn-hizli'); await p.waitForSelector('dialog[open] [data-hm-ekle]');
  // 1) Ad ile: yeni kart + barkod
  await p.click('dialog[open] [data-hm-ekle]'); await p.fill('dialog[open] .hm-ara', 'Yepyeni Deneme Kablosu'); await p.waitForTimeout(700); await p.keyboard.press('Enter');
  await p.waitForSelector('dialog[open] >> text=stokta bulunamadı');
  await D().locator('button[type=submit]').click(); // + Yeni stok kartı aç
  await D().locator('#barkod-yeni').waitFor();
  kontrol('Yeni stok kartı formu barkod alanıyla açıldı', true);
  kontrol('Ürün adı dolu geldi', (await D().locator('[name=ad]').inputValue()).includes('Deneme Kablosu'));
  await D().locator('#barkod-yeni').fill('8691234567890'); await D().locator('#barkod-ekle').click();
  await D().locator('form').evaluate((f) => f.requestSubmit()); await p.waitForTimeout(900);
  const ad = await p.textContent('dialog[open] .hm-ad').catch(() => '');
  kontrol('Açılan kart malzeme satırına geldi', /Deneme Kablosu/.test(ad), ad);
  // 2) Barkod ile: barkodlu yeni kart
  await p.click('dialog[open] [data-hm-ekle]'); const ara = (await p.$$('dialog[open] .hm-ara')).pop();
  await ara.fill('8699999999994'); await p.waitForTimeout(700); await p.keyboard.press('Enter');
  await p.waitForSelector('dialog[open] >> text=Barkod stokta yok');
  await D().locator('button[type=submit]').click(); await D().locator('#barkod-cipler').waitFor();
  kontrol('Okutulan barkod yeni kartın barkodu olarak geldi', (await D().locator('#barkod-cipler').textContent()).includes('8699999999994'));
  await D().locator('[name=ad]').fill('Barkodlu Yeni Ürün');
  await D().locator('form').evaluate((f) => f.requestSubmit()); await p.waitForTimeout(900);
  const adlar = await p.$$eval('dialog[open] .hm-ad', (l) => l.map((x) => x.textContent));
  kontrol('İki yeni kart da malzeme listesinde', adlar.length === 2 && adlar.some((x) => /Barkodlu Yeni Ürün/.test(x)), adlar);
  // Kartlar gerçekten oluştu mu, barkodla bulunuyor mu
  const r = await p.evaluate(async () => (await fetch('/api/urunler?q=8691234567890', { headers: { 'x-istek': '1' } })).json());
  kontrol('Barkodla aranınca yeni kart bulunur', (r.satirlar || r).some((u) => /Deneme Kablosu/.test(u.ad)), r);
  kontrol('Sayfa hatası yok', !hatalar.length, hatalar);
  await b.close();
  console.log(hata ? `\n${hata} KONTROL BAŞARISIZ` : '\nTÜM KONTROLLER BAŞARILI');
  process.exit(hata ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
