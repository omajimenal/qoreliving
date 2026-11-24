import webpush from 'web-push';
import { and, eq, inArray } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import {
  clusterMemberships,
  clusters,
  developments,
  notifications,
  pushSubscriptions,
  units,
  userAssignments,
  users,
} from '@/shared/db/schema';

const rawVapidSubject = process.env.VAPID_SUBJECT?.trim() || '';
const VAPID_SUBJECT = rawVapidSubject
  ? rawVapidSubject.startsWith('mailto:') || rawVapidSubject.startsWith('https://')
    ? rawVapidSubject
    : `mailto:${rawVapidSubject}`
  : 'mailto:soporte@qoreliving.xyz';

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
    console.info(`[web-push] VAPID configurado exitosamente con subject: ${VAPID_SUBJECT}`);
  } catch (error) {
    console.error('[web-push] Error al inicializar VAPID details:', error);
  }
} else {
  console.warn(
    '[web-push] Web Push en modo degradado: VAPID_PUBLIC_KEY o VAPID_PRIVATE_KEY no están configuradas.'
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

export function isVapidReady(): boolean {
  return vapidInitialized;
}

export function getVapidPublicKey(): string {
  return VAPID_PUBLIC_KEY;
}

export async function sendWebPushNotification(
  subscription: PushSubscriptionKeys,
  payload: PushNotificationPayload
): Promise<{ success: boolean; statusCode?: number; error?: unknown }> {
  if (!vapidInitialized) {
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
        icon: payload.icon || '/icon-192.png',
        badge: payload.badge || '/icon-192.png',
        tag: payload.tag || `qore-${Date.now()}`,
        timestamp: payload.timestamp || Date.now(),
      }),
      {
        TTL: 60 * 60 * 24, // 24 horas
        urgency: 'high',
      }
    );

    console.info(`[web-push] Notificación entregada a endpoint (${subscription.endpoint.slice(0, 45)}...): HTTP ${response.statusCode}`);
    return { success: true, statusCode: response.statusCode };
  } catch (error: any) {
    console.error(
      `[web-push] Error de entrega a endpoint (${subscription.endpoint.slice(0, 45)}...): HTTP ${error.statusCode || 'UNKNOWN'}`,
      error.body || error.message || error
    );
    return {
      success: false,
      statusCode: error.statusCode,
      error,
    };
  }
}

/**
 * Despacha una notificación a un usuario:
 * 1. Inserta el registro en el buzón in-app (tabla `notifications`) para `NotificationsPopover`.
 * 2. Si VAPID está activo, envía alertas Web Push con `Promise.allSettled` a todas sus suscripciones activas.
 * 3. Limpia automáticamente suscripciones caducadas (404 / 410).
 */
