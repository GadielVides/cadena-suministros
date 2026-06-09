-- Backfill historical sales so legacy rows show document number and financial breakdown.
-- Run this in Supabase after the ventas DTE migration.

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS tipo_documento TEXT NOT NULL DEFAULT 'fcf';

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS subtotal NUMERIC(12,2) NOT NULL DEFAULT 0;

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS iva NUMERIC(12,2) NOT NULL DEFAULT 0;

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS retencion NUMERIC(12,2) NOT NULL DEFAULT 0;

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS total_pagar NUMERIC(12,2) NOT NULL DEFAULT 0;

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS codigo_generacion TEXT;

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS numero_control TEXT;

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS sello_recepcion TEXT;

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS documento_origen_id INTEGER;

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS cliente_agente_retencion BOOLEAN NOT NULL DEFAULT false;

UPDATE ventas v
SET
  tipo_documento = COALESCE(NULLIF(v.tipo_documento, ''), 'fcf'),
  subtotal = ROUND(COALESCE(v.total, 0) / 1.13, 2),
  iva = ROUND(ROUND(COALESCE(v.total, 0) / 1.13, 2) * 0.13, 2),
  retencion = 0,
  total_pagar = ROUND(COALESCE(v.total, 0), 2),
  codigo_generacion = COALESCE(
    NULLIF(v.codigo_generacion, ''),
    MD5(CONCAT('VENTA-', v.id_venta::text, '-', v.id_sucursal::text, '-BACKFILL'))
  ),
  numero_control = COALESCE(
    NULLIF(v.numero_control, ''),
    CONCAT(
      'DTE-',
      CASE COALESCE(NULLIF(v.tipo_documento, ''), 'fcf')
        WHEN 'ccf' THEN '03'
        WHEN 'nce' THEN '05'
        ELSE '01'
      END,
      '-S',
      LPAD(v.id_sucursal::text, 8, '0'),
      '-N',
      LPAD(v.id_venta::text, 15, '0')
    )
  )
WHERE
  COALESCE(NULLIF(v.numero_control, ''), '') = ''
  OR COALESCE(NULLIF(v.codigo_generacion, ''), '') = ''
  OR (
    COALESCE(v.subtotal, 0) = 0
    AND COALESCE(v.iva, 0) = 0
    AND COALESCE(v.retencion, 0) = 0
    AND COALESCE(v.total_pagar, 0) = 0
    AND COALESCE(v.total, 0) > 0
  );
