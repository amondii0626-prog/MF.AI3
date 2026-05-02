// MF.AI — Service Worker v1.0
const CACHE = 'mf-ai-v1';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  'https://fonts.googleapis.com/css2?family=Share+Tech+Mono&family=Rajdhani:wght@300;400;500;600;700&family=Orbitron:wght@400;700;900&display=swap'
];

// Install — cache assets
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

// Activate — clean old caches
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

// Fetch — network first, fallback to cache
self.addEventListener('fetch', e => {
  const url = e.request.url;
  // API calls — network only, no cache
  if (url.includes('gold-api.com') || url.includes('frankfurter.dev') || 
      url.includes('anthropic.com') || url.includes('corsproxy.io') || 
      url.includes('allorigins.win') || url.includes('codetabs.com')) {
    e.respondWith(fetch(e.request).catch(() => new Response('{"error":"offline"}', {headers:{'Content-Type':'application/json'}})));
    return;
  }
  // Static assets — cache first
  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (!res || res.status !== 200 || res.type === 'opaque') return res;
        const clone = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, clone));
        return res;
      });
    })
  );
});

// Push notification handler
self.addEventListener('push', e => {
  const data = e.data ? e.data.json() : {};
  e.waitUntil(
    self.registration.showNotification(data.title || '📡 MF.AI Дохио', {
      body: data.body || 'Шинэ арилжааны дохио ирлээ!',
      icon: './icon-192.png',
      badge: './icon-192.png',
      tag: 'mf-signal',
      renotify: true,
      data: { url: './' },
      actions: [
        { action: 'view', title: '📊 Харах' },
        { action: 'dismiss', title: '✕ Хаах' }
      ]
    })
  );
});

// Notification click
self.addEventListener('notificationclick', e => {
  e.notification.close();
  if (e.action === 'view') {
    e.waitUntil(clients.openWindow('./'));
  }
});

// Background sync — signal check
self.addEventListener('sync', e => {
  if (e.tag === 'signal-check') {
    e.waitUntil(checkSignalInBackground());
  }
});

async function checkSignalInBackground() {
  try {
    const r = await fetch('https://api.gold-api.com/price/XAU');
    const d = await r.json();
    if (d.price) {
      // Notify if significant move (>0.3%)
      const stored = await getStoredPrice();
      if (stored && Math.abs(d.price - stored) / stored > 0.003) {
        const dir = d.price > stored ? '📈 ДЭЭШ' : '📉 ДООШ';
        await self.registration.showNotification('⚡ MF.AI — Хөдөлгөөн илэрлээ!', {
          body: `XAUUSD ${dir} | ${d.price.toFixed(2)} USD`,
          icon: './icon-192.png',
          tag: 'mf-move',
          renotify: true
        });
      }
      storePrice(d.price);
    }
  } catch(e) { /* offline */ }
}

// Simple price storage in SW scope
let _storedPrice = null;
function getStoredPrice() { return Promise.resolve(_storedPrice); }
function storePrice(p) { _storedPrice = p; }
