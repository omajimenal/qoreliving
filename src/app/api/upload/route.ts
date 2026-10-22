import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { getSessionSecretForAuth } from '@/shared/lib/cluster-context';
import { uploadToStorage, type StorageFolder } from '@/shared/lib/storage';

export const dynamic = 'force-dynamic';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(req: NextRequest) {
  try {
    // 1. Verificación de sesión autenticada
    const cookieStore = await cookies();
    const token = cookieStore.get('qoreliving_session')?.value;
    const authHeader = req.headers.get('authorization');
    const bearerToken = authHeader?.startsWith('Bearer ') ? authHeader.slice(7) : token;

    if (!bearerToken) {
      return NextResponse.json(
        { error: 'No autorizado. Se requiere sesión activa para subir assets.' },
        { status: 401 }
      );
    }

    try {
      await jwtVerify(bearerToken, getSessionSecretForAuth());
    } catch {
      return NextResponse.json(
        { error: 'Token de sesión inválido o caducado.' },
        { status: 401 }
      );
    }

    // 2. Extracción de FormData
    const formData = await req.formData();
    const file = formData.get('file');
    const folderInput = String(formData.get('folder') || 'tickets') as StorageFolder;

    if (!file || !(file instanceof File)) {
      return NextResponse.json(
        { error: 'No se adjuntó ningún archivo válido.' },
        { status: 400 }
      );
    }

    // 3. Validación de Tipo MIME
    if (!ALLOWED_MIME_TYPES.has(file.type)) {
      return NextResponse.json(
        {
          error: `Formato de archivo no permitido (${file.type}). Se aceptan JPEG, PNG, WEBP y PDF.`,
        },
        { status: 400 }
      );
    }

    // 4. Validación de Tamaño (máximo 5MB)
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: 'El archivo excede el tamaño máximo permitido de 5 MB.' },
        { status: 400 }
      );
    }

    // 5. Conversión a Buffer y subida a Supabase Storage
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const folder: StorageFolder = ['tickets', 'receipts', 'parcels'].includes(folderInput)
      ? folderInput
      : 'tickets';

    const url = await uploadToStorage(buffer, file.name, file.type, folder);

    return NextResponse.json({ url });
  } catch (error) {
    console.error('Error en Route Handler /api/upload:', error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : 'Ocurrió un error inesperado al procesar la subida del asset.',
      },
      { status: 500 }
    );
  }
}
