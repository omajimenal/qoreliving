import webpush from 'web-push';
import { eq, inArray } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { pushSubscriptions } from '@/shared/db/schema';

const VAPID_SUBJECT =
  process.env.VAPID_SUBJECT?.trim() || 'mailto:contacto@notificaciones.qoreliving.xyz';
const VAPID_PUBLIC_KEY =
  process.env.VAPID_PUBLIC_KEY?.trim() ||
  process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() ||
  '';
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
    '[web-push] Web Push deshabilitado: VAPID_PUBLIC_KEY o VAPID_PRIVATE_KEY no están configuradas.'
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

/**
 * Despacha una notificación push a todos los dispositivos registrados de un usuario.
 * Limpia automáticamente las suscripciones caducadas (404 / 410) y no arroja excepciones si faltan llaves.
 */
export async function sendPushToUser(
  userId: string,
  payload: PushNotificationPayload
): Promise<{ sent: number; failed: number }> {
  if (!vapidInitialized) {
    return { sent: 0, failed: 0 };
  }

  try {
    const subscriptions = await db
      .select({
        id: pushSubscriptions.id,
        endpoint: pushSubscriptions.endpoint,
        p256dh: pushSubscriptions.p256dh,
        auth: pushSubscriptions.auth,
      })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.userId, userId));

    if (subscriptions.length === 0) {
      return { sent: 0, failed: 0 };
    }

    let sent = 0;
    let failed = 0;
    const deadSubscriptionIds: string[] = [];

    await Promise.all(
      subscriptions.map(async (sub) => {
        const result = await sendWebPushNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload
        );

        if (result.success) {
          sent++;
        } else {
          failed++;
          if (result.statusCode === 404 || result.statusCode === 410) {
            deadSubscriptionIds.push(sub.id);
          }
        }
      })
    );

    if (deadSubscriptionIds.length > 0) {
      await db
        .delete(pushSubscriptions)
        .where(inArray(pushSubscriptions.id, deadSubscriptionIds))
        .catch((err) => console.warn('[web-push] Error eliminando suscripciones caducadas:', err));
    }

    return { sent, failed };
  } catch (error) {
    console.warn('[web-push] Error en sendPushToUser:', error);
    return { sent: 0, failed: 0 };
  }
}

