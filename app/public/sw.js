// Basit hizmet çalışanı: uygulama kabuğunu önbelleğe alır, veriler her zaman sunucudan gelir.
const SURUM = 'st-v83';
const KABUK = ['/', '/css/app.css', '/js/app.js', '/js/ui.js', '/js/api.js', '/manifest.webmanifest', '/ikon/ikon-192.png'];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SURUM).then((c) => c.addAll(KABUK)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x !== SURUM).map((x) => caches.delete(x)))).then(() => self.clients.claim()));
});
// Arayüz dosyaları (js / css / ikon): bu sürümün önbelleğinden anında; yoksa ağdan alınıp saklanır.
// Her güncellemede SURUM değişir, eski önbellek silinir; bu yüzden eski dosya kalmaz.
// Sayfanın kendisi ('/' ve diğer yollar): önce ağ (güncelleme hemen görünsün), ağ yoksa önbellek.
const KALICI = /^\/(js|css|ikon|vendor)\//;
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/dosya/')) return;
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
