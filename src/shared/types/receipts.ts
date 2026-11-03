import type { ExtractedReceiptData } from '@/server/services/receipt-extractor.service';

export type ReceiptApiErrorCode =
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'INVALID_FILE'
  | 'INVALID_INPUT'
  | 'DUPLICATE_TRACKING_KEY'
  | 'CHARGE_NOT_PAYABLE'
  | 'CHARGE_UNDER_REVIEW'
  | 'RECEIPT_NOT_FOUND'
  | 'EXTRACTION_FAILED'
  | 'STORAGE_FAILED'
  | 'INTERNAL_ERROR';

export type UploadReceiptResponse =
  | {
      ok: true;
      /** Ruta relativa del comprobante guardado; se reenvía al confirmar el pago. */
      receiptPath: string;
      data: ExtractedReceiptData;
      /** `false` si no se pudo leer la clave de rastreo y debe capturarse/verificarse manualmente. */
      duplicateChecked: boolean;
      /** `true` si la IA no pudo responder y se activó la captura manual de respaldo. */
      manualFallback?: boolean;
      /** Aviso informativo cuando se activa el modo manual. */
      warning?: string;
    }
  | { ok: false; code: ReceiptApiErrorCode; message: string };

export type ConfirmReceiptResponse =
  | { ok: true; paymentId: string }
  | { ok: false; code: ReceiptApiErrorCode; message: string };
