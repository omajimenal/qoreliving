import 'dotenv/config';
import { Pool } from 'pg';

async function runMigration() {
  const rawConnectionString =
    process.env.DATABASE_URL ||
    'postgresql://qoreadmin:qoresecret@localhost:5432/qoreliving_db';

  const isSslDisabled =
    process.env.PGSSLMODE === 'disable' ||
    rawConnectionString.includes('sslmode=disable') ||
    rawConnectionString.includes('localhost') ||
    rawConnectionString.includes('127.0.0.1') ||
    rawConnectionString.includes('@postgres:') ||
    rawConnectionString.includes('host.docker.internal');

  const connectionString = rawConnectionString.replace(/[\?&]sslmode=[^&]+/g, '');

  const pool = new Pool({
    connectionString,
    ssl: isSslDisabled
      ? false
      : {
          rejectUnauthorized: false,
        },
    max: 2,
    connectionTimeoutMillis: 10000,
  });

  const client = await pool.connect();

  try {
    console.log('🚀 Iniciando migración de esquema en la base de datos...');

    // 1. Alterar tabla amenities
    console.log('📦 Modificando tabla `amenities`...');
    await client.query(`
      ALTER TABLE amenities 
      ADD COLUMN IF NOT EXISTS booking_policies JSONB;
    `);
    console.log('  ✅ Columna `booking_policies` asegurada en `amenities`.');

    // 2. Alterar tabla cluster_memberships
    console.log('📦 Modificando tabla `cluster_memberships`...');
    await client.query(`
      ALTER TABLE cluster_memberships 
      ADD COLUMN IF NOT EXISTS committee_role VARCHAR(50) DEFAULT 'NONE';
    `);
    console.log('  ✅ Columna `committee_role` asegurada en `cluster_memberships`.');

    await client.query(`
      ALTER TABLE cluster_memberships 
      ADD COLUMN IF NOT EXISTS can_host_community_events BOOLEAN DEFAULT FALSE;
    `);
    console.log('  ✅ Columna `can_host_community_events` asegurada en `cluster_memberships`.');

    // 3. Alterar tabla users por compatibilidad si existe
    console.log('📦 Verificando/modificando tabla `users`...');
    await client.query(`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS committee_role VARCHAR(50) DEFAULT 'NONE';
    `);
    await client.query(`
      ALTER TABLE users 
      ADD COLUMN IF NOT EXISTS can_host_community_events BOOLEAN DEFAULT FALSE;
    `);
    console.log('  ✅ Columnas de comité aseguradas en `users`.');

    // 4. Validar existencia en information_schema
    console.log('\n🔍 Validando columnas en `information_schema.columns`...');
    const result = await client.query(`
      SELECT table_name, column_name, data_type, column_default, is_nullable
      FROM information_schema.columns
      WHERE table_name IN ('amenities', 'cluster_memberships', 'users')
        AND column_name IN ('booking_policies', 'committee_role', 'can_host_community_events')
      ORDER BY table_name, column_name;
    `);

    console.table(result.rows);

    const expectedChecks = [
      { table: 'amenities', column: 'booking_policies' },
      { table: 'cluster_memberships', column: 'committee_role' },
      { table: 'cluster_memberships', column: 'can_host_community_events' },
    ];

    const missing = expectedChecks.filter(
      (chk) =>
        !result.rows.some(
          (row) => row.table_name === chk.table && row.column_name === chk.column
        )
    );

    if (missing.length > 0) {
      throw new Error(`Faltan columnas requeridas: ${JSON.stringify(missing)}`);
    }

    console.log('✨ Migración ejecutada y validada exitosamente.');
  } finally {
    client.release();
    await pool.end();
  }
}

runMigration()
  .then(() => {
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Error fatal durante la migración:', err);
    process.exit(1);
  });
