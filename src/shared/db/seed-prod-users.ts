import bcrypt from 'bcryptjs';
import { and, eq } from 'drizzle-orm';
import { db, pool } from './client';
import {
  clusters,
  developments,
  tenants,
  userAssignments,
  users,
} from './schema';

export type MasterAccountConfig = {
  email: string;
  firstName: string;
  lastName: string;
  role: 'SUPERUSER' | 'TENANT_ADMIN' | 'LOCAL_ADMIN';
  tempPassword: string;
  notes: string;
};

export const MASTER_PROD_ACCOUNTS: MasterAccountConfig[] = [
  {
    email: 'admin@qoreliving.com',
    firstName: 'Superadmin',
    lastName: 'QoreLiving',
    role: 'SUPERUSER',
    tempPassword: 'QoreMaster2026!',
    notes: 'Cuenta maestra global de plataforma QoreLiving',
  },
  {
    email: 'contacto@sadasi.com',
    firstName: 'Dirección Operaciones',
    lastName: 'SADASI',
    role: 'TENANT_ADMIN',
    tempPassword: 'SadasiCorp2026!',
    notes: 'Administrador corporativo de desarrolladora SADASI',
  },
  {
    email: 'admin.senderos@qoreliving.com',
    firstName: 'Administración',
    lastName: 'Senderos Mz 18',
    role: 'LOCAL_ADMIN',
    tempPassword: 'AdminSenderos2026!',
    notes: 'Administrador de privada y finanzas Senderos Mz 18',
  },
  // Cuentas adicionales compatibles con seed previo para evitar desincronización
  {
    email: 'superadmin@qoreliving.com',
    firstName: 'Platform',
    lastName: 'Owner',
    role: 'SUPERUSER',
    tempPassword: 'QoreLiving2026!',
    notes: 'Alias alterno de plataforma',
  },
  {
    email: 'admin@sadasi.com',
    firstName: 'Tenant',
    lastName: 'Admin',
    role: 'TENANT_ADMIN',
    tempPassword: 'QoreLiving2026!',
    notes: 'Alias alterno de Sadasi',
  },
  {
    email: 'admin@senderos18.com',
    firstName: 'Admin',
    lastName: 'Local',
    role: 'LOCAL_ADMIN',
    tempPassword: 'QoreLiving2026!',
    notes: 'Alias alterno de Senderos',
  },
];

