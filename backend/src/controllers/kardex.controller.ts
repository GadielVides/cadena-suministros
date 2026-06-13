import { Request, Response } from 'express';
import pool from '../db/pool';
import { codigoProducto } from '../utils/nomenclatura';
import { toNullableNumber } from '../utils/number.utils';

interface KardexRow {
  id_kardex: number;
  id_inventario: number;
  tipo_movimiento: string;
  cantidad: number;
  costo_unitario?: number | string | null;
  costo_total?: number | string | null;
  saldo_anterior: number;
  saldo_actual: number;
  motivo: string;
  id_usuario: number;
  created_at: Date;
  id_bodega: number;
  id_producto: number;
  bodega_nombre: string;
  producto_nombre: string;
  referencia_tipo?: string | null;
  referencia_id?: number | null;
  tercero_tipo?: string | null;
  tercero_nombre?: string | null;
  sucursal_nombre?: string | null;
  compra_tipo?: string | null;
  compra_numero_control?: string | null;
  compra_numero_importacion?: string | null;
  venta_numero_control?: string | null;
  codigo?: string;
}

interface InventarioSaldoRow {
  id_inventario: number;
  cantidad: number | string;
  id_producto: number;
  id_bodega?: number;
  producto_nombre?: string;
  bodega_nombre?: string;
}

const normalizeKardexRow = (row: KardexRow): KardexRow => {
  const idProducto = toNullableNumber(row.id_producto) ?? row.id_producto;
  const costoUnitario = toNullableNumber(row.costo_unitario);
  const costoTotal = toNullableNumber(row.costo_total);

  return {
    ...row,
    id_kardex: toNullableNumber(row.id_kardex) ?? row.id_kardex,
    id_inventario: toNullableNumber(row.id_inventario) ?? row.id_inventario,
    cantidad: toNullableNumber(row.cantidad) ?? 0,
    costo_unitario: costoUnitario,
    costo_total: costoTotal ?? (costoUnitario !== null ? Number((costoUnitario * (toNullableNumber(row.cantidad) ?? 0)).toFixed(2)) : null),
    saldo_anterior: toNullableNumber(row.saldo_anterior) ?? 0,
    saldo_actual: toNullableNumber(row.saldo_actual) ?? 0,
    id_usuario: toNullableNumber(row.id_usuario) ?? row.id_usuario,
    id_bodega: toNullableNumber(row.id_bodega) ?? row.id_bodega,
    id_producto: idProducto,
    referencia_id: toNullableNumber(row.referencia_id),
    referencia_tipo: row.referencia_tipo ?? null,
    tercero_tipo: row.tercero_tipo ?? null,
    tercero_nombre: row.tercero_nombre ?? null,
    sucursal_nombre: row.sucursal_nombre ?? null,
    compra_tipo: row.compra_tipo ?? null,
    compra_numero_control: row.compra_numero_control ?? null,
    compra_numero_importacion: row.compra_numero_importacion ?? null,
    venta_numero_control: row.venta_numero_control ?? null,
    codigo: codigoProducto(idProducto),
  };
};

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;
  if (!rawValue) return null;
  const parsed = parseInt(rawValue, 10);
  return isNaN(parsed) ? null : parsed;
};

const parseText = (value: string | string[] | undefined): string => {
  const rawValue = Array.isArray(value) ? value[0] : value;
  return rawValue ? rawValue.trim() : '';
};

const columnasExisten = async (tabla: string, columnas: string[]): Promise<boolean> => {
  const { rows } = await pool.query<{ count: string }>(
    `
    SELECT COUNT(*)::text AS count
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = $1
      AND column_name = ANY($2::text[])
    `,
    [tabla, columnas]
  );

  return Number(rows[0]?.count ?? '0') === columnas.length;
};

