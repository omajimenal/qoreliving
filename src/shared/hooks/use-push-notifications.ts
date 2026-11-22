'use client';

import { useEffect, useState } from 'react';
import { saveSubscriptionAction } from '@/modules/notifications/actions';

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

const DEFAULT_VAPID_PUBLIC_KEY =
  'BAP1l5GK1I0Jn9S66W7d42JZMQdccwJX5esxgi5b94NxpK1SpTC0lfytArG8Y2A6_wiFbZpARGUNocsjKNWB6b0';

export function usePushNotifications() {
  const [isSupported, setIsSupported] = useState<boolean>(false);
  const [isSubscribed, setIsSubscribed] = useState<boolean>(false);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isIosPwa, setIsIosPwa] = useState<boolean>(false);
  const [isIosSafariNotInstalled, setIsIosSafariNotInstalled] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isIos =
      /iPad|iPhone|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const isStandalone =
      (window.navigator as unknown as { standalone?: boolean }).standalone === true ||
      window.matchMedia('(display-mode: standalone)').matches;

    setIsIosPwa(isIos && isStandalone);
    setIsIosSafariNotInstalled(isIos && !isStandalone);

    const hasSw = 'serviceWorker' in navigator;
    const hasPush = 'PushManager' in window;
    const hasNotif = 'Notification' in window;

    if (hasSw && hasPush && hasNotif) {
      setIsSupported(true);
      setPermission(Notification.permission);

      navigator.serviceWorker.ready
        .then((registration) => registration.pushManager.getSubscription())
        .then(async (subscription) => {
          if (subscription) {
            setIsSubscribed(true);

            // Sincronización silenciosa con la sesión activa:
            // Asegura que si se cambió de cuenta (ej. de Admin a Residente) en la misma terminal,
            // el endpoint Web Push se reasigne al usuario actual en la base de datos sin fricción.
            try {
              const json = subscription.toJSON();
              if (json.keys?.p256dh && json.keys?.auth) {
                await fetch('/api/push/subscribe', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    endpoint: subscription.endpoint,
                    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
                    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
                  }),
                });
              }
            } catch (syncErr) {
              console.warn('[usePushNotifications] Auto-sync silent error:', syncErr);
            }
          }
        })
        .catch((err) => {
          console.warn('Error verificando suscripción Push existente:', err);
        });
    } else {
      setIsSupported(false);
    }
  }, []);

  async function subscribe(): Promise<{ success: boolean; error?: string }> {
    if (!isSupported) {
      if (isIosSafariNotInstalled) {
        const msg =
          'En iPhone/iPad: agrega QoreLiving a tu pantalla de Inicio (Compartir > Agregar a Inicio) para habilitar notificaciones push.';
        setError(msg);
        return { success: false, error: msg };
      }
      const msg = 'Tu navegador o dispositivo no soporta notificaciones Web Push.';
      setError(msg);
      return { success: false, error: msg };
    }

    setIsLoading(true);
    setError(null);

    try {
      const requestedPermission = await Notification.requestPermission();
      setPermission(requestedPermission);

      if (requestedPermission !== 'granted') {
        const msg = 'Permiso de notificaciones denegado en el navegador.';
        setError(msg);
        setIsLoading(false);
        return { success: false, error: msg };
      }

      const registration = await navigator.serviceWorker.ready;
      let subscription = await registration.pushManager.getSubscription();

      let vapidPublicKey = '';
      try {
        const keyRes = await fetch('/api/push/public-key');
        if (keyRes.ok) {
          const keyData = await keyRes.json();
          vapidPublicKey = keyData.publicKey?.trim() || '';
        }
      } catch (err) {
        console.warn('No fue posible consultar /api/push/public-key:', err);
      }

      if (!vapidPublicKey) {
        vapidPublicKey =
          process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || DEFAULT_VAPID_PUBLIC_KEY;
      }

      const convertedVapidKey = urlBase64ToUint8Array(vapidPublicKey);

      if (subscription) {
        try {
          await subscription.unsubscribe();
        } catch (unsubErr) {
          console.warn('Error renovando suscripción Push previa:', unsubErr);
        }
      }

      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: convertedVapidKey as unknown as BufferSource,
      });

      const json = subscription.toJSON();
      const p256dh = json.keys?.p256dh;
      const auth = json.keys?.auth;

      if (!p256dh || !auth) {
        throw new Error('No se pudieron obtener las llaves criptográficas de suscripción.');
      }

      // 1. Guardar vía Server Action
      const result = await saveSubscriptionAction({
        endpoint: subscription.endpoint,
        keys: { p256dh, auth },
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
      });

      // 2. Sincronizar también vía API endpoint
      try {
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpoint: subscription.endpoint,
            keys: { p256dh, auth },
            userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : undefined,
          }),
        });
      } catch (apiErr) {
        console.warn('Sync /api/push/subscribe fallback:', apiErr);
      }

      if (!result.success) {
        throw new Error(result.error || 'Error al persistir la suscripción en el servidor.');
      }

      setIsSubscribed(true);
      setIsLoading(false);
      return { success: true };
    } catch (err) {
      console.error('Error al suscribir a notificaciones push:', err);
      const msg = err instanceof Error ? err.message : 'Error al activar notificaciones';
      setError(msg);
      setIsLoading(false);
      return { success: false, error: msg };
    }
  }

  return {
    isSupported,
    isSubscribed,
    permission,
    isLoading,
    error,
    isIosPwa,
    isIosSafariNotInstalled,
    subscribe,
    syncCurrentSubscription: subscribe,
  };
}
