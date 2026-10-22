import 'dotenv/config';
import { pool } from './client';

export async function runBillingMigration() {
  console.log('🔄 Ejecutando migración de perfiles de facturación y recibos...');

  await pool.query(`
    CREATE TABLE IF NOT EXISTS cluster_billing_profiles (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      cluster_id UUID NOT NULL REFERENCES clusters(id) ON DELETE CASCADE,
      issuer_name TEXT NOT NULL,
      manager_name TEXT,
      email TEXT,
      phone TEXT,
      address TEXT,
      receipt_prefix TEXT NOT NULL DEFAULT 'REC-S18-',
      created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      CONSTRAINT cluster_billing_cluster_unique UNIQUE (cluster_id)
    );
  `);
  console.log('✓ Tabla cluster_billing_profiles verificada/creada.');

  await pool.query(`
    ALTER TABLE payment_receipts ADD COLUMN IF NOT EXISTS cluster_id UUID REFERENCES clusters(id) ON DELETE CASCADE;
    ALTER TABLE payment_receipts ADD COLUMN IF NOT EXISTS unit_id UUID REFERENCES units(id) ON DELETE CASCADE;
    ALTER TABLE payment_receipts ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id);
    ALTER TABLE payment_receipts ADD COLUMN IF NOT EXISTS payment_method TEXT DEFAULT 'TRANSFERENCIA';
    ALTER TABLE payment_receipts ADD COLUMN IF NOT EXISTS concept TEXT;
    ALTER TABLE payment_receipts ADD COLUMN IF NOT EXISTS issuer_snapshot JSONB;
    ALTER TABLE payment_receipts ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now();
  `);
  console.log('✓ Columnas de payment_receipts verificadas/actualizadas.');

  // Sembrar o actualizar perfil predeterminado para Senderos Mz 18 Lt 1
  await pool.query(`
    INSERT INTO cluster_billing_profiles (
      cluster_id,
      issuer_name,
      manager_name,
      email,
      phone,
      address,
      receipt_prefix
    ) VALUES (
      '10000000-0000-4000-8000-000000000003',
      'Administración Senderos Mz 18 Lt 1',
      'Administración Local Senderos',
      'administracion@senderos18.com',
      '55 8765 4321',
      'Av. Bosque de los Encinos S/N, Los Héroes Tecámac, Estado de México',
      'REC-S18-'
    ) ON CONFLICT (cluster_id) DO UPDATE SET
      issuer_name = EXCLUDED.issuer_name,
      receipt_prefix = EXCLUDED.receipt_prefix;
  `);
  console.log('✓ Perfil de facturación sembrado para Senderos Mz 18 Lt 1.');
}

if (process.argv[1] && process.argv[1].endsWith('run-billing-migration.ts')) {
  runBillingMigration()
    .then(async () => {
      console.log(' Migración completada exitosamente.');
      await pool.end();
    })
    .catch(async (err) => {
      console.error('❌ Error en migración:', err);
      await pool.end();
      process.exit(1);
    });
}
