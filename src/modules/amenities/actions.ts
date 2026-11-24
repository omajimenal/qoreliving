'use server';

import { and, desc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { isRedirectError } from 'next/dist/client/components/redirect';
import { jwtVerify } from 'jose';
import { db } from '@/shared/db/client';
import {
  amenities,
  amenityBookings,
  amenityCheckIns,
  maintenanceInvoices,
  units,
  userAssignments,
  users,
  visitorPasses,
} from '@/shared/db/schema';
import { getCurrentClusterContext, getSessionSecretForAuth, isInMemoryFallbackAllowed } from '@/shared/lib/cluster-context';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { checkScannerRateLimit } from '@/shared/lib/rate-limit';
import { sanitizeClientError } from '@/shared/lib/errors';
import { sendPushToClusterAmenityManagers, sendPushToUser } from '@/shared/lib/web-push';
import { normalizeScannedQrPayload } from '@/modules/access-control/qr-utils';
import {
  amenityRulesConfigSchema,
  bookingPoliciesSchema,
  defaultBookingPolicies,
  type AmenityRulesConfig,
  type BookingPolicies,
} from '@/shared/types/core';
import { validateBookingEligibility } from './rules';
import {
  checkAmenityBookingEligibility,
  type AmenityEligibilityResult,
} from './amenity-eligibility';

const timeSchema = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);
const bookingInputSchema = z.object({
  unitId: z.string().uuid(),
  amenityId: z.string().uuid(),
  bookingDate: z.string().date(),
  startTime: timeSchema,
  endTime: timeSchema,
  notes: z.string().trim().max(1000).optional(),
  isOfficialEvent: z.boolean().optional(),
});

export type AmenityActionResult =
  | { ok: true; success?: boolean; message: string; bookingId?: string }
  | { ok: false; success?: boolean; message: string; error?: string };


const fallbackAmenities = [
  { id: '10000000-0000-4000-8000-000000000031', clusterId: '10000000-0000-4000-8000-000000000003', name: 'Casa Club', category: 'CLUBHOUSE' as const, description: 'Espacio comunitario para reuniones y eventos.', capacity: '50', requiresApproval: true, isActive: true, rulesConfig: { booking_mode: 'day' as const, window_mode: 'SPECIFIC_DAY_PRIOR_MONTH' as const, open_day_of_prior_month: 20, available_days: [6, 7], max_active_bookings: 1, is_full_day: true, open_time: '10:00', close_time: '22:00' }, bookingPolicies: defaultBookingPolicies },
  { id: '10000000-0000-4000-8000-000000000032', clusterId: '10000000-0000-4000-8000-000000000003', name: 'Asadores', category: 'GRILL' as const, description: 'Área de asadores disponible para convivencias.', capacity: '20', requiresApproval: true, isActive: true, rulesConfig: { booking_mode: 'slot' as const, window_mode: 'ROLLING_DAYS' as const, rolling_days_advance: 15, available_days: [5, 6, 7], max_active_bookings: 1, is_full_day: false, open_time: '09:00', close_time: '18:00' }, bookingPolicies: defaultBookingPolicies },
  { id: '10000000-0000-4000-8000-000000000033', clusterId: '10000000-0000-4000-8000-000000000003', name: 'Alberca', category: 'POOL' as const, description: 'Alberca común con acceso sujeto a solvencia.', capacity: '40', requiresApproval: false, isActive: true, rulesConfig: { booking_mode: 'slot' as const, window_mode: 'OPEN_ALWAYS' as const, available_days: [1, 2, 3, 4, 5, 6, 7], max_active_bookings: 1, is_full_day: false, open_time: '08:00', close_time: '20:00' }, bookingPolicies: defaultBookingPolicies }
];

export async function getAmenitiesForCluster(clusterId: string, allowDevFallback = false) {
  const context = await getCurrentClusterContext(allowDevFallback ? 'admin' : 'protected');
  if (context.clusterId !== clusterId) throw new Error('El clúster no pertenece a la sesión actual.');
  try {
    const rows = await db.select().from(amenities).where(and(eq(amenities.clusterId, clusterId), eq(amenities.isActive, true))).orderBy(amenities.name);
    if (rows.length > 0) return rows;
    return isInMemoryFallbackAllowed() ? fallbackAmenities : [];
  } catch (err) {
    if (!isInMemoryFallbackAllowed()) throw err;
    console.warn('Advertencia DB al consultar amenidades (usando fallback):', err);
    return fallbackAmenities;
  }
}

export async function getAmenityDetails(amenityId: string) {
  const context = await getCurrentClusterContext();
  try {
    const [amenity] = await db.select().from(amenities).where(and(eq(amenities.id, amenityId), eq(amenities.clusterId, context.clusterId), eq(amenities.isActive, true))).limit(1);
    if (amenity) return amenity;
    if (!isInMemoryFallbackAllowed()) {
      throw new Error('Amenidad no encontrada en el clúster.');
    }
  } catch (err) {
    if (!isInMemoryFallbackAllowed()) throw err;
    console.warn('Advertencia DB al consultar detalle de amenidad:', err);
  }
  const fallback = fallbackAmenities.find((item) => item.id === amenityId) ?? fallbackAmenities[0];
  return fallback;
}

function isoDatePart(value: number): string { return String(value).padStart(2, '0'); }

export async function getBookedDatesForAmenity(amenityId: string, month: number, year: number): Promise<string[]> {
  const context = await getCurrentClusterContext('resident');
  if (!Number.isInteger(month) || month < 1 || month > 12 || !Number.isInteger(year) || year < 2000 || year > 9999) return [];
  const startDate = `${year}-${isoDatePart(month)}-01`;
  const endDate = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  const rows = await db.select({ bookingDate: amenityBookings.bookingDate }).from(amenityBookings).innerJoin(amenities, eq(amenityBookings.amenityId, amenities.id)).where(and(eq(amenityBookings.amenityId, amenityId), eq(amenities.clusterId, context.clusterId), gte(amenityBookings.bookingDate, startDate), lte(amenityBookings.bookingDate, endDate), inArray(amenityBookings.status, ['CONFIRMED', 'PENDING_APPROVAL'])));
  return [...new Set(rows.map((row) => row.bookingDate))];
}

export type AmenityBookingStatusItem = {
  bookingDate: string;
  status: 'CONFIRMED' | 'PENDING_APPROVAL' | 'PENDING';
  unitId: string;
};

