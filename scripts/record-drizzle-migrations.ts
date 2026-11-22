/**
 * Script seguro para registrar migraciones de Drizzle en drizzle.__drizzle_migrations
 *
 * Lee las migraciones en drizzle/ (0000 a 0006), calcula su SHA-256 exacto (mismo algoritmo que Drizzle ORM)
 * y extrae los timestamps de drizzle/meta/_journal.json.
 *
 * MODO SEGURO:
 * - Por defecto corre en modo DRY-RUN (sin escrituras en base de datos).
 * - Requiere el flag --apply explícito para escribir.
 * - Usa WHERE NOT EXISTS para evitar inserciones duplicadas (la tabla no tiene índice UNIQUE).
 */

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';

interface JournalEntry {
  idx: number;
  version: string;
  when: number;
  tag: string;
  breakpoints: boolean;
}

interface JournalFile {
  version: string;
  dialect: string;
  entries: JournalEntry[];
}

interface MigrationPlanItem {
  idx: number;
  tag: string;
  filename: string;
  hash: string;
  when: number;
  alreadyRecorded: boolean;
  action: 'SKIP (Already Recorded)' | 'INSERT (Pending)';
}

async function main() {
  const isApply = process.argv.includes('--apply');
  const drizzleDir = path.resolve(__dirname, '../drizzle');
  const journalPath = path.join(drizzleDir, 'meta/_journal.json');

  if (!fs.existsSync(journalPath)) {
    console.error(`[ERROR] No se encontró el archivo de journal en: ${journalPath}`);
    process.exit(1);
  }

  const journal: JournalFile = JSON.parse(fs.readFileSync(journalPath, 'utf-8'));
  const dbUrl =
    process.env.DATABASE_URL ||
    'postgresql://qoreadmin:qoresecret@127.0.0.1:5432/qoreliving_db';

  console.log('========================================================================');
  console.log(` DRIZZLE MIGRATION JOURNAL RECORDER ${isApply ? '[APPLY MODE]' : '[DRY-RUN MODE]'}`);
  console.log('========================================================================');
  console.log(`- Directorio drizzle: ${drizzleDir}`);
  console.log(`- Entradas en journal: ${journal.entries.length}`);
  console.log(`- Base de datos destino: ${dbUrl.replace(/:[^:@]+@/, ':***@')}\n`);

  const pool = new Pool({ connectionString: dbUrl });

  try {
    const client = await pool.connect();
    try {
      // 1. Asegurar esquema y tabla de migraciones de Drizzle
      await client.query('CREATE SCHEMA IF NOT EXISTS drizzle;');
      await client.query(`
        CREATE TABLE IF NOT EXISTS drizzle.__drizzle_migrations (
          id SERIAL PRIMARY KEY,
          hash text NOT NULL,
          created_at bigint
        );
      `);

      // 2. Consultar registros existentes
      const existingRes = await client.query<{ id: number; hash: string; created_at: string }>(
        'SELECT id, hash, created_at FROM drizzle.__drizzle_migrations ORDER BY created_at ASC;'
      );

      const existingMap = new Set<string>();
      for (const row of existingRes.rows) {
        existingMap.add(`${row.hash}:${row.created_at}`);
      }

      console.log(`Migraciones actualmente registradas en BD: ${existingRes.rows.length}`);

      // 3. Procesar cada entrada del journal y calcular SHA-256
      const plan: MigrationPlanItem[] = [];

      for (const entry of journal.entries) {
        const sqlPath = path.join(drizzleDir, `${entry.tag}.sql`);
        if (!fs.existsSync(sqlPath)) {
          console.error(`[ERROR] Archivo SQL no encontrado: ${sqlPath}`);
          process.exit(1);
        }

        const sqlContent = fs.readFileSync(sqlPath, 'utf-8');
        const hash = crypto.createHash('sha256').update(sqlContent).digest('hex');
        const key = `${hash}:${entry.when}`;
        const alreadyRecorded = existingMap.has(key);

        plan.push({
          idx: entry.idx,
          tag: entry.tag,
          filename: `${entry.tag}.sql`,
          hash,
          when: entry.when,
          alreadyRecorded,
          action: alreadyRecorded ? 'SKIP (Already Recorded)' : 'INSERT (Pending)',
        });
      }

      // 4. Mostrar tabla resumen
      console.log('\n--- Plan de Sincronización de Migraciones ---');
      console.table(
        plan.map((p) => ({
          idx: p.idx,
          tag: p.tag,
          hash_sha256: `${p.hash.substring(0, 16)}...`,
          timestamp: p.when,
          date_utc: new Date(p.when).toISOString(),
          status: p.action,
        }))
      );

      const pending = plan.filter((p) => !p.alreadyRecorded);

      if (pending.length === 0) {
        console.log('\nTodas las migraciones del journal ya se encuentran registradas. Nada por hacer.');
        return;
      }

      console.log(`\nMigraciones pendientes por registrar: ${pending.length} de ${plan.length}`);

      if (!isApply) {
        console.log('\n========================================================================');
        console.log(' [DRY-RUN] No se realizaron escrituras en la base de datos.');
        console.log(' Para ejecutar la inserción segura con WHERE NOT EXISTS, ejecuta:');
        console.log(' npx tsx scripts/record-drizzle-migrations.ts --apply');
        console.log('========================================================================\n');
        return;
      }

      // 5. Modo --apply: Inserción segura con WHERE NOT EXISTS
      console.log('\nEjecutando inserción segura (--apply)...');
      await client.query('BEGIN;');

      let insertedCount = 0;
      for (const item of pending) {
        const insertQuery = `
          INSERT INTO drizzle.__drizzle_migrations (hash, created_at)
          SELECT $1, $2
          WHERE NOT EXISTS (
            SELECT 1 FROM drizzle.__drizzle_migrations
            WHERE hash = $1 AND created_at = $2
          );
        `;
        const res = await client.query(insertQuery, [item.hash, item.when]);
        if (res.rowCount && res.rowCount > 0) {
          insertedCount++;
          console.log(`  ✓ Insertada migración [${item.idx}] ${item.tag} (hash: ${item.hash.substring(0, 12)}..., timestamp: ${item.when})`);
        } else {
          console.log(`  - Migración [${item.idx}] ${item.tag} ya existía en BD (0 filas afectadas).`);
        }
      }

      await client.query('COMMIT;');
      console.log(`\nInserción completada exitosamente. Total filas insertadas: ${insertedCount}`);

      // Verificación final
      const finalCountRes = await client.query('SELECT count(*)::int as count FROM drizzle.__drizzle_migrations;');
      console.log(`Total de migraciones en drizzle.__drizzle_migrations ahora: ${finalCountRes.rows[0].count}`);
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error('[FATAL]', err);
  process.exit(1);
});
