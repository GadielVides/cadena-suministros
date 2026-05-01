import { Request, Response } from 'express';
import pool from '../db/pool';

interface VentaRow {
  id_venta: number;
  id_cliente: number;
  id_usuario: number;
  id_sucursal: number;
  fecha: Date;
  total: number;
  estado: string;
  cliente_nombre?: string;
  cliente_apellido?: string;
}

interface DetalleVentaRow {
  id_detalle: number;
  id_venta: number;
  id_producto: number;
  cantidad: number;
  precio_unitario: number;
  costo_unitario: number;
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

const parsePagination = (
  paginaRaw: string | string[] | undefined,
  limiteRaw: string | string[] | undefined
): { pagina: number; limite: number; offset: number } => {
  const paginaValue = Array.isArray(paginaRaw) ? paginaRaw[0] : paginaRaw;
  const limiteValue = Array.isArray(limiteRaw) ? limiteRaw[0] : limiteRaw;

  const pagina = Number.parseInt(paginaValue ?? '1', 10);
  const limite = Number.parseInt(limiteValue ?? '20', 10);

  const safePagina = Number.isNaN(pagina) || pagina < 1 ? 1 : pagina;
  const safeLimite = Number.isNaN(limite) || limite < 1 ? 20 : limite;
  const offset = (safePagina - 1) * safeLimite;

  return { pagina: safePagina, limite: safeLimite, offset };
};

const calcularSubtotal = (cantidad: number, precioUnitario: number): number => {
  return Number((cantidad * precioUnitario).toFixed(2));
};

export const listarVentas = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { pagina, limite, offset } = parsePagination(
      req.query.pagina,
      req.query.limite
    );

    const totalResult = await pool.query<{ total: string }>(
      'SELECT COUNT(*) AS total FROM ventas'
    );
    const total = Number.parseInt(totalResult.rows[0]?.total ?? '0', 10);

    const { rows } = await pool.query<VentaRow>(
      `
      SELECT v.id_venta, v.id_cliente, v.id_usuario, v.id_sucursal, v.fecha, v.total, v.estado,
             c.nombre AS cliente_nombre, c.apellido AS cliente_apellido
      FROM ventas v
      INNER JOIN clientes c ON c.id_cliente = v.id_cliente
      ORDER BY v.id_venta DESC
      LIMIT $1 OFFSET $2
      `,
      [limite, offset]
    );

    res.json({ ok: true, data: rows, total, pagina, limite });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar ventas' });
  }
};

export const obtenerVenta = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idVenta = parseId(req.params.id);

    if (!idVenta) {
      res.status(400).json({ ok: false, mensaje: 'Id de venta invalido' });
      return;
    }

    const ventaResult = await pool.query<VentaRow>(
      `
      SELECT v.id_venta, v.id_cliente, v.id_usuario, v.id_sucursal, v.fecha, v.total, v.estado,
             c.nombre AS cliente_nombre, c.apellido AS cliente_apellido
      FROM ventas v
      INNER JOIN clientes c ON c.id_cliente = v.id_cliente
      WHERE v.id_venta = $1
      `,
      [idVenta]
    );

    if (ventaResult.rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Venta no encontrada' });
      return;
    }

    const detalleResult = await pool.query<DetalleVentaRow>(
      `
      SELECT id_detalle, id_venta, id_producto, cantidad, precio_unitario, costo_unitario, subtotal
      FROM detalle_ventas
      WHERE id_venta = $1
      ORDER BY id_detalle
      `,
      [idVenta]
    );

    res.json({ ok: true, data: { ...ventaResult.rows[0], detalle: detalleResult.rows } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener venta' });
  }
};