export async function getBookingsWithStatusForAmenity(amenityId: string): Promise<AmenityBookingStatusItem[]> {
  const context = await getCurrentClusterContext('resident');
  try {
    const rows = await db
      .select({
        bookingDate: amenityBookings.bookingDate,
        status: amenityBookings.status,
        unitId: amenityBookings.unitId,
      })
      .from(amenityBookings)
      .innerJoin(amenities, eq(amenities.id, amenityBookings.amenityId))
      .where(
        and(
          eq(amenityBookings.amenityId, amenityId),
          eq(amenities.clusterId, context.clusterId),
          inArray(amenityBookings.status, ['CONFIRMED', 'PENDING_APPROVAL', 'PENDING'])
        )
      );

    if (rows.length > 0) {
      return rows.map((r) => ({
        bookingDate: r.bookingDate,
        status: r.status as 'CONFIRMED' | 'PENDING_APPROVAL' | 'PENDING',
        unitId: r.unitId,
      }));
    }
    if (!isInMemoryFallbackAllowed()) {
      return [];
    }
  } catch (err) {
    if (!isInMemoryFallbackAllowed()) throw err;
    console.warn('Advertencia DB al consultar reservaciones activas:', err);
  }

  // Fallback para demostración de estados Apartado y En Proceso si aún no hay registros
  return [
    {
      bookingDate: '2026-11-14',
      status: 'CONFIRMED',
      unitId: 'demo-unit-other-1',
    },
    {
      bookingDate: '2026-11-21',
      status: 'PENDING_APPROVAL',
      unitId: 'demo-unit-other-2',
    },
  ];
}

export async function requestBooking(input: {
  unitId?: string;
  amenityId: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  notes?: string;
  isOfficialEvent?: boolean;
}): Promise<AmenityActionResult> {
  try {
    const context = await getCurrentClusterContext('resident');
    if (!context.unitId) {
      return {
        ok: false,
        success: false,
        error: 'La sesión no tiene una vivienda asignada para reservar.',
        message: 'La sesión no tiene una vivienda asignada para reservar.',
      };
    }
    // Hardening RBAC: Forzar la vivienda de la sesión autenticada
    const safeInput = { ...input, unitId: context.unitId };
    const parsed = bookingInputSchema.safeParse(safeInput);
    if (!parsed.success) {
      const issueMsg = parsed.error.issues[0]?.message || 'Los datos de la reservación no son válidos.';
      return {
        ok: false,
        success: false,
        error: issueMsg,
        message: issueMsg,
      };
    }
    if (parsed.data.endTime <= parsed.data.startTime) {
      return {
        ok: false,
        success: false,
        error: 'La hora final debe ser posterior a la hora inicial.',
        message: 'La hora final debe ser posterior a la hora inicial.',
      };
    }

    const eligibility = await validateBookingEligibility({
      unitId: parsed.data.unitId,
      amenityId: parsed.data.amenityId,
      requestedDate: parsed.data.bookingDate,
      isOfficialEvent: parsed.data.isOfficialEvent,
      userId: context.userId,
    });

    const result = await db.transaction(async (tx) => {
      const [amenity] = await tx
        .select()
        .from(amenities)
        .where(
          and(
            eq(amenities.id, parsed.data.amenityId),
            eq(amenities.clusterId, context.clusterId),
            eq(amenities.isActive, true)
          )
        )
        .for('update')
        .limit(1);

      if (!amenity) {
        throw new Error('Amenidad no encontrada o inactiva.');
      }

      const status = amenity.requiresApproval ? ('PENDING_APPROVAL' as const) : ('CONFIRMED' as const);
      const startTime = eligibility.rules.is_full_day
        ? (eligibility.rules.open_time ?? '00:00:00')
        : parsed.data.startTime;
      const endTime = eligibility.rules.is_full_day
        ? (eligibility.rules.close_time ?? '23:59:59')
        : parsed.data.endTime;

      // a) Verificar si esta misma unidad ya tiene una reservación para esta fecha
      const [userDuplicate] = await tx
        .select({ id: amenityBookings.id })
        .from(amenityBookings)
        .where(
          and(
            eq(amenityBookings.amenityId, amenity.id),
            eq(amenityBookings.unitId, parsed.data.unitId),
            eq(amenityBookings.bookingDate, eligibility.requestedDate),
            inArray(amenityBookings.status, ['CONFIRMED', 'PENDING_APPROVAL', 'PENDING'])
          )
        )
        .limit(1);

      if (userDuplicate) {
        throw new Error(
          'Ya existe una reservación registrada para este horario o tu solicitud ya fue enviada previamente.'
        );
      }

      // b) Verificar si la fecha/horario ya está apartada por cualquier otro residente
      const [occupied] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(amenityBookings)
        .where(
          and(
            eq(amenityBookings.amenityId, amenity.id),
            eq(amenityBookings.bookingDate, eligibility.requestedDate),
            inArray(amenityBookings.status, ['CONFIRMED', 'PENDING_APPROVAL'])
          )
        );

      if (Number(occupied?.count ?? 0) > 0) {
        throw new Error(
          'Ya existe una reservación registrada para este horario o tu solicitud ya fue enviada previamente.'
        );
      }

      const [booking] = await tx
        .insert(amenityBookings)
        .values({
          amenityId: amenity.id,
          unitId: parsed.data.unitId,
          reservedBy: context.userId,
          bookingDate: eligibility.requestedDate,
          startTime,
          endTime,
          guestsCount: '1',
          notes: parsed.data.notes?.trim() || null,
          depositStatus: eligibility.policies.requirements.depositRequired ? 'PENDING' : 'NOT_REQUIRED',
          status,
        })
        .returning({ id: amenityBookings.id });

      return {
        id: booking.id,
        status,
        amenityName: amenity.name,
        bookingDate: eligibility.requestedDate,
        startTime,
        endTime,
      };
    });

    const successMsg =
      result.status === 'PENDING_APPROVAL'
        ? 'Solicitud enviada para aprobación.'
        : 'Reservación confirmada.';

    // Notificar exclusivamente a administradores locales y staff de casa club del clúster
    if (result.status === 'PENDING_APPROVAL') {
      void sendPushToClusterAmenityManagers(context.clusterId, {
        title: '📅 Nueva Solicitud de Amenidad',
        message: `Solicitud recibida para ${result.amenityName} en fecha ${result.bookingDate} (${result.startTime} - ${result.endTime}).`,
        actionUrl: '/admin/amenidades',
        category: 'AMENIDADES',
        tag: `booking-new-${result.id}-${Date.now()}`,
      });
    }

    return {
      ok: true,
      success: true,
      message: successMsg,
      bookingId: result.id,
    };
  } catch (error: any) {
    if (isRedirectError(error)) {
      throw error;
    }
    console.warn('Captura defensiva en requestBooking:', error?.message || error);
    const isConflict =
      error?.message?.includes('apartada') ||
      error?.message?.includes('previamente') ||
      error?.message?.includes('duplicate key') ||
      error?.code === '23505';

    const errorMsg = isConflict
      ? 'Ya existe una reservación registrada para este horario o tu solicitud ya fue enviada previamente.'
      : error instanceof Error
      ? error.message
      : 'No fue posible solicitar la reservación.';

    return {
      ok: false,
      success: false,
      error: errorMsg,
      message: errorMsg,
    };
  }
}

