import webpush from 'web-push';

const VAPID_SUBJECT =
  process.env.VAPID_SUBJECT || 'mailto:contacto@notificaciones.qoreliving.xyz';
const VAPID_PUBLIC_KEY =
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ||
  'BAP1l5GK1I0Jn9S66W7d42JZMQdccwJX5esxgi5b94NxpK1SpTC0lfytArG8Y2A6_wiFbZpARGUNocsjKNWB6b0';
const VAPID_PRIVATE_KEY =
  process.env.VAPID_PRIVATE_KEY || 'a0U68b1D1nopbfrN-9h1s3HP1AXijstj3hi-4mP97E8';

if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) {
  try {
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
  } catch (error) {
    console.error('Error al inicializar VAPID details en web-push:', error);
  }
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
