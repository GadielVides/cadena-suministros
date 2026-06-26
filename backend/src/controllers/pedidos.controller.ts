import { Request, Response } from 'express';
import pool from '../db/pool';
import { toNullableNumber } from '../utils/number.utils';
import { codigoPedido } from '../utils/nomenclatura';

interface PedidoRow {
  id_pedido: number;
  id_venta: number;
  id_cliente: number;
  direccion_entrega: string;
  latitud: number | null;
  longitud: number | null;
  lugar_legible: string | null;
  pedido_created_at: Date | null;
  venta_fecha?: Date;
  fecha_estimada: Date | null;
  estado: string;
  cliente_nombre?: string;
  cliente_apellido?: string;
  venta_total?: number;
  venta_estado?: string;
  codigo?: string;
  repartidor_nombre?: string;
  repartidor_apellido?: string;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) {
    return null;
  }

  const parsed = Number.parseInt(rawValue, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

const normalizePedidoRow = (row: PedidoRow): PedidoRow => ({
  ...row,
  latitud: toNullableNumber(row.latitud),
  longitud: toNullableNumber(row.longitud),
  codigo: codigoPedido(row.id_pedido),
});

export const listarPedidos = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<PedidoRow>(
      `
      SELECT
        p.id_pedido,
        p.id_venta,
        p.id_cliente,
        p.direccion_entrega,
        COALESCE(p.latitud, c.latitud) AS latitud,
        COALESCE(p.longitud, c.longitud) AS longitud,
        p.lugar_legible,
        p.fecha_estimada,
        p.estado,
        p.created_at AS pedido_created_at,
        v.fecha AS venta_fecha,
        c.nombre AS cliente_nombre,
        c.apellido AS cliente_apellido,
        v.total AS venta_total,
        v.estado AS venta_estado,
        rep.nombre AS repartidor_nombre,
        rep.apellido AS repartidor_apellido
      FROM pedidos p
      INNER JOIN clientes c ON c.id_cliente = p.id_cliente
      INNER JOIN ventas v ON v.id_venta = p.id_venta
      LEFT JOIN (
        SELECT DISTINCT ON (id_pedido) id_pedido, id_repartidor
        FROM logistica
        WHERE estado != 'cancelado'
        ORDER BY id_pedido, id_logistica DESC
      ) l ON l.id_pedido = p.id_pedido
      LEFT JOIN usuarios rep ON rep.id_usuario = l.id_repartidor
      ORDER BY p.id_pedido DESC
      `
    );

    res.json({
      ok: true,
      data: rows.map(normalizePedidoRow),
    });
  } catch (error) {
    console.error('Error al listar pedidos:', error);
    res.status(500).json({ ok: false, mensaje: 'Error al listar pedidos' });
  }
};

export const obtenerPedido = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idPedido = parseId(req.params.id);

    if (!idPedido) {
      res.status(400).json({ ok: false, mensaje: 'Id de pedido invalido' });
      return;
    }

    const { rows } = await pool.query<PedidoRow>(
      `
      SELECT
        p.id_pedido,
        p.id_venta,
        p.id_cliente,
        p.direccion_entrega,
        COALESCE(p.latitud, c.latitud) AS latitud,
        COALESCE(p.longitud, c.longitud) AS longitud,
        p.lugar_legible,
        p.fecha_estimada,
        p.estado,
        p.created_at AS pedido_created_at,
        v.fecha AS venta_fecha,
        c.nombre AS cliente_nombre,
        c.apellido AS cliente_apellido,
        v.total AS venta_total,
        v.estado AS venta_estado
      FROM pedidos p
      INNER JOIN clientes c ON c.id_cliente = p.id_cliente
      INNER JOIN ventas v ON v.id_venta = p.id_venta
      WHERE p.id_pedido = $1
      `,
      [idPedido]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Pedido no encontrado' });
      return;
    }

    res.json({
      ok: true,
      data: normalizePedidoRow(rows[0]),
    });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener pedido' });
  }
};

export const actualizarEstadoPedido = async (
  req: Request,
  res: Response
): Promise<void> => {
  const idPedido = parseId(req.params.id);
  const { estado } = req.body as { estado?: string };

  if (!idPedido) {
    res.status(400).json({ ok: false, mensaje: 'Id de pedido invalido' });
    return;
  }

  if (!estado) {
    res.status(400).json({ ok: false, mensaje: 'Estado requerido' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const pedidoResult = await client.query<PedidoRow>(
      `
      UPDATE pedidos
      SET estado = $1
      WHERE id_pedido = $2
      RETURNING id_pedido, id_venta, id_cliente, direccion_entrega, latitud, longitud, lugar_legible, fecha_estimada, estado
      `,
      [estado, idPedido]
    );

    if (pedidoResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Pedido no encontrado' });
      return;
    }

    if (estado === 'cancelado' || estado === 'fallido') {
      const logisticaResult = await client.query<{ id_logistica: number; id_repartidor: number }>(
        "SELECT id_logistica, id_repartidor FROM logistica WHERE id_pedido = $1 AND estado != 'cancelado'",
        [idPedido]
      );

      for (const row of logisticaResult.rows) {
        await client.query(
          "UPDATE logistica SET estado = 'cancelado' WHERE id_logistica = $1",
          [row.id_logistica]
        );
        await client.query(
          "UPDATE usuarios SET estado_disponibilidad = 'disponible' WHERE id_usuario = $1",
          [row.id_repartidor]
        );
      }
    }

    await client.query('COMMIT');

    res.json({
      ok: true,
      data: normalizePedidoRow(pedidoResult.rows[0]),
    });
  } catch (error) {
    console.error('Error al actualizar estado del pedido', error);
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar pedido' });
  } finally {
    client.release();
  }
};

export const actualizarPedido = async (
  req: Request,
  res: Response
): Promise<void> => {
  const idPedido = parseId(req.params.id);
  const { direccion_entrega, latitud, longitud, lugar_legible } = req.body as {
    direccion_entrega?: string;
    latitud?: number | null;
    longitud?: number | null;
    lugar_legible?: string | null;
  };

  if (!idPedido) {
    res.status(400).json({ ok: false, mensaje: 'Id de pedido invalido' });
    return;
  }

  try {
    const updates: string[] = [];
    const values: any[] = [];
    let paramIndex = 1;

    if (direccion_entrega !== undefined) {
      updates.push(`direccion_entrega = $${paramIndex++}`);
      values.push(direccion_entrega);
    }
    if (latitud !== undefined) {
      updates.push(`latitud = $${paramIndex++}`);
      values.push(latitud);
    }
    if (longitud !== undefined) {
      updates.push(`longitud = $${paramIndex++}`);
      values.push(longitud);
    }
    if (lugar_legible !== undefined) {
      updates.push(`lugar_legible = $${paramIndex++}`);
      values.push(lugar_legible);
    }

    if (updates.length === 0) {
      res.status(400).json({ ok: false, mensaje: 'Nada que actualizar' });
      return;
    }

    values.push(idPedido);
    const query = `
      UPDATE pedidos
      SET ${updates.join(', ')}
      WHERE id_pedido = $${paramIndex}
      RETURNING id_pedido, id_venta, id_cliente, direccion_entrega, latitud, longitud, lugar_legible, fecha_estimada, estado
    `;

    const { rows } = await pool.query<PedidoRow>(query, values);

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Pedido no encontrado' });
      return;
    }

    res.json({
      ok: true,
      data: normalizePedidoRow(rows[0]),
    });
  } catch (error) {
    console.error('Error al actualizar pedido', error);
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar pedido' });
  }
};
