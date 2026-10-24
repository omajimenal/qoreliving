/**
 * Sanitización de errores en producción para prevenir fuga de información de base de datos
 * (esquemas PostgreSQL, nombres de tablas, columnas, constraints, traces de Drizzle).
 */
export function sanitizeClientError(
  error: unknown,
  fallbackMessage = 'No fue posible procesar la solicitud. Contacte al soporte.'
): string {
  if (!error) return fallbackMessage;

  const rawMessage = error instanceof Error ? error.message : String(error);

  // Patrones que corresponden a fugas de base de datos o volcados internos
  const isInternalLeak =
    /select|insert|update|delete|pg_catalog|relation|column|constraint|foreign key|unique constraint|violates|syntax error|drizzle|sqlState|pq:|table\s|stack/i.test(
      rawMessage
    );

  if (isInternalLeak) {
    console.warn('[SECURITY] Error interno de PostgreSQL/ORM interceptado y sanitizado:', rawMessage);
    return fallbackMessage;
  }

  return rawMessage || fallbackMessage;
}