export async function seedProdUsers() {
  console.log('\n===========================================================');
  console.log('🚀 INICIANDO VERIFICACIÓN Y CREACIÓN DE USUARIOS MAESTROS');
  console.log('===========================================================\n');

  try {
    // 1. Garantizar Tenant SADASI
    let [tenant] = await db
      .select()
      .from(tenants)
      .where(eq(tenants.tradeName, 'SADASI'))
      .limit(1);

    if (!tenant) {
      console.log('Creando Tenant SADASI...');
      const [newTenant] = await db
        .insert(tenants)
        .values({
          id: '10000000-0000-4000-8000-000000000001',
          tradeName: 'SADASI',
          legalName: 'SADASI S.A. de C.V.',
          taxId: 'SAD850101XYZ',
          isActive: true,
        })
        .onConflictDoNothing()
        .returning();
      tenant = newTenant || (await db.select().from(tenants).where(eq(tenants.tradeName, 'SADASI')).limit(1))[0];
    }
    console.log(`✓ Tenant activo: ${tenant.tradeName} (${tenant.id})`);

    // 2. Garantizar Desarrollo Los Héroes Tecámac
    let [development] = await db
      .select()
      .from(developments)
      .where(and(eq(developments.tenantId, tenant.id), eq(developments.name, 'Los Héroes Tecámac')))
      .limit(1);

    if (!development) {
      console.log('Creando Desarrollo Los Héroes Tecámac...');
      const [newDev] = await db
        .insert(developments)
        .values({
          id: '10000000-0000-4000-8000-000000000002',
          tenantId: tenant.id,
          name: 'Los Héroes Tecámac',
          locationCity: 'Tecámac',
          locationState: 'Estado de México',
        })
        .onConflictDoNothing()
        .returning();
      development = newDev || (await db.select().from(developments).where(eq(developments.name, 'Los Héroes Tecámac')).limit(1))[0];
    }
    console.log(`✓ Desarrollo activo: ${development.name} (${development.id})`);

    // 3. Garantizar Clúster Senderos Mz 18 Lt 1
    let [cluster] = await db
      .select()
      .from(clusters)
      .where(and(eq(clusters.developmentId, development.id), eq(clusters.name, 'Senderos Mz 18 Lt 1')))
      .limit(1);

    if (!cluster) {
      console.log('Creando Clúster Senderos Mz 18 Lt 1...');
      const [newCluster] = await db
        .insert(clusters)
        .values({
          id: '10000000-0000-4000-8000-000000000003',
          developmentId: development.id,
          name: 'Senderos Mz 18 Lt 1',
          maintenanceFee: '850.00',
        })
        .onConflictDoNothing()
        .returning();
      cluster = newCluster || (await db.select().from(clusters).where(eq(clusters.name, 'Senderos Mz 18 Lt 1')).limit(1))[0];
    }
    console.log(`✓ Clúster activo: ${cluster.name} (${cluster.id})\n`);

    // 4. Crear o actualizar cada usuario y sus assignments
    const report: Array<{
      email: string;
      role: string;
      tempPassword: string;
      status: string;
      userId: string;
      assignmentId: string;
      notes: string;
    }> = [];

    for (const acc of MASTER_PROD_ACCOUNTS) {
      const emailLower = acc.email.toLowerCase();
      const passwordHash = await bcrypt.hash(acc.tempPassword, 10);

      let [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, emailLower))
        .limit(1);

      let userStatus = 'EXISTENTE (Actualizada)';

      if (!user) {
        const [newUser] = await db
          .insert(users)
          .values({
            email: emailLower,
            passwordHash,
            firstName: acc.firstName,
            lastName: acc.lastName,
            isActive: true,
          })
          .returning();
        user = newUser;
        userStatus = 'NUEVA (Creada)';
      } else {
        await db
          .update(users)
          .set({
            passwordHash,
            firstName: acc.firstName,
            lastName: acc.lastName,
            isActive: true,
          })
          .where(eq(users.id, user.id));
      }

      // Claves foráneas de asignación según rol
      const assignedTenantId = tenant.id;
      const assignedClusterId = acc.role === 'TENANT_ADMIN' ? null : cluster.id;

      let [assignment] = await db
        .select()
        .from(userAssignments)
        .where(and(eq(userAssignments.userId, user.id), eq(userAssignments.role, acc.role)))
        .limit(1);

      if (!assignment) {
        const [newAssignment] = await db
          .insert(userAssignments)
          .values({
            userId: user.id,
            role: acc.role,
            tenantId: assignedTenantId,
            clusterId: assignedClusterId,
          })
          .returning();
        assignment = newAssignment;
      } else {
        await db
          .update(userAssignments)
          .set({
            tenantId: assignedTenantId,
            clusterId: assignedClusterId,
          })
          .where(eq(userAssignments.id, assignment.id));
      }

      report.push({
        email: acc.email,
        role: acc.role,
        tempPassword: acc.tempPassword,
        status: userStatus,
        userId: user.id,
        assignmentId: assignment?.id || 'OK',
        notes: acc.notes,
      });
    }

    console.log('===========================================================');
    console.log('✓ RESULTADO DELcCORTE A PRODUCCIÓN - CUENTAS MAESTRAS');
    console.log('===========================================================');
    console.table(
      report.map((r) => ({
        Rol: r.role,
        Email: r.email,
        Contraseña: r.tempPassword,
        Estado: r.status,
        'User ID': r.userId,
      }))
    );

    return report;
  } catch (error) {
    console.error('Error durante la ejecución del seed de producción:', error);
    throw error;
  }
}

// Ejecutar si se invoca directamente desde CLI
if (require.main === module || process.argv[1]?.includes('seed-prod-users')) {
  seedProdUsers()
    .then(async () => {
      await pool.end();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Fallo crítico en seed-prod-users:', err);
      await pool.end();
      process.exit(1);
    });
}
