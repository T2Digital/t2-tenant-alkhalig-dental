// Service Worker for Clean Master PWA & Push Notifications (Cache-Busting & Live Network Pass-Through)
const CACHE_NAME = 'cleanmaster-v3-fresh';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

// Network-First with Live Pass-through (NEVER cache development or dynamic TSX/JS modules)
self.addEventListener('fetch', (event) => {
  // Always fetch directly from network to ensure latest code is served
  event.respondWith(
    fetch(event.request).catch(() => {
      return caches.match(event.request);
    })
  );
});

// Handle Push Notifications
self.addEventListener('push', (event) => {
  let data = {
    title: '🔔 حجز جديد - كلين ماستر',
    body: 'تم استلام حجز جديد في النظام.',
    icon: 'https://i.ibb.co/f52dPHc/1000049048.jpg',
    url: '/#/admin'
  };

  if (event.data) {
    try {
      data = { ...data, ...event.data.json() };
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const options = {
    body: data.body,
    icon: data.icon,
    badge: data.icon,
    vibrate: [200, 100, 200],
    data: { url: data.url || '/#/admin' },
    actions: [
      { action: 'open', title: 'عرض في الإدارة' },
      { action: 'close', title: 'إغلاق' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// Handle Custom Messages from App
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SHOW_NOTIFICATION') {
    const { title, options } = event.data;
    self.registration.showNotification(title, options);
  }
});

// Handle Notification Click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'close') {
    return;
  }

  const targetUrl = event.notification.data?.url || '/#/admin';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (let client of windowClients) {
        if (client.url.includes('/admin') && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