export async function sendPushToUser(
  userId: string,
  payload: PushNotificationPayload
): Promise<{ sent: number; failed: number }> {
  // 1. Siempre registrar en el buzón in-app
  try {
    await db.insert(notifications).values({
      userId,
      title: payload.title,
      message: payload.message,
      category: payload.category || 'GENERAL',
      actionUrl: payload.actionUrl || '/',
      isRead: false,
    });
  } catch (dbErr) {
    console.warn('[web-push] Advertencia al persistir notificación in-app para usuario', userId, dbErr);
  }

  // 2. Si VAPID no está activo, omitir despacho Web Push pero notificar en log
  if (!vapidInitialized) {
    console.warn(`[web-push] sendPushToUser omitido para usuario ${userId}: VAPID no está inicializado (faltan llaves).`);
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

    console.info(`[web-push] sendPushToUser ejecutado para usuario ${userId}. Suscripciones encontradas: ${subscriptions.length}`);

    if (subscriptions.length === 0) {
      return { sent: 0, failed: 0 };
    }

    let sent = 0;
    let failed = 0;
    const deadSubscriptionIds: string[] = [];

    const results = await Promise.allSettled(
      subscriptions.map(async (sub) => {
        const result = await sendWebPushNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          payload
        );
        return { subId: sub.id, result };
      })
    );

    for (const res of results) {
      if (res.status === 'fulfilled') {
        const { subId, result } = res.value;
        if (result.success) {
          sent++;
        } else {
          failed++;
          if (result.statusCode === 404 || result.statusCode === 410) {
            deadSubscriptionIds.push(subId);
          }
        }
      } else {
        failed++;
      }
    }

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

/**
 * Despacha notificación in-app y Web Push ÚNICAMENTE a los administradores locales (LOCAL_ADMIN)
 * activos asignados a ese clusterId específico.
 * EXCLUYE estrictamente: SUPERUSER, TENANT_ADMIN, guardias y administradores de otros clústeres.
 */
export async function sendPushToClusterAdmins(
  clusterId: string,
  payload: PushNotificationPayload
): Promise<{ recipients: number; totalSent: number; totalFailed: number }> {
  try {
    const recipientIds = new Set<string>();

    // 1. Asignaciones directas en el clúster con rol LOCAL_ADMIN y usuario activo
    const assignedAdmins = await db
      .select({ userId: userAssignments.userId })
      .from(userAssignments)
      .innerJoin(users, eq(users.id, userAssignments.userId))
      .where(
        and(
          eq(userAssignments.clusterId, clusterId),
          eq(userAssignments.role, 'LOCAL_ADMIN'),
          eq(users.isActive, true)
        )
      );
    assignedAdmins.forEach((a) => recipientIds.add(a.userId));

    // 2. Membresías en el clúster con rol LOCAL_ADMIN y usuario activo
    const memberAdmins = await db
      .select({ userId: clusterMemberships.userId })
      .from(clusterMemberships)
      .innerJoin(users, eq(users.id, clusterMemberships.userId))
      .where(
        and(
          eq(clusterMemberships.clusterId, clusterId),
          eq(clusterMemberships.role, 'LOCAL_ADMIN'),
          eq(users.isActive, true)
        )
      );
    memberAdmins.forEach((m) => recipientIds.add(m.userId));

    // Excluir explícitamente SUPERUSER y TENANT_ADMIN
    if (recipientIds.size > 0) {
      const excludedGlobalAdmins = await db
        .select({ userId: userAssignments.userId })
        .from(userAssignments)
        .where(
          and(
            inArray(userAssignments.userId, Array.from(recipientIds)),
            inArray(userAssignments.role, ['SUPERUSER', 'TENANT_ADMIN'])
          )
        );
      excludedGlobalAdmins.forEach((ex) => recipientIds.delete(ex.userId));
    }

    let totalSent = 0;
    let totalFailed = 0;

    await Promise.allSettled(
      Array.from(recipientIds).map(async (adminId) => {
        const res = await sendPushToUser(adminId, payload);
        totalSent += res.sent;
        totalFailed += res.failed;
      })
    );

    return { recipients: recipientIds.size, totalSent, totalFailed };
  } catch (error) {
    console.warn('[web-push] Error en sendPushToClusterAdmins:', error);
    return { recipients: 0, totalSent: 0, totalFailed: 0 };
  }
}

/**
 * Despacha notificación in-app y Web Push para nuevas reservas de amenidades
 * ÚNICAMENTE a LOCAL_ADMIN y CLUBHOUSE_STAFF asignados a ese clusterId específico y activos.
 * Excluye explícitamente SUPERUSER, TENANT_ADMIN y guardias de seguridad.
 */
export async function sendPushToClusterAmenityManagers(
  clusterId: string,
  payload: PushNotificationPayload
): Promise<{ recipients: number; totalSent: number; totalFailed: number }> {
  try {
    const recipientIds = new Set<string>();

    const assignedStaff = await db
      .select({ userId: userAssignments.userId })
      .from(userAssignments)
      .innerJoin(users, eq(users.id, userAssignments.userId))
      .where(
        and(
          eq(userAssignments.clusterId, clusterId),
          inArray(userAssignments.role, ['LOCAL_ADMIN', 'CLUBHOUSE_STAFF']),
          eq(users.isActive, true)
        )
      );
    assignedStaff.forEach((s) => recipientIds.add(s.userId));

    const memberAdmins = await db
      .select({ userId: clusterMemberships.userId })
      .from(clusterMemberships)
      .innerJoin(users, eq(users.id, clusterMemberships.userId))
      .where(
        and(
          eq(clusterMemberships.clusterId, clusterId),
          eq(clusterMemberships.role, 'LOCAL_ADMIN'),
          eq(users.isActive, true)
        )
      );
    memberAdmins.forEach((m) => recipientIds.add(m.userId));

    if (recipientIds.size > 0) {
      const excludedGlobalAdmins = await db
        .select({ userId: userAssignments.userId })
        .from(userAssignments)
        .where(
          and(
            inArray(userAssignments.userId, Array.from(recipientIds)),
            inArray(userAssignments.role, ['SUPERUSER', 'TENANT_ADMIN'])
          )
        );
      excludedGlobalAdmins.forEach((ex) => recipientIds.delete(ex.userId));
    }

    let totalSent = 0;
    let totalFailed = 0;

    await Promise.allSettled(
      Array.from(recipientIds).map(async (uid) => {
        const res = await sendPushToUser(uid, payload);
        totalSent += res.sent;
        totalFailed += res.failed;
      })
    );

    return { recipients: recipientIds.size, totalSent, totalFailed };
  } catch (error) {
    console.warn('[web-push] Error en sendPushToClusterAmenityManagers:', error);
    return { recipients: 0, totalSent: 0, totalFailed: 0 };
  }
}

/**
 * Despacha notificación in-app y Web Push ante accesos denegados o QR inválido en caseta.
 * Destinatarios: SECURITY_GUARD y LOCAL_ADMIN asignados a ese clusterId y con cuenta activa.
 * Excluye explícitamente SUPERUSER y TENANT_ADMIN.
 */
export async function sendPushToClusterSecurityAndAdmins(
  clusterId: string,
  payload: PushNotificationPayload
): Promise<{ recipients: number; totalSent: number; totalFailed: number }> {
  try {
    const recipientIds = new Set<string>();

    const assignedSecurity = await db
      .select({ userId: userAssignments.userId })
      .from(userAssignments)
      .innerJoin(users, eq(users.id, userAssignments.userId))
      .where(
        and(
          eq(userAssignments.clusterId, clusterId),
          inArray(userAssignments.role, ['SECURITY_GUARD', 'LOCAL_ADMIN']),
          eq(users.isActive, true)
        )
      );
    assignedSecurity.forEach((s) => recipientIds.add(s.userId));

    const memberAdmins = await db
      .select({ userId: clusterMemberships.userId })
      .from(clusterMemberships)
      .innerJoin(users, eq(users.id, clusterMemberships.userId))
      .where(
        and(
          eq(clusterMemberships.clusterId, clusterId),
          eq(clusterMemberships.role, 'LOCAL_ADMIN'),
          eq(users.isActive, true)
        )
      );
    memberAdmins.forEach((m) => recipientIds.add(m.userId));

    if (recipientIds.size > 0) {
      const excludedGlobalAdmins = await db
        .select({ userId: userAssignments.userId })
        .from(userAssignments)
        .where(
          and(
            inArray(userAssignments.userId, Array.from(recipientIds)),
            inArray(userAssignments.role, ['SUPERUSER', 'TENANT_ADMIN'])
          )
        );
      excludedGlobalAdmins.forEach((ex) => recipientIds.delete(ex.userId));
    }

    let totalSent = 0;
    let totalFailed = 0;

    await Promise.allSettled(
      Array.from(recipientIds).map(async (uid) => {
        const res = await sendPushToUser(uid, payload);
        totalSent += res.sent;
        totalFailed += res.failed;
      })
    );

    return { recipients: recipientIds.size, totalSent, totalFailed };
  } catch (error) {
    console.warn('[web-push] Error en sendPushToClusterSecurityAndAdmins:', error);
    return { recipients: 0, totalSent: 0, totalFailed: 0 };
  }
}

/**
 * Despacha notificación in-app y Web Push ÚNICAMENTE a los residentes activos
 * (RESIDENT_OWNER y RESIDENT_TENANT con isActive = true) asignados a una vivienda (unitId).
 * Excluye explícitamente cuentas inactivas y perfiles administrativos.
 */
export async function sendPushToUnitResidents(
  unitId: string,
  payload: PushNotificationPayload
): Promise<{ recipients: number; totalSent: number; totalFailed: number }> {
  try {
    const residents = await db
      .select({ userId: userAssignments.userId })
      .from(userAssignments)
      .innerJoin(users, eq(users.id, userAssignments.userId))
      .where(
        and(
          eq(userAssignments.unitId, unitId),
          inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT']),
          eq(users.isActive, true)
        )
      );

    const recipientIds = Array.from(new Set(residents.map((r) => r.userId)));
    let totalSent = 0;
    let totalFailed = 0;

    await Promise.allSettled(
      recipientIds.map(async (uid) => {
        const res = await sendPushToUser(uid, payload);
        totalSent += res.sent;
        totalFailed += res.failed;
      })
    );

    return { recipients: recipientIds.length, totalSent, totalFailed };
  } catch (error) {
    console.warn('[web-push] Error en sendPushToUnitResidents:', error);
    return { recipients: 0, totalSent: 0, totalFailed: 0 };
  }
}

/**
 * Despacha notificación in-app y Web Push ÚNICAMENTE a los residentes activos
 * (RESIDENT_OWNER y RESIDENT_TENANT con isActive = true) pertenecientes a un clúster.
 * EXCLUYE estrictamente SUPERUSER, TENANT_ADMIN y personal administrativo no residente.
 */
export async function sendPushToClusterResidents(
  clusterId: string,
  payload: PushNotificationPayload
): Promise<{ recipients: number; totalSent: number; totalFailed: number }> {
  try {
    const recipientIds = new Set<string>();

    // 1. Asignaciones con clusterId directo
    const clusterResidents = await db
      .select({ userId: userAssignments.userId })
      .from(userAssignments)
      .innerJoin(users, eq(users.id, userAssignments.userId))
      .where(
        and(
          eq(userAssignments.clusterId, clusterId),
          inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT']),
          eq(users.isActive, true)
        )
      );
    clusterResidents.forEach((r) => recipientIds.add(r.userId));

    // 2. Asignaciones vinculadas a viviendas del clúster
    const unitResidents = await db
      .select({ userId: userAssignments.userId })
      .from(userAssignments)
      .innerJoin(units, eq(units.id, userAssignments.unitId))
      .innerJoin(users, eq(users.id, userAssignments.userId))
      .where(
        and(
          eq(units.clusterId, clusterId),
          inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT']),
          eq(users.isActive, true)
        )
      );
    unitResidents.forEach((r) => recipientIds.add(r.userId));

    // Excluir explícitamente SUPERUSER y TENANT_ADMIN
    if (recipientIds.size > 0) {
      const excludedGlobalAdmins = await db
        .select({ userId: userAssignments.userId })
        .from(userAssignments)
        .where(
          and(
            inArray(userAssignments.userId, Array.from(recipientIds)),
            inArray(userAssignments.role, ['SUPERUSER', 'TENANT_ADMIN'])
          )
        );
      excludedGlobalAdmins.forEach((ex) => recipientIds.delete(ex.userId));
    }

    let totalSent = 0;
    let totalFailed = 0;

    await Promise.allSettled(
      Array.from(recipientIds).map(async (uid) => {
        const res = await sendPushToUser(uid, payload);
        totalSent += res.sent;
        totalFailed += res.failed;
      })
    );

    return { recipients: recipientIds.size, totalSent, totalFailed };
  } catch (error) {
    console.warn('[web-push] Error en sendPushToClusterResidents:', error);
    return { recipients: 0, totalSent: 0, totalFailed: 0 };
  }
}

/**
 * Despacha notificación in-app y Web Push a todos los administradores corporativos de un Tenant.
 */
export async function sendPushToTenantAdmins(
  tenantId: string,
  payload: PushNotificationPayload
): Promise<{ recipients: number; totalSent: number; totalFailed: number }> {
  try {
    const adminRows = await db
      .select({ userId: userAssignments.userId })
      .from(userAssignments)
      .where(
        and(
          eq(userAssignments.tenantId, tenantId),
          inArray(userAssignments.role, ['TENANT_ADMIN', 'SUPERUSER'])
        )
      );

    const recipientIds = Array.from(new Set(adminRows.map((r) => r.userId)));
    let totalSent = 0;
    let totalFailed = 0;

    await Promise.allSettled(
      recipientIds.map(async (adminId) => {
        const res = await sendPushToUser(adminId, payload);
        totalSent += res.sent;
        totalFailed += res.failed;
      })
    );

    return { recipients: recipientIds.length, totalSent, totalFailed };
  } catch (error) {
    console.warn('[web-push] Error en sendPushToTenantAdmins:', error);
    return { recipients: 0, totalSent: 0, totalFailed: 0 };
  }
}
