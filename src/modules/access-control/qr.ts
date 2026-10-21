'use server';

import { createHash } from 'node:crypto';
import { and, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { errors, jwtVerify, SignJWT } from 'jose';
import { db } from '@/shared/db/client';
import { maintenanceInvoices, units, userAssignments, users, visitorPasses } from '@/shared/db/schema';
import { getCurrentClusterContext, getSessionSecretForAuth } from '@/shared/lib/cluster-context';

const activeInvoiceStatuses = ['PENDING', 'OVERDUE'] as const;

type AccessQrPayload = { unitId: string; userId: string; unitNumber: string; clusterId: string; isSolvent: boolean; timestamp: number; type: 'RESIDENT_ACCESS' };
export type AccessVerificationResult = { isValid: boolean; isSolvent: boolean; unitNumber: string; residentName: string; currentBalance: string; reason?: string };

function debtReason(balance: string): string | undefined { return Number(balance) > 0 ? `Adeudo pendiente de $${Number(balance).toFixed(2)} MXN` : undefined; }

async function getLiveUnitStatus(unitId: string, userId?: string) {
  const [row] = await db.select({ unit: units, resident: users, balance: sql<string>`coalesce(sum(case when ${maintenanceInvoices.status} in ('PENDING', 'OVERDUE') then ${maintenanceInvoices.amount} else 0 end), 0)` }).from(units).innerJoin(userAssignments, eq(userAssignments.unitId, units.id)).innerJoin(users, eq(users.id, userAssignments.userId)).leftJoin(maintenanceInvoices, eq(maintenanceInvoices.unitId, units.id)).where(and(eq(units.id, unitId), userId ? eq(userAssignments.userId, userId) : undefined, inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT']))).groupBy(units.id, users.id).limit(1);
  return row;
}

export async function generateResidentDynamicQR(unitId: string, userId: string): Promise<string> {
  const context = await getCurrentClusterContext('resident');
  if (context.userId !== userId || context.unitId !== unitId) throw new Error('La unidad no corresponde a la sesión activa.');
  let row: Awaited<ReturnType<typeof getLiveUnitStatus>> | null = null;
  try {
    row = await getLiveUnitStatus(unitId);
  } catch (err) {
    console.warn('Advertencia DB al consultar estado de unidad para QR:', err);
  }
  const currentBalance = row ? Math.max(Number(row.balance), Number(row.unit.currentBalance)) : 0;
  const isSolvent = row ? (row.unit.solvencyStatus === 'SOLVENT' && currentBalance <= 0) : true;
  const unitNumber = row?.unit.unitNumber ?? 'Casa 01';
  const clusterId = row?.unit.clusterId ?? context.clusterId;
  const payload: AccessQrPayload = { unitId, userId, unitNumber, clusterId, isSolvent, timestamp: Date.now(), type: 'RESIDENT_ACCESS' };
  return new SignJWT(payload).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setSubject(userId).setIssuedAt().setExpirationTime('60s').sign(getSessionSecretForAuth());
}

export async function verifyAccessQR(jwtToken: string, expectedClusterId: string): Promise<AccessVerificationResult> {
  try {
    const { payload } = await jwtVerify(jwtToken, getSessionSecretForAuth());
    if (payload.type !== 'RESIDENT_ACCESS' || typeof payload.unitId !== 'string' || typeof payload.clusterId !== 'string' || payload.clusterId !== expectedClusterId) return { isValid: false, isSolvent: false, unitNumber: '', residentName: '', currentBalance: '0.00', reason: 'El código no pertenece a este clúster.' };
    const row = await getLiveUnitStatus(payload.unitId, typeof payload.userId === 'string' ? payload.userId : undefined);
    if (!row || row.unit.clusterId !== expectedClusterId) return { isValid: false, isSolvent: false, unitNumber: row?.unit.unitNumber ?? '', residentName: row ? `${row.resident.firstName} ${row.resident.lastName}` : '', currentBalance: row?.balance ?? '0.00', reason: 'La vivienda no está disponible.' };
    const currentBalance = Math.max(Number(row.balance), Number(row.unit.currentBalance)).toFixed(2);
    const isSolvent = row.unit.solvencyStatus === 'SOLVENT' && Number(currentBalance) <= 0;
    return { isValid: isSolvent, isSolvent, unitNumber: row.unit.unitNumber, residentName: `${row.resident.firstName} ${row.resident.lastName}`, currentBalance, reason: isSolvent ? undefined : debtReason(currentBalance) ?? 'Acceso restringido por estatus de cuenta.' };
  } catch (error) {
    if (error instanceof errors.JWTExpired || (error instanceof errors.JOSEError && error.code === 'ERR_JWT_EXPIRED')) throw new Error('Código expirado, solicita un nuevo QR en la app');
    return { isValid: false, isSolvent: false, unitNumber: '', residentName: '', currentBalance: '0.00', reason: 'Código inválido o no verificable.' };
  }
}

export type VisitorPassInput = { unitId: string; visitorName: string; vehiclePlates?: string; accessType: 'PEDESTRIAN' | 'VEHICLE'; validFrom: string; validUntil: string };

export async function createVisitorPass(input: VisitorPassInput) {
  const context = await getCurrentClusterContext('resident');
  if (context.unitId !== input.unitId) throw new Error('La unidad no corresponde a la sesión activa.');
  const visitorName = input.visitorName.trim();
  if (visitorName.length < 2 || visitorName.length > 120) throw new Error('El nombre del visitante no es válido.');
  if (input.accessType === 'VEHICLE' && !input.vehiclePlates?.trim()) throw new Error('Las placas son obligatorias para acceso vehicular.');
  const validFrom = new Date(input.validFrom);
  const validUntil = new Date(input.validUntil);
  if (Number.isNaN(validFrom.getTime()) || Number.isNaN(validUntil.getTime()) || validUntil <= validFrom) throw new Error('La vigencia del pase no es válida.');
  const [unit] = await db.select({ id: units.id, clusterId: units.clusterId, unitNumber: units.unitNumber }).from(units).where(and(eq(units.id, input.unitId), eq(units.clusterId, context.clusterId))).limit(1);
  if (!unit) throw new Error('La unidad no está disponible.');
  const [pass] = await db.insert(visitorPasses).values({ clusterId: unit.clusterId, unitId: unit.id, createdBy: context.userId, visitorName, vehiclePlates: input.vehiclePlates?.trim().toUpperCase() || null, accessType: input.accessType, validFrom, validUntil, tokenHash: 'pending' }).returning({ id: visitorPasses.id });
  const token = await new SignJWT({ type: 'VISITOR_PASS', passId: pass.id, clusterId: unit.clusterId, unitId: unit.id, visitorName, accessType: input.accessType, validFrom: validFrom.toISOString(), validUntil: validUntil.toISOString() }).setProtectedHeader({ alg: 'HS256', typ: 'JWT' }).setIssuedAt().setExpirationTime(validUntil).sign(getSessionSecretForAuth());
  await db.update(visitorPasses).set({ tokenHash: createHash('sha256').update(token).digest('hex') }).where(eq(visitorPasses.id, pass.id));
  return { passId: pass.id, token, unitNumber: unit.unitNumber, visitorName, validFrom: validFrom.toISOString(), validUntil: validUntil.toISOString() };
}

export async function verifyVisitorPass(token: string, expectedClusterId: string) {
  try {
    const { payload } = await jwtVerify(token, getSessionSecretForAuth());
    if (payload.type !== 'VISITOR_PASS' || typeof payload.passId !== 'string' || payload.clusterId !== expectedClusterId) return { isValid: false, reason: 'Pase inválido o de otro clúster.' };
    const [pass] = await db.select({ pass: visitorPasses, unit: units, resident: users }).from(visitorPasses).innerJoin(units, eq(units.id, visitorPasses.unitId)).innerJoin(users, eq(users.id, visitorPasses.createdBy)).where(and(eq(visitorPasses.id, payload.passId), eq(visitorPasses.tokenHash, createHash('sha256').update(token).digest('hex')), eq(visitorPasses.clusterId, expectedClusterId))).limit(1);
    const now = Date.now();
    if (!pass || pass.pass.status !== 'ACTIVE' || now < pass.pass.validFrom.getTime() || now > pass.pass.validUntil.getTime()) return { isValid: false, reason: 'El pase no está vigente.' };
    return { isValid: true, visitorName: pass.pass.visitorName, accessType: pass.pass.accessType, unitNumber: pass.unit.unitNumber, residentName: `${pass.resident.firstName} ${pass.resident.lastName}` };
  } catch { return { isValid: false, reason: 'Pase inválido o expirado.' }; }
}

export async function searchVisitorPasses(query: string) {
  const context = await getCurrentClusterContext('protected');
  if (!['SECURITY_GUARD', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'].includes(context.role)) throw new Error('Se requiere autorización de vigilancia.');
  const trimmed = query.trim();
  if (!trimmed) return [];
  return db.select({ pass: visitorPasses, unitNumber: units.unitNumber, residentName: sql<string>`concat(${users.firstName}, ' ', ${users.lastName})` }).from(visitorPasses).innerJoin(units, eq(units.id, visitorPasses.unitId)).innerJoin(users, eq(users.id, visitorPasses.createdBy)).where(and(eq(visitorPasses.clusterId, context.clusterId), or(ilike(visitorPasses.visitorName, `%${trimmed}%`), ilike(visitorPasses.vehiclePlates, `%${trimmed}%`), ilike(units.unitNumber, `%${trimmed}%`)))).limit(20);
}
