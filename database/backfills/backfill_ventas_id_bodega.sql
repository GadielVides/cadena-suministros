-- Backfill the original warehouse for sales.
-- Run this in Supabase after the ventas backend update.

ALTER TABLE ventas
ADD COLUMN IF NOT EXISTS id_bodega INTEGER;

UPDATE ventas v
SET id_bodega = src.id_bodega
FROM (
  SELECT
    k.referencia_id AS id_venta,
    MIN(inv.id_bodega)::int AS id_bodega
  FROM kardex k
  INNER JOIN inventario inv ON inv.id_inventario = k.id_inventario
  WHERE k.referencia_tipo = 'venta'
    AND k.referencia_id IS NOT NULL
  GROUP BY k.referencia_id
) src
WHERE src.id_venta = v.id_venta
  AND v.id_bodega IS NULL;