const buildKardexSelect = (includeContext: boolean, includeCosto: boolean): string => `
      SELECT
        k.id_kardex,
        k.id_inventario,
        k.tipo_movimiento,
        k.cantidad,
        ${includeCosto ? 'k.costo_unitario,' : 'NULL::numeric AS costo_unitario,'}
        ${includeCosto ? 'k.costo_total,' : 'NULL::numeric AS costo_total,'}
        k.saldo_anterior,
        k.saldo_actual,
        k.motivo,
        k.id_usuario,
        k.created_at,
        ${includeContext ? 'k.referencia_tipo,' : `NULL::text AS referencia_tipo,`}
        ${includeContext ? 'k.referencia_id,' : `NULL::integer AS referencia_id,`}
        ${includeContext ? 'k.tercero_tipo,' : `NULL::text AS tercero_tipo,`}
        ${includeContext ? 'k.tercero_nombre,' : `NULL::text AS tercero_nombre,`}
        ${includeContext ? 'k.sucursal_nombre,' : `NULL::text AS sucursal_nombre,`}
        ${includeContext ? 'c.tipo_compra AS compra_tipo,' : `NULL::text AS compra_tipo,`}
        ${includeContext ? 'c.numero_control AS compra_numero_control,' : `NULL::text AS compra_numero_control,`}
        ${includeContext ? 'c.numero_importacion AS compra_numero_importacion,' : `NULL::text AS compra_numero_importacion,`}
        ${includeContext ? 'v.numero_control AS venta_numero_control,' : `NULL::text AS venta_numero_control,`}
        i.id_bodega,
        i.id_producto,
        b.nombre AS bodega_nombre,
        p.nombre AS producto_nombre
      FROM kardex k
      INNER JOIN inventario i ON i.id_inventario = k.id_inventario
      INNER JOIN bodegas b ON b.id_bodega = i.id_bodega
      INNER JOIN productos p ON p.id_producto = i.id_producto
      ${includeContext ? "LEFT JOIN compras c ON c.id_compra = k.referencia_id AND k.referencia_tipo = 'compra'" : ''}
      ${includeContext ? "LEFT JOIN ventas v ON v.id_venta = k.referencia_id AND k.referencia_tipo IN ('venta', 'nota_credito')" : ''}
    `;

