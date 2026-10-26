import { sendEmail, type SendEmailResult } from './client';
import {
  renderWelcomeCredentialsEmail,
  type WelcomeCredentialsEmailProps,
} from './templates/welcome-credentials';
import {
  renderPaymentReceiptEmail,
  type PaymentReceiptEmailProps,
} from './templates/payment-receipt';

export interface SendWelcomeCredentialsInput {
  to: string;
  name: string;
  unitAddress: string;
  tempPassword: string;
  email?: string;
  appUrl?: string;
}

export interface SendPaymentReceiptInput extends Omit<PaymentReceiptEmailProps, 'appUrl'> {
  to: string;
  appUrl?: string;
}

/**
 * Envía el correo oficial de bienvenida con credenciales de acceso temporal al residente.
 * Operación asíncrona blindada: Un fallo en el servicio de correo nunca interrumpe
 * ni bloquea transacciones de creación de usuarios o importación masiva.
 */
export async function sendWelcomeCredentialsEmail(
  input: SendWelcomeCredentialsInput
): Promise<SendEmailResult> {
  try {
    const { subject, html, text } = renderWelcomeCredentialsEmail({
      name: input.name,
      email: input.email || input.to,
      tempPassword: input.tempPassword,
      unitAddress: input.unitAddress,
      appUrl: input.appUrl,
    });

    const result = await sendEmail({
      to: input.to,
      subject,
      html,
      text,
    });

    if (!result.success) {
      console.warn(
        `[EMAIL ACTIONS] Aviso: No se pudo entregar correo de bienvenida a ${input.to}: ${result.error}`
      );
    }

    return result;
  } catch (error: any) {
    console.error(
      `[EMAIL ACTIONS ERROR] Excepción al procesar correo de bienvenida para ${input.to}:`,
      error
    );
    return {
      success: false,
      error: error?.message || 'Error inesperado al generar correo de bienvenida.',
    };
  }
}

/**
 * Envía el recibo oficial de cobro foliado al residente titular tras liquidar una cuota.
 * Operación asíncrona blindada: Nunca bloquea el registro financiero ni la auditoría del pago.
 */
export async function sendPaymentReceiptEmail(
  input: SendPaymentReceiptInput
): Promise<SendEmailResult> {
  try {
    const { subject, html, text } = renderPaymentReceiptEmail({
      name: input.name,
      unitAddress: input.unitAddress,
      receiptFolio: input.receiptFolio,
      amount: input.amount,
      paymentMethod: input.paymentMethod,
      paymentDate: input.paymentDate,
      concept: input.concept,
      issuerName: input.issuerName,
      verificationHash: input.verificationHash,
      appUrl: input.appUrl,
    });

    const result = await sendEmail({
      to: input.to,
      subject,
      html,
      text,
    });

    if (!result.success) {
      console.warn(
        `[EMAIL ACTIONS] Aviso: No se pudo entregar recibo ${input.receiptFolio} a ${input.to}: ${result.error}`
      );
    }

    return result;
  } catch (error: any) {
    console.error(
      `[EMAIL ACTIONS ERROR] Excepción al enviar recibo ${input.receiptFolio} a ${input.to}:`,
      error
    );
    return {
      success: false,
      error: error?.message || 'Error inesperado al despachar recibo de pago.',
    };
  }
}
