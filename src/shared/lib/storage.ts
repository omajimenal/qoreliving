import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';

export const BUCKET_NAME = 'qoreliving-assets';

export function getSupabaseStorageClient() {
  if (!supabaseUrl || !supabaseServiceRoleKey) {
    throw new Error('Variables de entorno NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY son requeridas.');
  }

  return createClient(supabaseUrl, supabaseServiceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export type StorageFolder = 'tickets' | 'receipts' | 'parcels';

/**
 * Sube un buffer binario al bucket público qoreliving-assets en Supabase Storage
 * y retorna la URL pública permanente.
 */
export async function uploadToStorage(
  buffer: Buffer,
  filename: string,
  mimeType: string,
  folder: StorageFolder = 'tickets'
): Promise<string> {
  const supabase = getSupabaseStorageClient();

  // Asegurar que el bucket exista o crear si no existe (idempotente)
  try {
    const { data: buckets } = await supabase.storage.listBuckets();
    const bucketExists = buckets?.some((b) => b.name === BUCKET_NAME);
    if (!bucketExists) {
      await supabase.storage.createBucket(BUCKET_NAME, {
        public: true,
        fileSizeLimit: 10485760, // 10MB
      });
    }
  } catch (bucketErr) {
    // Si ya existe o falta permiso de listado, continuar al upload
    console.warn('Verificación de bucket:', bucketErr);
  }

  // Sanitizar nombre de archivo
  const cleanFilename = filename
    .replace(/[^a-zA-Z0-9._-]/g, '_')
    .toLowerCase();
  const filePath = `${folder}/${Date.now()}-${cleanFilename}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(filePath, buffer, {
      contentType: mimeType,
      upsert: true,
    });

  if (uploadError) {
    console.error('Error al subir asset a Supabase Storage:', uploadError);
    throw new Error(`Fallo al almacenar el archivo: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(filePath);

  if (!data?.publicUrl) {
    throw new Error('No fue posible obtener la URL pública del asset almacenado.');
  }

  return data.publicUrl;
}
