'use server';

import { randomInt } from 'node:crypto';
import { and, desc, eq, inArray, ilike, or } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { parcels, units, userAssignments } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { sendPushToUser } from '@/shared/lib/web-push';

const guardRoles = ['SECURITY_GUARD', 'LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER'] as const;

async function requireGuardContext() {
  const context = await getCurrentClusterContext('protected');
  if (!guardRoles.includes(context.role as (typeof guardRoles)[number])) throw new Error('Se requiere autorización de vigilancia.');
  return context;
}

export async function registerIncomingParcel(input: { clusterId: string; unitId: string; courierCompany: string; trackingReference?: string; guardId: string }) {
  const context = await requireGuardContext();
  if (context.userId !== input.guardId || context.clusterId !== input.clusterId) throw new Error('La sesión no coincide con el alcance de la caseta.');
  const courierCompany = input.courierCompany.trim();
  if (courierCompany.length < 2 || courierCompany.length > 100) throw new Error('La empresa de paquetería no es válida.');
  const [unit] = await db.select({ id: units.id }).from(units).where(and(eq(units.id, input.unitId), eq(units.clusterId, context.clusterId))).limit(1);
  if (!unit) throw new Error('La unidad no pertenece al clúster actual.');
  const pickupPin = String(randomInt(1000, 1000000)).padStart(4, '0').slice(0, 6);
  const [parcel] = await db.insert(parcels).values({ unitId: unit.id, receivedByGuard: context.userId, courierName: courierCompany, trackingCode: input.trackingReference?.trim() || null, pickupPin, status: 'IN_GUARD_BOOTH' }).returning({ id: parcels.id, pickupPin: parcels.pickupPin });

  // Notificar al residente de la llegada del paquete
  try {
    const residents = await db
      .select({ userId: userAssignments.userId })
      .from(userAssignments)
      .where(
        and(
          eq(userAssignments.unitId, unit.id),
          inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
        )
      );

    for (const res of residents) {
      void sendPushToUser(res.userId, {
        title: '📦 Paquete Recibido en Caseta',
        message: `Llegó un paquete de ${courierCompany} para tu vivienda. PIN de recolección: ${pickupPin}`,
        actionUrl: '/residente/paquetes',
        category: 'PAQUETERIA',
        tag: `parcel-received-${parcel.id}-${Date.now()}`,
      });
    }
  } catch (notifErr) {
    console.warn('Error notificando llegada de paquete:', notifErr);
  }

  return parcel;
}

export async function deliverParcelWithPin(input: { parcelId: string; inputPin: string; guardId: string }) {
  const context = await requireGuardContext();
  if (context.userId !== input.guardId) throw new Error('La sesión no coincide con la caseta.');
  if (!/^\d{4,6}$/.test(input.inputPin)) throw new Error('El PIN debe tener entre 4 y 6 dígitos.');
  const [parcel] = await db.select({ id: parcels.id, pickupPin: parcels.pickupPin, status: parcels.status, unitId: parcels.unitId, courierName: parcels.courierName }).from(parcels).innerJoin(units, eq(units.id, parcels.unitId)).where(and(eq(parcels.id, input.parcelId), eq(units.clusterId, context.clusterId))).limit(1);
  if (!parcel || parcel.status !== 'IN_GUARD_BOOTH' && parcel.status !== 'IN_VAULT') throw new Error('El paquete no está disponible para entrega.');
  if (parcel.pickupPin !== input.inputPin) throw new Error('PIN incorrecto.');
  const [updated] = await db.update(parcels).set({ status: 'DELIVERED', deliveredAt: new Date() }).where(and(eq(parcels.id, parcel.id), inArray(parcels.status, ['IN_GUARD_BOOTH', 'IN_VAULT']))).returning({ id: parcels.id });
  if (!updated) throw new Error('El paquete ya fue entregado.');

  // Notificar al residente de la entrega exitosa
  try {
    const residents = await db
      .select({ userId: userAssignments.userId })
      .from(userAssignments)
      .where(
        and(
          eq(userAssignments.unitId, parcel.unitId),
          inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
        )
      );

    for (const res of residents) {
      void sendPushToUser(res.userId, {
        title: '✅ Paquete Entregado en Caseta',
        message: `Tu paquete de ${parcel.courierName || 'paquetería'} ha sido entregado exitosamente con tu PIN.`,
        actionUrl: '/residente/paquetes',
        category: 'PAQUETERIA',
        tag: `parcel-delivered-${parcel.id}-${Date.now()}`,
      });
    }
  } catch (notifErr) {
    console.warn('Error notificando entrega de paquete:', notifErr);
  }

  return updated;
}

export async function getResidentParcels(unitId: string) {
  const context = await getCurrentClusterContext('resident');
  if (context.unitId !== unitId) throw new Error('La unidad no corresponde a la sesión activa.');
  try {
    return await db.select().from(parcels).where(and(eq(parcels.unitId, unitId), inArray(parcels.status, ['IN_GUARD_BOOTH', 'IN_VAULT']))).orderBy(desc(parcels.createdAt));
  } catch (err) {
    console.warn('Advertencia DB al consultar paquetes de residente:', err);
    return [];
  }
}

export async function getGuardParcels(query?: string) {
  const context = await requireGuardContext();
  const trimmed = query?.trim();
  const search = trimmed ? or(ilike(parcels.courierName, `%${trimmed}%`), ilike(parcels.trackingCode, `%${trimmed}%`), ilike(units.unitNumber, `%${trimmed}%`)) : undefined;
  try {
    return await db.select({ parcel: parcels, unit: units }).from(parcels).innerJoin(units, eq(units.id, parcels.unitId)).where(and(eq(units.clusterId, context.clusterId), inArray(parcels.status, ['IN_GUARD_BOOTH', 'IN_VAULT']), search)).orderBy(desc(parcels.createdAt));
  } catch (err) {
    console.warn('Advertencia DB al consultar paquetes en caseta:', err);
    return [];
  }
}
