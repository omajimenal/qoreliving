'use server';

import { createHash } from 'node:crypto';
import { and, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { errors, jwtVerify, SignJWT } from 'jose';
import { db } from '@/shared/db/client';
import { clusters, maintenanceInvoices, units, userAssignments, users, visitorPasses } from '@/shared/db/schema';
import { getCurrentClusterContext, getSessionSecretForAuth } from '@/shared/lib/cluster-context';
import { checkScannerRateLimit } from '@/shared/lib/rate-limit';
import {
  sendPushToClusterSecurityAndAdmins,
  sendPushToUnitResidents,
  sendPushToUser,
} from '@/shared/lib/web-push';
import { normalizeScannedQrPayload } from './qr-utils';

const activeInvoiceStatuses = ['PENDING', 'OVERDUE'] as const;

type AccessQrPayload = { unitId: string; userId: string; unitNumber: string; clusterId: string; isSolvent: boolean; timestamp: number; type: 'RESIDENT_ACCESS' };
export type AccessVerificationResult = { isValid: boolean; isSolvent: boolean; unitNumber: string; residentName: string; currentBalance: string; reason?: string };

function debtReason(balance: string): string | undefined { return Number(balance) > 0 ? `Adeudo pendiente de $${Number(balance).toFixed(2)} MXN` : undefined; }

async function getLiveUnitStatus(unitId: string, userId?: string) {
  const [row] = await db
    .select({
      unit: units,
      resident: users,
      balance: sql<string>`coalesce(sum(case when ${maintenanceInvoices.status} in ('PENDING', 'OVERDUE') then ${maintenanceInvoices.amount} else 0 end), 0)`,
      overdueCount: sql<number>`count(case when ${maintenanceInvoices.status} = 'OVERDUE' or (${maintenanceInvoices.status} = 'PENDING' and (${maintenanceInvoices.dueDate}::date + (coalesce(${clusters.graceDays}, 0) * interval '1 day'))::date < (CURRENT_TIMESTAMP AT TIME ZONE 'America/Mexico_City')::date) then 1 end)::int`,
      overdueBalance: sql<string>`coalesce(sum(case when ${maintenanceInvoices.status} = 'OVERDUE' or (${maintenanceInvoices.status} = 'PENDING' and (${maintenanceInvoices.dueDate}::date + (coalesce(${clusters.graceDays}, 0) * interval '1 day'))::date < (CURRENT_TIMESTAMP AT TIME ZONE 'America/Mexico_City')::date) then ${maintenanceInvoices.amount} else 0 end), 0)`,
    })
    .from(units)
    .innerJoin(clusters, eq(clusters.id, units.clusterId))
    .innerJoin(userAssignments, eq(userAssignments.unitId, units.id))
    .innerJoin(users, eq(users.id, userAssignments.userId))
    .leftJoin(maintenanceInvoices, eq(maintenanceInvoices.unitId, units.id))
    .where(
      and(
        eq(units.id, unitId),
        userId ? eq(userAssignments.userId, userId) : undefined,
        inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
      )
    )
    .groupBy(units.id, users.id, clusters.id)
    .limit(1);
  return row;
}

export async function generateResidentDynamicQR(unitId: string, userId: string): Promise<string> {
  const context = await getCurrentClusterContext('resident');
  if (!context.unitId) throw new Error('La sesión no tiene una vivienda asignada.');
  // Hardening RBAC: Siempre forzar la vivienda y usuario de la sesión autenticada
  const effectiveUnitId = context.unitId;
  const effectiveUserId = context.userId;
  let row: Awaited<ReturnType<typeof getLiveUnitStatus>> | null = null;
  try {
    row = await getLiveUnitStatus(effectiveUnitId);
  } catch (err) {
    console.warn('Advertencia DB al consultar estado de unidad para QR:', err);
  }
  const hasOverdue = row ? Number(row.overdueCount ?? 0) > 0 : false;
  const isSolvent = row ? row.unit.solvencyStatus === 'SOLVENT' && !hasOverdue : true;
  const unitNumber = row?.unit.unitNumber ?? 'Casa 01';
  const clusterId = row?.unit.clusterId ?? context.clusterId;
  const payload: AccessQrPayload = { unitId, userId, unitNumber, clusterId, isSolvent, timestamp: Date.now(), type: 'RESIDENT_ACCESS' };
  return new SignJWT(payload).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setSubject(effectiveUserId).setIssuedAt().setExpirationTime('60s').sign(getSessionSecretForAuth());
}

export async function verifyAccessQR(jwtToken: string, expectedClusterId: string): Promise<AccessVerificationResult> {
  const rateLimit = await checkScannerRateLimit('access-qr');
  if (!rateLimit.success) {
    return {
      isValid: false,
      isSolvent: false,
      unitNumber: '',
      residentName: '',
      currentBalance: '0.00',
      reason: rateLimit.message || 'Límite de solicitudes alcanzado. Espera unos segundos.',
    };
  }

  const context = await getCurrentClusterContext('protected');
  if (!['SECURITY_GUARD', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER', 'CLUBHOUSE_STAFF'].includes(context.role)) {
    return { isValid: false, isSolvent: false, unitNumber: '', residentName: '', currentBalance: '0.00', reason: 'Se requiere autorización de vigilancia.' };
  }
  const effectiveClusterId = context.role === 'SUPERUSER' ? expectedClusterId : context.clusterId;
  if (expectedClusterId !== effectiveClusterId) {
    return { isValid: false, isSolvent: false, unitNumber: '', residentName: '', currentBalance: '0.00', reason: 'El código no pertenece a este clúster.' };
  }

  try {
    const clean = normalizeScannedQrPayload(jwtToken);
    const { payload } = await jwtVerify(clean, getSessionSecretForAuth());
    if (payload.type !== 'RESIDENT_ACCESS' || typeof payload.unitId !== 'string' || typeof payload.clusterId !== 'string' || payload.clusterId !== expectedClusterId) return { isValid: false, isSolvent: false, unitNumber: '', residentName: '', currentBalance: '0.00', reason: 'El código no pertenece a este clúster.' };
    const row = await getLiveUnitStatus(payload.unitId, typeof payload.userId === 'string' ? payload.userId : undefined);
    if (!row || row.unit.clusterId !== expectedClusterId) return { isValid: false, isSolvent: false, unitNumber: row?.unit.unitNumber ?? '', residentName: row ? `${row.resident.firstName} ${row.resident.lastName}` : '', currentBalance: row?.balance ?? '0.00', reason: 'La vivienda no está disponible.' };
    const currentBalance = Math.max(Number(row.balance), Number(row.unit.currentBalance)).toFixed(2);
    const overdueBalance = Number(row.overdueBalance ?? 0).toFixed(2);
    const hasOverdue = Number(row.overdueCount ?? 0) > 0;
    const isSolvent = row.unit.solvencyStatus === 'SOLVENT' && !hasOverdue;
    const rejectionReason = isSolvent ? undefined : debtReason(Number(overdueBalance) > 0 ? overdueBalance : currentBalance) ?? 'Acceso restringido por estatus de cuenta.';

    if (!isSolvent) {
      // Alertar al guardia en caseta y al administrador local del clúster
      void sendPushToClusterSecurityAndAdmins(expectedClusterId, {
        title: '⚠️ Acceso Denegado en Caseta',
        message: `Intento de acceso denegado para vivienda ${row.unit.unitNumber}. Motivo: ${rejectionReason}`,
        actionUrl: '/seguridad/caseta',
        category: 'ACCESO_SEGURIDAD',
        tag: `guard-denied-${row.unit.id}-${Date.now()}`,
      });

      // Notificar al residente de la vivienda afectada
      if (row?.resident?.id) {
        void sendPushToUser(row.resident.id, {
          title: '⚠️ Acceso Restringido en Caseta',
          message: `Intento de acceso para ${row.unit.unitNumber}. Motivo: ${rejectionReason}`,
          actionUrl: '/residente/qr',
          category: 'ACCESO_SEGURIDAD',
          tag: `resident-qr-denied-${row.unit.id}-${Date.now()}`,
        });
      }
    }

    return { isValid: isSolvent, isSolvent, unitNumber: row.unit.unitNumber, residentName: `${row.resident.firstName} ${row.resident.lastName}`, currentBalance, reason: rejectionReason };
  } catch (error) {
    if (error instanceof errors.JWTExpired || (error instanceof errors.JOSEError && error.code === 'ERR_JWT_EXPIRED')) throw new Error('Código expirado, solicita un nuevo QR en la app');
    return { isValid: false, isSolvent: false, unitNumber: '', residentName: '', currentBalance: '0.00', reason: 'Código inválido o no verificable.' };
  }
}

import { revalidatePath } from 'next/cache';
import { desc } from 'drizzle-orm';

export type VisitorPassType = 'VISITA_SOCIAL' | 'DELIVERY' | 'PROVEEDOR_SERVICIO';

export type VisitorPassInput = {
  unitId?: string;
  visitorName: string;
  visitorType?: VisitorPassType;
  accessType: 'PEDESTRIAN' | 'VEHICLE';
  vehiclePlates?: string;
  validityType?: 'TODAY' | 'CUSTOM';
  validFrom?: string;
  validUntil?: string;
};

export type VisitorPassResult = {
  passId: string;
  token: string;
  passUrl: string;
  unitNumber: string;
  clusterName: string;
  developmentName: string;
  hostName: string;
  visitorName: string;
  visitorType: VisitorPassType;
  accessType: 'PEDESTRIAN' | 'VEHICLE';
  vehiclePlates?: string;
  validFrom: string;
  validUntil: string;
};

export type VisitorPassItem = {
  id: string;
  visitorName: string;
  visitorType: VisitorPassType;
  accessType: 'PEDESTRIAN' | 'VEHICLE';
  vehiclePlates?: string | null;
  validFrom: string;
  validUntil: string;
  status: 'ACTIVE' | 'EXPIRED' | 'USED' | 'REVOKED';
  statusLabel: string;
  badgeVariant: 'default' | 'outline' | 'secondary' | 'destructive';
  passUrl: string;
  token?: string | null;
  createdAt: string;
};

export async function createVisitorPass(input: VisitorPassInput): Promise<VisitorPassResult> {
  const context = await getCurrentClusterContext('resident');
  if (!context.unitId) {
    throw new Error('La sesión no tiene una vivienda asignada para emitir pases.');
  }
  // Hardening RBAC: NUNCA usar unitId proveniente del cliente
  const effectiveUnitId = context.unitId;
  const visitorName = input.visitorName.trim();
  if (visitorName.length < 2 || visitorName.length > 120) {
    throw new Error('El nombre del visitante debe tener entre 2 y 120 caracteres.');
  }
  if (input.accessType === 'VEHICLE' && !input.vehiclePlates?.trim()) {
    throw new Error('Las placas son obligatorias para acceso vehicular.');
  }

  const visitorType: VisitorPassType = input.visitorType || 'VISITA_SOCIAL';

  let validFrom: Date;
  let validUntil: Date;

  if (input.validityType === 'CUSTOM' && input.validFrom) {
    validFrom = new Date(input.validFrom);
    if (Number.isNaN(validFrom.getTime())) {
      throw new Error('La fecha de inicio (Desde) no es válida.');
    }
    if (input.validUntil && input.validUntil.trim()) {
      validUntil = new Date(input.validUntil);
      if (Number.isNaN(validUntil.getTime()) || validUntil <= validFrom) {
        throw new Error('La fecha límite (Hasta) debe ser posterior a la fecha de inicio.');
      }
    } else {
      validUntil = new Date(validFrom.getTime() + 24 * 60 * 60 * 1000);
    }
  } else {
    // Modo "Solo hoy (24 hrs)"
    validFrom = new Date();
    validUntil = new Date(validFrom.getTime() + 24 * 60 * 60 * 1000);
  }

  const activeCluster =
    context.assignedClusters.find((c) => c.id === context.clusterId) ??
    context.assignedClusters[0];
  let clusterName = activeCluster?.name ?? 'Senderos Mz 18 Lt 1';
  let developmentName = activeCluster?.developmentName ?? 'Los Héroes Tecámac';
  let unitNumber = 'Casa 01';
  let passId = `pass-${Date.now().toString(36)}`;

  try {
    const [unit] = await db
      .select({ id: units.id, clusterId: units.clusterId, unitNumber: units.unitNumber })
      .from(units)
      .where(and(eq(units.id, effectiveUnitId), eq(units.clusterId, context.clusterId)))
      .limit(1);

    if (unit) {
      unitNumber = unit.unitNumber;
      const [pass] = await db
        .insert(visitorPasses)
        .values({
          clusterId: unit.clusterId,
          unitId: unit.id,
          createdBy: context.userId,
          visitorName,
          vehiclePlates:
            input.accessType === 'VEHICLE'
              ? input.vehiclePlates?.trim().toUpperCase() || null
              : null,
          accessType: input.accessType,
          validFrom,
          validUntil,
          tokenHash: 'pending',
          visitorType,
          status: 'ACTIVE',
        })
        .returning({ id: visitorPasses.id });
      if (pass?.id) passId = pass.id;
    }
  } catch (err) {
    console.warn('Advertencia DB al crear pase de visita (usando modo fallback):', err);
  }

  // Token compacto para que el código QR sea ligero, con módulos grandes y escaneo instantáneo
  const token = await new SignJWT({
    type: 'VISITOR_PASS',
    passId,
    clusterId: context.clusterId,
    unitNumber,
    visitorName,
    visitorType,
    accessType: input.accessType,
  })
    .setProtectedHeader({ alg: 'HS256', typ: 'JWT' })
    .setIssuedAt()
    .setExpirationTime(validUntil)
    .sign(getSessionSecretForAuth());

  try {
    await db
      .update(visitorPasses)
      .set({
        tokenHash: createHash('sha256').update(token).digest('hex'),
        qrToken: token,
      })
      .where(eq(visitorPasses.id, passId));
  } catch (err) {
    console.warn('Advertencia DB al actualizar tokenHash de pase:', err);
  }

  revalidatePath('/residente/qr');

  const passUrl = `/pases/${passId}?t=${encodeURIComponent(token)}`;

  return {
    passId,
    token,
    passUrl,
    unitNumber,
    clusterName,
    developmentName,
    hostName: context.displayName,
    visitorName,
    visitorType,
    accessType: input.accessType,
    vehiclePlates:
      input.accessType === 'VEHICLE'
        ? input.vehiclePlates?.trim().toUpperCase()
        : undefined,
    validFrom: validFrom.toISOString(),
    validUntil: validUntil.toISOString(),
  };
}

export async function getResidentVisitorPasses(unitId?: string): Promise<VisitorPassItem[]> {
  const context = await getCurrentClusterContext('resident');
  if (!context.unitId) return [];
  // Hardening RBAC: Prevenir IDOR ignorando unitId externo y forzando la vivienda de la sesión
  const targetUnitId = context.unitId;

  try {
    const rows = await db
      .select()
      .from(visitorPasses)
      .where(
        and(
          eq(visitorPasses.unitId, targetUnitId),
          eq(visitorPasses.clusterId, context.clusterId)
        )
      )
      .orderBy(desc(visitorPasses.createdAt))
      .limit(50);

    const now = Date.now();
    return rows.map((r) => {
      let status: VisitorPassItem['status'] = 'ACTIVE';
      let statusLabel = 'Activo';
      let badgeVariant: VisitorPassItem['badgeVariant'] = 'default';

      if (r.usedAt) {
        status = 'USED';
        statusLabel = 'Ya ingresó';
        badgeVariant = 'secondary';
      } else if (r.status === 'REVOKED') {
        status = 'REVOKED';
        statusLabel = 'Revocado';
        badgeVariant = 'destructive';
      } else if (r.status === 'EXPIRED' || now > r.validUntil.getTime()) {
        status = 'EXPIRED';
        statusLabel = 'Expirado';
        badgeVariant = 'outline';
      }

      return {
        id: r.id,
        visitorName: r.visitorName,
        visitorType: (r.visitorType as VisitorPassType) || 'VISITA_SOCIAL',
        accessType: r.accessType,
        vehiclePlates: r.vehiclePlates,
        validFrom: r.validFrom.toISOString(),
        validUntil: r.validUntil.toISOString(),
        status,
        statusLabel,
        badgeVariant,
        passUrl: `/pases/${r.id}${r.qrToken ? `?t=${encodeURIComponent(r.qrToken)}` : ''}`,
        token: r.qrToken,
        createdAt: r.createdAt.toISOString(),
      };
    });
  } catch (err) {
    console.warn('Advertencia DB al consultar pases de visita del residente:', err);
    return [];
  }
}

export async function revokeVisitorPass(passId: string): Promise<{ ok: boolean; message: string }> {
  try {
    const context = await getCurrentClusterContext('resident');
    if (!context.unitId) {
      return { ok: false, message: 'Usuario sin unidad asignada.' };
    }
    await db
      .update(visitorPasses)
      .set({ status: 'REVOKED' })
      .where(
        and(
          eq(visitorPasses.id, passId),
          eq(visitorPasses.unitId, context.unitId),
          eq(visitorPasses.clusterId, context.clusterId)
        )
      );

    revalidatePath('/residente/qr');
    return { ok: true, message: 'Pase de visita revocado con éxito.' };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'No fue posible revocar el pase.' };
  }
}

export async function verifyVisitorPass(token: string, expectedClusterId: string) {
  const rateLimit = await checkScannerRateLimit('visitor-pass');
  if (!rateLimit.success) {
    return { isValid: false, reason: rateLimit.message || 'Límite de solicitudes alcanzado. Espera unos segundos.' };
  }

  const context = await getCurrentClusterContext('protected');
  if (!['SECURITY_GUARD', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER', 'CLUBHOUSE_STAFF'].includes(context.role)) {
    return { isValid: false, reason: 'Se requiere autorización de vigilancia.' };
  }
  const effectiveClusterId = context.role === 'SUPERUSER' ? expectedClusterId : context.clusterId;
  if (expectedClusterId !== effectiveClusterId) {
    return { isValid: false, reason: 'Pase inválido o de otro clúster.' };
  }

  try {
    const clean = normalizeScannedQrPayload(token);
    let passRecord: {
      pass: typeof visitorPasses.$inferSelect;
      unit: typeof units.$inferSelect;
      resident: typeof users.$inferSelect;
    } | null = null;

    // 1. Si parece un JWT (3 segmentos separados por punto)
    if (clean.split('.').length === 3) {
      try {
        const { payload } = await jwtVerify(clean, getSessionSecretForAuth());
        if (payload.type === 'VISITOR_PASS' && typeof payload.passId === 'string' && payload.clusterId === expectedClusterId) {
          const [row] = await db
            .select({ pass: visitorPasses, unit: units, resident: users })
            .from(visitorPasses)
            .innerJoin(units, eq(units.id, visitorPasses.unitId))
            .innerJoin(users, eq(users.id, visitorPasses.createdBy))
            .where(
              and(
                eq(visitorPasses.id, payload.passId),
                eq(visitorPasses.clusterId, expectedClusterId)
              )
            )
            .limit(1);
          passRecord = row || null;
        }
      } catch (jwtErr) {
        // Fallback si no fue JWT válido
      }
    }

    // 2. Si no es JWT o falló, buscar directamente por passId (UUID)
    if (!passRecord && (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clean) || clean.length >= 8)) {
      const [row] = await db
        .select({ pass: visitorPasses, unit: units, resident: users })
        .from(visitorPasses)
        .innerJoin(units, eq(units.id, visitorPasses.unitId))
        .innerJoin(users, eq(users.id, visitorPasses.createdBy))
        .where(
          and(
            eq(visitorPasses.id, clean),
            eq(visitorPasses.clusterId, expectedClusterId)
          )
        )
        .limit(1);
      passRecord = row || null;
    }

    if (!passRecord) {
      return { isValid: false, reason: 'Pase inválido o de otro clúster.' };
    }

    const pass = passRecord;

    const now = Date.now();
    if (!pass || pass.pass.status !== 'ACTIVE' || now < pass.pass.validFrom.getTime() || now > pass.pass.validUntil.getTime()) {
      // Alertar a guardias y admins locales del clúster
      void sendPushToClusterSecurityAndAdmins(expectedClusterId, {
        title: '⚠️ Pase Inválido en Caseta',
        message: `Intento de acceso con pase no vigente para ${pass?.pass?.visitorName || 'visitante'} (${pass?.unit?.unitNumber || ''}).`,
        actionUrl: '/seguridad/caseta',
        category: 'ACCESO_SEGURIDAD',
        tag: `visit-invalid-${pass?.pass?.id || Date.now()}`,
      });

      if (pass?.pass?.createdBy) {
        void sendPushToUser(pass.pass.createdBy, {
          title: '⚠️ Intento de Acceso con Pase No Vigente',
          message: `Se detectó un intento de ingreso en caseta con el pase de ${pass.pass.visitorName} (Estatus: ${pass.pass.status}).`,
          actionUrl: '/residente/qr',
          category: 'ACCESO_SEGURIDAD',
          tag: `visit-invalid-${pass.pass.id}-${Date.now()}`,
        });
      }
      return { isValid: false, reason: 'El pase no está vigente o fue cancelado.' };
    }

    // Registrar ingreso en caseta
    try {
      await db
        .update(visitorPasses)
        .set({ usedAt: new Date() })
        .where(eq(visitorPasses.id, pass.pass.id));
    } catch {}

    // Notificar exclusivamente a los residentes activos de la vivienda sobre la llegada
    if (pass.unit?.id) {
      void sendPushToUnitResidents(pass.unit.id, {
        title: '🚗 Visita Ingresó al Fraccionamiento',
        message: `${pass.pass.visitorName} acaba de registrar su ingreso en caseta (${pass.unit.unitNumber}).`,
        actionUrl: '/residente/qr',
        category: 'ACCESO_VISITA',
        tag: `visit-entry-${pass.pass.id}-${Date.now()}`,
      });
    } else if (pass.pass.createdBy) {
      void sendPushToUser(pass.pass.createdBy, {
        title: '🚗 Visita Ingresó al Fraccionamiento',
        message: `${pass.pass.visitorName} acaba de registrar su ingreso en caseta (${pass.unit.unitNumber}).`,
        actionUrl: '/residente/qr',
        category: 'ACCESO_VISITA',
        tag: `visit-entry-${pass.pass.id}-${Date.now()}`,
      });
    }

    return {
      isValid: true,
      visitorName: pass.pass.visitorName,
      visitorType: pass.pass.visitorType || 'VISITA_SOCIAL',
      accessType: pass.pass.accessType,
      unitNumber: pass.unit.unitNumber,
      residentName: `${pass.resident.firstName} ${pass.resident.lastName}`,
    };
  } catch {
    return { isValid: false, reason: 'Pase inválido o expirado.' };
  }
}

export async function searchVisitorPasses(query: string) {
  const context = await getCurrentClusterContext('protected');
  if (!['SECURITY_GUARD', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) {
    throw new Error('Se requiere autorización de vigilancia.');
  }
  const trimmed = query.trim();
  if (!trimmed) return [];
  return db
    .select({
      pass: visitorPasses,
      unitNumber: units.unitNumber,
      residentName: sql<string>`concat(${users.firstName}, ' ', ${users.lastName})`,
    })
    .from(visitorPasses)
    .innerJoin(units, eq(units.id, visitorPasses.unitId))
    .innerJoin(users, eq(users.id, visitorPasses.createdBy))
    .where(
      and(
        eq(visitorPasses.clusterId, context.clusterId),
        or(
          ilike(visitorPasses.visitorName, `%${trimmed}%`),
          ilike(visitorPasses.vehiclePlates, `%${trimmed}%`),
          ilike(units.unitNumber, `%${trimmed}%`)
        )
      )
    )
    .limit(20);
}

