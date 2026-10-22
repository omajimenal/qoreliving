import 'dotenv/config';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

const globalForDb = globalThis as unknown as { conn: Pool | undefined };

// Remover posibles parámetros de sslmode en la URL que causen conflicto con verify-full en pg
const rawConnectionString =
  process.env.DATABASE_URL ||
  'postgresql://qoreadmin:qoresecret@localhost:5432/qoreliving_db';

const connectionString = rawConnectionString.replace(/[\?&]sslmode=[^&]+/g, '');

const isLocalhost =
  connectionString.includes('localhost') ||
  connectionString.includes('127.0.0.1') ||
  connectionString.includes('host.docker.internal');

export const pool =
  globalForDb.conn ??
  new Pool({
    connectionString,
    ssl: isLocalhost
      ? undefined
      : {
          rejectUnauthorized: false,
        },
    max: 5,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000,
  });

pool.on('error', (err) => {
  console.warn('Advertencia en pool de PostgreSQL:', err);
});

if (process.env.NODE_ENV !== 'production') globalForDb.conn = pool;

export const db = drizzle(pool, { schema });
export type Database = typeof db;
