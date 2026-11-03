import { NextResponse, type NextRequest } from 'next/server';
import sharp from 'sharp';
import { getApiSessionContext, isResidentContext } from '@/server/services/session.service';
import type { ReceiptApiErrorCode, UploadReceiptResponse } from '@/shared/types/receipts';
import { isTrackingKeyAlreadyUsed } from '@/server/services/receipt-duplicate.service';
import {
  extractReceiptData,
  ReceiptExtractionError,
  type ExtractedReceiptData,
} from '@/server/services/receipt-extractor.service';
import {
  deleteReceipt,
  detectReceiptMimeType,
  RECEIPT_MIME_EXTENSIONS,
  type ReceiptMimeType,
  saveReceipt,
  StorageError,
} from '@/server/services/storage.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB para fotos móviles de alta resolución

const CLIENT_MIME_FALLBACK: Record<string, ReceiptMimeType> = {
  'image/jpeg': 'image/jpeg',
  'image/jpg': 'image/jpeg',
  'image/png': 'image/png',
  'image/webp': 'image/webp',
  'image/heic': 'image/heic',
  'image/heif': 'image/heif',
  'application/pdf': 'application/pdf',
};

function detectMimeByFilename(name: string): ReceiptMimeType | null {
  const lower = (name || '').toLowerCase();
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.heic')) return 'image/heic';
  if (lower.endsWith('.heif')) return 'image/heif';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return null;
}

function fail(status: number, code: ReceiptApiErrorCode, message: string) {
  return NextResponse.json<UploadReceiptResponse>({ ok: false, code, message }, { status });
}

export async function POST(request: NextRequest) {
  let savedPath: string | null = null;
  try {
    // 1. Sesión del residente autenticado
    const context = await getApiSessionContext('resident');
    if (!context) return fail(401, 'UNAUTHORIZED', 'Sesión no válida. Inicia sesión nuevamente.');
    if (!isResidentContext(context)) {
      return fail(403, 'FORBIDDEN', 'Solo los residentes con una vivienda asignada pueden subir comprobantes.');
    }

    // 2. Validación del archivo (tamaño y tipo real / normalización iOS HEIC/HEIF -> JPEG)
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File) || file.size === 0) {
      return fail(400, 'INVALID_FILE', 'Adjunta el comprobante de transferencia.');
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return fail(400, 'INVALID_FILE', 'El archivo excede el tamaño máximo permitido (10 MB).');
    }

    let buffer: Buffer = Buffer.from(await file.arrayBuffer());
    let mimeType: ReceiptMimeType | null =
      detectReceiptMimeType(buffer) ||
      CLIENT_MIME_FALLBACK[file.type?.toLowerCase() ?? ''] ||
      detectMimeByFilename(file.name);

    // Si es una imagen (incluyendo HEIC/HEIF o sin magic bytes estándar), intentar normalizar a JPEG con sharp
    if (mimeType !== 'application/pdf') {
      try {
        if (!mimeType || mimeType === 'image/heic' || mimeType === 'image/heif') {
          const converted = await sharp(buffer).rotate().jpeg({ quality: 85 }).toBuffer();
          buffer = Buffer.from(converted);
          mimeType = 'image/jpeg';
        }
      } catch {
        // Si sharp no tiene decodificador HEIF compilado en el contenedor, mantener el buffer y su mimeType HEIC/HEIF
      }
    }

    if (!mimeType) {
      return fail(400, 'INVALID_FILE', 'Formato no permitido. Se aceptan JPG, PNG, WEBP, HEIC y PDF.');
    }

    // 3. Guardado en disco (la extensión se deriva del tipo detectado/normalizado)
    savedPath = await saveReceipt(buffer, context.tenantId, `comprobante${RECEIPT_MIME_EXTENSIONS[mimeType]}`);

    // 4. Extracción y clasificación estricta con IA (con timeout de 11s y fallback inmediato si tarda o falla la red)
    let data: ExtractedReceiptData = {
      is_valid_receipt: true,
      rejection_reason: null,
      tracking_key: null,
      amount: null,
      date: null,
      bank: null,
      sender_name: null,
    };
    let timedOutOrUnavailable = false;

    try {
      data = await extractReceiptData(buffer, mimeType);
    } catch (extractionError) {
      console.error('[analyze-receipt] Error:', extractionError);

      // Si Gemini respondió explícitamente que NO es un comprobante de pago (is_valid_receipt === false),
      // rechazamos el archivo y mantenemos al usuario en la pantalla de subida.
      if (extractionError instanceof ReceiptExtractionError && extractionError.code === 'NOT_A_RECEIPT') {
        if (savedPath) {
          await deleteReceipt(savedPath);
          savedPath = null;
        }
        return fail(
          422,
          'EXTRACTION_FAILED',
          'La imagen no corresponde a un comprobante de pago válido. Por favor sube la captura de tu transferencia bancaria.'
        );
      }

      // Si la llamada excedió el timeout de 10-12s o el proveedor devolvió 503/error de red,
      // NO bloqueamos al usuario ni borramos el archivo: activamos manualFallback de inmediato.
      timedOutOrUnavailable = true;
    }

    const hasMissingFields = !data.tracking_key || data.amount === null || !data.bank;
    const manualFallback = timedOutOrUnavailable || (data.is_valid_receipt && hasMissingFields);
    const warning = timedOutOrUnavailable
      ? 'El análisis automático tardó más de lo esperado. Tu comprobante ya quedó adjunto; por favor confirma o ingresa monto, banco y clave SPEI manualmente.'
      : manualFallback
      ? 'El comprobante es válido, pero algunos datos no fueron totalmente legibles. Por favor verifica o completa manualmente los campos faltantes abajo.'
      : undefined;

    // 5. Anti-fraude: clave de rastreo no utilizada previamente en la privada
    let duplicateChecked = false;
    if (data.tracking_key) {
      if (await isTrackingKeyAlreadyUsed(context.clusterId, data.tracking_key)) {
        await deleteReceipt(savedPath);
        return fail(
          409,
          'DUPLICATE_TRACKING_KEY',
          'Esta clave de rastreo ya fue registrada anteriormente. Si crees que es un error, contacta a la administración.'
        );
      }
      duplicateChecked = true;
    }

    // 6. Datos para confirmación visual del residente (aún no se registra ningún pago)
    return NextResponse.json<UploadReceiptResponse>({
      ok: true,
      receiptPath: savedPath,
      data,
      duplicateChecked,
      ...(manualFallback ? { manualFallback: true, warning } : {}),
    });
  } catch (error) {
    if (savedPath) await deleteReceipt(savedPath);

    if (error instanceof StorageError) {
      console.error('[upload-receipt] Error de almacenamiento:', error.code);
      return fail(500, 'STORAGE_FAILED', 'No fue posible guardar el comprobante. Intenta más tarde.');
    }
    console.error('[analyze-receipt] Error inesperado en upload-receipt:', error);
    return fail(500, 'INTERNAL_ERROR', 'Ocurrió un error inesperado al procesar el comprobante.');
  }
}
