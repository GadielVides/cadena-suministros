import { Request, Response } from 'express';
import pool from '../db/pool';
import { generarNumeroImportacion } from '../utils/nomenclatura';
import { toNullableNumber } from '../utils/number.utils';

interface CompraRow {
  id_compra: number;
  id_proveedor: number;
  id_usuario: number;
  id_bodega: number | null;
  fecha: Date;
  total: number;
  estado: 'pendiente' | 'recibida' | 'cancelada';
  tipo_compra: 'local' | 'importacion_aerea' | 'importacion_maritima';
  codigo_generacion: string | null;
  numero_control: string | null;
  sello_recepcion: string | null;
  numero_importacion: string | null;
  numero_factura: string | null;
  proveedor_nombre?: string;
}

interface DetalleCompraRow {
  id_detalle: number;
  id_compra: number;
  id_producto: number;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  producto_nombre?: string;
}

interface InventarioSaldoRow {
  id_inventario: number;
  cantidad: number | string;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) {
    return null;
  }

  const parsed = Number.parseInt(rawValue, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

const calcularSubtotal = (cantidad: number, precioUnitario: number): number => {
  return Number((cantidad * precioUnitario).toFixed(2));
};

const normalizeCompraRow = (row: CompraRow): CompraRow => ({
  ...row,
  codigo_generacion: row.codigo_generacion ?? null,
  numero_control: row.numero_control ?? null,
  sello_recepcion: row.sello_recepcion ?? null,
  numero_importacion: row.numero_importacion ?? null,
  numero_factura: row.numero_factura ?? null,
});

export const listarCompras = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<CompraRow>(
      `
      SELECT c.id_compra, c.id_proveedor, c.id_usuario, c.fecha, c.total, c.estado,
             c.id_bodega, c.tipo_compra, c.codigo_generacion, c.numero_control, c.sello_recepcion,
             c.numero_importacion, c.numero_factura,
             p.nombre AS proveedor_nombre
      FROM compras c
      INNER JOIN proveedores p ON p.id_proveedor = c.id_proveedor
      ORDER BY c.id_compra DESC
      `
    );

    res.json({ ok: true, data: rows.map(normalizeCompraRow) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar compras' });
  }
};

export const obtenerCompra = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCompra = parseId(req.params.id);

    if (!idCompra) {
      res.status(400).json({ ok: false, mensaje: 'Id de compra invalido' });
      return;
    }

    const compraResult = await pool.query<CompraRow>(
      `
      SELECT c.id_compra, c.id_proveedor, c.id_usuario, c.fecha, c.total, c.estado,
             c.id_bodega, c.tipo_compra, c.codigo_generacion, c.numero_control, c.sello_recepcion,
             c.numero_importacion, c.numero_factura,
             p.nombre AS proveedor_nombre
      FROM compras c
      INNER JOIN proveedores p ON p.id_proveedor = c.id_proveedor
      WHERE c.id_compra = $1
      `,
      [idCompra]
    );

    if (compraResult.rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Compra no encontrada' });
      return;
    }

    const detalleResult = await pool.query<DetalleCompraRow>(
      `
      SELECT dc.id_detalle, dc.id_compra, dc.id_producto, dc.cantidad, dc.precio_unitario, dc.subtotal,
             p.nombre AS producto_nombre
      FROM detalle_compras dc
      INNER JOIN productos p ON p.id_producto = dc.id_producto
      WHERE dc.id_compra = $1
      ORDER BY id_detalle
      `,
      [idCompra]
    );

    res.json({
      ok: true,
      data: {
        ...normalizeCompraRow(compraResult.rows[0]),
        detalle: detalleResult.rows,
      },
    });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener compra' });
  }
};

