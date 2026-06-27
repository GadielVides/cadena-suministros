import { Request, Response } from 'express';
import pool from '../db/pool';
import { toNullableNumber } from '../utils/number.utils';
import { codigoLogistica, codigoVehiculo } from '../utils/nomenclatura';

interface LogisticaRow {
  id_logistica: number;
  id_pedido: number;
  id_repartidor: number;
  id_admin: number;
  id_vehiculo: number;
  id_entrega: number | null;
  estado: string;
  fecha_creacion: Date;
  repartidor_nombre?: string;
  repartidor_apellido?: string;
  vehiculo_placa?: string;
  pedido_direccion?: string;
  pedido_estado?: string;
  pedido_codigo?: string;
  pedido_latitud?: number | null;
  pedido_longitud?: number | null;
  pedido_lugar_legible?: string | null;
  cliente_nombre?: string;
  cliente_apellido?: string;
  repartidor_codigo?: string;
  vehiculo_codigo?: string;
  codigo?: string;
  nombre_receptor?: string | null;
  observaciones?: string | null;
  codigo_viaje?: string | null;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) {
    return null;
  }

  const parsed = Number.parseInt(rawValue, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

const normalizeLogisticaRow = (row: LogisticaRow): LogisticaRow => ({
  ...row,
  id_logistica: toNullableNumber(row.id_logistica) ?? row.id_logistica,
  id_pedido: toNullableNumber(row.id_pedido) ?? row.id_pedido,
  id_repartidor: toNullableNumber(row.id_repartidor) ?? row.id_repartidor,
  id_admin: toNullableNumber(row.id_admin) ?? row.id_admin,
  id_vehiculo: toNullableNumber(row.id_vehiculo) ?? row.id_vehiculo,
  id_entrega: toNullableNumber(row.id_entrega),
  pedido_latitud: toNullableNumber(row.pedido_latitud),
  pedido_longitud: toNullableNumber(row.pedido_longitud),
  pedido_lugar_legible: row.pedido_lugar_legible ?? null,
  codigo: codigoLogistica(row.id_logistica),
  vehiculo_codigo: codigoVehiculo(row.id_vehiculo),
  nombre_receptor: row.nombre_receptor ?? null,
  observaciones: row.observaciones ?? null,
  codigo_viaje: row.codigo_viaje ?? null,
});

export const listarLogistica = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<LogisticaRow>(
      `
      SELECT l.id_logistica, l.id_pedido, l.id_repartidor, l.id_admin, l.id_vehiculo,
             l.estado, l.fecha_creacion,
             e.id_entrega AS id_entrega,
             e.nombre_receptor AS nombre_receptor,
             e.observaciones AS observaciones,
             (SELECT t.codigo_viaje FROM tracking t WHERE t.id_pedido = l.id_pedido ORDER BY t.created_at DESC LIMIT 1) AS codigo_viaje,
             u.nombre AS repartidor_nombre, u.apellido AS repartidor_apellido,
             u.codigo AS repartidor_codigo,
             v.placa AS vehiculo_placa,
             p.direccion_entrega AS pedido_direccion,
             p.estado AS pedido_estado,
             COALESCE(p.codigo, 'PED-' || LPAD(p.id_pedido::text, 5, '0')) AS pedido_codigo
      FROM logistica l
      INNER JOIN usuarios u ON u.id_usuario = l.id_repartidor
      INNER JOIN vehiculos v ON v.id_vehiculo = l.id_vehiculo
      INNER JOIN pedidos p ON p.id_pedido = l.id_pedido
      LEFT JOIN entregas e ON e.id_logistica = l.id_logistica
      ORDER BY l.id_logistica DESC
      `
    );

    res.json({ ok: true, data: rows.map(normalizeLogisticaRow) });
  } catch (error) {
    console.error('Error al listar logistica', error);
    res.status(500).json({ ok: false, mensaje: 'Error al listar logistica' });
  }
};

export const obtenerLogistica = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idLogistica = parseId(req.params.id);

    if (!idLogistica) {
      res.status(400).json({ ok: false, mensaje: 'Id de logistica invalido' });
      return;
    }

    const { rows } = await pool.query<LogisticaRow>(
      `
      SELECT l.id_logistica, l.id_pedido, l.id_repartidor, l.id_admin, l.id_vehiculo,
             l.estado, l.fecha_creacion,
             e.id_entrega AS id_entrega,
             e.nombre_receptor AS nombre_receptor,
             e.observaciones AS observaciones,
             (SELECT t.codigo_viaje FROM tracking t WHERE t.id_pedido = l.id_pedido ORDER BY t.created_at DESC LIMIT 1) AS codigo_viaje,
             u.nombre AS repartidor_nombre, u.apellido AS repartidor_apellido,
             u.codigo AS repartidor_codigo,
             v.placa AS vehiculo_placa,
             p.direccion_entrega AS pedido_direccion,
             p.estado AS pedido_estado,
             COALESCE(p.codigo, 'PED-' || LPAD(p.id_pedido::text, 5, '0')) AS pedido_codigo
      FROM logistica l
      INNER JOIN usuarios u ON u.id_usuario = l.id_repartidor
      INNER JOIN vehiculos v ON v.id_vehiculo = l.id_vehiculo
      INNER JOIN pedidos p ON p.id_pedido = l.id_pedido
      LEFT JOIN entregas e ON e.id_logistica = l.id_logistica
      WHERE l.id_logistica = $1
      `,
      [idLogistica]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Logistica no encontrada' });
      return;
    }

    res.json({ ok: true, data: normalizeLogisticaRow(rows[0]) });
  } catch (error) {
    console.error('Error al obtener logistica', error);
    res.status(500).json({ ok: false, mensaje: 'Error al obtener logistica' });
  }
};

