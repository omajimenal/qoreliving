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
// Fallback oficial seguro: NUNCA usar .com debido a que no está verificado en Resend
export const SAFE_DEFAULT_EMAIL_FROM = 'Qore Living <notificaciones@notificaciones.qoreliving.xyz>';

let resendClient: Resend | null = null;

function getResendClient(): Resend | null {
  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  if (!apiKey || apiKey === 'mock' || apiKey === 'placeholder') {
    return null;
  }
  if (!resendClient) {
    resendClient = new Resend(apiKey);
  }
  return resendClient;
}

/**
 * Resuelve el remitente autorizado para envíos con Resend.
 * Prioridad estricta:
 * 1. process.env.RESEND_FROM (remitente oficial configurado en el entorno)
 * 2. from explícito en opciones (si fue provisto y NO contiene el dominio no verificado .com)
 * 3. process.env.EMAIL_FROM (si NO contiene .com)
 * 4. SAFE_DEFAULT_EMAIL_FROM ("Qore Living <notificaciones@notificaciones.qoreliving.xyz>")
 */
export function resolveSenderEmail(explicitFrom?: string): string {
  // 1. process.env.RESEND_FROM
  const resendFrom = process.env.RESEND_FROM?.trim();
  if (resendFrom && !resendFrom.toLowerCase().includes('@qoreliving.com')) {
    return resendFrom;
  }

  // 2. Remitente explícito provisto en la llamada
  const candidate = explicitFrom?.trim();
  if (candidate && !candidate.toLowerCase().includes('@qoreliving.com')) {
    return candidate;
  }

  // 3. process.env.EMAIL_FROM
  const emailFrom = process.env.EMAIL_FROM?.trim();
  if (emailFrom && !emailFrom.toLowerCase().includes('@qoreliving.com')) {
    return emailFrom;
  }

  // 4. Fallback seguro garantizado (NUNCA .com)
  return SAFE_DEFAULT_EMAIL_FROM;
}

export function getAppUrl(): string {
  const envUrl =
    process.env.NEXTAUTH_URL ||
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL;

  if (envUrl?.trim()) {
    const cleaned = envUrl.trim().replace(/\/+$/, '');
    return cleaned.replace(/qoreliving\.com/gi, 'qoreliving.xyz');
  }

  return process.env.NODE_ENV === 'development'
    ? 'http://localhost:3000'
    : 'https://app.qoreliving.xyz';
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
  const fromAddress = resolveSenderEmail(from);

  // Modo Mock Seguro si no hay API key configurada
  if (!client) {
    console.log(
      `[EMAIL MOCK] Simulación de correo en desarrollo:\n` +
      `  ➤ De: ${fromAddress}\n` +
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

  try {
    const result = await client.emails.send({
      from: fromAddress,
      to: validRecipients,
      subject,
      html,
      text: text || undefined,
    });

    if (result.error) {
      console.error('[EMAIL RESEND ERROR]', {
        error: result.error,
        from: fromAddress,
        to: validRecipients,
      });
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
