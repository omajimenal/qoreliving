import { Pool } from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import * as schema from './schema';

const connectionString =
  process.env.DATABASE_URL ||
  'postgresql://qoreadmin:qoresecret@localhost:5432/qoreliving_db';

// Detección precisa de SSL:
// - Supabase, Vercel Production, o URLs con sslmode exigen SSL con rejectUnauthorized: false.
// - Conexiones locales a Docker/localhost NO soportan SSL y fallan si se fuerza.
const isLocalhost =
  connectionString.includes('localhost') ||
  connectionString.includes('127.0.0.1') ||
  connectionString.includes('host.docker.internal');

const isRemoteOrSupabase =
  connectionString.includes('supabase.co') ||
  connectionString.includes('pooler.supabase.com') ||
  connectionString.includes('sslmode=require') ||
  (process.env.NODE_ENV === 'production' && !isLocalhost);

const sslConfig = isRemoteOrSupabase
  ? { rejectUnauthorized: false }
  : undefined;

export const pool = new Pool({
  connectionString,
  ssl: sslConfig,
});

export const db = drizzle(pool, { schema });
export type Database = typeof db;