export const crearCompra = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const { id_proveedor, fecha, detalle, id_bodega, tipo_compra, codigo_generacion, numero_control, sello_recepcion, numero_factura } = req.body as {
    id_proveedor?: number;
    fecha?: string;
    id_bodega?: number | null;
    tipo_compra?: 'local' | 'importacion_aerea' | 'importacion_maritima';
    codigo_generacion?: string | null;
    numero_control?: string | null;
    sello_recepcion?: string | null;
    numero_factura?: string | null;
    detalle?: Array<{
      id_producto: number;
      cantidad: number;
      precio_unitario: number;
    }>;
  };

  if (!id_proveedor || !detalle || detalle.length === 0) {
    res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
    return;
  }

  const tipoCompra = tipo_compra ?? 'local';

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const total = detalle.reduce((acc, item) => {
      return acc + calcularSubtotal(item.cantidad, item.precio_unitario);
    }, 0);

    const numeroImportacion =
      tipoCompra === 'importacion_aerea' || tipoCompra === 'importacion_maritima'
        ? generarNumeroImportacion(
            tipoCompra,
            Number(
              (
                await client.query<{ total: string }>(
                  `SELECT COUNT(*) AS total
                   FROM compras
                   WHERE tipo_compra = $1
                     AND EXTRACT(YEAR FROM fecha) = EXTRACT(YEAR FROM NOW())`,
                  [tipoCompra]
                )
              ).rows[0]?.total ?? '0'
            ) + 1
          )
        : null;

    const compraResult = await client.query<CompraRow>(
      `
      INSERT INTO compras (
        id_proveedor,
        id_usuario,
        id_bodega,
        fecha,
        total,
        estado,
        tipo_compra,
        codigo_generacion,
        numero_control,
        sello_recepcion,
        numero_importacion,
        numero_factura
      )
      VALUES ($1, $2, $3, COALESCE($4, NOW()), $5, 'pendiente', $6, $7, $8, $9, $10, $11)
      RETURNING id_compra, id_proveedor, id_usuario, fecha, total, estado,
                id_bodega, tipo_compra, codigo_generacion, numero_control, sello_recepcion,
                numero_importacion, numero_factura
      `,
      [
        id_proveedor,
        req.usuario.id_usuario,
        id_bodega ?? null,
        fecha ?? null,
        total,
        tipoCompra,
        codigo_generacion ?? null,
        numero_control ?? null,
        sello_recepcion ?? null,
        numeroImportacion,
        numero_factura ?? null,
      ]
    );

    const compra = compraResult.rows[0];

    const detalleRows: DetalleCompraRow[] = [];

    for (const item of detalle) {
      const subtotal = calcularSubtotal(item.cantidad, item.precio_unitario);

      const detalleResult = await client.query<DetalleCompraRow>(
        `
        INSERT INTO detalle_compras (id_compra, id_producto, cantidad, precio_unitario, subtotal)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id_detalle, id_compra, id_producto, cantidad, precio_unitario, subtotal
        `,
        [compra.id_compra, item.id_producto, item.cantidad, item.precio_unitario, subtotal]
      );

      detalleRows.push(detalleResult.rows[0]);
    }

    await client.query('COMMIT');

    res.status(201).json({
      ok: true,
      data: {
        ...normalizeCompraRow(compra),
        detalle: detalleRows,
      },
    });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al crear compra' });
  } finally {
    client.release();
  }
};

