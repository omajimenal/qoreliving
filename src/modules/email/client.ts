import { Resend } from 'resend';

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
}

export interface SendEmailResult {
  success: boolean;
  mocked?: boolean;
  messageId?: string;
  error?: string;
}

// Configuración de variables de entorno y fallbacks seguros
const RESEND_API_KEY = process.env.RESEND_API_KEY?.trim() || '';
const DEFAULT_EMAIL_FROM =
  process.env.EMAIL_FROM?.trim() || 'Qore Living <notificaciones@qoreliving.com>';
const DEV_FALLBACK_FROM = 'Qore Living <onboarding@resend.dev>';

let resendClient: Resend | null = null;

function getResendClient(): Resend | null {
  if (!RESEND_API_KEY || RESEND_API_KEY === 'mock' || RESEND_API_KEY === 'placeholder') {
    return null;
  }
  if (!resendClient) {
    resendClient = new Resend(RESEND_API_KEY);
  }
  return resendClient;
}

export function getAppUrl(): string {
  const envUrl = process.env.APP_URL || process.env.NEXT_PUBLIC_APP_URL;
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  return process.env.NODE_ENV === 'production'
    ? 'https://app.qoreliving.com'
    : 'http://localhost:3000';
}

/**
 * Motor central de envío de correos transaccionales vía Resend.
 * En ausencia de RESEND_API_KEY válida, opera en Modo Seguro (Mock en desarrollo),
 * registrando en consola sin arrojar excepciones ni interrumpir flujos de negocio.
 */
export async function sendEmail({
  to,
  subject,
  html,
  text,
  from,
}: SendEmailOptions): Promise<SendEmailResult> {
  const recipients = Array.isArray(to) ? to : [to];
  const validRecipients = recipients.filter((r) => r && r.includes('@'));

  if (validRecipients.length === 0) {
    console.warn('[EMAIL] No hay destinatarios válidos especificados:', to);
    return { success: false, error: 'No valid recipient email address provided.' };
  }

  const client = getResendClient();

  // Modo Mock Seguro si no hay API key configurada
  if (!client) {
    console.log(
      `[EMAIL MOCK] Simulación de correo en desarrollo:\n` +
      `  ➤ Para: ${validRecipients.join(', ')}\n` +
      `  ➤ Asunto: "${subject}"\n` +
      `  ➤ Longitud HTML: ${html.length} caracteres`
    );
    return {
      success: true,
      mocked: true,
      messageId: `mock-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`,
    };
  }

  // Si estamos usando la API key de onboarding por defecto, usar el remitente verificado de Resend
  const fromAddress =
    from || (RESEND_API_KEY.startsWith('re_') ? DEFAULT_EMAIL_FROM : DEV_FALLBACK_FROM);

  try {
    const result = await client.emails.send({
      from: fromAddress,
      to: validRecipients,
      subject,
      html,
      text: text || undefined,
    });

    if (result.error) {
      console.error('[EMAIL RESEND ERROR]', result.error);
      return {
        success: false,
        error: result.error.message || 'Error al enviar correo con Resend.',
      };
    }

    return {
      success: true,
      mocked: false,
      messageId: result.data?.id,
    };
  } catch (error: any) {
    console.error('[EMAIL CLIENT EXCEPTION]', error);
    return {
      success: false,
      error: error?.message || 'Excepción no controlada en cliente de correo.',
    };
  }
}
