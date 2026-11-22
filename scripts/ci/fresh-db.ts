/**
 * Script de aislamiento de bases de datos para CI y entornos de prueba.
 * Uso:
 *   npx tsx scripts/ci/fresh-db.ts create-template
 *   npx tsx scripts/ci/fresh-db.ts <target_db_name>
 */
import { Client } from 'pg';

const target = process.argv[2];

if (!target) {
  console.error('Error: Debe especificarse target_db_name o "create-template"');
  process.exit(1);
}

const rawUrl = process.env.DATABASE_URL || 'postgresql://qoreadmin:qoresecret@localhost:5432/qoreliving_db';
const urlObj = new URL(rawUrl);
const baseDbName = urlObj.pathname.replace(/^\//, '') || 'qoreliving_db';
const templateDbName = process.env.TEMPLATE_DB_NAME || 'qoreliving_template';

// Conectar a la base de datos administrativa 'postgres'
urlObj.pathname = '/postgres';
const adminUrl = urlObj.toString();
const ssl = process.env.PGSSLMODE === 'require' ? { rejectUnauthorized: false } : false;

async function run() {
  const client = new Client({ connectionString: adminUrl, ssl });
  await client.connect();

  try {
    if (target === 'create-template') {
      console.log(`[fresh-db] Creando base de datos plantilla "${templateDbName}" desde "${baseDbName}"...`);
      // Terminar conexiones activas a baseDbName y templateDbName
      await client.query(
        `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ($1, $2) AND pid <> pg_backend_pid()`,
        [baseDbName, templateDbName]
      );
      await client.query(`DROP DATABASE IF EXISTS "${templateDbName}" WITH (FORCE)`);
      await client.query(`CREATE DATABASE "${templateDbName}" TEMPLATE "${baseDbName}"`);
      console.log(`[fresh-db] Base de datos plantilla "${templateDbName}" creada exitosamente.`);
    } else {
      console.log(`[fresh-db] Clonando base de datos fresca "${target}" desde plantilla "${templateDbName}"...`);
      // Terminar conexiones a target y a la plantilla
      await client.query(
        `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname IN ($1, $2) AND pid <> pg_backend_pid()`,
        [target, templateDbName]
      );
      await client.query(`DROP DATABASE IF EXISTS "${target}" WITH (FORCE)`);
      await client.query(`CREATE DATABASE "${target}" TEMPLATE "${templateDbName}"`);
      console.log(`[fresh-db] Base de datos "${target}" creada y lista.`);
    }
  } finally {
    await client.end();
  }
}

run().catch((err) => {
  console.error('[fresh-db] Error crítico:', err);
  process.exit(1);
});
