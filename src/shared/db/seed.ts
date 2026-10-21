import bcrypt from 'bcryptjs';
import { db, pool } from './client';
import { amenities, clusters, developments, maintenanceInvoices, tenants, units, userAssignments, users } from './schema';

const tenantId = '10000000-0000-4000-8000-000000000001';
const developmentId = '10000000-0000-4000-8000-000000000002';
const clusterId = '10000000-0000-4000-8000-000000000003';
const cluster2Id = '10000000-0000-4000-8000-000000000004';
const cluster3Id = '10000000-0000-4000-8000-000000000005';
const unitIds = ['10000000-0000-4000-8000-000000000011', '10000000-0000-4000-8000-000000000012', '10000000-0000-4000-8000-000000000013', '10000000-0000-4000-8000-000000000014', '10000000-0000-4000-8000-000000000015'];
const userIds = ['10000000-0000-4000-8000-000000000021', '10000000-0000-4000-8000-000000000022', '10000000-0000-4000-8000-000000000023', '10000000-0000-4000-8000-000000000024', '10000000-0000-4000-8000-000000000025', '10000000-0000-4000-8000-000000000026', '10000000-0000-4000-8000-000000000027'];

async function seed() {
  const passwordHash = await bcrypt.hash('QoreLiving2026!', 12);
  await db.transaction(async (tx) => {
    await tx.insert(tenants).values({ id: tenantId, tradeName: 'SADASI', legalName: 'SADASI S.A. de C.V.', taxId: 'SAD850101XYZ' }).onConflictDoNothing();
    await tx.insert(developments).values({ id: developmentId, tenantId, name: 'Los Héroes Tecámac', locationCity: 'Tecámac', locationState: 'Estado de México' }).onConflictDoNothing();
    const featureFlags = { has_amenities: true, amenities_booking_system: true, has_security_booth: true, has_parcel_management: true, has_developer_warranty: true, enforce_solvency_for_qr: true, enable_voting_module: false };
    await tx.insert(clusters).values([{ id: clusterId, developmentId, name: 'Senderos Mz 18 Lt 1', featureFlags, maintenanceFee: '850.00' }, { id: cluster2Id, developmentId, name: 'Senderos Mz 18 Lt 2', featureFlags, maintenanceFee: '850.00' }, { id: cluster3Id, developmentId, name: 'Senderos Mz 23 Lt 1', featureFlags, maintenanceFee: '850.00' }]).onConflictDoNothing();
    await tx.insert(units).values(unitIds.map((id, index) => ({ id, clusterId, unitNumber: `Casa ${String(index + 1).padStart(2, '0')}`, solvencyStatus: index === 1 ? 'DELINQUENT' as const : 'SOLVENT' as const, currentBalance: index === 1 ? '1700.00' : '0.00' }))).onConflictDoNothing();
    await tx.insert(amenities).values([
      { id: '10000000-0000-4000-8000-000000000031', clusterId, name: 'Casa Club', category: 'CLUBHOUSE', description: 'Espacio comunitario para reuniones y eventos.', capacity: '50', requiresApproval: true, isActive: true, rulesConfig: { booking_mode: 'day' as const, window_mode: 'SPECIFIC_DAY_PRIOR_MONTH' as const, open_day_of_prior_month: 20, available_days: [6, 7], max_active_bookings: 1, is_full_day: true } },
      { id: '10000000-0000-4000-8000-000000000032', clusterId, name: 'Asadores', category: 'GRILL', description: 'Área de asadores disponible para convivencias.', capacity: '20', requiresApproval: true, isActive: true, rulesConfig: { window_mode: 'ROLLING_DAYS', rolling_days_advance: 15, available_days: [5, 6, 7], max_active_bookings: 1, is_full_day: false, open_time: '09:00', close_time: '18:00' } },
      { id: '10000000-0000-4000-8000-000000000033', clusterId, name: 'Alberca', category: 'POOL', description: 'Alberca común con acceso sujeto a solvencia.', capacity: '40', requiresApproval: false, isActive: true, rulesConfig: { window_mode: 'OPEN_ALWAYS', available_days: [1, 2, 3, 4, 5, 6, 7], max_active_bookings: 1, is_full_day: false, open_time: '08:00', close_time: '20:00' } }
    ]).onConflictDoNothing();
    const accountData = [
      ['admin@sadasi.com', 'Tenant Admin', 'SADASI', 'TENANT_ADMIN', null, null], ['admin@senderos18.com', 'Admin Local', 'Senderos', 'LOCAL_ADMIN', clusterId, null], ['residente1@senderos18.com', 'Residente', 'Casa 01', 'RESIDENT_OWNER', clusterId, unitIds[0]], ['residente2@senderos18.com', 'Residente', 'Casa 02', 'RESIDENT_OWNER', clusterId, unitIds[1]], ['guardia@senderos18.com', 'Guardia', 'Caseta', 'SECURITY_GUARD', clusterId, null], ['staff@senderos18.com', 'Staff', 'Casa Club', 'CLUBHOUSE_STAFF', clusterId, null], ['superadmin@qoreliving.com', 'Platform', 'Owner', 'SUPERUSER', clusterId, null]
    ] as const;
    for (let index = 0; index < accountData.length; index += 1) {
      const [email, firstName, lastName, role, assignedCluster, unitId] = accountData[index];
      await tx.insert(users).values({ id: userIds[index], email, passwordHash, firstName, lastName, phone: null, isActive: true }).onConflictDoNothing();
      await tx.insert(userAssignments).values({ id: `10000000-0000-4000-8000-0000000000${41 + index}`, userId: userIds[index], role, tenantId, clusterId: assignedCluster, unitId }).onConflictDoNothing();
    }
    await tx.insert(userAssignments).values([{ id: '10000000-0000-4000-8000-000000000048', userId: userIds[1], role: 'LOCAL_ADMIN', tenantId, clusterId: cluster2Id }, { id: '10000000-0000-4000-8000-000000000049', userId: userIds[1], role: 'LOCAL_ADMIN', tenantId, clusterId: cluster3Id }]).onConflictDoNothing();
    await tx.insert(maintenanceInvoices).values([{ id: '10000000-0000-4000-8000-000000000051', unitId: unitIds[1], concept: 'Cuota de mantenimiento septiembre 2026', amount: '850.00', dueDate: '2026-09-10', status: 'OVERDUE' }, { id: '10000000-0000-4000-8000-000000000052', unitId: unitIds[1], concept: 'Cuota de mantenimiento octubre 2026', amount: '850.00', dueDate: '2026-10-10', status: 'OVERDUE' }]).onConflictDoNothing();
  });
  await pool.end();
  console.log('QoreLiving seed completed. Demo password for all users: QoreLiving2026!');
}

seed().catch(async (error: unknown) => { console.error(error); await pool.end(); process.exitCode = 1; });
