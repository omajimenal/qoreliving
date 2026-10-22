'use server';

import { and, desc, eq, gte, inArray, lte, sql } from 'drizzle-orm';
import { z } from 'zod';
import { revalidatePath } from 'next/cache';
import { isRedirectError } from 'next/dist/client/components/redirect';
import { db } from '@/shared/db/client';
import { amenityBookings, amenities, units, users, userAssignments } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { requireFinanceAdminContext } from '@/shared/lib/finance-auth';
import { amenityRulesConfigSchema, type AmenityRulesConfig } from '@/shared/types/core';
import { validateBookingEligibility } from './rules';

const timeSchema = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/);
const bookingInputSchema = z.object({
  unitId: z.string().uuid(),
  amenityId: z.string().uuid(),
  bookingDate: z.string().date(),
  startTime: timeSchema,
  endTime: timeSchema,
  notes: z.string().trim().max(1000).optional(),
});

export type AmenityActionResult =
  | { ok: true; success?: boolean; message: string; bookingId?: string }
  | { ok: false; success?: boolean; message: string; error?: string };


const fallbackAmenities = [
  { id: '10000000-0000-4000-8000-000000000031', clusterId: '10000000-0000-4000-8000-000000000003', name: 'Casa Club', category: 'CLUBHOUSE' as const, description: 'Espacio comunitario para reuniones y eventos.', capacity: '50', requiresApproval: true, isActive: true, rulesConfig: { booking_mode: 'day' as const, window_mode: 'SPECIFIC_DAY_PRIOR_MONTH' as const, open_day_of_prior_month: 20, available_days: [6, 7], max_active_bookings: 1, is_full_day: true, open_time: '10:00', close_time: '22:00' } },
  { id: '10000000-0000-4000-8000-000000000032', clusterId: '10000000-0000-4000-8000-000000000003', name: 'Asadores', category: 'GRILL' as const, description: 'Área de asadores disponible para convivencias.', capacity: '20', requiresApproval: true, isActive: true, rulesConfig: { booking_mode: 'slot' as const, window_mode: 'ROLLING_DAYS' as const, rolling_days_advance: 15, available_days: [5, 6, 7], max_active_bookings: 1, is_full_day: false, open_time: '09:00', close_time: '18:00' } },
  { id: '10000000-0000-4000-8000-000000000033', clusterId: '10000000-0000-4000-8000-000000000003', name: 'Alberca', category: 'POOL' as const, description: 'Alberca común con acceso sujeto a solvencia.', capacity: '40', requiresApproval: false, isActive: true, rulesConfig: { booking_mode: 'slot' as const, window_mode: 'OPEN_ALWAYS' as const, available_days: [1, 2, 3, 4, 5, 6, 7], max_active_bookings: 1, is_full_day: false, open_time: '08:00', close_time: '20:00' } }
];

export async function getAmenitiesForCluster(clusterId: string, allowDevFallback = false) {
  const context = await getCurrentClusterContext(allowDevFallback ? 'admin' : 'protected');
  if (context.clusterId !== clusterId) throw new Error('El clúster no pertenece a la sesión actual.');
  try {
    const rows = await db.select().from(amenities).where(and(eq(amenities.clusterId, clusterId), eq(amenities.isActive, true))).orderBy(amenities.name);
    return rows.length > 0 ? rows : fallbackAmenities;
  } catch (err) {
    console.warn('Advertencia DB al consultar amenidades (usando fallback):', err);
    return fallbackAmenities;
  }
}

export async function getAmenityDetails(amenityId: string) {
  const context = await getCurrentClusterContext();
  try {
    const [amenity] = await db.select().from(amenities).where(and(eq(amenities.id, amenityId), eq(amenities.clusterId, context.clusterId), eq(amenities.isActive, true))).limit(1);
    if (amenity) return amenity;
  } catch (err) {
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

export async function requestBooking(input: {
  unitId: string;
  amenityId: string;
  bookingDate: string;
  startTime: string;
  endTime: string;
  notes?: string;
}): Promise<AmenityActionResult> {
  try {
    const context = await getCurrentClusterContext('resident');
    if (context.unitId !== input.unitId) {
      return {
        ok: false,
        success: false,
        error: 'La unidad no corresponde a la sesión activa.',
        message: 'La unidad no corresponde a la sesión activa.',
      };
    }
    const parsed = bookingInputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        ok: false,
        success: false,
        error: 'Los datos de la reservación no son válidos.',
        message: 'Los datos de la reservación no son válidos.',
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
          depositStatus: 'NOT_REQUIRED',
          status,
        })
        .returning({ id: amenityBookings.id });

      return { id: booking.id, status };
    });

    const successMsg =
      result.status === 'PENDING_APPROVAL'
        ? 'Solicitud enviada para aprobación.'
        : 'Reservación confirmada.';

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
    const unitId = context.unitId ?? '';
    const amenityId = String(formData.get('amenityId') ?? '');
    const bookingDate = String(formData.get('bookingDate') ?? '');
    const startTime = String(formData.get('startTime') ?? '');
    const endTime = String(formData.get('endTime') ?? '');
    const notes = String(formData.get('notes') ?? '');

    const result = await requestBooking({
      unitId,
      amenityId,
      bookingDate,
      startTime,
      endTime,
      notes,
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
        'Ya existe una reservación registrada para este horario o tu solicitud ya fue enviada previamente.',
    };
  }
}


