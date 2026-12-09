// Hizmet çalışanı: arayüz dosyaları önbellekte; veriler sunucudan, sunucuya ulaşılamazsa son kayıtlı hali (çevrimdışı).
const SURUM = 'st-v115';
const KABUK = ['/', '/css/app.css', '/js/app.js', '/js/ui.js', '/js/api.js', '/manifest.webmanifest', '/ikon/ikon-192.png'];
const VERI = 'api-veri'; // son görülen veriler (sürümden bağımsız; çıkışta / kullanıcı değişince silinir)
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SURUM).then(async (c) => {
    await c.addAll(KABUK);
    // Tüm arayüz dosyaları önceden: kesintide hiç açılmamış sayfa da açılır
    try { const l = await (await fetch('/varlik-listesi', { cache: 'no-store' })).json(); await Promise.all(l.map((y) => c.add(y).catch(() => {}))); } catch { /* sonra ağdan */ }
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== SURUM && x !== VERI).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});

// Veriler (GET /api/...): önce sunucu; sunucuya ulaşılamazsa (bağlantı yok, sunucu kapalı, 15 sn yanıt yok)
// bu cihazdaki son hali "x-onbellek-zaman" başlığıyla döner. Hiç kaydı yoksa 503 + açıklama.
const VERI_DISI = /^\/api\/(guncelleme|pdf|pc-toplama|bildirim|konum|cikis|giris|ekip-konum|efatura\/oku|dosya)/;
const sunucuYok = (r) => !r || [502, 503, 504].includes(r.status);
// Kesintide arama (cari / ürün seçici): bu arama hiç yapılmadıysa, bu cihazdaki son tam listeden süzülür
async function aramaYedek(c, u) {
  const q = (u.searchParams.get('q') || '').toLocaleLowerCase('tr').trim();
  const kaynak = u.pathname.startsWith('/api/cariler') ? '/api/cariler' : u.pathname.startsWith('/api/urunler') ? '/api/urunler' : null;
  if (!q || !kaynak) return null;
  const tip = u.searchParams.get('tip');
  for (const k of await c.keys()) {
    const ku = new URL(k.url);
    if (ku.pathname !== kaynak || ku.searchParams.get('q')) continue;
    const r = await c.match(k); let l; try { l = await r.clone().json(); } catch { continue; }
    if (!Array.isArray(l)) continue;
    const s = l.filter((x) => (!tip || !x.tip || x.tip === tip || x.tip === 'her_ikisi')
      && [x.unvan, x.ad, x.telefon, x.kod, x.barkodlar, x.marka, x.model, x.yetkili].filter(Boolean).join(' ').toLocaleLowerCase('tr').includes(q))
      .slice(0, Number(u.searchParams.get('limit')) || 50);
    return new Response(JSON.stringify(s), { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'x-onbellek-zaman': r.headers.get('x-onbellek-zaman') || '' } });
  }
  return null;
}
async function veriAl(istek) {
  const c = await caches.open(VERI);
  let r = null;
  try {
    r = await Promise.race([fetch(istek), new Promise((_, red) => setTimeout(() => red(new Error('zaman aşımı')), 15000))]);
  } catch { r = null; }
  if (!sunucuYok(r)) {
    if (r.ok && (r.headers.get('content-type') || '').includes('json')) {
      const b = new Headers(r.headers); b.set('x-onbellek-zaman', String(Date.now()));
      r.clone().arrayBuffer().then((g) => c.put(istek, new Response(g, { status: 200, headers: b }))).catch(() => {});
    }
    return r;
  }
  const eski = await c.match(istek) || await aramaYedek(c, new URL(istek.url));
  if (eski) { const b = new Headers(eski.headers); b.set('x-cevrimdisi', '1'); return new Response(await eski.arrayBuffer(), { status: 200, headers: b }); }
  return new Response(JSON.stringify({ hata: 'Bağlantı yok ve bu bilgi bu cihazda daha önce açılmamış.', kod: 'CEVRIMDISI' }),
    { status: 503, headers: { 'content-type': 'application/json; charset=utf-8', 'x-cevrimdisi': '1' } });
}
// Arayüz dosyaları (js / css / ikon): bu sürümün önbelleğinden anında; yoksa ağdan alınıp saklanır.
// Her güncellemede SURUM değişir, eski önbellek silinir; bu yüzden eski dosya kalmaz.
// Sayfanın kendisi ('/' ve diğer yollar): önce ağ (güncelleme hemen görünsün), ağ yoksa önbellek.
const KALICI = /^\/(js|css|ikon|vendor)\//;
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/dosya/')) return;
  if (u.pathname.startsWith('/api/')) { if (!VERI_DISI.test(u.pathname)) e.respondWith(veriAl(e.request)); return; }
  if (KALICI.test(u.pathname) || u.pathname === '/manifest.webmanifest') {
    e.respondWith(caches.open(SURUM).then((c) => c.match(e.request, { ignoreSearch: true }).then((v) => v || fetch(e.request).then((r) => {
      if (r.ok) c.put(e.request, r.clone());
      return r;
    }))));
    return;
  }
  e.respondWith(fetch(e.request).then((r) => {
    if (r.ok) { const k = r.clone(); caches.open(SURUM).then((c) => c.put(e.request, k)); }
    return r;
  }).catch(() => caches.match(e.request).then((r) => r || caches.match('/'))));
});
// Telefon bildirimi (Web Push): program kapalıyken de gösterilir
self.addEventListener('push', (e) => {
  let v = {}; try { v = e.data ? e.data.json() : {}; } catch { v = { govde: e.data?.text() }; }
  e.waitUntil(self.registration.showNotification(v.baslik || 'Servis Takip', {
    body: v.govde || '', icon: '/ikon/ikon-192.png', badge: '/ikon/ikon-192.png', tag: v.etiket || undefined,
    renotify: !!v.etiket, requireInteraction: !!v.acil, data: { url: v.url || '/' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const hedef = new URL(e.notification.data?.url || '/', location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((l) => {
    const w = l.find((c) => new URL(c.url).origin === location.origin);
    if (w) return w.focus().then(() => w.navigate ? w.navigate(hedef) : null).catch(() => self.clients.openWindow(hedef));
    return self.clients.openWindow(hedef);
  }));
});