export async function createReservation(
  formData: FormData
): Promise<{ success: boolean; message?: string; error?: string; bookingId?: string }> {
  try {
    const context = await getCurrentClusterContext('resident');
    if (!context.unitId) {
      return { success: false, error: 'Tu usuario no tiene una vivienda asignada para reservar.' };
    }
    const unitId = context.unitId;
    const amenityId = String(formData.get('amenityId') ?? '');
    const bookingDate = String(formData.get('bookingDate') ?? '');
    const startTime = String(formData.get('startTime') ?? '');
    const endTime = String(formData.get('endTime') ?? '');
    const notes = String(formData.get('notes') ?? '');
    const isOfficialEvent =
      formData.get('isOfficialEvent') === 'true' || formData.get('isOfficialEvent') === 'on';

    const result = await requestBooking({
      unitId,
      amenityId,
      bookingDate,
      startTime,
      endTime,
      notes,
      isOfficialEvent,
    });

    if (!result.ok) {
      return { success: false, error: result.error || result.message };
    }

    revalidatePath('/residente/amenidades');
    revalidatePath(`/residente/amenidades/${amenityId}`);

    return {
      success: true,
      message: result.message || 'Solicitud enviada correctamente.',
      bookingId: result.bookingId,
    };
  } catch (error: any) {
    if (isRedirectError(error)) throw error;
    console.error('Error no controlado en createReservation:', error);
    return {
      success: false,
      error:
        error?.message ||
        'Ya existe una reservación registrada para este horario o tu solicitud ya fue enviada previamente.',
    };
  }
}


export async function getAmenityPolicies(amenityId: string): Promise<BookingPolicies> {
  const context = await getCurrentClusterContext();
  try {
    const [amenity] = await db
      .select({ bookingPolicies: amenities.bookingPolicies })
      .from(amenities)
      .where(and(eq(amenities.id, amenityId), eq(amenities.clusterId, context.clusterId)))
      .limit(1);

    if (amenity?.bookingPolicies) {
      const parsed = bookingPoliciesSchema.safeParse(amenity.bookingPolicies);
      if (parsed.success) return parsed.data;
    }
  } catch (err) {
    console.warn('Error al consultar políticas de amenidad:', err);
  }
  return defaultBookingPolicies;
}

export async function updateAmenityPoliciesAction(
  amenityId: string,
  policies: BookingPolicies
): Promise<AmenityActionResult> {
  try {
    const context = await requireFinanceAdminContext();
    const parsed = bookingPoliciesSchema.safeParse(policies);
    if (!parsed.success) {
      return {
        ok: false,
        message: parsed.error.issues[0]?.message ?? 'Configuración de políticas inválida.',
      };
    }

    const [updated] = await db
      .update(amenities)
      .set({ bookingPolicies: parsed.data })
      .where(and(eq(amenities.id, amenityId), eq(amenities.clusterId, context.clusterId)))
      .returning({ id: amenities.id });

    if (!updated) return { ok: false, message: 'Amenidad no encontrada.' };

    revalidatePath('/admin/amenidades');
    revalidatePath('/residente/amenidades');
    revalidatePath(`/residente/amenidades/${amenityId}`);

    return { ok: true, message: 'Políticas de reserva actualizadas correctamente.' };
  } catch (error) {
    return { ok: false, message: sanitizeClientError(error, 'No fue posible actualizar las políticas.') };
  }
}

export async function updateAmenityRules(
  amenityId: string,
  rulesConfig: AmenityRulesConfig,
  capacity?: number,
  requiresApproval?: boolean,
  bookingPolicies?: BookingPolicies
): Promise<AmenityActionResult> {
  try {
    const context = await requireFinanceAdminContext();
    const parsed = amenityRulesConfigSchema.safeParse(rulesConfig);
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Configuración de reglas inválida.' };
    if (capacity !== undefined && (!Number.isInteger(capacity) || capacity < 1)) return { ok: false, message: 'El aforo debe ser un entero positivo.' };

    let validatedPolicies: BookingPolicies | undefined = undefined;
    if (bookingPolicies) {
      const parsedPolicies = bookingPoliciesSchema.safeParse(bookingPolicies);
      if (!parsedPolicies.success) {
        return { ok: false, message: parsedPolicies.error.issues[0]?.message ?? 'Configuración de políticas inválida.' };
      }
      validatedPolicies = parsedPolicies.data;
    }

    const updatePayload: Record<string, any> = {
      rulesConfig: parsed.data,
      capacity: capacity === undefined ? undefined : String(capacity),
      requiresApproval,
    };
    if (validatedPolicies) {
      updatePayload.bookingPolicies = validatedPolicies;
    }

    const [updated] = await db
      .update(amenities)
      .set(updatePayload)
      .where(and(eq(amenities.id, amenityId), eq(amenities.clusterId, context.clusterId)))
      .returning({ id: amenities.id });

    if (!updated) return { ok: false, message: 'Amenidad no encontrada.' };

    revalidatePath('/admin/amenidades');
    revalidatePath('/residente/amenidades');
    revalidatePath(`/residente/amenidades/${amenityId}`);

    return { ok: true, message: 'Reglas y políticas de amenidad actualizadas.' };
  } catch (error) { return { ok: false, message: sanitizeClientError(error, 'No fue posible actualizar las reglas.') }; }
}

export type BookingWithDetails = {
  id: string;
  amenityId: string;
  amenityName: string;
  amenityCategory: 'CLUBHOUSE' | 'GRILL' | 'POOL' | 'OTHER';
  unitId: string;
  unitNumber: string;
  reservedBy: string;
  residentName: string;
  residentPhone?: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  status: 'PENDING_APPROVAL' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED';
  notes?: string | null;
};

