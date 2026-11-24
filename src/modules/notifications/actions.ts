'use server';

import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import { revalidatePath } from 'next/cache';
import { db } from '@/shared/db/client';
import {
  announcements,
  clusterMemberships,
  clusters,
  developments,
  notifications,
  pushSubscriptions,
  units,
  userAssignments,
  users,
  type ScopeLevel,
} from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { sanitizeClientError } from '@/shared/lib/errors';
import {
  sendWebPushNotification,
  type PushSubscriptionKeys,
} from '@/shared/lib/web-push';

export interface SaveSubscriptionInput {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
  userAgent?: string;
}

/**
 * Guarda o actualiza la suscripción Web Push para el usuario autenticado.
 */
export async function saveSubscriptionAction(data: SaveSubscriptionInput) {
  try {
    const context = await getCurrentClusterContext('protected');

    if (!data.endpoint || !data.keys?.p256dh || !data.keys?.auth) {
      return { success: false, error: 'Datos de suscripción incompletos' };
    }

    const existing = await db
      .select({ id: pushSubscriptions.id, prevUserId: pushSubscriptions.userId })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, data.endpoint))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(pushSubscriptions)
        .set({
          userId: context.userId,
          p256dh: data.keys.p256dh,
          auth: data.keys.auth,
          userAgent: data.userAgent || null,
        })
        .where(eq(pushSubscriptions.endpoint, data.endpoint));

      console.info(
        `[saveSubscriptionAction] Suscripción reasignada al usuario: ${context.userId} (anterior: ${existing[0].prevUserId})`
      );

      return { success: true, id: existing[0].id, updated: true };
    }

    const [inserted] = await db
      .insert(pushSubscriptions)
      .values({
        userId: context.userId,
        endpoint: data.endpoint,
        p256dh: data.keys.p256dh,
        auth: data.keys.auth,
        userAgent: data.userAgent || null,
      })
      .returning({ id: pushSubscriptions.id });

    return { success: true, id: inserted.id, updated: false };
  } catch (error) {
    console.error('Error al guardar suscripción push:', error);
    return {
      success: false,
      error: sanitizeClientError(error, 'Error al registrar suscripción push'),
    };
  }
}

export interface SendAnnouncementInput {
  scopeLevel: ScopeLevel;
  targetTenantId?: string;
  targetClusterId?: string;
  targetUnitId?: string;
  targetUserId?: string;
  category: string;
  priority?: 'NORMAL' | 'HIGH' | 'URGENT';
  title: string;
  message: string;
  actionUrl?: string;
  tag?: string;
}

/**
 * Despacha un comunicado/notificación en cascada y notificaciones Web Push.
 */
