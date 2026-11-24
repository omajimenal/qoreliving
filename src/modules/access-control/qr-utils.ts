/**
 * Utilidades puras de normalización de payloads para códigos QR.
 * Puede ser importado de forma segura tanto en Client Components como en Server Actions.
 */
export function normalizeScannedQrPayload(raw: string): string {
  if (!raw) return '';
  let text = raw.trim();

  // 1. Si es un JSON serializado (ej. { token: '...' } o { passId: '...' })
  if (text.startsWith('{') && text.endsWith('}')) {
    try {
      const parsed = JSON.parse(text);
      if (typeof parsed === 'object' && parsed !== null) {
        if (typeof parsed.token === 'string' && parsed.token.trim()) {
          return parsed.token.trim();
        }
        if (typeof parsed.passId === 'string' && parsed.passId.trim()) {
          return parsed.passId.trim();
        }
        if (typeof parsed.id === 'string' && parsed.id.trim()) {
          return parsed.id.trim();
        }
        if (typeof parsed.code === 'string' && parsed.code.trim()) {
          return parsed.code.trim();
        }
      }
    } catch {}
  }

  // 2. Si es una URL completa (ej. https://.../pases/[id] o https://...?t=[jwt])
  if (text.startsWith('http://') || text.startsWith('https://')) {
    try {
      const url = new URL(text);
      // Extraer parámetros query comunes de token / id
      const tokenParam =
        url.searchParams.get('token') ||
        url.searchParams.get('t') ||
        url.searchParams.get('id') ||
        url.searchParams.get('passId');
      if (tokenParam) {
        return tokenParam.trim();
      }

      // Si la URL es una ruta de pase de visita (ej. /pases/[uuid])
      const pathParts = url.pathname.split('/').filter(Boolean);
      const pasesIdx = pathParts.indexOf('pases');
      if (pasesIdx !== -1 && pathParts[pasesIdx + 1]) {
        return pathParts[pasesIdx + 1].trim();
      }
    } catch {}
  }

  // 3. Si viene como query string simple (ej. t=eyJ...)
  if (text.includes('t=') || text.includes('token=')) {
    try {
      const dummyUrl = new URL(text, 'https://dummy.local');
      const token = dummyUrl.searchParams.get('token') || dummyUrl.searchParams.get('t');
      if (token) return token.trim();
    } catch {}
  }

  return text;
}