let inMemoryBookings: BookingWithDetails[] = [
  {
    id: 'bk-101-club-oct20',
    amenityId: '10000000-0000-4000-8000-000000000031',
    amenityName: 'Casa Club',
    amenityCategory: 'CLUBHOUSE',
    unitId: '10000000-0000-4000-8000-000000000011',
    unitNumber: 'Casa 01',
    reservedBy: 'Juan Carlos Pérez',
    residentName: 'Juan Carlos Pérez Morales',
    residentPhone: '55 1234 5678',
    bookingDate: '2026-10-20',
    startTime: '10:00',
    endTime: '18:00',
    status: 'CONFIRMED',
    notes: 'Cumpleaños infantil familiar',
  },
  {
    id: 'bk-102-grill-oct24',
    amenityId: '10000000-0000-4000-8000-000000000032',
    amenityName: 'Asadores',
    amenityCategory: 'GRILL',
    unitId: '10000000-0000-4000-8000-000000000012',
    unitNumber: 'Casa 02',
    reservedBy: 'María Elena González',
    residentName: 'María Elena González Trejo',
    residentPhone: '55 8765 4321',
    bookingDate: '2026-10-24',
    startTime: '12:00',
    endTime: '17:00',
    status: 'PENDING_APPROVAL',
    notes: 'Comida de fin de semana con amigos',
  },
  {
    id: 'bk-101-club-oct31',
    amenityId: '10000000-0000-4000-8000-000000000031',
    amenityName: 'Casa Club',
    amenityCategory: 'CLUBHOUSE',
    unitId: '10000000-0000-4000-8000-000000000011',
    unitNumber: 'Casa 01',
    reservedBy: 'Juan Carlos Pérez',
    residentName: 'Juan Carlos Pérez Morales',
    residentPhone: '55 1234 5678',
    bookingDate: '2026-10-31',
    startTime: '09:00',
    endTime: '18:00',
    status: 'PENDING_APPROVAL',
    notes: 'Convivio de Halloween',
  },
  {
    id: 'bk-103-grill-nov07',
    amenityId: '10000000-0000-4000-8000-000000000032',
    amenityName: 'Asadores',
    amenityCategory: 'GRILL',
    unitId: '10000000-0000-4000-8000-000000000013',
    unitNumber: 'Casa 03',
    reservedBy: 'Carlos Alberto Ramírez',
    residentName: 'Carlos Alberto Ramírez Soto',
    residentPhone: '55 4321 8765',
    bookingDate: '2026-11-07',
    startTime: '13:00',
    endTime: '18:00',
    status: 'CONFIRMED',
    notes: 'Reunión familiar',
  },
  {
    id: 'bk-104-club-nov14',
    amenityId: '10000000-0000-4000-8000-000000000031',
    amenityName: 'Casa Club',
    amenityCategory: 'CLUBHOUSE',
    unitId: '10000000-0000-4000-8000-000000000014',
    unitNumber: 'Casa 04',
    reservedBy: 'Ana Sofía Martínez',
    residentName: 'Ana Sofía Martínez Ruiz',
    residentPhone: '55 9876 5432',
    bookingDate: '2026-11-14',
    startTime: '10:00',
    endTime: '18:00',
    status: 'CONFIRMED',
    notes: 'Bautizo familiar',
  },
  {
    id: 'bk-105-pool-nov21',
    amenityId: '10000000-0000-4000-8000-000000000033',
    amenityName: 'Alberca',
    amenityCategory: 'POOL',
    unitId: '10000000-0000-4000-8000-000000000015',
    unitNumber: 'Casa 05',
    reservedBy: 'Roberto Díaz',
    residentName: 'Roberto Díaz Lozano',
    residentPhone: '55 6543 2109',
    bookingDate: '2026-11-21',
    startTime: '11:00',
    endTime: '15:00',
    status: 'CONFIRMED',
    notes: 'Tardeada en alberca',
  },
];

export async function getAllClusterBookings(clusterId: string, allowDevFallback = true): Promise<BookingWithDetails[]> {
  try {
    const context = await requireFinanceAdminContext(allowDevFallback);
    const rows = await db
      .select({
        booking: amenityBookings,
        amenity: amenities,
        unit: units,
        resident: users,
      })
      .from(amenityBookings)
      .innerJoin(amenities, eq(amenityBookings.amenityId, amenities.id))
      .innerJoin(units, eq(amenityBookings.unitId, units.id))
      .innerJoin(users, eq(amenityBookings.reservedBy, users.id))
      .where(eq(amenities.clusterId, context.clusterId))
      .orderBy(desc(amenityBookings.bookingDate));

    if (rows.length > 0 || !isInMemoryFallbackAllowed()) {
      return rows.map(({ booking, amenity, unit, resident }) => ({
        id: booking.id,
        amenityId: amenity.id,
        amenityName: amenity.name,
        amenityCategory: (amenity.category as BookingWithDetails['amenityCategory']) ?? 'OTHER',
        unitId: unit.id,
        unitNumber: unit.unitNumber,
        reservedBy: `${resident.firstName} ${resident.lastName}`,
        residentName: `${resident.firstName} ${resident.lastName}`,
        residentPhone: resident.phone ?? undefined,
        bookingDate: booking.bookingDate,
        startTime: booking.startTime.slice(0, 5),
        endTime: booking.endTime.slice(0, 5),
        status: booking.status as BookingWithDetails['status'],
        notes: booking.notes,
      }));
    }
  } catch (err) {
    if (!isInMemoryFallbackAllowed()) throw err;
    console.warn('Advertencia DB al consultar todas las reservaciones:', err);
  }

  return inMemoryBookings;
}

