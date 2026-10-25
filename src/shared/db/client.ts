import 'dotenv/config';
import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

const globalForDb = globalThis as unknown as { conn: Pool | undefined };

const rawConnectionString =
  process.env.DATABASE_URL ||
  'postgresql://qoreadmin:qoresecret@localhost:5432/qoreliving_db';

// Detectar si explícitamente se solicita deshabilitar SSL
const isSslDisabled =
  process.env.PGSSLMODE === 'disable' ||
  rawConnectionString.includes('sslmode=disable') ||
  rawConnectionString.includes('localhost') ||
  rawConnectionString.includes('127.0.0.1') ||
  rawConnectionString.includes('@postgres:') ||
  rawConnectionString.includes('host.docker.internal');

// Remover parámetros de query conflictivos para pg-pool
const connectionString = rawConnectionString.replace(/[\?&]sslmode=[^&]+/g, '');

export const pool =
  globalForDb.conn ??
  new Pool({
    connectionString,
    ssl: isSslDisabled
      ? false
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