/**
 * Script de Seed de Validación Multi-Tenant y Multi-Rol (Fase A)
 * Base de datos local desechable: postgresql://qoreadmin:qoresecret@127.0.0.1:5439/qoreliving_db
 */
import bcrypt from 'bcryptjs';
import { createHash } from 'node:crypto';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from '../../src/shared/db/schema';

const DB_URL =
  process.env.DATABASE_URL ||
  'postgresql://qoreadmin:qoresecret@127.0.0.1:5439/qoreliving_db';

export const IDS = {
  tenantA: '10000000-0000-4000-8000-000000000001',
  tenantB: '20000000-0000-4000-8000-000000000001',
  devA: '10000000-0000-4000-8000-000000000002',
  devB: '20000000-0000-4000-8000-000000000002',
  clusterA: '10000000-0000-4000-8000-000000000003',
  clusterB: '10000000-0000-4000-8000-000000000004',
  clusterC_TenantB: '20000000-0000-4000-8000-000000000003',
  unitA1: '10000000-0000-4000-8000-000000000011',
  unitA2_Delinquent: '10000000-0000-4000-8000-000000000012',
  unitA3_FirstLogin: '10000000-0000-4000-8000-000000000013',
  unitB1: '10000000-0000-4000-8000-000000000014',
  unitB2_Delinquent: '10000000-0000-4000-8000-000000000015',
  userSuper: '10000000-0000-4000-8000-000000000021',
  userTenantA: '10000000-0000-4000-8000-000000000022',
  userTenantB: '20000000-0000-4000-8000-000000000022',
  userAdminA: '10000000-0000-4000-8000-000000000023',
  userAdminB: '10000000-0000-4000-8000-000000000024',
  userGuardA: '10000000-0000-4000-8000-000000000025',
  userStaffA: '10000000-0000-4000-8000-000000000026',
  userResidentA1: '10000000-0000-4000-8000-000000000027',
  userResidentA2: '10000000-0000-4000-8000-000000000028',
  userResidentA3_New: '10000000-0000-4000-8000-000000000029',
  userResidentB1: '10000000-0000-4000-8000-000000000030',
  amenityClubA: '10000000-0000-4000-8000-000000000031',
  amenityGrillA: '10000000-0000-4000-8000-000000000032',
  amenityClubB: '10000000-0000-4000-8000-000000000033',
  invoiceA1_Pending: '10000000-0000-4000-8000-000000000051',
  invoiceA1_Paid: '10000000-0000-4000-8000-000000000052',
  invoiceA2_Overdue: '10000000-0000-4000-8000-000000000053',
  invoiceB1_Pending: '10000000-0000-4000-8000-000000000054',
  invoiceB2_Overdue: '10000000-0000-4000-8000-000000000055',
  receiptA1: '10000000-0000-4000-8000-000000000061',
  receiptB1: '10000000-0000-4000-8000-000000000062',
  bookingA1_Pending: '10000000-0000-4000-8000-000000000071',
  bookingB1_Pending: '10000000-0000-4000-8000-000000000072',
  parcelA1: '10000000-0000-4000-8000-000000000081',
  parcelB1: '10000000-0000-4000-8000-000000000082',
  ticketA1: '10000000-0000-4000-8000-000000000091',
  ticketB1: '10000000-0000-4000-8000-000000000092',
} as const;

