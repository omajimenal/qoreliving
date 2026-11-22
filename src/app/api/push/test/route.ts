import { NextResponse, type NextRequest } from 'next/server';
import { getCurrentClusterContext } from '@/shared/lib/cluster-context';
import { isVapidReady, sendPushToUser } from '@/shared/lib/web-push';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    const context = await getCurrentClusterContext('protected');
    if (!context?.userId) {
      return NextResponse.json({ ok: false, error: 'No autorizado' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const title = body?.title || '🔔 QoreLiving • Notificación de Prueba';
    const message =
      body?.message ||
      `¡Notificaciones Web Push y buzón in-app activados con éxito para ${context.displayName}!`;

    const result = await sendPushToUser(context.userId, {
      title,
      message,
      category: 'SISTEMA',
      actionUrl: '/cuenta',
      tag: `test-${Date.now()}`,
    });

    return NextResponse.json({
      ok: true,
      sent: result.sent,
      failed: result.failed,
      vapidReady: isVapidReady(),
      message:
        result.sent > 0
          ? `Notificación enviada a ${result.sent} dispositivo(s) activo(s).`
          : isVapidReady()
          ? 'Notificación registrada en buzón in-app (no hay dispositivos Web Push suscritos activos).'
          : 'Notificación registrada en buzón in-app (VAPID no configurado en este entorno).',
    });
  } catch (error) {
    console.error('[api/push/test] Error enviando notificación de prueba:', error);
    return NextResponse.json(
      { ok: false, error: 'Error al enviar notificación de prueba' },
      { status: 500 }
    );
  }
}