export async function getPendingBookings(allowDevFallback = false) {
  const context = await requireFinanceAdminContext(allowDevFallback);
  try {
    const rows = await db.select({ booking: amenityBookings, amenity: amenities, unit: units, resident: users }).from(amenityBookings).innerJoin(amenities, eq(amenityBookings.amenityId, amenities.id)).innerJoin(units, eq(amenityBookings.unitId, units.id)).innerJoin(users, eq(amenityBookings.reservedBy, users.id)).where(and(eq(amenities.clusterId, context.clusterId), eq(amenityBookings.status, 'PENDING_APPROVAL'))).orderBy(desc(amenityBookings.bookingDate));
    if (rows.length > 0 || !isInMemoryFallbackAllowed()) return rows;
  } catch (err) {
    if (!isInMemoryFallbackAllowed()) throw err;
    console.warn('Advertencia DB al consultar reservaciones pendientes:', err);
  }

  // Fallback con formato de tuplas para retrocompatibilidad
  return inMemoryBookings
    .filter((b) => b.status === 'PENDING_APPROVAL')
    .map((b) => ({
      booking: {
        id: b.id,
        amenityId: b.amenityId,
        unitId: b.unitId,
        reservedBy: b.unitId,
        bookingDate: b.bookingDate,
        startTime: b.startTime,
        endTime: b.endTime,
        guestsCount: '1',
        notes: b.notes ?? null,
        depositStatus: 'NOT_REQUIRED' as const,
        status: b.status,
      },
      amenity: {
        id: b.amenityId,
        clusterId: context.clusterId,
        name: b.amenityName,
        category: b.amenityCategory,
        description: '',
        capacity: '50',
        requiresApproval: true,
        isActive: true,
        rulesConfig: null,
      },
      unit: {
        id: b.unitId,
        clusterId: context.clusterId,
        unitNumber: b.unitNumber,
        solvencyStatus: 'SOLVENT' as const,
        currentBalance: '0.00',
      },
      resident: {
        id: b.unitId,
        email: 'residente@senderos18.com',
        firstName: b.residentName.split(' ')[0] || 'Residente',
        lastName: b.residentName.split(' ').slice(1).join(' ') || b.unitNumber,
        phone: b.residentPhone ?? null,
        isActive: true,
      },
    }));
}

export async function getConfirmedClusterBookings(clusterId: string, allowDevFallback = true): Promise<BookingWithDetails[]> {
  try {
    const context = await requireFinanceAdminContext(allowDevFallback);
    const rows = await db
      .select({
        booking: amenityBookings,
        amenity: amenities,
        unit: units,
        resident: users,
      })
      .from(amenityBookings)
      .innerJoin(amenities, eq(amenityBookings.amenityId, amenities.id))
      .innerJoin(units, eq(amenityBookings.unitId, units.id))
      .innerJoin(users, eq(amenityBookings.reservedBy, users.id))
      .where(
        and(
          eq(amenities.clusterId, context.clusterId),
          eq(amenityBookings.status, 'CONFIRMED')
        )
      )
      .orderBy(desc(amenityBookings.bookingDate));

    if (rows.length > 0 || !isInMemoryFallbackAllowed()) {
      return rows.map(({ booking, amenity, unit, resident }) => ({
        id: booking.id,
        amenityId: amenity.id,
        amenityName: amenity.name,
        amenityCategory: (amenity.category as BookingWithDetails['amenityCategory']) ?? 'OTHER',
        unitId: unit.id,
        unitNumber: unit.unitNumber,
        reservedBy: `${resident.firstName} ${resident.lastName}`.trim(),
        residentName: `${resident.firstName} ${resident.lastName}`.trim(),
        residentPhone: resident.phone ?? undefined,
        bookingDate: booking.bookingDate,
        startTime: booking.startTime.slice(0, 5),
        endTime: booking.endTime.slice(0, 5),
        status: booking.status as BookingWithDetails['status'],
        notes: booking.notes,
      }));
    }
  } catch (err) {
    if (!isInMemoryFallbackAllowed()) throw err;
    console.warn('Advertencia DB al consultar reservaciones confirmadas para calendario:', err);
  }

  return inMemoryBookings.filter((b) => b.status === 'CONFIRMED' || (b.status as string) === 'APPROVED');
}

export async function reviewBooking(bookingId: string, decision: 'APPROVE' | 'REJECT'): Promise<AmenityActionResult> {
  try {
    const context = await requireFinanceAdminContext();
    const newStatus = decision === 'APPROVE' ? 'CONFIRMED' : 'REJECTED';

    // Verificar pertenencia de la reservación al clúster de la sesión activa
    const [scopedBooking] = await db
      .select({
        id: amenityBookings.id,
        reservedBy: amenityBookings.reservedBy,
        bookingDate: amenityBookings.bookingDate,
        amenityName: amenities.name,
      })
      .from(amenityBookings)
      .innerJoin(amenities, eq(amenities.id, amenityBookings.amenityId))
      .where(
        and(
          eq(amenityBookings.id, bookingId),
          context.role === 'SUPERUSER' ? sql`true` : eq(amenities.clusterId, context.clusterId)
        )
      )
      .limit(1);

    if (!scopedBooking) {
      return {
        ok: false,
        message: 'Reservación no encontrada o no pertenece al clúster de tu sesión.',
      };
    }

    await db
      .update(amenityBookings)
      .set({ status: newStatus })
      .where(eq(amenityBookings.id, scopedBooking.id));

    // Actualizar en memoria si aplica
    if (isInMemoryFallbackAllowed()) {
      inMemoryBookings = inMemoryBookings.map((b) => (b.id === bookingId ? { ...b, status: newStatus } : b));
    }

    // Notificar al residente sobre la resolución de su solicitud
    if (scopedBooking.reservedBy) {
      void sendPushToUser(scopedBooking.reservedBy, {
        title: decision === 'APPROVE' ? '🎉 Reservación Aprobada' : '❌ Reservación Rechazada',
        message: `Tu solicitud para ${scopedBooking.amenityName} el día ${scopedBooking.bookingDate} ha sido ${
          decision === 'APPROVE' ? 'aprobada' : 'rechazada'
        }.`,
        actionUrl: '/residente/amenidades/mis-reservas',
        category: 'AMENIDADES',
        tag: `booking-review-${bookingId}-${Date.now()}`,
      });
    }

    revalidatePath('/admin/amenidades');
    revalidatePath('/residente/amenidades');

    return { ok: true, message: decision === 'APPROVE' ? 'Reservación aprobada.' : 'Reservación rechazada.' };
  } catch (error) {
    return { ok: false, message: sanitizeClientError(error, 'No fue posible revisar la solicitud.') };
  }
}

export async function rejectBooking(bookingId: string): Promise<AmenityActionResult> {
  return reviewBooking(bookingId, 'REJECT');
}

export async function approveBooking(bookingId: string): Promise<AmenityActionResult> {
  return reviewBooking(bookingId, 'APPROVE');
}

