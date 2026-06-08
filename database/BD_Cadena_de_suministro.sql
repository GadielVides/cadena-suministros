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
