import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { ReadFileResult, SaveFileOptions, SaveFileResult, StorageDriver } from './types';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_EXTENSIONS = new Set<string>(['.jpg', '.jpeg', '.png', '.webp', '.heic', '.heif', '.pdf']);

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.pdf': 'application/pdf',
};

export class LocalStorageDriver implements StorageDriver {
  private baseDir: string;

  constructor(customBaseDir?: string) {
    if (customBaseDir) {
      this.baseDir = path.resolve(customBaseDir);
    } else {
      const configured = process.env.UPLOAD_DIR?.trim();
      if (configured) {
        // Si UPLOAD_DIR apunta específicamente a receipts (como en compose actual),
        // la base de uploads general es el directorio padre
        if (configured.endsWith('/receipts') || configured.endsWith('\\receipts')) {
          this.baseDir = path.dirname(path.resolve(configured));
        } else {
          this.baseDir = path.resolve(configured);
        }
      } else if (process.env.NODE_ENV === 'production') {
        this.baseDir = '/app/uploads';
      } else {
        this.baseDir = path.resolve(process.cwd(), 'uploads');
      }
    }
  }

  getBaseDir(): string {
    return this.baseDir;
  }

  private sanitizeAndResolvePath(relativePath: string): string {
    // Protección contra path traversal: rechazar segmentos vacíos o con '..'
    const normalized = path.posix.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, '');
    if (normalized.includes('..') || normalized.includes('\0')) {
      throw new Error('Ruta de archivo inválida o intento de path traversal detectado.');
    }

    const absolutePath = path.resolve(this.baseDir, normalized);
    // Garantizar que la ruta absoluta resuelta permanece estrictamente bajo baseDir
    if (!absolutePath.startsWith(this.baseDir)) {
      throw new Error('Acceso a archivo fuera del directorio de almacenamiento prohibido.');
    }
    return absolutePath;
  }

  async save(buffer: Buffer, options: SaveFileOptions): Promise<SaveFileResult> {
    const { folder, tenantId, filename, mimeType } = options;

    if (!UUID_PATTERN.test(tenantId)) {
      throw new Error('Identificador de organización (tenantId) inválido.');
    }

    const cleanFolder = folder.replace(/[^a-zA-Z0-9_-]/g, '').toLowerCase() || 'general';
    const ext = path.extname(filename || '').toLowerCase();
    const normalizedExt = ext === '.jpeg' ? '.jpg' : ext;

    if (!ALLOWED_EXTENSIONS.has(normalizedExt)) {
      throw new Error(`Extensión de archivo no permitida (${ext}). Permitidas: JPG, PNG, WEBP, PDF, HEIC.`);
    }

    const fileId = randomUUID();
    const relativePath = path.posix.join(cleanFolder, tenantId, `${fileId}${normalizedExt}`);
    const absolutePath = this.sanitizeAndResolvePath(relativePath);

    await mkdir(path.dirname(absolutePath), { recursive: true, mode: 0o775 });
    await writeFile(absolutePath, buffer, { flag: 'wx', mode: 0o664 });

    const url = `/api/files/${relativePath}`;
    return { relativePath, url };
  }

  async read(relativePath: string): Promise<ReadFileResult> {
    const absolutePath = this.sanitizeAndResolvePath(relativePath);
    const buffer = await readFile(absolutePath);
    const ext = path.extname(absolutePath).toLowerCase();
    const mimeType = MIME_BY_EXT[ext] || 'application/octet-stream';
    return { buffer, mimeType };
  }

  async delete(relativePath: string): Promise<void> {
    try {
      const absolutePath = this.sanitizeAndResolvePath(relativePath);
      await unlink(absolutePath);
    } catch (err: any) {
      if (err?.code !== 'ENOENT') {
        throw err;
      }
    }
  }
}
