import { Request, Response } from 'express';
import pool from '../db/pool';

interface CompraRow {
  id_compra: number;
  id_proveedor: number;
  id_usuario: number;
  fecha: Date;
  total: number;
  estado: 'pendiente' | 'recibida' | 'cancelada';
  proveedor_nombre?: string;
}

interface DetalleCompraRow {
  id_detalle: number;
  id_compra: number;
  id_producto: number;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
}

interface InventarioSaldoRow {
  id_inventario: number;
  cantidad: number;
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

export const listarCompras = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<CompraRow>(
      `
      SELECT c.id_compra, c.id_proveedor, c.id_usuario, c.fecha, c.total, c.estado,
             p.nombre AS proveedor_nombre
      FROM compras c
      INNER JOIN proveedores p ON p.id_proveedor = c.id_proveedor
      ORDER BY c.id_compra DESC
      `
    );

    res.json({ ok: true, data: rows });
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
      SELECT id_detalle, id_compra, id_producto, cantidad, precio_unitario, subtotal
      FROM detalle_compras
      WHERE id_compra = $1
      ORDER BY id_detalle
      `,
      [idCompra]
    );

    res.json({
      ok: true,
      data: {
        ...compraResult.rows[0],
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

  const { id_proveedor, fecha, detalle, id_bodega } = req.body as {
    id_proveedor?: number;
    fecha?: string;
    id_bodega?: number;
    detalle?: Array<{
      id_producto: number;
      cantidad: number;
      precio_unitario: number;
    }>;
  };

  if (!id_proveedor || !detalle || detalle.length === 0 || !id_bodega) {
    res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const total = detalle.reduce((acc, item) => {
      return acc + calcularSubtotal(item.cantidad, item.precio_unitario);
    }, 0);

    const compraResult = await client.query<CompraRow>(
      `
      INSERT INTO compras (id_proveedor, id_usuario, fecha, total, estado)
      VALUES ($1, $2, COALESCE($3, NOW()), $4, 'pendiente')
      RETURNING id_compra, id_proveedor, id_usuario, fecha, total, estado
      `,
      [id_proveedor, req.usuario.id_usuario, fecha ?? null, total]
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

    res.status(201).json({ ok: true, data: { ...compra, id_bodega, detalle: detalleRows } });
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

  if (!id_bodega) {
    res.status(400).json({ ok: false, mensaje: 'Id de bodega requerido' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const compraResult = await client.query<CompraRow>(
      'SELECT id_compra, estado FROM compras WHERE id_compra = $1 FOR UPDATE',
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

    await client.query(
      'UPDATE compras SET estado = $1 WHERE id_compra = $2',
      ['recibida', idCompra]
    );

    const detalleResult = await client.query<DetalleCompraRow>(
      `
      SELECT id_detalle, id_compra, id_producto, cantidad, precio_unitario, subtotal
      FROM detalle_compras
      WHERE id_compra = $1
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
        [item.id_producto, id_bodega]
      );

      if (inventarioResult.rows.length === 0) {
        await client.query('ROLLBACK');
        res.status(400).json({ ok: false, mensaje: 'Inventario no encontrado' });
        return;
      }

      const saldoAnterior = inventarioResult.rows[0].cantidad;
      const saldoActual = saldoAnterior + item.cantidad;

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
          id_usuario
        )
        VALUES ($1, 'entrada', $2, $3, $4, 'compra', $5)
        `,
        [
          inventarioResult.rows[0].id_inventario,
          item.cantidad,
          saldoAnterior,
          saldoActual,
          req.usuario.id_usuario,
        ]
      );
    }

    await client.query('COMMIT');

    res.json({ ok: true, data: { id_compra: idCompra, estado: 'recibida' } });
  } catch {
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
      RETURNING id_compra, id_proveedor, id_usuario, fecha, total, estado
      `,
      [idCompra]
    );

    if (rows.length === 0) {
      res.status(400).json({ ok: false, mensaje: 'Compra no pendiente' });
      return;
    }

    res.json({ ok: true, data: rows[0] });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al cancelar compra' });
  }
};
