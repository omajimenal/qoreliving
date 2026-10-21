import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema';

const databaseUrl = process.env.DATABASE_URL ?? 'postgresql://qoreadmin:qoresecret@localhost:5432/qoreliving_db';

export const pool = new Pool({ connectionString: databaseUrl });
export const db = drizzle(pool, { schema });
export type Database = typeof db;
