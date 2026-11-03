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

    // 4. Extracción con IA con fallback seguro a captura manual si la IA falla o no está disponible
    let data = {
      tracking_key: null as string | null,
      amount: null as number | null,
      date: null as string | null,
      bank: null as string | null,
      sender_name: null as string | null,
    };
    let manualFallback = false;
    let warning: string | undefined;

    try {
      data = await extractReceiptData(buffer, mimeType);
    } catch (extractionError) {
      console.error('[analyze-receipt] Error:', extractionError);
      manualFallback = true;
      warning =
        extractionError instanceof ReceiptExtractionError && extractionError.code === 'NOT_A_RECEIPT'
          ? 'No pudimos leer automáticamente los datos de la imagen. Por favor verifica o ingresa monto, banco y clave SPEI manualmente.'
          : 'La lectura automática con IA no estuvo disponible en este momento. Puedes continuar ingresando monto, banco y clave SPEI manualmente.';
    }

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
