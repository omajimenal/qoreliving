import webpush from 'web-push';

const VAPID_SUBJECT =
  process.env.VAPID_SUBJECT?.trim() || 'mailto:contacto@notificaciones.qoreliving.xyz';
const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() || '';
const VAPID_PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY?.trim() || '';

let vapidInitialized = false;

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    vapidInitialized = true;
  } catch (error) {
    console.error('[web-push] Error al inicializar VAPID details:', error);
  }
} else {
  console.warn(
    '[web-push] Web Push deshabilitado: NEXT_PUBLIC_VAPID_PUBLIC_KEY o VAPID_PRIVATE_KEY no están configuradas.'
  );
}

export interface PushNotificationPayload {
  title: string;
  message: string;
  category?: string;
  actionUrl?: string;
  icon?: string;
  badge?: string;
  tag?: string;
  timestamp?: number;
}

export interface PushSubscriptionKeys {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}

export async function sendWebPushNotification(
  subscription: PushSubscriptionKeys,
  payload: PushNotificationPayload
): Promise<{ success: boolean; statusCode?: number; error?: unknown }> {
  if (!vapidInitialized) {
    console.warn('[web-push] Envío omitido: claves VAPID no configuradas.');
    return { success: false, error: 'Web Push disabled: missing VAPID keys' };
  }
  try {
    const response = await webpush.sendNotification(
      {
        endpoint: subscription.endpoint,
        keys: subscription.keys,
      },
      JSON.stringify({
        title: payload.title,
        message: payload.message,
        body: payload.message,
        category: payload.category || 'GENERAL',
        url: payload.actionUrl || '/',
        icon: payload.icon || '/icons/icon-192x192.png',
        badge: payload.badge || '/icons/icon-192x192.png',
        tag: payload.tag || `qore-${Date.now()}`,
        timestamp: payload.timestamp || Date.now(),
      }),
      {
        TTL: 60 * 60 * 24, // 24 horas
        urgency: 'high',
      }
    );

    return { success: true, statusCode: response.statusCode };
  } catch (error: any) {
    return {
      success: false,
      statusCode: error.statusCode,
      error,
    };
  }
}

export function getVapidPublicKey(): string {
  return VAPID_PUBLIC_KEY;
}