export const listarKardex = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const pagina = parseInt(String(req.query.pagina ?? '1'), 10);
    const limite = parseInt(String(req.query.limite ?? '20'), 10);
    const safePagina = Number.isNaN(pagina) || pagina < 1 ? 1 : pagina;
    const safeLimite = Number.isNaN(limite) || limite < 1 ? 20 : limite;
    const offset = (safePagina - 1) * safeLimite;
    const idBodega = parseId(req.query.id_bodega as string | string[] | undefined);
    const idProducto = parseId(req.query.id_producto as string | string[] | undefined);
    const q = parseText(req.query.q as string | string[] | undefined);
    const tieneCosto = await columnasExisten('kardex', ['costo_unitario', 'costo_total']);

    const where: string[] = [];
    const params: Array<number | string> = [];

    if (idBodega !== null) {
      params.push(idBodega);
      where.push(`i.id_bodega = $${params.length}`);
    }

    if (idProducto !== null) {
      params.push(idProducto);
      where.push(`i.id_producto = $${params.length}`);
    }

    if (q) {
      params.push(`%${q}%`);
      where.push(`(
        p.nombre ILIKE $${params.length}
        OR ('PRD-' || LPAD(i.id_producto::text, 5, '0')) ILIKE $${params.length}
      )`);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';

    const totalResult = await pool.query<{ total: string }>(
      `
      SELECT COUNT(*) AS total
      FROM kardex k
      INNER JOIN inventario i ON i.id_inventario = k.id_inventario
      INNER JOIN bodegas b ON b.id_bodega = i.id_bodega
      INNER JOIN productos p ON p.id_producto = i.id_producto
      ${whereSql}
      `,
      params
    );
    const total = Number.parseInt(totalResult.rows[0]?.total ?? '0', 10);

    let rows: KardexRow[] = [];

    try {
      const result = await pool.query<KardexRow>(
        `
        ${buildKardexSelect(true, tieneCosto)}
        ${whereSql}
        ORDER BY k.id_kardex DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, safeLimite, offset]
      );
      rows = result.rows;
    } catch (error) {
      const code = (error as { code?: string } | undefined)?.code;

      if (code !== '42703') {
        throw error;
      }

      const fallback = await pool.query<KardexRow>(
        `
        ${buildKardexSelect(false, tieneCosto)}
        ${whereSql}
        ORDER BY k.id_kardex DESC
        LIMIT $${params.length + 1} OFFSET $${params.length + 2}
        `,
        [...params, safeLimite, offset]
      );
      rows = fallback.rows;
    }

    res.json({
      ok: true,
      data: rows.map(normalizeKardexRow),
      total,
      pagina: safePagina,
      limite: safeLimite,
    });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar kardex' });
  }
};

export const listarKardexPorInventario = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idInventario = parseId(req.params.id_inventario);

    if (!idInventario) {
      res.status(400).json({ ok: false, mensaje: 'Id de inventario invalido' });
      return;
    }

    let rows: KardexRow[] = [];
    const tieneCosto = await columnasExisten('kardex', ['costo_unitario', 'costo_total']);

    try {
      const result = await pool.query<KardexRow>(
        `
        ${buildKardexSelect(true, tieneCosto)}
        WHERE k.id_inventario = $1
        ORDER BY k.id_kardex DESC
        `,
        [idInventario]
      );
      rows = result.rows;
    } catch (error) {
      const code = (error as { code?: string } | undefined)?.code;

      if (code !== '42703') {
        throw error;
      }

      const fallback = await pool.query<KardexRow>(
        `
        ${buildKardexSelect(false, tieneCosto)}
        WHERE k.id_inventario = $1
        ORDER BY k.id_kardex DESC
        `,
        [idInventario]
      );
      rows = fallback.rows;
    }

    res.json({ ok: true, data: rows.map(normalizeKardexRow) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar kardex' });
  }
};

export const crearAjusteKardex = async (
  req: Request,
  res: Response
): Promise<void> => {
  const { id_inventario, cantidad } = req.body as {
    id_inventario?: number;
    cantidad?: number;
  };

  if (!id_inventario || cantidad === undefined) {
    res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
    return;
  }

  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const inventarioResult = await client.query<InventarioSaldoRow>(
      `
      SELECT i.id_inventario, i.cantidad, i.id_producto, i.id_bodega,
             p.nombre AS producto_nombre,
             b.nombre AS bodega_nombre
      FROM inventario i
      INNER JOIN productos p ON p.id_producto = i.id_producto
      INNER JOIN bodegas b ON b.id_bodega = i.id_bodega
      WHERE i.id_inventario = $1
      FOR UPDATE
      `,
      [id_inventario]
    );

    if (inventarioResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Inventario no encontrado' });
      return;
    }

    const saldoAnterior = toNullableNumber(inventarioResult.rows[0].cantidad);
    const cantidadAjuste = toNullableNumber(cantidad);

    if (saldoAnterior === null || cantidadAjuste === null) {
      await client.query('ROLLBACK');
      res.status(500).json({ ok: false, mensaje: 'Error al normalizar cantidades de kardex' });
      return;
    }

    const saldoActual = saldoAnterior + cantidadAjuste;
    const costoUnitario = null;
    const costoTotal = null;

    const ubicacionResult = await client.query<{ sucursal_nombre: string }>(
      `
      SELECT s.nombre AS sucursal_nombre
      FROM inventario i
      INNER JOIN bodegas b ON b.id_bodega = i.id_bodega
      INNER JOIN sucursales s ON s.id_sucursal = b.id_sucursal
      WHERE i.id_inventario = $1
      `,
      [id_inventario]
    );

    const sucursalNombre = ubicacionResult.rows[0]?.sucursal_nombre ?? null;

    await client.query(
      'UPDATE inventario SET cantidad = $1 WHERE id_inventario = $2',
      [saldoActual, id_inventario]
    );

    const { rows } = await client.query<KardexRow>(
      `
      INSERT INTO kardex (
        id_inventario,
        tipo_movimiento,
        cantidad,
        saldo_anterior,
        saldo_actual,
        costo_unitario,
        costo_total,
        motivo,
        id_usuario,
        referencia_tipo,
        referencia_id,
        tercero_tipo,
        tercero_nombre,
        sucursal_nombre
      )
      VALUES ($1, 'ajuste', $2, $3, $4, $5, $6, 'ajuste', $7, 'ajuste', NULL, 'Sistema', 'Ajuste manual', $8)
      RETURNING id_kardex, id_inventario, tipo_movimiento, cantidad, costo_unitario, costo_total, saldo_anterior, saldo_actual, motivo, id_usuario, created_at,
                referencia_tipo, referencia_id, tercero_tipo, tercero_nombre, sucursal_nombre
      `,
      [id_inventario, cantidadAjuste, saldoAnterior, saldoActual, costoUnitario, costoTotal, req.usuario.id_usuario, sucursalNombre]
    );

    await client.query('COMMIT');

    res.status(201).json({
      ok: true,
      data: normalizeKardexRow({
        ...rows[0],
        id_bodega: inventarioResult.rows[0].id_bodega ?? 0,
        id_producto: inventarioResult.rows[0].id_producto,
        bodega_nombre: inventarioResult.rows[0].bodega_nombre ?? '',
        producto_nombre: inventarioResult.rows[0].producto_nombre ?? '',
      }),
    });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al ajustar inventario' });
  } finally {
    client.release();
  }
};
