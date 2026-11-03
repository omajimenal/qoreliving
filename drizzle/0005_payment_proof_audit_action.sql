-- Conciliación bancaria con IA: estado PRE_CONCILIATED en payment_proofs.
ALTER TYPE proof_status ADD VALUE IF NOT EXISTS 'PRE_CONCILIATED';
