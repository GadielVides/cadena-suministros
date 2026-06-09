-- Migration: add optional delivery coordinates to pedidos
-- Run this in Supabase before deploying the backend changes.
ALTER TABLE pedidos
ADD COLUMN latitud NUMERIC(10,7),
ADD COLUMN longitud NUMERIC(10,7),
ADD COLUMN lugar_legible TEXT;

-- Migration: persist the receiving warehouse in compras
-- Run this in Supabase after the compras backend update.
ALTER TABLE compras
ADD COLUMN id_bodega INTEGER;

-- Migration: add context to kardex movements
-- Run this in Supabase after the kardex backend update.
ALTER TABLE kardex
ADD COLUMN referencia_tipo TEXT,
ADD COLUMN referencia_id INTEGER,
ADD COLUMN tercero_tipo TEXT,
ADD COLUMN tercero_nombre TEXT,
ADD COLUMN sucursal_nombre TEXT;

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
ADD COLUMN agente_retencion BOOLEAN NOT NULL DEFAULT false;

-- Migration: preserve the exact emission datetime for ventas
-- Run this in Supabase after confirming that ventas.fecha is currently a DATE column.
-- This keeps historical dates but adds time support for future sales.
ALTER TABLE ventas
ALTER COLUMN fecha TYPE TIMESTAMPTZ
USING fecha::timestamptz;
