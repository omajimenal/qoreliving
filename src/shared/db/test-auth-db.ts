import 'dotenv/config';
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

async function testAuthDb() {
  console.log('\n=============================================================');
  console.log('🔍 INICIANDO DIAGNÓSTICO DE BASE DE DATOS Y AUTENTICACIÓN');
  console.log('=============================================================\n');

  try {
    // a) Ping directo al servidor PostgreSQL
    console.log('--- 1. PING DIRECTO A POSTGRESQL ---');
    const pingResult = await pool.query(
      'SELECT NOW() as now, current_database(), current_user, version()'
    );
    const serverInfo = pingResult.rows[0];
    console.log('✓ Conexión exitosa con el servidor:');
    console.log(`  • Base de datos: ${serverInfo.current_database}`);
    console.log(`  • Usuario conectado: ${serverInfo.current_user}`);
    console.log(`  • Fecha/Hora servidor: ${serverInfo.now}`);
    console.log(`  • Versión del motor: ${serverInfo.version.split(' ')[0]} ${serverInfo.version.split(' ')[1]}\n`);

    // b) Consultar usuarios existentes en la tabla `users`
    console.log('--- 2. USUARIOS EXISTENTES EN TABLA users ---');
    const existingUsers = await db.select().from(users);
    console.log(`✓ Total de usuarios registrados: ${existingUsers.length}`);
    console.table(
      existingUsers.map((u) => ({
        ID: u.id,
        Email: u.email,
        Nombre: `${u.firstName} ${u.lastName}`,
        Teléfono: u.phone || 'N/A',
        Activo: u.isActive,
      }))
    );

    // Asegurar existencia de Tenant y Clúster de referencia para las asignaciones
    let [tenant] = await db
      .select()
      .from(tenants)
      .where(eq(tenants.tradeName, 'SADASI'))
      .limit(1);

    if (!tenant) {
      console.log('Creando Tenant de referencia SADASI...');
      const [newT] = await db
        .insert(tenants)
        .values({
          id: '10000000-0000-4000-8000-000000000001',
          tradeName: 'SADASI',
          legalName: 'SADASI S.A. de C.V.',
          taxId: 'SAD850101XYZ',
          isActive: true,
        })
        .returning();
      tenant = newT;
    }

    let [development] = await db
      .select()
      .from(developments)
      .where(eq(developments.name, 'Los Héroes Tecámac'))
      .limit(1);

    if (!development) {
      console.log('Creando Desarrollo de referencia Los Héroes Tecámac...');
      const [newD] = await db
        .insert(developments)
        .values({
          id: '10000000-0000-4000-8000-000000000002',
          tenantId: tenant.id,
          name: 'Los Héroes Tecámac',
          locationCity: 'Tecámac',
          locationState: 'Estado de México',
        })
        .returning();
      development = newD;
    }

    let [cluster] = await db
      .select()
      .from(clusters)
      .where(eq(clusters.name, 'Senderos Mz 18 Lt 1'))
      .limit(1);

    if (!cluster) {
      console.log('Creando Clúster Senderos Mz 18 Lt 1...');
      const [newC] = await db
        .insert(clusters)
        .values({
          id: '10000000-0000-4000-8000-000000000003',
          developmentId: development.id,
          name: 'Senderos Mz 18 Lt 1',
          maintenanceFee: '850.00',
        })
        .returning();
      cluster = newC;
    }

    // c) Verificar y conciliar cuenta LOCAL_ADMIN: admin.senderos@qoreliving.com
    console.log('\n--- 3. RECONCILIACIÓN: admin.senderos@qoreliving.com (LOCAL_ADMIN) ---');
    const localAdminEmail = 'admin.senderos@qoreliving.com';
    const localAdminPassword = 'AdminSenderos2026!';

    let [localUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, localAdminEmail))
      .limit(1);

    let needsPasswordUpdateLocal = true;
    if (localUser) {
      needsPasswordUpdateLocal = !(await bcrypt.compare(localAdminPassword, localUser.passwordHash));
    }

    if (!localUser) {
      console.log(`Usuario ${localAdminEmail} no existe. Creando con hash bcrypt...`);
      const passwordHash = await bcrypt.hash(localAdminPassword, 10);
      const [newU] = await db
        .insert(users)
        .values({
          email: localAdminEmail,
          passwordHash,
          firstName: 'Administración',
          lastName: 'Senderos Mz 18',
          isActive: true,
        })
        .returning();
      localUser = newU;
      console.log(`✓ Creado usuario ${localUser.email} (${localUser.id})`);
    } else if (needsPasswordUpdateLocal) {
      console.log(`Contraseña actual desactualizada para ${localAdminEmail}. Actualizando hash bcrypt...`);
      const passwordHash = await bcrypt.hash(localAdminPassword, 10);
      await db
        .update(users)
        .set({ passwordHash, isActive: true })
        .where(eq(users.id, localUser.id));
      console.log(`✓ Hash bcrypt actualizado correctamente para ${localUser.email}`);
    } else {
      console.log(`✓ Contraseña y hash verificados correctamente para ${localUser.email}`);
    }

    // Asegurar asignación en user_assignments para LOCAL_ADMIN
    const [localAssignment] = await db
      .select()
      .from(userAssignments)
      .where(
        and(
          eq(userAssignments.userId, localUser.id),
          eq(userAssignments.role, 'LOCAL_ADMIN')
        )
      )
      .limit(1);

    if (!localAssignment) {
      console.log(`Creando asignación LOCAL_ADMIN vinculada al cluster ${cluster.name}...`);
      await db.insert(userAssignments).values({
        userId: localUser.id,
        role: 'LOCAL_ADMIN',
        tenantId: tenant.id,
        clusterId: cluster.id,
      });
      console.log('✓ Asignación LOCAL_ADMIN creada con éxito');
    } else {
      await db
        .update(userAssignments)
        .set({ clusterId: cluster.id, tenantId: tenant.id })
        .where(eq(userAssignments.id, localAssignment.id));
      console.log(`✓ Asignación LOCAL_ADMIN existente verificada (Clúster: ${cluster.name})`);
    }

    // d) Verificar y conciliar cuenta SUPERUSER: admin@qoreliving.com
    console.log('\n--- 4. RECONCILIACIÓN: admin@qoreliving.com (SUPERUSER) ---');
    const superAdminEmail = 'admin@qoreliving.com';
    const superAdminPassword = 'QoreMaster2026!';

    let [superUser] = await db
      .select()
      .from(users)
      .where(eq(users.email, superAdminEmail))
      .limit(1);

    let needsPasswordUpdateSuper = true;
    if (superUser) {
      needsPasswordUpdateSuper = !(await bcrypt.compare(superAdminPassword, superUser.passwordHash));
    }

    if (!superUser) {
      console.log(`Usuario ${superAdminEmail} no existe. Creando con hash bcrypt...`);
      const passwordHash = await bcrypt.hash(superAdminPassword, 10);
      const [newU] = await db
        .insert(users)
        .values({
          email: superAdminEmail,
          passwordHash,
          firstName: 'Superadmin',
          lastName: 'QoreLiving',
          isActive: true,
        })
        .returning();
      superUser = newU;
      console.log(`✓ Creado usuario ${superUser.email} (${superUser.id})`);
    } else if (needsPasswordUpdateSuper) {
      console.log(`Contraseña actual desactualizada para ${superAdminEmail}. Actualizando hash bcrypt...`);
      const passwordHash = await bcrypt.hash(superAdminPassword, 10);
      await db
        .update(users)
        .set({ passwordHash, isActive: true })
        .where(eq(users.id, superUser.id));
      console.log(`✓ Hash bcrypt actualizado correctamente para ${superUser.email}`);
    } else {
      console.log(`✓ Contraseña y hash verificados correctamente para ${superUser.email}`);
    }

    // Asegurar asignación en user_assignments para SUPERUSER
    const [superAssignment] = await db
      .select()
      .from(userAssignments)
      .where(
        and(
          eq(userAssignments.userId, superUser.id),
          eq(userAssignments.role, 'SUPERUSER')
        )
      )
      .limit(1);

    if (!superAssignment) {
      console.log('Creando asignación SUPERUSER en user_assignments...');
      await db.insert(userAssignments).values({
        userId: superUser.id,
        role: 'SUPERUSER',
        tenantId: tenant.id,
        clusterId: cluster.id,
      });
      console.log('✓ Asignación SUPERUSER creada con éxito');
    } else {
      await db
        .update(userAssignments)
        .set({ clusterId: cluster.id, tenantId: tenant.id })
        .where(eq(userAssignments.id, superAssignment.id));
      console.log('✓ Asignación SUPERUSER existente verificada');
    }

    // e) Resumen final de autenticación para pruebas
    console.log('\n=============================================================');
    console.log('🎯 RESUMEN DE CREDENCIALES LISTAS PARA LOGIN EN VISTA /login');
    console.log('=============================================================');
    console.table([
      {
        Rol: 'LOCAL_ADMIN',
        Email: localAdminEmail,
        Contraseña: localAdminPassword,
        Clúster: cluster.name,
        'Bcrypt Válido': await bcrypt.compare(localAdminPassword, localUser.passwordHash),
      },
      {
        Rol: 'SUPERUSER',
        Email: superAdminEmail,
        Contraseña: superAdminPassword,
        Clúster: 'Plataforma Global',
        'Bcrypt Válido': await bcrypt.compare(superAdminPassword, superUser.passwordHash),
      },
    ]);
  } catch (error) {
    console.error('❌ Error durante el diagnóstico de la base de datos:', error);
    process.exitCode = 1;
  } finally {
    await pool.end();
    console.log('Pool de conexiones cerrado correctamente.\n');
  }
}

testAuthDb();