export async function sendAnnouncementAction(data: SendAnnouncementInput) {
  try {
    const context = await getCurrentClusterContext('protected');

    // 1. Validar permisos según el rol del emisor
    const allowedRoles = ['SUPERUSER', 'TENANT_ADMIN', 'LOCAL_ADMIN'];
    if (!allowedRoles.includes(context.role)) {
      return {
        success: false,
        error: 'No tienes privilegios para emitir comunicados.',
      };
    }

    if (data.scopeLevel === 'GLOBAL_TO_TENANTS' && context.role !== 'SUPERUSER') {
      return {
        success: false,
        error: 'Solo Superusuarios pueden emitir a nivel global.',
      };
    }

    if (
      data.scopeLevel === 'TENANT_TO_ADMINS' &&
      !['SUPERUSER', 'TENANT_ADMIN'].includes(context.role)
    ) {
      return {
        success: false,
        error: 'Solo Administradores de Tenant o Superusuarios pueden emitir a administradores.',
      };
    }

    // Establecer cluster / tenant objetivo forzando el contexto si no es rol superior
    const effectiveTenantId =
      context.role === 'SUPERUSER'
        ? data.targetTenantId || context.tenantId || undefined
        : context.tenantId || undefined;
    let effectiveClusterId =
      context.role === 'LOCAL_ADMIN'
        ? context.clusterId || undefined
        : data.targetClusterId || context.clusterId || undefined;

    if (context.role === 'TENANT_ADMIN' && effectiveClusterId) {
      const [clusterScope] = await db
        .select({ id: clusters.id })
        .from(clusters)
        .innerJoin(developments, eq(developments.id, clusters.developmentId))
        .where(and(eq(clusters.id, effectiveClusterId), eq(developments.tenantId, context.tenantId)))
        .limit(1);
      if (!clusterScope) {
        return {
          success: false,
          error: 'No estás autorizado para emitir comunicados a un clúster fuera de tu organización.',
        };
      }
    }

    // 2. Determinar destinatarios (User IDs únicos)
    const recipientUserIds = new Set<string>();

    switch (data.scopeLevel) {
      case 'CLUSTER_DIRECT_USER': {
        if (!data.targetUserId) {
          return { success: false, error: 'Debe especificar el usuario destinatario.' };
        }
        if (context.role !== 'SUPERUSER' && effectiveClusterId) {
          const [assignInCluster] = await db
            .select({ userId: userAssignments.userId })
            .from(userAssignments)
            .where(
              and(
                eq(userAssignments.userId, data.targetUserId),
                eq(userAssignments.clusterId, effectiveClusterId)
              )
            )
            .limit(1);
          const [memInCluster] = await db
            .select({ userId: clusterMemberships.userId })
            .from(clusterMemberships)
            .where(
              and(
                eq(clusterMemberships.userId, data.targetUserId),
                eq(clusterMemberships.clusterId, effectiveClusterId)
              )
            )
            .limit(1);
          if (!assignInCluster && !memInCluster) {
            return {
              success: false,
              error: 'El usuario destinatario no pertenece al clúster activo.',
            };
          }
        }
        recipientUserIds.add(data.targetUserId);
        break;
      }

      case 'CLUSTER_DIRECT_UNIT': {
        if (!data.targetUnitId) {
          return { success: false, error: 'Debe especificar la unidad o casa destinataria.' };
        }
        if (context.role !== 'SUPERUSER' && effectiveClusterId) {
          const [scopedUnit] = await db
            .select({ id: units.id })
            .from(units)
            .where(
              and(
                eq(units.id, data.targetUnitId),
                eq(units.clusterId, effectiveClusterId)
              )
            )
            .limit(1);
          if (!scopedUnit) {
            return {
              success: false,
              error: 'La vivienda destinataria no pertenece al clúster activo.',
            };
          }
        }

        // Obtener todos los residentes activos asignados a la vivienda (propietarios y arrendatarios activos)
        const unitUsers = await db
          .select({ userId: userAssignments.userId })
          .from(userAssignments)
          .innerJoin(users, eq(users.id, userAssignments.userId))
          .where(
            and(
              eq(userAssignments.unitId, data.targetUnitId),
              inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT']),
              eq(users.isActive, true)
            )
          );

        unitUsers.forEach((u) => recipientUserIds.add(u.userId));
        break;
      }

      case 'CLUSTER_BROADCAST': {
        const clusterId = effectiveClusterId;
        if (!clusterId) {
          return { success: false, error: 'Clúster no especificado para broadcast.' };
        }

        // 1. Residentes directos asignados al clúster (activos)
        const directResidents = await db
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
        directResidents.forEach((u) => recipientUserIds.add(u.userId));

        // 2. Residentes vinculados a través de las viviendas del clúster (activos)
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
        unitResidents.forEach((u) => recipientUserIds.add(u.userId));

        // Excluir explícitamente SUPERUSER y TENANT_ADMIN
        if (recipientUserIds.size > 0) {
          const excludedGlobalAdmins = await db
            .select({ userId: userAssignments.userId })
            .from(userAssignments)
            .where(
              and(
                inArray(userAssignments.userId, Array.from(recipientUserIds)),
                inArray(userAssignments.role, ['SUPERUSER', 'TENANT_ADMIN'])
              )
            );
          excludedGlobalAdmins.forEach((ex) => recipientUserIds.delete(ex.userId));
        }
        break;
      }

      case 'TENANT_TO_ADMINS': {
        const tenantId = effectiveTenantId;
        if (!tenantId) {
          return { success: false, error: 'Tenant no especificado.' };
        }

        // 1. Administradores asignados directamente al tenant o sus clusters
        const adminUsers = await db
          .select({ userId: userAssignments.userId })
          .from(userAssignments)
          .where(
            and(
              eq(userAssignments.tenantId, tenantId),
              inArray(userAssignments.role, ['LOCAL_ADMIN', 'TENANT_ADMIN'])
            )
          );

        adminUsers.forEach((u) => recipientUserIds.add(u.userId));

        // 2. Membresías de clusters pertenecientes a desarrollos del tenant
        const clusterRows = await db
          .select({ id: clusters.id })
          .from(clusters)
          .innerJoin(developments, eq(clusters.developmentId, developments.id))
          .where(eq(developments.tenantId, tenantId));

        if (clusterRows.length > 0) {
          const clusterIds = clusterRows.map((c) => c.id);
          const membershipAdmins = await db
            .select({ userId: clusterMemberships.userId })
            .from(clusterMemberships)
            .where(
              and(
                inArray(clusterMemberships.clusterId, clusterIds),
                eq(clusterMemberships.role, 'LOCAL_ADMIN')
              )
            );
          membershipAdmins.forEach((m) => recipientUserIds.add(m.userId));
        }
        break;
      }

      case 'GLOBAL_TO_TENANTS': {
        const tenantAdmins = await db
          .select({ userId: userAssignments.userId })
          .from(userAssignments)
          .where(eq(userAssignments.role, 'TENANT_ADMIN'));

        tenantAdmins.forEach((u) => recipientUserIds.add(u.userId));
        break;
      }
    }

    // 3. Crear el registro en announcements
    const [newAnnouncement] = await db
      .insert(announcements)
      .values({
        senderUserId: context.userId,
        scopeLevel: data.scopeLevel,
        targetTenantId: effectiveTenantId,
        targetClusterId: effectiveClusterId,
        targetUnitId: data.targetUnitId,
        targetUserId: data.targetUserId,
        category: data.category,
        priority: data.priority || 'NORMAL',
        title: data.title,
        message: data.message,
        actionUrl: data.actionUrl || '/residente/comunicados',
      })
      .returning({ id: announcements.id });

    const recipientList = Array.from(recipientUserIds);

    // 4. Crear notificaciones en el buzón interno (in-app notifications)
    if (recipientList.length > 0) {
      const defaultUrl = data.actionUrl || '/residente/comunicados';
      const notificationRows = recipientList.map((userId) => ({
        userId,
        announcementId: newAnnouncement.id,
        title: data.title,
        message: data.message,
        category: data.category,
        actionUrl: defaultUrl,
        isRead: false,
      }));

      // Inserción por lotes
      const chunkSize = 100;
      for (let i = 0; i < notificationRows.length; i += chunkSize) {
        await db.insert(notifications).values(notificationRows.slice(i, i + chunkSize));
      }

      // 5. Enviar notificaciones Web Push a todos los dispositivos suscritos
      const subscriptions = await db
        .select({
          id: pushSubscriptions.id,
          userId: pushSubscriptions.userId,
          endpoint: pushSubscriptions.endpoint,
          p256dh: pushSubscriptions.p256dh,
          auth: pushSubscriptions.auth,
        })
        .from(pushSubscriptions)
        .where(inArray(pushSubscriptions.userId, recipientList));

      const deadSubscriptionIds: string[] = [];
      let pushSuccessCount = 0;

      const settledResults = await Promise.allSettled(
        subscriptions.map(async (sub) => {
          const subKey: PushSubscriptionKeys = {
            endpoint: sub.endpoint,
            keys: {
              p256dh: sub.p256dh,
              auth: sub.auth,
            },
          };

          const pushResult = await sendWebPushNotification(subKey, {
            title: data.title,
            message: data.message,
            category: data.category,
            actionUrl: defaultUrl,
            tag: data.tag || `announcement-${newAnnouncement.id}-${Date.now()}`,
          });

          return { subId: sub.id, pushResult };
        })
      );

      for (const res of settledResults) {
        if (res.status === 'fulfilled') {
          const { subId, pushResult } = res.value;
          if (pushResult.success) {
            pushSuccessCount++;
          } else if (
            pushResult.statusCode === 404 ||
            pushResult.statusCode === 410
          ) {
            deadSubscriptionIds.push(subId);
          }
        }
      }

      // Limpiar suscripciones inválidas/caducadas
      if (deadSubscriptionIds.length > 0) {
        await db
          .delete(pushSubscriptions)
          .where(inArray(pushSubscriptions.id, deadSubscriptionIds))
          .catch((err) =>
            console.warn('Error limpiando suscripciones caducadas:', err)
          );
      }

      revalidatePath('/residente');
      revalidatePath('/admin');
      revalidatePath('/tenant');

      return {
        success: true,
        announcementId: newAnnouncement.id,
        recipientsCount: recipientList.length,
        pushSentCount: pushSuccessCount,
      };
    }

    return {
      success: true,
      announcementId: newAnnouncement.id,
      recipientsCount: 0,
      pushSentCount: 0,
      note: 'No se encontraron destinatarios registrados para el alcance seleccionado.',
    };
  } catch (error) {
    console.error('Error al despachar comunicado:', error);
    return {
      success: false,
      error: sanitizeClientError(error, 'Error al despachar comunicado.'),
    };
  }
}