export async function checkUnitAmenityEligibilityAction(
  unitId: string,
  amenityId: string,
  targetDate?: string
): Promise<AmenityEligibilityResult> {
  const context = await requireFinanceAdminContext(true);
  if (context.role !== 'SUPERUSER') {
    const [scoped] = await db
      .select({ id: units.id })
      .from(units)
      .innerJoin(amenities, eq(amenities.clusterId, units.clusterId))
      .where(
        and(
          eq(units.id, unitId),
          eq(amenities.id, amenityId),
          eq(units.clusterId, context.clusterId)
        )
      )
      .limit(1);
    if (!scoped) {
      throw new Error('La vivienda o la amenidad no pertenecen a tu clúster activo.');
    }
  }
  return checkAmenityBookingEligibility(unitId, amenityId, targetDate, {
    enforceWindowForAdmin: false,
  });
}

export async function createAdminBooking(formData: FormData): Promise<AmenityActionResult> {
  try {
    const context = await requireFinanceAdminContext(true);
    const amenityId = String(formData.get('amenityId') || '').trim();
    const unitId = String(formData.get('unitId') || '').trim();
    const bookingDate = String(formData.get('bookingDate') || '').trim();
    const startTime = String(formData.get('startTime') || '').trim();
    const endTime = String(formData.get('endTime') || '').trim();
    const notes = String(formData.get('notes') || '').trim();
    const rawImmediate = formData.get('isApprovedImmediate');
    const isApprovedImmediate = rawImmediate === 'true' || rawImmediate === 'on' || rawImmediate === '1';
    const rawForceOverride = formData.get('forceOverride');
    const forceOverride =
      rawForceOverride === 'true' || rawForceOverride === 'on' || rawForceOverride === '1';

    if (!amenityId || !unitId || !bookingDate || !startTime || !endTime) {
      return { ok: false, message: 'Todos los campos obligatorios deben ser completados.' };
    }

    if (endTime <= startTime) {
      return { ok: false, message: 'La hora de fin debe ser posterior a la hora de inicio.' };
    }

    if (context.role !== 'SUPERUSER') {
      const [scopedTarget] = await db
        .select({ unitId: units.id })
        .from(units)
        .innerJoin(amenities, eq(amenities.clusterId, units.clusterId))
        .where(
          and(
            eq(units.id, unitId),
            eq(amenities.id, amenityId),
            eq(units.clusterId, context.clusterId)
          )
        )
        .limit(1);
      if (!scopedTarget) {
        return { ok: false, message: 'La vivienda o la amenidad no pertenecen a tu clúster activo.' };
      }
    }

    // Validar elegibilidad equitativa de la vivienda (solvencia, enfriamiento 3m, límite anual 3, fin de semana)
    const eligibility = await checkAmenityBookingEligibility(unitId, amenityId, bookingDate, {
      enforceWindowForAdmin: false,
    });
    if (!eligibility.eligible && !forceOverride) {
      return {
        ok: false,
        message: eligibility.reasons.join(' '),
      };
    }

    const bookingStatusValue: 'CONFIRMED' | 'PENDING_APPROVAL' = isApprovedImmediate ? 'CONFIRMED' : 'PENDING_APPROVAL';

    // Resolver residente titular o datos de la vivienda
    let reservedByUserId = context.userId;
    let residentName = 'Residente';
    let unitNumber = 'Casa';

    try {
      const [u] = await db.select().from(units).where(eq(units.id, unitId)).limit(1);
      if (u) {
        unitNumber = u.unitNumber;
      }

      const [assignment] = await db
        .select({ user: users })
        .from(userAssignments)
        .innerJoin(users, eq(users.id, userAssignments.userId))
        .where(
          and(
            eq(userAssignments.unitId, unitId),
            inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
          )
        )
        .limit(1);

      if (assignment?.user) {
        reservedByUserId = assignment.user.id;
        residentName = `${assignment.user.firstName} ${assignment.user.lastName}`.trim();
      } else {
        residentName = `Titular ${unitNumber}`;
      }
    } catch (e) {
      console.warn('Advertencia al resolver usuario para reservación de admin:', e);
    }

    // Resolver datos de la amenidad
    let amenityName = 'Amenidad';
    let amenityCategory: BookingWithDetails['amenityCategory'] = 'OTHER';
    try {
      const [am] = await db.select().from(amenities).where(eq(amenities.id, amenityId)).limit(1);
      if (am) {
        amenityName = am.name;
        amenityCategory = (am.category as BookingWithDetails['amenityCategory']) ?? 'OTHER';
      }
    } catch (e) {
      console.warn('Advertencia al resolver amenidad:', e);
    }

    let createdId = `bk-${Date.now()}`;

    try {
      const [newBooking] = await db
        .insert(amenityBookings)
        .values({
          amenityId,
          unitId,
          reservedBy: reservedByUserId,
          bookingDate,
          startTime: startTime.length === 5 ? `${startTime}:00` : startTime,
          endTime: endTime.length === 5 ? `${endTime}:00` : endTime,
          guestsCount: '1',
          notes: notes || 'Reservación directa por administración',
          depositStatus: 'NOT_REQUIRED',
          status: bookingStatusValue,
        })
        .returning({ id: amenityBookings.id });

      if (newBooking?.id) {
        createdId = newBooking.id;
      }
    } catch (dbErr) {
      if (!isInMemoryFallbackAllowed()) throw dbErr;
      console.warn('Advertencia DB al insertar reservación directa de admin (guardando en memoria):', dbErr);
    }

    // Actualizar memoria solo si el fallback en memoria está habilitado
    if (isInMemoryFallbackAllowed()) {
      inMemoryBookings.unshift({
        id: createdId,
        amenityId,
        amenityName,
        amenityCategory,
        unitId,
        unitNumber,
        reservedBy: residentName,
        residentName,
        bookingDate,
        startTime: startTime.slice(0, 5),
        endTime: endTime.slice(0, 5),
        status: bookingStatusValue,
        notes: notes || null,
      });
    }

    revalidatePath('/admin/amenidades');
    revalidatePath('/residente/amenidades');

    return {
      ok: true,
      message: isApprovedImmediate
        ? 'Reservación confirmada exitosamente en el calendario.'
        : 'Reservación registrada en espera de confirmación.',
      bookingId: createdId,
    };
  } catch (error) {
    console.error('Error en createAdminBooking:', error);
    return {
      ok: false,
      message: sanitizeClientError(error, 'No fue posible registrar la reservación.'),
    };
  }
}

