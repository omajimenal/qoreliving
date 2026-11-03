import { randomUUID } from 'node:crypto';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';

/**
 * Almacenamiento local de comprobantes en el servidor (fuera del bundle estático de Next.js).
 * Los archivos NUNCA se sirven directamente: deben leerse mediante un endpoint autenticado.
 */

const PRODUCTION_DEFAULT_DIR = '/app/uploads/receipts';
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const RECEIPT_MIME_EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/heic': '.heic',
  'image/heif': '.heif',
  'application/pdf': '.pdf',
} as const;

export type ReceiptMimeType = keyof typeof RECEIPT_MIME_EXTENSIONS;

const ALLOWED_EXTENSIONS = new Set<string>(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.pdf']);

export class StorageError extends Error {
  constructor(
    message: string,
    public readonly code: 'INVALID_TENANT' | 'INVALID_FILENAME' | 'INVALID_PATH' | 'WRITE_FAILED'
  ) {
    super(message);
    this.name = 'StorageError';
  }
}

/** Ruta base: `UPLOAD_DIR` > `/app/uploads/receipts` (prod) > `./uploads/receipts` (dev). */
export function getUploadBaseDir(): string {
  const configured = process.env.UPLOAD_DIR?.trim();
  if (configured) return path.resolve(configured);
  if (process.env.NODE_ENV === 'production') return PRODUCTION_DEFAULT_DIR;
  return path.resolve(process.cwd(), 'uploads', 'receipts');
}

/** Identifica el tipo real del archivo por sus magic bytes (no confía únicamente en la extensión del cliente). */
export function detectReceiptMimeType(buffer: Buffer): ReceiptMimeType | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }
  // Soporte ISO Base Media File Format (HEIC / HEIF de cámaras iPhone / iOS)
  if (buffer.length >= 12 && buffer.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii').toLowerCase();
    if (['heic', 'heix', 'hevc', 'heim', 'heis', 'hevm', 'hevs'].includes(brand)) {
      return 'image/heic';
    }
    if (['mif1', 'msf1', 'heif'].includes(brand)) {
      return 'image/heif';
    }
  }
  if (buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  return null;
}

/**
 * Guarda un comprobante con un nombre UUID único bajo `<base>/<tenantId>/`.
 * @returns Ruta relativa a la base (`<tenantId>/<uuid>.<ext>`), apta para persistir en base de datos.
 */
export async function saveReceipt(fileBuffer: Buffer, tenantId: string, filename: string): Promise<string> {
  if (!UUID_PATTERN.test(tenantId)) {
    throw new StorageError('Identificador de tenant inválido.', 'INVALID_TENANT');
  }

  const extension = path.extname(filename ?? '').toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(extension)) {
    throw new StorageError('Extensión de archivo no permitida.', 'INVALID_FILENAME');
  }
  const normalizedExtension = extension === '.jpeg' ? '.jpg' : extension;

  const relativePath = path.posix.join(tenantId, `${randomUUID()}${normalizedExtension}`);
  const absolutePath = resolveReceiptPath(relativePath);

  try {
    await mkdir(path.dirname(absolutePath), { recursive: true, mode: 0o775 });
    // flag 'wx': falla si el archivo ya existe (nunca sobrescribe evidencia).
    await writeFile(absolutePath, fileBuffer, { flag: 'wx', mode: 0o664 });
  } catch (error) {
    console.error('[storage] No se pudo escribir el comprobante:', error);
    throw new StorageError('No fue posible almacenar el comprobante.', 'WRITE_FAILED');
  }

  return relativePath;
}

/** Resuelve una ruta relativa a absoluta garantizando que no escape del directorio base (path traversal). */
export function resolveReceiptPath(relativePath: string): string {
  const base = getUploadBaseDir();
  const absolute = path.resolve(base, relativePath);
  if (absolute !== base && !absolute.startsWith(base + path.sep)) {
    throw new StorageError('Ruta de comprobante inválida.', 'INVALID_PATH');
  }
  return absolute;
}

/** Elimina un comprobante (best-effort; no lanza si ya no existe). */
export async function deleteReceipt(relativePath: string): Promise<void> {
  try {
    await unlink(resolveReceiptPath(relativePath));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.warn('[storage] No se pudo eliminar el comprobante:', error);
    }
  }
}
