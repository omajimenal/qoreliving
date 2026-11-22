/// <reference lib="webworker" />

declare const self: ServiceWorkerGlobalScope;

self.addEventListener('push', (event: PushEvent) => {
  if (!event.data) return;

  let data: any = null;
  let title = 'QoreLiving';
  let options: NotificationOptions = {
    icon: '/icons/icon-192.png',
    badge: '/icons/icon-192.png',
    silent: false,
    data: { url: '/' },
  };

  try {
    data = event.data.json();
    title = data.title || 'QoreLiving';
    options = {
      body: data.message || data.body || '',
      icon: data.icon || '/icons/icon-192.png',
      badge: data.badge || '/icons/icon-192.png',
      tag: data.tag || `qore-${Date.now()}`,
      renotify: true,
      silent: false,
      data: {
        url: data.url || data.actionUrl || '/',
        category: data.category || 'GENERAL',
        timestamp: data.timestamp || Date.now(),
      },
    };
  } catch (_err) {
    const text = event.data.text();
    data = { message: text };
    options = {
      body: text,
      icon: '/icons/icon-192.png',
      tag: `qore-${Date.now()}`,
      renotify: true,
      silent: false,
      data: { url: '/' },
    };
  }

  // 1. Mostrar la notificación nativa en el sistema operativo (silent: false para activar sonido nativo)
  const showPromise = self.registration.showNotification(title, options);

  // 2. Transmitir postMessage a todas las ventanas abiertas de la PWA para refresco instantáneo en 0s
  const messagePromise = self.clients
    .matchAll({ type: 'window', includeUncontrolled: true })
    .then((clientList) => {
      for (const client of clientList) {
        client.postMessage({
          type: 'PUSH_RECEIVED',
          payload: data,
        });
      }
    })
    .catch((err) => console.warn('[worker] Error notificando a clientes:', err));

  event.waitUntil(Promise.all([showPromise, messagePromise]));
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
