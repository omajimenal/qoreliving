import { NextResponse } from 'next/server';
import { sql } from 'drizzle-orm';
import { db } from '@/shared/db/client';

export const dynamic = 'force-dynamic';

export async function GET() {
  const timestamp = new Date().toISOString();
  try {
    // Validar conectividad viva a PostgreSQL con un SELECT 1 ultra rápido
    await db.execute(sql`SELECT 1`);
    return NextResponse.json(
      {
        status: 'ok',
        timestamp,
        database: 'connected',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('[HEALTH CHECK] Fallo de conexión a PostgreSQL:', error);
    return NextResponse.json(
      {
        status: 'degraded',
        timestamp,
        database: 'disconnected',
      },
      { status: 503 }
    );
  }
}