export const crearVenta = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const { id_cliente, id_sucursal, id_bodega, fecha, direccion_entrega, detalle } =
    req.body as {
      id_cliente?: number;
      id_sucursal?: number;
      id_bodega?: number;
      fecha?: string;
      direccion_entrega?: string;
      detalle?: Array<{
        id_producto: number;
        cantidad: number;
        precio_unitario: number;
        costo_unitario: number;
      }>;
    };

  if (!id_cliente || !id_sucursal || !id_bodega || !direccion_entrega || !detalle || detalle.length === 0) {
    res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const total = detalle.reduce((acc, item) => {
      return acc + calcularSubtotal(item.cantidad, item.precio_unitario);
    }, 0);

    const ventaResult = await client.query<VentaRow>(
      `
      INSERT INTO ventas (id_cliente, id_usuario, id_sucursal, fecha, total, estado)
      VALUES ($1, $2, $3, COALESCE($4, NOW()), $5, 'pendiente')
      RETURNING id_venta, id_cliente, id_usuario, id_sucursal, fecha, total, estado
      `,
      [id_cliente, req.usuario.id_usuario, id_sucursal, fecha ?? null, total]
    );

    const venta = ventaResult.rows[0];
    const detalleRows: DetalleVentaRow[] = [];

    for (const item of detalle) {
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

      if (saldoAnterior < item.cantidad) {
        await client.query('ROLLBACK');
        res.status(400).json({ ok: false, mensaje: 'Stock insuficiente' });
        return;
      }

      const saldoActual = saldoAnterior - item.cantidad;

      const subtotal = calcularSubtotal(item.cantidad, item.precio_unitario);

      const detalleResult = await client.query<DetalleVentaRow>(
        `
        INSERT INTO detalle_ventas (
          id_venta,
          id_producto,
          cantidad,
          precio_unitario,
          costo_unitario,
          subtotal
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING id_detalle, id_venta, id_producto, cantidad, precio_unitario, costo_unitario, subtotal
        `,
        [venta.id_venta, item.id_producto, item.cantidad, item.precio_unitario, item.costo_unitario, subtotal]
      );

      detalleRows.push(detalleResult.rows[0]);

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
        VALUES ($1, 'salida', $2, $3, $4, 'venta', $5)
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

    await client.query(
      `
      INSERT INTO pedidos (id_venta, id_cliente, direccion_entrega, estado)
      VALUES ($1, $2, $3, 'pendiente')
      `,
      [venta.id_venta, id_cliente, direccion_entrega]
    );

    await client.query('COMMIT');

    res.status(201).json({ ok: true, data: { ...venta, detalle: detalleRows } });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al crear venta' });
  } finally {
    client.release();
  }
};

export const completarVenta = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idVenta = parseId(req.params.id);

    if (!idVenta) {
      res.status(400).json({ ok: false, mensaje: 'Id de venta invalido' });
      return;
    }

    const { rows } = await pool.query<VentaRow>(
      `
      UPDATE ventas
      SET estado = 'completada'
      WHERE id_venta = $1
      RETURNING id_venta, id_cliente, id_usuario, id_sucursal, fecha, total, estado
      `,
      [idVenta]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Venta no encontrada' });
      return;
    }

    res.json({ ok: true, data: rows[0] });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al completar venta' });
  }
};

export const cancelarVenta = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const idVenta = parseId(req.params.id);
  const { id_bodega } = req.body as { id_bodega?: number };

  if (!idVenta) {
    res.status(400).json({ ok: false, mensaje: 'Id de venta invalido' });
    return;
  }

  if (!id_bodega) {
    res.status(400).json({ ok: false, mensaje: 'Id de bodega requerido' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const ventaResult = await client.query<VentaRow>(
      'SELECT id_venta, estado FROM ventas WHERE id_venta = $1 FOR UPDATE',
      [idVenta]
    );

    if (ventaResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Venta no encontrada' });
      return;
    }

    if (ventaResult.rows[0].estado === 'cancelada') {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'Venta ya cancelada' });
      return;
    }

    await client.query(
      'UPDATE ventas SET estado = $1 WHERE id_venta = $2',
      ['cancelada', idVenta]
    );

    const detalleResult = await client.query<DetalleVentaRow>(
      `
      SELECT id_detalle, id_venta, id_producto, cantidad, precio_unitario, costo_unitario, subtotal
      FROM detalle_ventas
      WHERE id_venta = $1
      ORDER BY id_detalle
      `,
      [idVenta]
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
        VALUES ($1, 'entrada', $2, $3, $4, 'ajuste', $5)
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

    res.json({ ok: true, data: { id_venta: idVenta, estado: 'cancelada' } });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al cancelar venta' });
  } finally {
    client.release();
  }
};
