import { getAppUrl } from '../client';

export interface WelcomeCredentialsEmailProps {
  name: string;
  email?: string;
  tempPassword: string;
  unitAddress: string;
  appUrl?: string;
}

export function renderWelcomeCredentialsEmail({
  name,
  email = '',
  tempPassword,
  unitAddress,
  appUrl = getAppUrl(),
}: WelcomeCredentialsEmailProps): { subject: string; html: string; text: string } {
  const safeAppUrl = (appUrl || getAppUrl()).replace(/qoreliving\.com/gi, 'qoreliving.xyz');
  const subject = `Bienvenido a Qore Living · Tus credenciales de acceso (${unitAddress})`;
  const loginUrl = `${safeAppUrl}/login`;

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
    h1 {
      margin: 0 0 16px 0;
      font-size: 22px;
      font-weight: 700;
      color: #0f172a;
    }
    p {
      margin: 0 0 16px 0;
      font-size: 14px;
      line-height: 1.6;
      color: #334155;
    }
    .address-card {
      background-color: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      padding: 14px 18px;
      margin: 20px 0;
    }
    .address-label {
      font-size: 11px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 1px;
      color: #00875a;
      margin-bottom: 4px;
    }
    .address-value {
      font-size: 14px;
      font-weight: 600;
      color: #0f172a;
    }
    .credentials-box {
      background: linear-gradient(180deg, #f0fdf4 0%, #ffffff 100%);
      border: 1px solid #bbf7d0;
      border-radius: 16px;
      padding: 20px;
      margin: 24px 0;
    }
    .credential-row {
      margin-bottom: 12px;
    }
    .credential-row:last-child {
      margin-bottom: 0;
    }
    .credential-label {
      font-size: 11px;
      font-weight: 600;
      text-transform: uppercase;
      color: #64748b;
      margin-bottom: 4px;
    }
    .credential-value {
      font-size: 14px;
      font-weight: 600;
      color: #0f172a;
    }
    .temp-password {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 20px;
      font-weight: 700;
      letter-spacing: 2px;
      color: #00875a;
      background-color: #ffffff;
      border: 1px dashed #86efac;
      border-radius: 8px;
      padding: 10px 14px;
      display: inline-block;
      margin-top: 4px;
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
    .notice-card {
      background-color: #fffbeb;
      border: 1px solid #fef3c7;
      border-left: 4px solid #f59e0b;
      border-radius: 10px;
      padding: 12px 16px;
      margin-top: 24px;
    }
    .notice-card p {
      font-size: 12px;
      line-height: 1.5;
      color: #92400e;
      margin: 0;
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
    .footer a {
      color: #64748b;
      text-decoration: underline;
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
        <h1>¡Hola, ${escapeHtml(name)}!</h1>
        <p>
          Te damos la más cordial bienvenida a <strong>Qore Living</strong>, la plataforma digital oficial para la gestión, control de accesos, amenidades y pagos de tu comunidad.
        </p>

        <div class="address-card">
          <div class="address-label">Ubicación Asignada</div>
          <div class="address-value">${escapeHtml(unitAddress)}</div>
        </div>

        <p>A continuación te proporcionamos tus credenciales temporales de acceso para ingresar a la plataforma:</p>

        <div class="credentials-box">
          <div class="credential-row">
            <div class="credential-label">Correo Registrado</div>
            <div class="credential-value">${escapeHtml(email)}</div>
          </div>
          <div class="credential-row">
            <div class="credential-label">Contraseña Temporal</div>
            <div class="temp-password">${escapeHtml(tempPassword)}</div>
          </div>
        </div>

        <div class="cta-container">
          <a href="${loginUrl}" class="cta-button" target="_blank" rel="noopener noreferrer">
            Ingresar a mi Plataforma
          </a>
        </div>

        <div class="notice-card">
          <p>
            <strong>Aviso de Seguridad Obligatorio:</strong> Al ingresar por primera vez con esta credencial temporal, el sistema te solicitará de manera obligatoria definir una nueva contraseña personal y segura antes de continuar.
          </p>
        </div>
      </div>

      <div class="footer">
        <p>Este correo electrónico fue generado automáticamente por la administración de tu desarrollo mediante Qore Living.<br>Si no reconoces esta cuenta o requieres asistencia, contacta a tu comité o administrador condominal.</p>
        <p style="margin-top: 8px;">&copy; ${new Date().getFullYear()} Qore Living. Todos los derechos reservados.</p>
      </div>
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = `
Hola, ${name}:

Te damos la más cordial bienvenida a Qore Living, la plataforma oficial de tu privada.

Ubicación asignada: ${unitAddress}

Tus credenciales de acceso temporal son:
- Usuario: ${email}
- Contraseña temporal: ${tempPassword}

Ingresa a la plataforma aquí:
${loginUrl}

AVISO DE SEGURIDAD:
Por motivos de seguridad, el sistema te solicitará cambiar tu contraseña temporal por una nueva credencial personal en tu primer inicio de sesión.

© ${new Date().getFullYear()} Qore Living.
  `.trim();

  return { subject, html, text };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