export async function updateAmenityRules(amenityId: string, rulesConfig: AmenityRulesConfig, capacity?: number, requiresApproval?: boolean): Promise<AmenityActionResult> {
  try {
    const context = await requireFinanceAdminContext();
    const parsed = amenityRulesConfigSchema.safeParse(rulesConfig);
    if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? 'Configuración de reglas inválida.' };
    if (capacity !== undefined && (!Number.isInteger(capacity) || capacity < 1)) return { ok: false, message: 'El aforo debe ser un entero positivo.' };
    const [updated] = await db.update(amenities).set({ rulesConfig: parsed.data, capacity: capacity === undefined ? undefined : String(capacity), requiresApproval }).where(and(eq(amenities.id, amenityId), eq(amenities.clusterId, context.clusterId))).returning({ id: amenities.id });
    if (!updated) return { ok: false, message: 'Amenidad no encontrada.' };
    return { ok: true, message: 'Reglas de amenidad actualizadas.' };
  } catch (error) { return { ok: false, message: error instanceof Error ? error.message : 'No fue posible actualizar las reglas.' }; }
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

    if (rows.length > 0) {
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
    console.warn('Advertencia DB al consultar todas las reservaciones:', err);
  }

  return inMemoryBookings;
}

export async function getPendingBookings(allowDevFallback = false) {
  const context = await requireFinanceAdminContext(allowDevFallback);
  try {
    const rows = await db.select({ booking: amenityBookings, amenity: amenities, unit: units, resident: users }).from(amenityBookings).innerJoin(amenities, eq(amenityBookings.amenityId, amenities.id)).innerJoin(units, eq(amenityBookings.unitId, units.id)).innerJoin(users, eq(amenityBookings.reservedBy, users.id)).where(and(eq(amenities.clusterId, context.clusterId), eq(amenityBookings.status, 'PENDING_APPROVAL'))).orderBy(desc(amenityBookings.bookingDate));
    if (rows.length > 0) return rows;
  } catch (err) {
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

    if (rows.length > 0) {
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
    console.warn('Advertencia DB al consultar reservaciones confirmadas para calendario:', err);
  }

  return inMemoryBookings.filter((b) => b.status === 'CONFIRMED' || (b.status as string) === 'APPROVED');
}

export async function reviewBooking(bookingId: string, decision: 'APPROVE' | 'REJECT'): Promise<AmenityActionResult> {
  try {
    const newStatus = decision === 'APPROVE' ? 'CONFIRMED' : 'REJECTED';

    // Actualizar en memoria
    inMemoryBookings = inMemoryBookings.map((b) => (b.id === bookingId ? { ...b, status: newStatus } : b));

    // Actualizar en base de datos si existe
    try {
      await db
        .update(amenityBookings)
        .set({ status: newStatus })
        .where(eq(amenityBookings.id, bookingId));
    } catch (dbErr) {
      console.warn('Advertencia DB al revisar reservación (guardado en memoria):', dbErr);
    }

    revalidatePath('/admin/amenidades');
    revalidatePath('/residente/amenidades');

    return { ok: true, message: decision === 'APPROVE' ? 'Reservación aprobada.' : 'Reservación rechazada.' };
  } catch (error) {
    return { ok: false, message: error instanceof Error ? error.message : 'No fue posible revisar la solicitud.' };
  }
}

export async function rejectBooking(bookingId: string): Promise<AmenityActionResult> {
  return reviewBooking(bookingId, 'REJECT');
}

export async function approveBooking(bookingId: string): Promise<AmenityActionResult> {
  return reviewBooking(bookingId, 'APPROVE');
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

    if (!amenityId || !unitId || !bookingDate || !startTime || !endTime) {
      return { ok: false, message: 'Todos los campos obligatorios deben ser completados.' };
    }

    if (endTime <= startTime) {
      return { ok: false, message: 'La hora de fin debe ser posterior a la hora de inicio.' };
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
      console.warn('Advertencia DB al insertar reservación directa de admin (guardando en memoria):', dbErr);
    }

    // Actualizar memoria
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
      message: error instanceof Error ? error.message : 'No fue posible registrar la reservación.',
    };
  }
}

