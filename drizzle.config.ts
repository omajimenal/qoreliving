import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

const dbUrl = process.env.DATABASE_URL || '';
const isLocalDb =
  dbUrl.includes('localhost') ||
  dbUrl.includes('127.0.0.1') ||
  process.env.DB_SSL === 'false';

export default defineConfig({
  schema: './src/shared/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: dbUrl,
    ssl: isLocalDb ? false : { rejectUnauthorized: false },
  },
});