export const crearLogistica = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const { id_pedido, id_repartidor, id_vehiculo } = req.body as {
    id_pedido?: number;
    id_repartidor?: number;
    id_vehiculo?: number;
  };

  if (!id_pedido || !id_repartidor || !id_vehiculo) {
    res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const pedidoResult = await client.query<{ id_pedido: number }>(
      'SELECT id_pedido FROM pedidos WHERE id_pedido = $1 FOR UPDATE',
      [id_pedido]
    );

    if (pedidoResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Pedido no encontrado' });
      return;
    }

    const logisticaResult = await client.query<LogisticaRow>(
      `
      INSERT INTO logistica (id_pedido, id_repartidor, id_admin, id_vehiculo, estado, fecha_creacion)
      VALUES ($1, $2, $3, $4, 'asignado', NOW())
      RETURNING id_logistica, id_pedido, id_repartidor, id_admin, id_vehiculo, estado, fecha_creacion
      `,
      [id_pedido, id_repartidor, req.usuario.id_usuario, id_vehiculo]
    );

    const logistica = logisticaResult.rows[0];

    await client.query(
      'UPDATE pedidos SET estado = $1 WHERE id_pedido = $2',
      ['pendiente', id_pedido]
    );

    const entregaResult = await client.query<{ id_entrega: number }>(
      `
      INSERT INTO entregas (id_logistica, fecha_inicio_ruta, fecha_entrega, direccion_destino_real, nombre_receptor, observaciones)
      VALUES ($1, NULL, NULL, NULL, NULL, NULL)
      RETURNING id_entrega
      `,
      [logistica.id_logistica]
    );

    await client.query(
      `
      UPDATE logistica
      SET estado = $1
      WHERE id_logistica = $2
      `,
      ['asignado', logistica.id_logistica]
    );

    await client.query('COMMIT');

    res.status(201).json({
      ok: true,
      data: normalizeLogisticaRow({
        ...logistica,
        id_entrega: entregaResult.rows[0]?.id_entrega ?? null,
      }),
    });
  } catch (error) {
    console.error('Error al crear logistica', error);
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al crear logistica' });
  } finally {
    client.release();
  }
};

