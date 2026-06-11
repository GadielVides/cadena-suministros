-- Migration: add optional delivery coordinates to pedidos
-- Run this in Supabase before deploying the backend changes.
ALTER TABLE pedidos
ADD COLUMN latitud NUMERIC(10,7),
ADD COLUMN longitud NUMERIC(10,7),
ADD COLUMN lugar_legible TEXT;

-- Migration: persist the receiving warehouse in compras
-- Run this in Supabase after the compras backend update.
ALTER TABLE compras
ADD COLUMN id_bodega INTEGER,
ADD COLUMN condicion_pago TEXT NOT NULL DEFAULT 'contado',
ADD COLUMN terminos_credito TEXT;

-- Migration: add purchase document fields and import metadata
-- Run this in Supabase before creating compras with auto-generated document numbers.
ALTER TABLE compras
ADD COLUMN IF NOT EXISTS tipo_compra TEXT NOT NULL DEFAULT 'local',
ADD COLUMN IF NOT EXISTS tipo_documento TEXT NOT NULL DEFAULT 'fcf',
ADD COLUMN IF NOT EXISTS numero_importacion TEXT,
ADD COLUMN IF NOT EXISTS codigo_generacion TEXT,
ADD COLUMN IF NOT EXISTS numero_control TEXT,
ADD COLUMN IF NOT EXISTS sello_recepcion TEXT,
ADD COLUMN IF NOT EXISTS numero_factura TEXT;

ALTER TABLE compras
ALTER COLUMN numero_importacion DROP NOT NULL,
ALTER COLUMN codigo_generacion DROP NOT NULL,
ALTER COLUMN numero_control DROP NOT NULL,
ALTER COLUMN sello_recepcion DROP NOT NULL,
ALTER COLUMN numero_factura DROP NOT NULL;

-- Migration: extend compra_estado enum for the new workflow
-- Run this in Supabase if compras.estado is still constrained by compra_estado.
DO $$
BEGIN
  ALTER TYPE compra_estado ADD VALUE IF NOT EXISTS 'solicitado';
  ALTER TYPE compra_estado ADD VALUE IF NOT EXISTS 'pendiente';
  ALTER TYPE compra_estado ADD VALUE IF NOT EXISTS 'en_transito';
  ALTER TYPE compra_estado ADD VALUE IF NOT EXISTS 'recibida';
  ALTER TYPE compra_estado ADD VALUE IF NOT EXISTS 'anulada';
END $$;

-- Migration: add context to kardex movements
-- Run this in Supabase after the kardex backend update.
ALTER TABLE kardex
ADD COLUMN referencia_tipo TEXT,
ADD COLUMN referencia_id INTEGER,
ADD COLUMN tercero_tipo TEXT,
ADD COLUMN tercero_nombre TEXT,
ADD COLUMN sucursal_nombre TEXT,
ADD COLUMN IF NOT EXISTS costo_unitario NUMERIC(12,2),
ADD COLUMN IF NOT EXISTS costo_total NUMERIC(12,2);

-- Migration: add document type and tax breakdown to ventas
-- Run this in Supabase after the ventas backend update.
ALTER TABLE ventas
ADD COLUMN tipo_documento TEXT NOT NULL DEFAULT 'fcf',
ADD COLUMN subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
ADD COLUMN iva NUMERIC(12,2) NOT NULL DEFAULT 0,
ADD COLUMN retencion NUMERIC(12,2) NOT NULL DEFAULT 0,
ADD COLUMN total_pagar NUMERIC(12,2) NOT NULL DEFAULT 0,
ADD COLUMN documento_origen_id INTEGER,
ADD COLUMN cliente_agente_retencion BOOLEAN NOT NULL DEFAULT false;

-- Migration: add retention flag to clientes
-- Run this in Supabase after the clientes backend update.
ALTER TABLE clientes
ADD COLUMN IF NOT EXISTS agente_retencion BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN IF NOT EXISTS sobrenombre TEXT,
ADD COLUMN IF NOT EXISTS latitud NUMERIC(10,7),
ADD COLUMN IF NOT EXISTS longitud NUMERIC(10,7);

-- Migration: preserve the exact emission datetime for ventas
-- Run this in Supabase after confirming that ventas.fecha is currently a DATE column.
-- This keeps historical dates but adds time support for future sales.
ALTER TABLE ventas
ALTER COLUMN fecha TYPE TIMESTAMPTZ
USING fecha::timestamptz;
