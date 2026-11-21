-- Registro de reversión de pago en auditoría financiera.
ALTER TYPE "public"."financial_action_type" ADD VALUE IF NOT EXISTS 'PAYMENT_REVERSAL';