export type AmenityAccessValidationResult = {
  valid: boolean;
  unitId: string;
  unitNumber: string;
  residentName: string;
  isSolvent: boolean;
  currentBalance?: string;
  hasReservation: boolean;
  reservationDetails?: {
    id: string;
    amenityId: string;
    amenityName: string;
    start_time: string;
    end_time: string;
    guests?: number;
    checkedInAt?: string | null;
  };
  message: string;
};

export type AmenityCheckInItem = {
  id: string;
  unitNumber: string;
  residentName: string;
  amenityName: string;
  checkedInAt: string;
  notes?: string | null;
};

export async function validateAmenityAccess(
  rawInput: string
): Promise<AmenityAccessValidationResult> {
  const rateLimit = await checkScannerRateLimit('amenity-scan');
  if (!rateLimit.success) {
    return {
      valid: false,
      unitId: '',
      unitNumber: '',
      residentName: '',
      isSolvent: false,
      currentBalance: '0.00',
      hasReservation: false,
      message: rateLimit.message || 'Límite de solicitudes del escáner alcanzado. Por favor espera un momento.',
    };
  }

  const context = await getCurrentClusterContext('protected');
  if (
    !['LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER', 'CLUBHOUSE_STAFF', 'STAFF'].includes(
      context.role
    )
  ) {
    throw new Error('No tienes permisos para validar accesos a amenidades.');
  }

  const isStaff = !['SUPERUSER', 'TENANT_ADMIN', 'LOCAL_ADMIN'].includes(context.role);

  const normalizedInput = normalizeScannedQrPayload(rawInput);
  const input = normalizedInput || rawInput.trim();
  if (!input) {
    return {
      valid: false,
      unitId: '',
      unitNumber: '',
      residentName: '',
      isSolvent: false,
      currentBalance: '0.00',
      hasReservation: false,
      message: 'Ingresa un código QR o número de vivienda.',
    };
  }

  let targetUnitId: string | null = null;

  // 1. Intentar validar como token JWT (Carnet dinámico o Pase de Visita)
  try {
    let cleanToken = input;
    if (cleanToken.includes('t=')) {
      try {
        const parsed = new URL(cleanToken, 'https://dummy.com');
        cleanToken = parsed.searchParams.get('t') || cleanToken;
      } catch {}
    }
    const { payload } = await jwtVerify(cleanToken, getSessionSecretForAuth());
    if (payload.type === 'RESIDENT_ACCESS' && typeof payload.unitId === 'string') {
      targetUnitId = payload.unitId;
    } else if (payload.type === 'VISITOR_PASS' && typeof payload.passId === 'string') {
      const [vp] = await db
        .select({ unitId: visitorPasses.unitId })
        .from(visitorPasses)
        .where(eq(visitorPasses.id, payload.passId))
        .limit(1);
      if (vp) targetUnitId = vp.unitId;
    }
  } catch {}

  // 1.1 Si no resolvió por JWT pero coincide con UUID de un visitor pass
  if (!targetUnitId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input)) {
    try {
      const [vp] = await db
        .select({ unitId: visitorPasses.unitId })
        .from(visitorPasses)
        .where(eq(visitorPasses.id, input))
        .limit(1);
      if (vp) targetUnitId = vp.unitId;
    } catch {}
  }

  // 2. Si no es JWT, intentar buscar como número de unidad / texto manual
  if (!targetUnitId) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(input);
    if (isUuid) {
      targetUnitId = input;
    } else {
      const digitsOnly = input.replace(/\D/g, '');
      const [foundUnit] = await db
        .select({ id: units.id })
        .from(units)
        .where(
          and(
            eq(units.clusterId, context.clusterId),
            or(
              ilike(units.unitNumber, `%${input}%`),
              digitsOnly ? ilike(units.unitNumber, `%${digitsOnly}%`) : sql`false`
            )
          )
        )
        .limit(1);
      if (foundUnit) {
        targetUnitId = foundUnit.id;
      }
    }
  }

  if (!targetUnitId) {
    return {
      valid: false,
      unitId: '',
      unitNumber: input,
      residentName: 'No identificada',
      isSolvent: false,
      currentBalance: '0.00',
      hasReservation: false,
      message: 'No se encontró ninguna vivienda con ese identificador en este clúster.',
    };
  }

  // 3. Consultar datos de la vivienda, titular y saldo pendiente
  const [unitData] = await db
    .select({
      unit: units,
      resident: users,
      balance: sql<string>`coalesce(sum(case when ${maintenanceInvoices.status} in ('PENDING', 'OVERDUE') then ${maintenanceInvoices.amount} else 0 end), 0)`,
    })
    .from(units)
    .leftJoin(
      userAssignments,
      and(
        eq(userAssignments.unitId, units.id),
        inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
      )
    )
    .leftJoin(users, eq(users.id, userAssignments.userId))
    .leftJoin(maintenanceInvoices, eq(maintenanceInvoices.unitId, units.id))
    .where(and(eq(units.id, targetUnitId), eq(units.clusterId, context.clusterId)))
    .groupBy(units.id, users.id)
    .limit(1);

  if (!unitData) {
    return {
      valid: false,
      unitId: targetUnitId,
      unitNumber: '',
      residentName: '',
      isSolvent: false,
      currentBalance: '0.00',
      hasReservation: false,
      message: 'La vivienda no pertenece al clúster asignado a tu sesión.',
    };
  }

  const currentBalance = Math.max(
    Number(unitData.balance),
    Number(unitData.unit.currentBalance)
  ).toFixed(2);
  const isSolvent = unitData.unit.solvencyStatus === 'SOLVENT' && Number(currentBalance) <= 0;
  const residentName = unitData.resident
    ? `${unitData.resident.firstName} ${unitData.resident.lastName}`.trim()
    : 'Titular no asignado';
  const unitNumber = unitData.unit.unitNumber;

  // 4. Consultar reservación confirmada para hoy en horario actual/día
  const todayStr = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Mexico_City',
  }).format(new Date());

  const bookings = await db
    .select({
      booking: amenityBookings,
      amenity: amenities,
    })
    .from(amenityBookings)
    .innerJoin(amenities, eq(amenities.id, amenityBookings.amenityId))
    .where(
      and(
        eq(amenityBookings.unitId, targetUnitId),
        eq(amenities.clusterId, context.clusterId),
        eq(amenityBookings.bookingDate, todayStr),
        inArray(amenityBookings.status, ['CONFIRMED', 'COMPLETED'])
      )
    )
    .orderBy(amenityBookings.startTime)
    .limit(1);

  let hasReservation = false;
  let reservationDetails: AmenityAccessValidationResult['reservationDetails'];

  if (bookings.length > 0) {
    const b = bookings[0];
    hasReservation = true;
    reservationDetails = {
      id: b.booking.id,
      amenityId: b.amenity.id,
      amenityName: b.amenity.name,
      start_time: b.booking.startTime.slice(0, 5),
      end_time: b.booking.endTime.slice(0, 5),
      guests: Number(b.booking.guestsCount || 0),
      checkedInAt: b.booking.checkedInAt ? b.booking.checkedInAt.toISOString() : null,
    };
  }

  // 5. Determinar validación global y mensaje
  let valid = false;
  let message = '';

  if (!isSolvent) {
    valid = false;
    message = isStaff
      ? 'Acceso denegado: vivienda con adeudo pendiente.'
      : `Vivienda con adeudo pendiente de $${Number(currentBalance).toFixed(2)} MXN.`;
  } else if (hasReservation && reservationDetails) {
    valid = true;
    message = `Acceso Autorizado · Reservación Confirmada para ${reservationDetails.amenityName} (${reservationDetails.start_time} - ${reservationDetails.end_time} hrs).`;
  } else {
    valid = false;
    message = `Sin reservación activa para Casa Club hoy (${todayStr}). Vivienda al corriente.`;
  }

  return {
    valid,
    unitId: targetUnitId,
    unitNumber,
    residentName,
    isSolvent,
    currentBalance: isStaff ? undefined : currentBalance,
    hasReservation,
    reservationDetails,
    message,
  };
}

