/**
 * Tipos y contratos para la capa de almacenamiento agnóstica de QoreLiving.
 */

export type StorageFolder = 'receipts' | 'tickets' | 'parcels' | 'amenities' | 'expenses';

export interface SaveFileOptions {
  folder: StorageFolder | string;
  tenantId: string;
  filename: string;
  mimeType: string;
}

export interface SaveFileResult {
  /** Ruta relativa estandarizada para persistir en BD: e.g. "tickets/10000000-.../uuid.jpg" */
  relativePath: string;
  /** URL pública o protegida del endpoint que sirve el archivo: e.g. "/api/files/tickets/10000000-.../uuid.jpg" */
  url: string;
}

export interface ReadFileResult {
  buffer: Buffer;
  mimeType: string;
}

export interface StorageDriver {
  save(buffer: Buffer, options: SaveFileOptions): Promise<SaveFileResult>;
  read(relativePath: string): Promise<ReadFileResult>;
  delete(relativePath: string): Promise<void>;
}