/**
 * Consulta las notificaciones del usuario logueado.
 */
export async function getMyNotificationsAction(options?: {
  unreadOnly?: boolean;
  limit?: number;
  offset?: number;
}) {
  try {
    const context = await getCurrentClusterContext('protected');
    const limit = options?.limit || 30;
    const offset = options?.offset || 0;

    const conditions = [eq(notifications.userId, context.userId)];
    if (options?.unreadOnly) {
      conditions.push(eq(notifications.isRead, false));
    }

    const rows = await db
      .select()
      .from(notifications)
      .where(and(...conditions))
      .orderBy(desc(notifications.createdAt))
      .limit(limit)
      .offset(offset);

    const [unreadCountResult] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notifications)
      .where(
        and(
          eq(notifications.userId, context.userId),
          eq(notifications.isRead, false)
        )
      );

    return {
      success: true,
      notifications: rows,
      unreadCount: Number(unreadCountResult?.count ?? 0),
    };
  } catch (error) {
    console.error('Error al obtener notificaciones:', error);
    return {
      success: false,
      notifications: [],
      unreadCount: 0,
      error: sanitizeClientError(error, 'Error al obtener notificaciones.'),
    };
  }
}

/**
 * Marca una notificación individual como leída.
 */
export async function markAsReadAction(notificationId: string) {
  try {
    const context = await getCurrentClusterContext('protected');

    await db
      .update(notifications)
      .set({
        isRead: true,
        readAt: new Date(),
      })
      .where(
        and(
          eq(notifications.id, notificationId),
          eq(notifications.userId, context.userId)
        )
      );

    revalidatePath('/residente');
    return { success: true };
  } catch (error) {
    console.error('Error al marcar notificación como leída:', error);
    return {
      success: false,
      error: sanitizeClientError(error, 'Error al actualizar notificación.'),
    };
  }
}

/**
 * Marca todas las notificaciones del usuario actual como leídas.
 */
export async function markAllAsReadAction() {
  try {
    const context = await getCurrentClusterContext('protected');

    await db
      .update(notifications)
      .set({
        isRead: true,
        readAt: new Date(),
      })
      .where(
        and(
          eq(notifications.userId, context.userId),
          eq(notifications.isRead, false)
        )
      );

    revalidatePath('/residente');
    return { success: true };
  } catch (error) {
    console.error('Error al marcar todas las notificaciones como leídas:', error);
    return {
      success: false,
      error: sanitizeClientError(error, 'Error al actualizar notificaciones.'),
    };
  }
}
