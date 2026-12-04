// Service worker réservé aux rappels de départ. Sa portée (alertes/) lui donne son propre abonnement Web Push,
// sans toucher à celui du service worker du site (../sw.js).
self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data.json(); } catch (e) { d = {}; }
  event.waitUntil(self.registration.showNotification(d.title || 'Rappel de départ', {
    body: d.body || '',
    tag: d.tag,
    icon: 'icons/icon-192.png',
    vibrate: [400, 200, 400, 200, 800],
    requireInteraction: true,
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('./'));
});
