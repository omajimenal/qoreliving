import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { jwtVerify } from 'jose';
import { getSessionSecretForAuth } from '@/shared/lib/cluster-context';
import { getStorageDriver, type StorageFolder } from '@/shared/lib/storage';

export const dynamic = 'force-dynamic';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

function validateMagicBytes(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mimeType === 'application/pdf') {
    return (
      buffer[0] === 0x25 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x44 &&
      buffer[3] === 0x46 // %PDF
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    );
  }
  return false;
}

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

    let payload: any;
    try {
      const verified = await jwtVerify(bearerToken, getSessionSecretForAuth());
      payload = verified.payload;
    } catch {
      return NextResponse.json(
        { error: 'Token de sesión inválido o caducado.' },
        { status: 401 }
      );
    }

    const tenantId = typeof payload?.tenant_id === 'string' && payload.tenant_id
      ? payload.tenant_id
      : '10000000-0000-4000-8000-000000000001';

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

    // 5. Conversión a Buffer y validación de Magic Bytes
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!validateMagicBytes(buffer, file.type)) {
      return NextResponse.json(
        { error: 'Contenido del archivo no coincide con el tipo MIME declarado (magic bytes inválidos).' },
        { status: 400 }
      );
    }

    const folder: StorageFolder = ['tickets', 'receipts', 'parcels', 'amenities', 'expenses'].includes(folderInput)
      ? folderInput
      : 'tickets';

    const driver = getStorageDriver();
    const result = await driver.save(buffer, {
      folder,
      tenantId,
      filename: file.name,
      mimeType: file.type,
    });

    return NextResponse.json({ url: result.url, relativePath: result.relativePath });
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
