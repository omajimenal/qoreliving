import { getAppUrl } from '../client';

export interface PaymentReceiptEmailProps {
  name: string;
  unitAddress: string;
  receiptFolio: string;
  amount: number | string;
  paymentMethod: string;
  paymentDate: string;
  concept?: string;
  issuerName?: string;
  verificationHash?: string;
  appUrl?: string;
}

export function renderPaymentReceiptEmail({
  name,
  unitAddress,
  receiptFolio,
  amount,
  paymentMethod,
  paymentDate,
  concept = 'Cuota de Mantenimiento',
  issuerName = 'Administración Condominal',
  verificationHash,
  appUrl = getAppUrl(),
}: PaymentReceiptEmailProps): { subject: string; html: string; text: string } {
  const safeAppUrl = (appUrl || getAppUrl()).replace(/qoreliving\.com/gi, 'qoreliving.xyz');
  const subject = `Comprobante de Pago Aplicado - Folio ${receiptFolio} - ${unitAddress}`;
  const hashQuery = verificationHash ? `?h=${encodeURIComponent(verificationHash)}` : '';
  const receiptUrl = `${safeAppUrl}/recibos/${encodeURIComponent(receiptFolio)}${hashQuery}`;

  const numAmount = typeof amount === 'number' ? amount : parseFloat(String(amount).replace(/[^0-9.-]+/g, '')) || 0;
  const formattedAmount = numAmount.toLocaleString('es-MX', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  const formattedMethod = formatPaymentMethod(paymentMethod);

  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${subject}</title>
  <style>
    body {
      margin: 0;
      padding: 0;
      background-color: #f8fafc;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;
      color: #0f172a;
      -webkit-font-smoothing: antialiased;
    }
    .wrapper {
      width: 100%;
      background-color: #f8fafc;
      padding: 40px 16px;
    }
    .container {
      max-width: 580px;
      margin: 0 auto;
      background-color: #ffffff;
      border-radius: 20px;
      overflow: hidden;
      border: 1px solid #e2e8f0;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.04);
    }
    .header-bar {
      height: 6px;
      background-color: #00875a;
    }
    .header-content {
      padding: 28px 32px 20px 32px;
      text-align: center;
      border-bottom: 1px solid #f1f5f9;
    }
    .logo-badge {
      display: inline-block;
      font-size: 20px;
      font-weight: 800;
      letter-spacing: -0.5px;
      color: #0f172a;
      text-decoration: none;
    }
    .logo-badge span {
      color: #00875a;
    }
    .sub-brand {
      margin-top: 4px;
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      color: #64748b;
    }
    .body-content {
      padding: 32px;
    }
    .status-badge-container {
      text-align: center;
      margin-bottom: 24px;
    }
    .status-badge {
      display: inline-flex;
      align-items: center;
      background-color: #f0fdf4;
      border: 1px solid #bbf7d0;
      color: #15803d;
      font-size: 13px;
      font-weight: 700;
      padding: 6px 16px;
      border-radius: 9999px;
      letter-spacing: 0.2px;
    }
    h1 {
      margin: 0 0 12px 0;
      font-size: 22px;
      font-weight: 700;
      color: #0f172a;
      text-align: center;
    }
    .subtitle {
      margin: 0 0 24px 0;
      font-size: 14px;
      line-height: 1.5;
      color: #475569;
      text-align: center;
    }
    .amount-card {
      background: linear-gradient(180deg, #f0fdf4 0%, #ffffff 100%);
      border: 1px solid #bbf7d0;
      border-radius: 16px;
      padding: 24px;
      text-align: center;
      margin: 20px 0 28px 0;
    }
    .amount-label {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1.2px;
      color: #166534;
      margin-bottom: 6px;
    }
    .amount-number {
      font-size: 32px;
      font-weight: 800;
      color: #00875a;
      letter-spacing: -0.5px;
    }
    .amount-currency {
      font-size: 14px;
      font-weight: 600;
      color: #64748b;
      margin-left: 4px;
    }
    .details-table {
      width: 100%;
      border-collapse: collapse;
      margin: 24px 0;
      font-size: 13px;
    }
    .details-table tr {
      border-bottom: 1px solid #f1f5f9;
    }
    .details-table tr:last-child {
      border-bottom: none;
    }
    .details-table td {
      padding: 12px 8px;
    }
    .details-label {
      color: #64748b;
      font-weight: 500;
      width: 40%;
    }
    .details-value {
      color: #0f172a;
      font-weight: 600;
      text-align: right;
    }
    .folio-code {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      color: #00875a;
      background-color: #f1f5f9;
      padding: 3px 8px;
      border-radius: 6px;
    }
    .cta-container {
      text-align: center;
      margin: 32px 0 24px 0;
    }
    .cta-button {
      display: inline-block;
      background-color: #00875a;
      color: #ffffff !important;
      font-size: 14px;
      font-weight: 700;
      text-decoration: none;
      padding: 14px 32px;
      border-radius: 12px;
      box-shadow: 0 4px 12px rgba(0, 135, 90, 0.25);
    }
    .security-seal {
      background-color: #f8fafc;
      border: 1px dashed #cbd5e1;
      border-radius: 10px;
      padding: 12px 14px;
      margin-top: 24px;
      font-size: 11px;
      color: #64748b;
      line-height: 1.4;
      word-break: break-all;
    }
    .security-seal strong {
      color: #334155;
    }
    .footer {
      padding: 24px 32px;
      background-color: #f8fafc;
      border-top: 1px solid #f1f5f9;
      text-align: center;
      font-size: 12px;
      color: #94a3b8;
      line-height: 1.5;
    }
  </style>
</head>
<body>
  <div class="wrapper">
    <div class="container">
      <div class="header-bar"></div>
      
      <div class="header-content">
        <div class="logo-badge">Qore<span>Living</span></div>
        <div class="sub-brand">Gestión Residencial Inteligente</div>
      </div>

      <div class="body-content">
        <div class="status-badge-container">
          <span class="status-badge">
            ✓ Pago Registrado y Verificado
          </span>
        </div>

        <h1>Comprobante de Pago Oficial</h1>
        <p class="subtitle">
          Hola, <strong>${escapeHtml(name)}</strong>. Confirmamos que tu pago ha sido conciliado y aplicado exitosamente a tu vivienda.
        </p>

        <div class="amount-card">
          <div class="amount-label">Total Liquidado</div>
          <div>
            <span class="amount-number">$${formattedAmount}</span>
            <span class="amount-currency">MXN</span>
          </div>
        </div>

        <table class="details-table">
          <tbody>
            <tr>
              <td class="details-label">Folio Oficial</td>
              <td class="details-value"><span class="folio-code">${escapeHtml(receiptFolio)}</span></td>
            </tr>
            <tr>
              <td class="details-label">Vivienda / Unidad</td>
              <td class="details-value">${escapeHtml(unitAddress)}</td>
            </tr>
            <tr>
              <td class="details-label">Concepto</td>
              <td class="details-value">${escapeHtml(concept)}</td>
            </tr>
            <tr>
              <td class="details-label">Fecha de Cobro</td>
              <td class="details-value">${escapeHtml(paymentDate)}</td>
            </tr>
            <tr>
              <td class="details-label">Forma de Pago</td>
              <td class="details-value">${escapeHtml(formattedMethod)}</td>
            </tr>
            <tr>
              <td class="details-label">Emisor</td>
              <td class="details-value">${escapeHtml(issuerName)}</td>
            </tr>
          </tbody>
        </table>

        <div class="cta-container">
          <a href="${receiptUrl}" class="cta-button" target="_blank" rel="noopener noreferrer">
            Ver / Descargar Recibo Oficial
          </a>
        </div>

        ${
          verificationHash
            ? `
        <div class="security-seal">
          <strong>Sello de Seguridad SHA-256:</strong><br>
          ${escapeHtml(verificationHash)}
        </div>
        `
            : ''
        }
      </div>

      <div class="footer">
        <p>Este comprobante digital ha sido emitido con plena validez administrativa conforme a los registros del clúster residencial.<br>Guarda este correo para cualquier aclaración futura con la administración.</p>
        <p style="margin-top: 8px;">&copy; ${new Date().getFullYear()} Qore Living · ${escapeHtml(issuerName)}</p>
      </div>
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
COMPROBANTE DE PAGO APLICADO
Qore Living · Gestión Residencial Inteligente

Estimado(a) ${name}:

Confirmamos que tu pago ha sido registrado y aplicado exitosamente con los siguientes datos:

- Folio: ${receiptFolio}
- Vivienda: ${unitAddress}
- Concepto: ${concept}
- Importe Liquidado: $${formattedAmount} MXN
- Fecha: ${paymentDate}
- Método: ${formattedMethod}
- Emisor: ${issuerName}

Puedes consultar y descargar tu recibo foliado en formato PDF aquí:
${receiptUrl}

${verificationHash ? `Sello de Seguridad SHA-256: ${verificationHash}\n` : ''}
© ${new Date().getFullYear()} Qore Living.
  `.trim();

  return { subject, html, text };
}

function formatPaymentMethod(method: string): string {
  switch (method?.toUpperCase()) {
    case 'TRANSFERENCIA':
      return 'Transferencia Electrónica (SPEI)';
    case 'EFECTIVO':
      return 'Efectivo en Ventanilla / Caja';
    case 'TARJETA':
      return 'Tarjeta de Débito / Crédito';
    default:
      return method || 'Transferencia Bancaria';
  }
}

function escapeHtml(text: string): string {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
