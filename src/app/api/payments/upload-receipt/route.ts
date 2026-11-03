import { NextResponse, type NextRequest } from 'next/server';
import { getApiSessionContext, isResidentContext } from '@/server/services/session.service';
import type { ReceiptApiErrorCode, UploadReceiptResponse } from '@/shared/types/receipts';
import { isTrackingKeyAlreadyUsed } from '@/server/services/receipt-duplicate.service';
import { extractReceiptData, ReceiptExtractionError } from '@/server/services/receipt-extractor.service';
import {
  deleteReceipt,
  detectReceiptMimeType,
  RECEIPT_MIME_EXTENSIONS,
  saveReceipt,
  StorageError,
} from '@/server/services/storage.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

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

    // 2. Validación del archivo (tamaño y tipo real por magic bytes)
    const formData = await request.formData();
    const file = formData.get('file');
    if (!(file instanceof File) || file.size === 0) {
      return fail(400, 'INVALID_FILE', 'Adjunta el comprobante de transferencia.');
    }
    if (file.size > MAX_FILE_SIZE_BYTES) {
      return fail(400, 'INVALID_FILE', 'El archivo excede el tamaño máximo de 5 MB.');
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const mimeType = detectReceiptMimeType(buffer);
    if (!mimeType) {
      return fail(400, 'INVALID_FILE', 'Formato no permitido. Se aceptan JPG, PNG, WEBP y PDF.');
    }

    // 3. Guardado en disco (la extensión se deriva del tipo real, no del nombre del cliente)
    savedPath = await saveReceipt(buffer, context.tenantId, `comprobante${RECEIPT_MIME_EXTENSIONS[mimeType]}`);

    // 4. Extracción y clasificación estricta con IA
    let data;
    try {
      data = await extractReceiptData(buffer, mimeType);
    } catch (extractionError) {
      console.error('[analyze-receipt] Error:', extractionError);
      if (savedPath) {
        await deleteReceipt(savedPath);
        savedPath = null;
      }

      if (extractionError instanceof ReceiptExtractionError && extractionError.code === 'NOT_A_RECEIPT') {
        return fail(
          422,
          'EXTRACTION_FAILED',
          'La imagen no corresponde a un comprobante de pago válido. Por favor sube la captura de tu transferencia bancaria.'
        );
      }

      const status =
        extractionError instanceof ReceiptExtractionError && extractionError.code === 'TIMEOUT'
          ? 504
          : 502;
      const message =
        extractionError instanceof ReceiptExtractionError
          ? extractionError.message
          : 'No fue posible analizar el comprobante. Intenta nuevamente.';
      return fail(status, 'EXTRACTION_FAILED', message);
    }

    // Solo activar fallback manual si la imagen SÍ es un comprobante válido (is_valid_receipt === true)
    // pero algún dato específico (como clave de rastreo, monto o banco) resultó ilegible.
    const hasMissingFields = !data.tracking_key || data.amount === null || !data.bank;
    const manualFallback = data.is_valid_receipt && hasMissingFields;
    const warning = manualFallback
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
