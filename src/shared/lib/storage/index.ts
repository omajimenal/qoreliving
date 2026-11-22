/**
 * Capa unificada de almacenamiento agnóstica de infraestructura.
 * Soporta almacenamiento en disco local (por defecto) y contratos para Azure Blob Storage.
 */

import { LocalStorageDriver } from './local-driver';
import type { StorageDriver, StorageFolder } from './types';

export * from './types';
export * from './local-driver';

let activeDriver: StorageDriver | null = null;

export function getStorageDriver(): StorageDriver {
  if (activeDriver) return activeDriver;

  const driverType = process.env.STORAGE_DRIVER?.toLowerCase() || 'local';

  switch (driverType) {
    case 'local':
    default:
      activeDriver = new LocalStorageDriver();
      return activeDriver;

    case 'azure':
      /**
       * NOTA DE ARQUITECTURA PARA MIGRACIÓN A AZURE BLOB STORAGE:
       * Para activar el driver Azure cuando la infraestructura migre a Azure:
       * 1. Instalar paquete oficial: `npm install @azure/storage-blob`
       * 2. Configurar variables de entorno en App Service / Container Apps:
       *    - AZURE_STORAGE_CONNECTION_STRING
       *    - AZURE_STORAGE_CONTAINER_NAME (ej. "qoreliving-uploads")
       * 3. Crear `src/shared/lib/storage/azure-driver.ts` implementando `StorageDriver`:
       *    - save: `blobClient.uploadData(buffer, { blobHTTPHeaders: { blobContentType: mimeType } })`
       *    - read: `blobClient.downloadToBuffer()`
       *    - delete: `blobClient.deleteIfExists()`
       */
      throw new Error('Driver Azure Blob no está configurado en este entorno. Usa STORAGE_DRIVER=local.');
  }
}

/**
 * Función helper retrocompatible para subida de archivos (reemplaza llamada legacy a Supabase).
 */
export async function uploadToStorage(
  buffer: Buffer,
  filename: string,
  mimeType: string,
  folder: StorageFolder = 'tickets',
  tenantId?: string
): Promise<string> {
  const effectiveTenantId = tenantId || '10000000-0000-4000-8000-000000000001';
  const driver = getStorageDriver();
  const result = await driver.save(buffer, {
    folder,
    tenantId: effectiveTenantId,
    filename,
    mimeType,
  });
  return result.url;
}
