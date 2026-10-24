import { headers } from 'next/headers';

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  message?: string;
}

export interface RateLimitCheckResult {
  success: boolean;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
  message?: string;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

/**
 * Rate limiter en memoria con limpieza automática por TTL (LRU-like sliding/fixed window).
 */
class InMemoryRateLimiter {
  private buckets = new Map<string, BucketEntry>();
  private lastCleanup = Date.now();

  private cleanup() {
    const now = Date.now();
    // Limpieza cada 30 segundos
    if (now - this.lastCleanup < 30_000) return;
    this.lastCleanup = now;

    for (const [key, entry] of this.buckets.entries()) {
      if (entry.resetAt <= now) {
        this.buckets.delete(key);
      }
    }
  }

  /**
   * Consulta si una clave está actualmente bloqueada sin incrementar el contador.
   */
  check(key: string, options: RateLimitOptions): RateLimitCheckResult {
    this.cleanup();
    const now = Date.now();
    const entry = this.buckets.get(key);

    if (!entry || entry.resetAt <= now) {
      return {
        success: true,
        remaining: options.max,
        resetAt: now + options.windowMs,
        retryAfterSeconds: 0,
      };
    }

    if (entry.count >= options.max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      return {
        success: false,
        remaining: 0,
        resetAt: entry.resetAt,
        retryAfterSeconds,
        message: options.message || 'Demasiados intentos. Por seguridad, espera unos minutos.',
      };
    }

    return {
      success: true,
      remaining: Math.max(0, options.max - entry.count),
      resetAt: entry.resetAt,
      retryAfterSeconds: 0,
    };
  }

  /**
   * Incrementa el contador de la clave y valida contra el máximo permitido.
   */
  increment(key: string, options: RateLimitOptions): RateLimitCheckResult {
    this.cleanup();
    const now = Date.now();
    const entry = this.buckets.get(key);

    if (!entry || entry.resetAt <= now) {
      const resetAt = now + options.windowMs;
      this.buckets.set(key, { count: 1, resetAt });
      return {
        success: true,
        remaining: Math.max(0, options.max - 1),
        resetAt,
        retryAfterSeconds: 0,
      };
    }

    entry.count += 1;
    if (entry.count > options.max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      return {
        success: false,
        remaining: 0,
        resetAt: entry.resetAt,
        retryAfterSeconds,
        message: options.message || 'Demasiados intentos. Por seguridad, espera unos minutos.',
      };
    }

    return {
      success: true,
      remaining: Math.max(0, options.max - entry.count),
      resetAt: entry.resetAt,
      retryAfterSeconds: 0,
    };
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }
}

// Instancia global en memoria (singleton por worker)
const globalLimiter = new InMemoryRateLimiter();

/**
 * Obtiene la dirección IP del cliente a partir de los headers HTTP en Next.js.
 */
export async function getClientIp(): Promise<string> {
  try {
    const headerList = await headers();
    const forwarded = headerList.get('x-forwarded-for');
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }
    const realIp = headerList.get('x-real-ip');
    if (realIp) return realIp.trim();
    const cfIp = headerList.get('cf-connecting-ip');
    if (cfIp) return cfIp.trim();
  } catch {
    // Si se invoca fuera de contexto de request
  }
  return '127.0.0.1';
}

/**
 * Rate limit estricto para Login: Máximo 5 intentos fallidos en 5 minutos por IP y correo.
 */
export async function checkLoginRateLimit(email: string): Promise<RateLimitCheckResult> {
  const ip = await getClientIp();
  const normalized = email.trim().toLowerCase();
  const key = `login:${ip}:${normalized}`;
  return globalLimiter.check(key, {
    windowMs: 5 * 60 * 1000,
    max: 5,
    message: 'Demasiados intentos. Por seguridad, espera unos minutos.',
  });
}

export async function recordFailedLogin(email: string): Promise<RateLimitCheckResult> {
  const ip = await getClientIp();
  const normalized = email.trim().toLowerCase();
  const key = `login:${ip}:${normalized}`;
  return globalLimiter.increment(key, {
    windowMs: 5 * 60 * 1000,
    max: 5,
    message: 'Demasiados intentos. Por seguridad, espera unos minutos.',
  });
}

export async function resetLoginRateLimit(email: string): Promise<void> {
  const ip = await getClientIp();
  const normalized = email.trim().toLowerCase();
  const key = `login:${ip}:${normalized}`;
  globalLimiter.reset(key);
}

/**
 * Rate limit para escaneo de accesos y amenidades (Caseta / Casa Club):
 * Limita a un máximo de 60 verificaciones por minuto por IP para prevenir bombardeo.
 */
export async function checkScannerRateLimit(actionName = 'scanner'): Promise<RateLimitCheckResult> {
  const ip = await getClientIp();
  const key = `scan:${actionName}:${ip}`;
  return globalLimiter.increment(key, {
    windowMs: 60 * 1000,
    max: 60,
    message: 'Límite de solicitudes del escáner alcanzado. Por favor espera un momento.',
  });
}