export const actualizarEstadoLogistica = async (
  req: Request,
  res: Response
): Promise<void> => {
  const idLogistica = parseId(req.params.id);
  const { estado } = req.body as { estado?: string };

  if (!idLogistica) {
    res.status(400).json({ ok: false, mensaje: 'Id de logistica invalido' });
    return;
  }

  if (!estado) {
    res.status(400).json({ ok: false, mensaje: 'Estado requerido' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const { rows } = await client.query<LogisticaRow>(
      `
      UPDATE logistica
      SET estado = $1
      WHERE id_logistica = $2
      RETURNING id_logistica, id_pedido, id_repartidor, id_admin, id_vehiculo, estado, fecha_creacion
      `,
      [estado, idLogistica]
    );

    if (rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Logistica no encontrada' });
      return;
    }

    const logistica = rows[0];

    if (estado === 'cancelado') {
      await client.query(
        'UPDATE pedidos SET estado = $1 WHERE id_pedido = $2',
        ['pendiente', logistica.id_pedido]
      );
      await client.query(
        "UPDATE usuarios SET estado_disponibilidad = 'disponible' WHERE id_usuario = $1",
        [logistica.id_repartidor]
      );
    } else if (estado === 'en_camino') {
      await client.query(
        'UPDATE pedidos SET estado = $1 WHERE id_pedido = $2',
        ['en_camino', logistica.id_pedido]
      );
    } else if (estado === 'completado') {
      await client.query(
        'UPDATE pedidos SET estado = $1 WHERE id_pedido = $2',
        ['entregado', logistica.id_pedido]
      );
      await client.query(
        "UPDATE usuarios SET estado_disponibilidad = 'disponible' WHERE id_usuario = $1",
        [logistica.id_repartidor]
      );
    }

    await client.query('COMMIT');

    res.json({ ok: true, data: normalizeLogisticaRow(logistica) });
  } catch (error) {
    console.error('Error al actualizar logistica', error);
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar logistica' });
  } finally {
    client.release();
  }
};

export const listarLogisticaPorRepartidor = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idRepartidor = parseId(req.params.id_usuario);

    if (!idRepartidor) {
      res.status(400).json({ ok: false, mensaje: 'Id de repartidor invalido' });
      return;
    }

    const { rows } = await pool.query<LogisticaRow>(
      `
      SELECT l.id_logistica, l.id_pedido, l.id_repartidor, l.id_admin, l.id_vehiculo,
             l.estado, l.fecha_creacion,
             e.id_entrega AS id_entrega,
             e.nombre_receptor AS nombre_receptor,
             e.observaciones AS observaciones,
             (SELECT t.codigo_viaje FROM tracking t WHERE t.id_pedido = l.id_pedido ORDER BY t.created_at DESC LIMIT 1) AS codigo_viaje,
             u.nombre AS repartidor_nombre, u.apellido AS repartidor_apellido,
             v.placa AS vehiculo_placa,
             p.direccion_entrega AS pedido_direccion,
             p.estado AS pedido_estado,
             COALESCE(p.codigo, 'PED-' || LPAD(p.id_pedido::text, 5, '0')) AS pedido_codigo,
             COALESCE(p.latitud, c.latitud) AS pedido_latitud,
             COALESCE(p.longitud, c.longitud) AS pedido_longitud,
             p.lugar_legible AS pedido_lugar_legible,
             c.nombre AS cliente_nombre,
             c.apellido AS cliente_apellido
      FROM logistica l
      INNER JOIN usuarios u ON u.id_usuario = l.id_repartidor
      INNER JOIN vehiculos v ON v.id_vehiculo = l.id_vehiculo
      INNER JOIN pedidos p ON p.id_pedido = l.id_pedido
      INNER JOIN clientes c ON c.id_cliente = p.id_cliente
      LEFT JOIN entregas e ON e.id_logistica = l.id_logistica
      WHERE l.id_repartidor = $1 AND l.estado IN ('asignado', 'en_camino', 'completado', 'cancelado')
        AND EXISTS (
          SELECT 1 FROM tracking t WHERE t.id_pedido = l.id_pedido
        )
      ORDER BY l.id_logistica DESC
      `,
      [idRepartidor]
    );

    res.json({ ok: true, data: rows.map(normalizeLogisticaRow) });
  } catch (error) {
    console.error('Error al listar logistica por repartidor', error);
    res.status(500).json({ ok: false, mensaje: 'Error al listar logistica' });
  }
};

export const actualizarLogistica = async (
  req: Request,
  res: Response
): Promise<void> => {
  const idLogistica = parseId(req.params.id);
  const { id_repartidor, id_vehiculo } = req.body as {
    id_repartidor?: number;
    id_vehiculo?: number;
  };

  if (!idLogistica) {
    res.status(400).json({ ok: false, mensaje: 'Id de logistica invalido' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const originalResult = await client.query<LogisticaRow>(
      'SELECT id_repartidor, id_pedido FROM logistica WHERE id_logistica = $1 FOR UPDATE',
      [idLogistica]
    );

    if (originalResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Logistica no encontrada' });
      return;
    }

    const originalLogistica = originalResult.rows[0];

    const updateResult = await client.query<LogisticaRow>(
      `
      UPDATE logistica
      SET id_repartidor = COALESCE($1, id_repartidor),
          id_vehiculo = COALESCE($2, id_vehiculo),
          estado = 'asignado'
      WHERE id_logistica = $3
      RETURNING id_logistica, id_pedido, id_repartidor, id_admin, id_vehiculo, estado, fecha_creacion
      `,
      [
        id_repartidor !== undefined ? id_repartidor : null,
        id_vehiculo !== undefined ? id_vehiculo : null,
        idLogistica
      ]
    );

    const updatedLogistica = updateResult.rows[0];

    await client.query(
      "UPDATE pedidos SET estado = 'pendiente' WHERE id_pedido = $1",
      [originalLogistica.id_pedido]
    );

    await client.query(
      "UPDATE usuarios SET estado_disponibilidad = 'disponible' WHERE id_usuario = $1",
      [originalLogistica.id_repartidor]
    );

    if (updatedLogistica.id_repartidor) {
      await client.query(
        "UPDATE usuarios SET estado_disponibilidad = 'disponible' WHERE id_usuario = $1",
        [updatedLogistica.id_repartidor]
      );
    }

    await client.query('COMMIT');

    res.json({ ok: true, data: normalizeLogisticaRow(updatedLogistica) });
  } catch (error) {
    console.error('Error al actualizar logistica', error);
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar logistica' });
  } finally {
    client.release();
  }
};
