/// <reference lib="webworker" />

declare const self: ServiceWorkerGlobalScope;

self.addEventListener('push', (event: PushEvent) => {
  if (!event.data) return;

  try {
    const data = event.data.json();
    const title = data.title || 'QoreLiving';
    const options: NotificationOptions = {
      body: data.message || data.body || '',
      icon: data.icon || '/icons/icon-192.png',
      badge: data.badge || '/icons/icon-192.png',
      tag: data.tag || `qore-${Date.now()}`,
      data: {
        url: data.url || data.actionUrl || '/',
        category: data.category || 'GENERAL',
        timestamp: data.timestamp || Date.now(),
      },
    };

    event.waitUntil(self.registration.showNotification(title, options));
  } catch (_err) {
    const text = event.data.text();
    event.waitUntil(
      self.registration.showNotification('QoreLiving', {
        body: text,
        icon: '/icons/icon-192.png',
        data: { url: '/' },
      })
    );
  }
});

self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();

  const targetUrl = event.notification.data?.url || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          if ('navigate' in client && targetUrl !== '/') {
            (client as WindowClient).navigate(targetUrl);
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});
