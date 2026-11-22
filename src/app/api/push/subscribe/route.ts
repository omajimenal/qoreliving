import { NextResponse, type NextRequest } from 'next/server';
import { and, eq } from 'drizzle-orm';
import { db } from '@/shared/db/client';
import { pushSubscriptions } from '@/shared/db/schema';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const context = await getCurrentClusterContext('protected');
    if (!context?.userId) {
      return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body || !body.endpoint || !body.keys?.p256dh || !body.keys?.auth) {
      return NextResponse.json(
        { ok: false, error: 'Parámetros de suscripción inválidos' },
        { status: 400 }
      );
    }

    const { endpoint, keys, userAgent } = body;

    // Blindaje para cambio de usuario en la misma terminal:
    // Hacemos upsert por `endpoint`, garantizando que si en el mismo iPhone
    // se cerró sesión de Admin y se inició sesión de Residente, la suscripción
    // se reasigne inmediatamente al nuevo context.userId.
    const existing = await db
      .select({ id: pushSubscriptions.id, prevUserId: pushSubscriptions.userId })
      .from(pushSubscriptions)
      .where(eq(pushSubscriptions.endpoint, endpoint))
      .limit(1);

    if (existing.length > 0) {
      await db
        .update(pushSubscriptions)
        .set({
          userId: context.userId,
          p256dh: keys.p256dh,
          auth: keys.auth,
          userAgent: userAgent || null,
        })
        .where(eq(pushSubscriptions.endpoint, endpoint));

      console.info(
        `[api/push/subscribe] Suscripción actualizada/reasignada para usuario: ${context.userId} (anterior: ${existing[0].prevUserId})`
      );

      return NextResponse.json({ ok: true, id: existing[0].id, updated: true });
    }

    const [inserted] = await db
      .insert(pushSubscriptions)
      .values({
        userId: context.userId,
        endpoint,
        p256dh: keys.p256dh,
        auth: keys.auth,
        userAgent: userAgent || null,
      })
      .returning({ id: pushSubscriptions.id });

    console.info(`[api/push/subscribe] Nueva suscripción registrada para usuario: ${context.userId}`);

    return NextResponse.json({ ok: true, id: inserted.id, updated: false });
  } catch (error) {
    console.error('[api/push/subscribe] Error registrando suscripción:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al registrar suscripción Push' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const context = await getCurrentClusterContext('protected');
    if (!context?.userId) {
      return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    if (!body?.endpoint) {
      return NextResponse.json(
        { ok: false, error: 'Se requiere endpoint a desuscribir' },
        { status: 400 }
      );
    }

    await db
      .delete(pushSubscriptions)
      .where(
        and(
          eq(pushSubscriptions.userId, context.userId),
          eq(pushSubscriptions.endpoint, body.endpoint)
        )
      );

    return NextResponse.json({ ok: true, unsubscribed: true });
  } catch (error) {
    console.error('[api/push/subscribe] Error eliminando suscripción:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al eliminar suscripción Push' },
      { status: 500 }
    );
  }
}
