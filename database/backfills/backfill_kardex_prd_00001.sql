-- Backfill kardex context for PRD-00001
-- Run this after the kardex context columns exist in Supabase.
-- It fills historical provider/client and branch data for the product PRD-00001
-- by matching movement order against purchase/sale detail order.

ALTER TABLE kardex
ADD COLUMN IF NOT EXISTS referencia_tipo TEXT,
ADD COLUMN IF NOT EXISTS referencia_id INTEGER,
ADD COLUMN IF NOT EXISTS tercero_tipo TEXT,
ADD COLUMN IF NOT EXISTS tercero_nombre TEXT,
ADD COLUMN IF NOT EXISTS sucursal_nombre TEXT;

BEGIN;

WITH target_product AS (
  SELECT id_producto
  FROM productos
  WHERE ('PRD-' || LPAD(id_producto::text, 5, '0')) = 'PRD-00001'
),
kardex_entradas AS (
  SELECT
    k.id_kardex,
    ROW_NUMBER() OVER (ORDER BY k.created_at, k.id_kardex) AS rn,
    s.nombre AS sucursal_nombre_kardex
  FROM kardex k
  INNER JOIN inventario i ON i.id_inventario = k.id_inventario
  INNER JOIN bodegas b ON b.id_bodega = i.id_bodega
  INNER JOIN sucursales s ON s.id_sucursal = b.id_sucursal
  INNER JOIN target_product tp ON tp.id_producto = i.id_producto
  WHERE k.tipo_movimiento = 'entrada'
    AND k.motivo = 'compra'
    AND (k.referencia_id IS NULL OR k.tercero_nombre IS NULL)
),
compras_ordenadas AS (
  SELECT
    dc.id_detalle,
    c.id_compra,
    ROW_NUMBER() OVER (ORDER BY c.fecha, c.id_compra, dc.id_detalle) AS rn,
    p.nombre AS proveedor_nombre,
    s.nombre AS sucursal_nombre_compra
  FROM detalle_compras dc
  INNER JOIN compras c ON c.id_compra = dc.id_compra
  INNER JOIN proveedores p ON p.id_proveedor = c.id_proveedor
  LEFT JOIN bodegas b_compra ON b_compra.id_bodega = c.id_bodega
  LEFT JOIN sucursales s ON s.id_sucursal = b_compra.id_sucursal
  INNER JOIN target_product tp ON tp.id_producto = dc.id_producto
)
UPDATE kardex k
SET
  referencia_tipo = 'compra',
  referencia_id = co.id_compra,
  tercero_tipo = 'Proveedor',
  tercero_nombre = co.proveedor_nombre,
  sucursal_nombre = COALESCE(co.sucursal_nombre_compra, ke.sucursal_nombre_kardex, k.sucursal_nombre)
FROM kardex_entradas ke
INNER JOIN compras_ordenadas co ON co.rn = ke.rn
WHERE k.id_kardex = ke.id_kardex;

WITH target_product AS (
  SELECT id_producto
  FROM productos
  WHERE ('PRD-' || LPAD(id_producto::text, 5, '0')) = 'PRD-00001'
),
kardex_salidas AS (
  SELECT
    k.id_kardex,
    ROW_NUMBER() OVER (ORDER BY k.created_at, k.id_kardex) AS rn
  FROM kardex k
  INNER JOIN inventario i ON i.id_inventario = k.id_inventario
  INNER JOIN target_product tp ON tp.id_producto = i.id_producto
  WHERE k.tipo_movimiento = 'salida'
    AND k.motivo = 'venta'
    AND (k.referencia_id IS NULL OR k.tercero_nombre IS NULL)
),
ventas_ordenadas AS (
  SELECT
    dv.id_detalle,
    v.id_venta,
    ROW_NUMBER() OVER (ORDER BY v.fecha, v.id_venta, dv.id_detalle) AS rn,
    concat_ws(' ', c.nombre, c.apellido) AS cliente_nombre,
    s.nombre AS sucursal_nombre
  FROM detalle_ventas dv
  INNER JOIN ventas v ON v.id_venta = dv.id_venta
  INNER JOIN clientes c ON c.id_cliente = v.id_cliente
  INNER JOIN sucursales s ON s.id_sucursal = v.id_sucursal
  INNER JOIN target_product tp ON tp.id_producto = dv.id_producto
)
UPDATE kardex k
SET
  referencia_tipo = 'venta',
  referencia_id = vo.id_venta,
  tercero_tipo = 'Cliente',
  tercero_nombre = vo.cliente_nombre,
  sucursal_nombre = COALESCE(vo.sucursal_nombre, k.sucursal_nombre)
FROM kardex_salidas ks
INNER JOIN ventas_ordenadas vo ON vo.rn = ks.rn
WHERE k.id_kardex = ks.id_kardex;

COMMIT;