export async function recordAmenityCheckIn(input: {
  unitId: string;
  bookingId?: string;
  amenityId?: string;
  notes?: string;
}): Promise<{ ok: boolean; message: string; checkInId?: string }> {
  try {
    const context = await getCurrentClusterContext('protected');
    if (
      !['LOCAL_ADMIN', 'TENANT_ADMIN', 'SUPERUSER', 'CLUBHOUSE_STAFF', 'STAFF'].includes(
        context.role
      )
    ) {
      return { ok: false, message: 'No tienes autorización para registrar check-in.' };
    }

    const [unitRow] = await db
      .select({
        unit: units,
        resident: users,
      })
      .from(units)
      .leftJoin(
        userAssignments,
        and(
          eq(userAssignments.unitId, units.id),
          inArray(userAssignments.role, ['RESIDENT_OWNER', 'RESIDENT_TENANT'])
        )
      )
      .leftJoin(users, eq(users.id, userAssignments.userId))
      .where(and(eq(units.id, input.unitId), eq(units.clusterId, context.clusterId)))
      .limit(1);

    if (!unitRow) {
      return { ok: false, message: 'Vivienda no encontrada en este clúster.' };
    }

    if (input.bookingId) {
      const [scopedBooking] = await db
        .select({ id: amenityBookings.id })
        .from(amenityBookings)
        .innerJoin(amenities, eq(amenities.id, amenityBookings.amenityId))
        .where(
          and(
            eq(amenityBookings.id, input.bookingId),
            eq(amenityBookings.unitId, unitRow.unit.id),
            eq(amenities.clusterId, context.clusterId)
          )
        )
        .limit(1);
      if (!scopedBooking) {
        return { ok: false, message: 'La reservación no pertenece a esta vivienda o clúster.' };
      }
    }

    if (input.amenityId) {
      const [scopedAmenity] = await db
        .select({ id: amenities.id })
        .from(amenities)
        .where(and(eq(amenities.id, input.amenityId), eq(amenities.clusterId, context.clusterId)))
        .limit(1);
      if (!scopedAmenity) {
        return { ok: false, message: 'La amenidad no pertenece a este clúster.' };
      }
    }

    const residentName = unitRow.resident
      ? `${unitRow.resident.firstName} ${unitRow.resident.lastName}`.trim()
      : 'Titular Residente';

    // Insertar en la bitácora de check-ins
    const [inserted] = await db
      .insert(amenityCheckIns)
      .values({
        clusterId: context.clusterId,
        unitId: unitRow.unit.id,
        bookingId: input.bookingId || null,
        amenityId: input.amenityId || null,
        unitNumber: unitRow.unit.unitNumber,
        residentName,
        checkedInBy: context.userId,
        checkedInAt: new Date(),
        notes: input.notes?.trim() || null,
      })
      .returning({ id: amenityCheckIns.id });

    // Si está ligado a una reservación, actualizar checkedInAt en amenityBookings
    if (input.bookingId) {
      await db
        .update(amenityBookings)
        .set({ checkedInAt: new Date() })
        .where(eq(amenityBookings.id, input.bookingId));
    }

    revalidatePath('/admin/amenidades/escaner');
    revalidatePath('/admin/amenidades');
    revalidatePath('/clubhouse/scanner');

    return {
      ok: true,
      message: 'Ingreso registrado exitosamente en la bitácora de Casa Club.',
      checkInId: inserted?.id,
    };
  } catch (err) {
    return {
      ok: false,
      message: sanitizeClientError(err, 'Error al registrar check-in.'),
    };
  }
}

export async function getTodayAmenityCheckIns(): Promise<AmenityCheckInItem[]> {
  try {
    const context = await getCurrentClusterContext('protected');
    const todayStr = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Mexico_City',
    }).format(new Date());

    const rows = await db
      .select({
        checkIn: amenityCheckIns,
        amenity: amenities,
      })
      .from(amenityCheckIns)
      .leftJoin(amenities, eq(amenities.id, amenityCheckIns.amenityId))
      .where(
        and(
          eq(amenityCheckIns.clusterId, context.clusterId),
          gte(amenityCheckIns.checkedInAt, new Date(`${todayStr}T00:00:00Z`))
        )
      )
      .orderBy(desc(amenityCheckIns.checkedInAt))
      .limit(30);

    return rows.map((r) => ({
      id: r.checkIn.id,
      unitNumber: r.checkIn.unitNumber,
      residentName: r.checkIn.residentName,
      amenityName: r.amenity?.name ?? 'Casa Club',
      checkedInAt: r.checkIn.checkedInAt.toISOString(),
      notes: r.checkIn.notes,
    }));
  } catch (err) {
    console.warn('Advertencia DB al consultar check-ins de amenidades:', err);
    return [];
  }
}