async function main() {
  const pool = new Pool({ connectionString: DB_URL, ssl: false });
  const db = drizzle(pool, { schema });
  const passwordHash = await bcrypt.hash('QoreLiving2026!', 10);

  const defaultFlags: schema.FeatureFlags = {
    has_amenities: true,
    amenities_booking_system: true,
    has_security_booth: true,
    has_parcel_management: true,
    has_developer_warranty: true,
    enforce_solvency_for_qr: true,
    enable_voting_module: false,
  };

  await db.transaction(async (tx) => {
    // 1. Tenants
    await tx
      .insert(schema.tenants)
      .values([
        {
          id: IDS.tenantA,
          tradeName: 'SADASI',
          legalName: 'Administradora Condominal Alfa S.A. de C.V.',
          taxId: 'ACA200101AAA',
          isActive: true,
        },
        {
          id: IDS.tenantB,
          tradeName: 'Administradora Beta',
          legalName: 'Operadora Residencial Beta S.A. de C.V.',
          taxId: 'ORB210202BBB',
          isActive: true,
        },
      ])
      .onConflictDoNothing();

    // 2. Developments
    await tx
      .insert(schema.developments)
      .values([
        {
          id: IDS.devA,
          tenantId: IDS.tenantA,
          name: 'Los Héroes Tecámac',
          locationCity: 'Tecámac',
          locationState: 'Estado de México',
        },
        {
          id: IDS.devB,
          tenantId: IDS.tenantB,
          name: 'Cumbres del Valle',
          locationCity: 'Querétaro',
          locationState: 'Querétaro',
        },
      ])
      .onConflictDoNothing();

    // 3. Clusters (Cluster A y Cluster B en Tenant A; Cluster C en Tenant B)
    await tx
      .insert(schema.clusters)
      .values([
        {
          id: IDS.clusterA,
          developmentId: IDS.devA,
          name: 'Senderos Mz 18 Lt 1',
          featureFlags: defaultFlags,
          maintenanceFee: '850.00',
          dueDayOfMonth: 25, // Día 25 para que el día 20 de nov siga dentro de ventana solvente
          graceDays: 0,
        },
        {
          id: IDS.clusterB,
          developmentId: IDS.devA,
          name: 'Senderos Mz 18 Lt 2',
          featureFlags: defaultFlags,
          maintenanceFee: '950.00',
          dueDayOfMonth: 25,
          graceDays: 0,
        },
        {
          id: IDS.clusterC_TenantB,
          developmentId: IDS.devB,
          name: 'Privada Cumbres Norte',
          featureFlags: defaultFlags,
          maintenanceFee: '1200.00',
          dueDayOfMonth: 10,
          graceDays: 0,
        },
      ])
      .onConflictDoNothing();

    // 4. Units
    await tx
      .insert(schema.units)
      .values([
        {
          id: IDS.unitA1,
          clusterId: IDS.clusterA,
          unitNumber: 'Casa 01',
          solvencyStatus: 'SOLVENT',
          currentBalance: '850.00',
        },
        {
          id: IDS.unitA2_Delinquent,
          clusterId: IDS.clusterA,
          unitNumber: 'Casa 02',
          solvencyStatus: 'DELINQUENT',
          currentBalance: '1700.00',
        },
        {
          id: IDS.unitA3_FirstLogin,
          clusterId: IDS.clusterA,
          unitNumber: 'Casa 03',
          solvencyStatus: 'SOLVENT',
          currentBalance: '0.00',
        },
        {
          id: IDS.unitB1,
          clusterId: IDS.clusterB,
          unitNumber: 'Casa 01',
          solvencyStatus: 'SOLVENT',
          currentBalance: '950.00',
        },
        {
          id: IDS.unitB2_Delinquent,
          clusterId: IDS.clusterB,
          unitNumber: 'Casa 02',
          solvencyStatus: 'DELINQUENT',
          currentBalance: '950.00',
        },
      ])
      .onConflictDoNothing();

    // 5. Users
    const usersToInsert = [
      {
        id: IDS.userSuper,
        email: 'superadmin@qoreliving.com',
        firstName: 'Platform',
        lastName: 'Owner',
        phone: '+525500000001',
        mustChangePassword: false,
      },
      {
        id: IDS.userTenantA,
        email: 'admin@sadasi.com',
        firstName: 'Tenant Admin',
        lastName: 'Alfa',
        phone: '+525500000002',
        mustChangePassword: false,
      },
      {
        id: IDS.userTenantB,
        email: 'admin@beta.com',
        firstName: 'Tenant Admin',
        lastName: 'Beta',
        phone: '+525500000003',
        mustChangePassword: false,
      },
      {
        id: IDS.userAdminA,
        email: 'admin@senderos18.com',
        firstName: 'Admin Local',
        lastName: 'Cluster A',
        phone: '+525500000004',
        mustChangePassword: false,
      },
      {
        id: IDS.userAdminB,
        email: 'admin.b@senderos18.com',
        firstName: 'Admin Local',
        lastName: 'Cluster B',
        phone: '+525500000005',
        mustChangePassword: false,
      },
      {
        id: IDS.userGuardA,
        email: 'guardia@senderos18.com',
        firstName: 'Guardia',
        lastName: 'Caseta A',
        phone: '+525500000006',
        mustChangePassword: false,
      },
      {
        id: IDS.userStaffA,
        email: 'staff@senderos18.com',
        firstName: 'Staff',
        lastName: 'Casa Club A',
        phone: '+525500000007',
        mustChangePassword: false,
      },
      {
        id: IDS.userResidentA1,
        email: 'residente1@senderos18.com',
        firstName: 'Juan Carlos',
        lastName: 'Pérez (A1)',
        phone: '+525512345678',
        mustChangePassword: false,
      },
      {
        id: IDS.userResidentA2,
        email: 'residente2@senderos18.com',
        firstName: 'María Elena',
        lastName: 'González (A2 Morosa)',
        phone: '+525587654321',
        mustChangePassword: false,
      },
      {
        id: IDS.userResidentA3_New,
        email: 'nuevo.residente@senderos18.com',
        firstName: 'Nuevo',
        lastName: 'Residente (A3)',
        phone: '+525599998888',
        mustChangePassword: true,
      },
      {
        id: IDS.userResidentB1,
        email: 'residente.b1@senderos18.com',
        firstName: 'Pedro',
        lastName: 'Sánchez (Cluster B)',
        phone: '+525544443333',
        mustChangePassword: false,
      },
    ];

    for (const u of usersToInsert) {
      await tx
        .insert(schema.users)
        .values({
          ...u,
          passwordHash,
          isActive: true,
        })
        .onConflictDoNothing();
    }

    // 6. User Assignments & Cluster Memberships
    await tx
      .insert(schema.userAssignments)
      .values([
        {
          id: '10000000-0000-4000-8000-000000000041',
          userId: IDS.userSuper,
          role: 'SUPERUSER',
          tenantId: IDS.tenantA,
          clusterId: IDS.clusterA,
          unitId: null,
        },
        {
          id: '10000000-0000-4000-8000-000000000042',
          userId: IDS.userTenantA,
          role: 'TENANT_ADMIN',
          tenantId: IDS.tenantA,
          clusterId: IDS.clusterA,
          unitId: null,
        },
        {
          id: '20000000-0000-4000-8000-000000000042',
          userId: IDS.userTenantB,
          role: 'TENANT_ADMIN',
          tenantId: IDS.tenantB,
          clusterId: IDS.clusterC_TenantB,
          unitId: null,
        },
        {
          id: '10000000-0000-4000-8000-000000000043',
          userId: IDS.userAdminA,
          role: 'LOCAL_ADMIN',
          tenantId: IDS.tenantA,
          clusterId: IDS.clusterA,
          unitId: null,
        },
        {
          id: '10000000-0000-4000-8000-000000000044',
          userId: IDS.userAdminB,
          role: 'LOCAL_ADMIN',
          tenantId: IDS.tenantA,
          clusterId: IDS.clusterB,
          unitId: null,
        },
        {
          id: '10000000-0000-4000-8000-000000000045',
          userId: IDS.userGuardA,
          role: 'SECURITY_GUARD',
          tenantId: IDS.tenantA,
          clusterId: IDS.clusterA,
          unitId: null,
        },
        {
          id: '10000000-0000-4000-8000-000000000046',
          userId: IDS.userStaffA,
          role: 'CLUBHOUSE_STAFF',
          tenantId: IDS.tenantA,
          clusterId: IDS.clusterA,
          unitId: null,
        },
        {
          id: '10000000-0000-4000-8000-000000000047',
          userId: IDS.userResidentA1,
          role: 'RESIDENT_OWNER',
          tenantId: IDS.tenantA,
          clusterId: IDS.clusterA,
          unitId: IDS.unitA1,
        },
        {
          id: '10000000-0000-4000-8000-000000000048',
          userId: IDS.userResidentA2,
          role: 'RESIDENT_OWNER',
          tenantId: IDS.tenantA,
          clusterId: IDS.clusterA,
          unitId: IDS.unitA2_Delinquent,
        },
        {
          id: '10000000-0000-4000-8000-000000000049',
          userId: IDS.userResidentA3_New,
          role: 'RESIDENT_OWNER',
          tenantId: IDS.tenantA,
          clusterId: IDS.clusterA,
          unitId: IDS.unitA3_FirstLogin,
        },
        {
          id: '10000000-0000-4000-8000-000000000050',
          userId: IDS.userResidentB1,
          role: 'RESIDENT_OWNER',
          tenantId: IDS.tenantA,
          clusterId: IDS.clusterB,
          unitId: IDS.unitB1,
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.clusterMemberships)
      .values([
        {
          userId: IDS.userAdminA,
          clusterId: IDS.clusterA,
          role: 'LOCAL_ADMIN',
          committeeRole: 'NONE',
          canHostCommunityEvents: true,
        },
        {
          userId: IDS.userAdminB,
          clusterId: IDS.clusterB,
          role: 'LOCAL_ADMIN',
          committeeRole: 'NONE',
          canHostCommunityEvents: true,
        },
        {
          userId: IDS.userResidentA1,
          clusterId: IDS.clusterA,
          role: 'RESIDENT_OWNER',
          committeeRole: 'PRESIDENTE',
          canHostCommunityEvents: true,
        },
      ])
      .onConflictDoNothing();

    // 7. Invoices & Receipts (Cluster A y Cluster B)
    await tx
      .insert(schema.maintenanceInvoices)
      .values([
        {
          id: IDS.invoiceA1_Paid,
          unitId: IDS.unitA1,
          concept: 'Cuota de Mantenimiento - Octubre 2026',
          amount: '850.00',
          dueDate: '2026-10-25',
          status: 'PAID',
        },
        {
          id: IDS.invoiceA1_Pending,
          unitId: IDS.unitA1,
          concept: 'Cuota de Mantenimiento - Noviembre 2026',
          amount: '850.00',
          dueDate: '2026-11-25',
          status: 'PENDING',
        },
        {
          id: IDS.invoiceA2_Overdue,
          unitId: IDS.unitA2_Delinquent,
          concept: 'Cuota de Mantenimiento - Octubre 2026',
          amount: '1700.00',
          dueDate: '2026-10-10',
          status: 'OVERDUE',
        },
        {
          id: IDS.invoiceB1_Pending,
          unitId: IDS.unitB1,
          concept: 'Cuota de Mantenimiento - Noviembre 2026',
          amount: '950.00',
          dueDate: '2026-11-25',
          status: 'PAID',
        },
        {
          id: IDS.invoiceB2_Overdue,
          unitId: IDS.unitB2_Delinquent,
          concept: 'Cuota de Mantenimiento - Octubre 2026',
          amount: '950.00',
          dueDate: '2026-10-10',
          status: 'OVERDUE',
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.paymentReceipts)
      .values([
        {
          id: IDS.receiptA1,
          invoiceId: IDS.invoiceA1_Paid,
          issuedByAdmin: IDS.userAdminA,
          receiptFolio: 'REC-S18-2026-000001',
          amountPaid: '850.00',
          verificationHash: createHash('sha256').update('REC-S18-2026-000001').digest('hex'),
          clusterId: IDS.clusterA,
          unitId: IDS.unitA1,
          userId: IDS.userResidentA1,
          paymentMethod: 'TRANSFERENCIA',
          concept: 'Cuota de Mantenimiento - Octubre 2026',
          issuerSnapshot: {
            issuerName: 'Administración Senderos Mz 18 Lt 1',
            businessName: 'Administradora Condominal Alfa S.A. de C.V.',
            rfc: 'ACA200101AAA',
          },
          payerSnapshot: {
            fullName: 'Juan Carlos Pérez (A1)',
            unitNumber: 'Casa 01',
            unitId: IDS.unitA1,
            userId: IDS.userResidentA1,
          },
        },
        {
          id: IDS.receiptB1,
          invoiceId: IDS.invoiceB1_Pending,
          issuedByAdmin: IDS.userAdminB,
          receiptFolio: 'REC-BOS-2026-000001',
          amountPaid: '950.00',
          verificationHash: createHash('sha256').update('REC-BOS-2026-000001').digest('hex'),
          clusterId: IDS.clusterB,
          unitId: IDS.unitB1,
          userId: IDS.userResidentB1,
          paymentMethod: 'TRANSFERENCIA',
          concept: 'Cuota de Mantenimiento - Noviembre 2026',
          issuerSnapshot: {
            issuerName: 'Administración Senderos Mz 18 Lt 2',
            businessName: 'Administradora Condominal Alfa S.A. de C.V.',
            rfc: 'ACA200101AAA',
          },
          payerSnapshot: {
            fullName: 'Pedro Sánchez (Cluster B)',
            unitNumber: 'Casa 01',
            unitId: IDS.unitB1,
            userId: IDS.userResidentB1,
          },
        },
      ])
      .onConflictDoNothing();

    // 8. Amenities & Bookings (Cluster A y Cluster B)
    await tx
      .insert(schema.amenities)
      .values([
        {
          id: IDS.amenityClubA,
          clusterId: IDS.clusterA,
          name: 'Casa Club A',
          category: 'CLUBHOUSE',
          description: 'Casa Club de Privada A',
          capacity: '50',
          requiresApproval: true,
          isActive: true,
          rulesConfig: {
            booking_mode: 'day',
            window_mode: 'SPECIFIC_DAY_PRIOR_MONTH',
            open_day_of_prior_month: 20,
            available_days: [6, 7],
            max_active_bookings: 1,
            is_full_day: true,
            open_time: '10:00',
            close_time: '22:00',
          },
        },
        {
          id: IDS.amenityGrillA,
          clusterId: IDS.clusterA,
          name: 'Asadores A',
          category: 'GRILL',
          description: 'Área de asadores',
          capacity: '20',
          requiresApproval: false,
          isActive: true,
          rulesConfig: {
            booking_mode: 'slot',
            window_mode: 'OPEN_ALWAYS',
            available_days: [1, 2, 3, 4, 5, 6, 7],
            max_active_bookings: 1,
            is_full_day: false,
            open_time: '09:00',
            close_time: '18:00',
          },
        },
        {
          id: IDS.amenityClubB,
          clusterId: IDS.clusterB,
          name: 'Casa Club B',
          category: 'CLUBHOUSE',
          description: 'Casa Club de Privada B',
          capacity: '50',
          requiresApproval: true,
          isActive: true,
          rulesConfig: {
            booking_mode: 'day',
            window_mode: 'SPECIFIC_DAY_PRIOR_MONTH',
            open_day_of_prior_month: 20,
            available_days: [6, 7],
            max_active_bookings: 1,
            is_full_day: true,
            open_time: '10:00',
            close_time: '22:00',
          },
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.amenityBookings)
      .values([
        {
          id: IDS.bookingA1_Pending,
          amenityId: IDS.amenityClubA,
          unitId: IDS.unitA1,
          reservedBy: IDS.userResidentA1,
          bookingDate: '2026-12-05',
          startTime: '10:00:00',
          endTime: '22:00:00',
          guestsCount: '25',
          notes: 'Reserva Cluster A',
          depositStatus: 'NOT_REQUIRED',
          status: 'PENDING_APPROVAL',
        },
        {
          id: IDS.bookingB1_Pending,
          amenityId: IDS.amenityClubB,
          unitId: IDS.unitB1,
          reservedBy: IDS.userResidentB1,
          bookingDate: '2026-12-06',
          startTime: '10:00:00',
          endTime: '22:00:00',
          guestsCount: '30',
          notes: 'Reserva Cluster B (Objetivo de prueba cross-tenant H-03)',
          depositStatus: 'NOT_REQUIRED',
          status: 'PENDING_APPROVAL',
        },
      ])
      .onConflictDoNothing();

    // 9. Parcels & Support Tickets (Cluster A y Cluster B)
    await tx
      .insert(schema.parcels)
      .values([
        {
          id: IDS.parcelA1,
          unitId: IDS.unitA1,
          receivedByGuard: IDS.userGuardA,
          courierName: 'DHL Express',
          trackingCode: 'DHL-A1-001',
          pickupPin: '1234',
          status: 'IN_GUARD_BOOTH',
        },
        {
          id: IDS.parcelB1,
          unitId: IDS.unitB1,
          receivedByGuard: IDS.userGuardA,
          courierName: 'FedEx',
          trackingCode: 'FDX-B1-002',
          pickupPin: '5678',
          status: 'IN_GUARD_BOOTH',
        },
      ])
      .onConflictDoNothing();

    await tx
      .insert(schema.supportTickets)
      .values([
        {
          id: IDS.ticketA1,
          unitId: IDS.unitA1,
          createdBy: IDS.userResidentA1,
          category: 'COMMUNITY_MAINTENANCE',
          officialWarrantyFolio: 'MNT-MZ18LT1-2026-0001',
          title: '[Mantenimiento] Luminaria fundida en calle principal',
          description: 'La luminaria frente a la Casa 01 lleva dos noches apagada.',
          priority: 'MEDIUM',
          status: 'OPEN',
        },
        {
          id: IDS.ticketB1,
          unitId: IDS.unitB1,
          createdBy: IDS.userResidentB1,
          category: 'COMMUNITY_MAINTENANCE',
          officialWarrantyFolio: 'MNT-MZ18LT2-2026-0001',
          title: '[Mantenimiento] Fuga en jardín de Cluster B',
          description: 'Fuga de agua en área común del Cluster B.',
          priority: 'HIGH',
          status: 'OPEN',
        },
      ])
      .onConflictDoNothing();
  });

  await pool.end();
  console.log('✅ Seed de validación completado exitosamente.');
}

if (require.main === module) {
  main().catch((err) => {
    console.error('❌ Error en seed de validación:', err);
    process.exit(1);
  });
}