export const recibirCompra = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const idCompra = parseId(req.params.id);
  const { id_bodega } = req.body as { id_bodega?: number };

  if (!idCompra) {
    res.status(400).json({ ok: false, mensaje: 'Id de compra invalido' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const compraResult = await client.query<CompraRow>(
      `
      SELECT c.id_compra, c.id_bodega, c.estado, c.tipo_compra, c.codigo_generacion, c.numero_control, c.sello_recepcion, c.numero_importacion, c.numero_factura,
             p.nombre AS proveedor_nombre
      FROM compras c
      INNER JOIN proveedores p ON p.id_proveedor = c.id_proveedor
      WHERE c.id_compra = $1
      FOR UPDATE
      `,
      [idCompra]
    );

    if (compraResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Compra no encontrada' });
      return;
    }

    if (compraResult.rows[0].estado !== 'pendiente') {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'Compra no pendiente' });
      return;
    }

    const idBodegaDestino = id_bodega ?? compraResult.rows[0].id_bodega;

    if (!idBodegaDestino) {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'Id de bodega requerido' });
      return;
    }

    const sucursalResult = await client.query<{ sucursal_nombre: string }>(
      `
      SELECT s.nombre AS sucursal_nombre
      FROM bodegas b
      INNER JOIN sucursales s ON s.id_sucursal = b.id_sucursal
      WHERE b.id_bodega = $1
      `,
      [idBodegaDestino]
    );

    const sucursalNombre = sucursalResult.rows[0]?.sucursal_nombre ?? null;
    const terceroNombre = compraResult.rows[0].proveedor_nombre ?? null;

    await client.query(
      'UPDATE compras SET estado = $1 WHERE id_compra = $2',
      ['recibida', idCompra]
    );

    const detalleResult = await client.query<DetalleCompraRow>(
      `
      SELECT dc.id_detalle, dc.id_compra, dc.id_producto, dc.cantidad, dc.precio_unitario, dc.subtotal,
             p.nombre AS producto_nombre
      FROM detalle_compras dc
      INNER JOIN productos p ON p.id_producto = dc.id_producto
      WHERE dc.id_compra = $1
      ORDER BY id_detalle
      `,
      [idCompra]
    );

    for (const item of detalleResult.rows) {
      const inventarioResult = await client.query<InventarioSaldoRow>(
        `
        SELECT id_inventario, cantidad
        FROM inventario
        WHERE id_producto = $1 AND id_bodega = $2
        FOR UPDATE
        `,
        [item.id_producto, idBodegaDestino]
      );

      if (inventarioResult.rows.length === 0) {
        await client.query('ROLLBACK');
        res.status(400).json({ ok: false, mensaje: 'Inventario no encontrado' });
        return;
      }

      const saldoAnterior = toNullableNumber(inventarioResult.rows[0].cantidad);
      const cantidad = toNullableNumber(item.cantidad);

      if (saldoAnterior === null || cantidad === null) {
        await client.query('ROLLBACK');
        res.status(500).json({ ok: false, mensaje: 'Error al normalizar cantidades de compra' });
        return;
      }

      const saldoActual = saldoAnterior + cantidad;

      await client.query(
        'UPDATE inventario SET cantidad = $1 WHERE id_inventario = $2',
        [saldoActual, inventarioResult.rows[0].id_inventario]
      );

      await client.query(
        `
        INSERT INTO kardex (
          id_inventario,
          tipo_movimiento,
          cantidad,
          saldo_anterior,
          saldo_actual,
          motivo,
          id_usuario,
          referencia_tipo,
          referencia_id,
          tercero_tipo,
          tercero_nombre,
          sucursal_nombre
        )
        VALUES ($1, 'entrada', $2, $3, $4, 'compra', $5, 'compra', $6, 'Proveedor', $7, $8)
        `,
        [
          inventarioResult.rows[0].id_inventario,
          cantidad,
          saldoAnterior,
          saldoActual,
          req.usuario.id_usuario,
          idCompra,
          terceroNombre,
          sucursalNombre,
        ]
      );
    }

    await client.query('COMMIT');

    res.json({
      ok: true,
      data: {
        id_compra: idCompra,
        estado: 'recibida',
      },
    });
  } catch (error) {
    console.error('Error al recibir compra', error);
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al recibir compra' });
  } finally {
    client.release();
  }
};

export const cancelarCompra = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCompra = parseId(req.params.id);

    if (!idCompra) {
      res.status(400).json({ ok: false, mensaje: 'Id de compra invalido' });
      return;
    }

    const { rows } = await pool.query<CompraRow>(
      `
      UPDATE compras
      SET estado = 'cancelada'
      WHERE id_compra = $1 AND estado = 'pendiente'
      RETURNING id_compra, id_proveedor, id_usuario, fecha, total, estado,
                id_bodega, tipo_compra, codigo_generacion, numero_control, sello_recepcion,
                numero_importacion, numero_factura
      `,
      [idCompra]
    );

    if (rows.length === 0) {
      res.status(400).json({ ok: false, mensaje: 'Compra no pendiente' });
      return;
    }

    res.json({ ok: true, data: normalizeCompraRow(rows[0]) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al cancelar compra' });
  }
};
