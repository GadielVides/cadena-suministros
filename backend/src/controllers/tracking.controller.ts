import { Request, Response } from 'express';
import pool from '../db/pool';

interface TrackingRow {
  id_tracking: number;
  id_pedido: number;
  estado: string;
  descripcion: string | null;
  id_usuario: number;
  created_at: Date;
  pedido_codigo?: string;
  codigo_viaje?: string;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) {
    return null;
  }

  const parsed = Number.parseInt(rawValue, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

export const listarTrackingPorPedido = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idPedido = parseId(req.params.id_pedido);

    if (!idPedido) {
      res.status(400).json({ ok: false, mensaje: 'Id de pedido invalido' });
      return;
    }

    const { rows } = await pool.query<TrackingRow>(
      `
      WITH ultimo_viaje AS (
        SELECT codigo_viaje
        FROM tracking
        WHERE id_pedido = $1
        ORDER BY created_at DESC
        LIMIT 1
      )
      SELECT t.id_tracking, t.id_pedido, t.estado, t.descripcion, t.id_usuario, t.created_at, COALESCE(p.codigo, 'PED-' || LPAD(p.id_pedido::text, 5, '0')) AS pedido_codigo, t.codigo_viaje
      FROM tracking t
      INNER JOIN pedidos p ON p.id_pedido = t.id_pedido
      WHERE t.codigo_viaje = (SELECT codigo_viaje FROM ultimo_viaje)
      ORDER BY t.created_at ASC
      `,
      [idPedido]
    );

    res.json({ ok: true, data: rows });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar tracking' });
  }
};

export const crearTracking = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  try {
    const { id_pedido, estado, descripcion } = req.body as {
      id_pedido?: number;
      estado?: string;
      descripcion?: string | null;
    };

    if (!id_pedido || !estado) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const { rows: lastTrackRows } = await pool.query<{ estado: string }>(
      `
      SELECT estado
      FROM tracking
      WHERE id_pedido = $1
      ORDER BY created_at DESC
      LIMIT 1
      `,
      [id_pedido]
    );

    if (lastTrackRows.length > 0) {
      const ultimoEstado = lastTrackRows[0].estado;
      const exitosos = ['DLV', 'OK', 'delivered', 'Z70'];
      if (exitosos.includes(ultimoEstado)) {
        res.status(400).json({
          ok: false,
          mensaje: 'El pedido ya fue entregado exitosamente y su tracking está cerrado.'
        });
        return;
      }

      if (estado === 'BOOKING') {
        const finalizados = ['failure', 'cancelado', ...exitosos];
        if (!finalizados.includes(ultimoEstado)) {
          res.status(400).json({
            ok: false,
            mensaje: 'El pedido ya tiene un seguimiento activo.'
          });
          return;
        }
      }
    }

    let codigoViaje = '';

    if (estado === 'BOOKING') {
      const { rows } = await pool.query<{ max_num: number | null }>(
        `
        SELECT MAX(CAST(SUBSTRING(codigo_viaje FROM 10) AS INTEGER)) as max_num
        FROM tracking
        WHERE codigo_viaje LIKE 'SLV-2026-%'
        `
      );
      const nextNum = (rows[0]?.max_num ?? 0) + 1;
      codigoViaje = `SLV-2026-${String(nextNum).padStart(4, '0')}`;
    } else {
      const { rows } = await pool.query<{ codigo_viaje: string }>(
        `
        SELECT codigo_viaje
        FROM tracking
        WHERE id_pedido = $1
        ORDER BY created_at DESC
        LIMIT 1
        `,
        [id_pedido]
      );
      if (rows.length > 0) {
        codigoViaje = rows[0].codigo_viaje;
      } else {
        const { rows: maxRows } = await pool.query<{ max_num: number | null }>(
          `
          SELECT MAX(CAST(SUBSTRING(codigo_viaje FROM 10) AS INTEGER)) as max_num
          FROM tracking
          WHERE codigo_viaje LIKE 'SLV-2026-%'
          `
        );
        const nextNum = (maxRows[0]?.max_num ?? 0) + 1;
        codigoViaje = `SLV-2026-${String(nextNum).padStart(4, '0')}`;
      }
    }

    const { rows: newRows } = await pool.query<TrackingRow>(
      `
      WITH nuevo_tracking AS (
        INSERT INTO tracking (id_pedido, estado, descripcion, id_usuario, codigo_viaje)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id_tracking, id_pedido, estado, descripcion, id_usuario, created_at, codigo_viaje
      )
      SELECT t.*, COALESCE(p.codigo, 'PED-' || LPAD(p.id_pedido::text, 5, '0')) AS pedido_codigo
      FROM nuevo_tracking t
      INNER JOIN pedidos p ON p.id_pedido = t.id_pedido
      `,
      [id_pedido, estado, descripcion ?? null, req.usuario.id_usuario, codigoViaje]
    );

    res.status(201).json({ ok: true, data: newRows[0] });
  } catch (error) {
    console.error('Error creating tracking:', error);
    res.status(500).json({ ok: false, mensaje: 'Error al crear tracking' });
  }
};

export const actualizarTracking = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idTracking = parseId(req.params.id);
    const { estado, descripcion } = req.body as {
      estado?: string;
      descripcion?: string | null;
    };

    if (!idTracking) {
      res.status(400).json({ ok: false, mensaje: 'Id de tracking invalido' });
      return;
    }

    if (!estado) {
      res.status(400).json({ ok: false, mensaje: 'Estado requerido' });
      return;
    }

    const { rows } = await pool.query(
      `
      UPDATE tracking
      SET estado = $1, descripcion = $2
      WHERE id_tracking = $3
      RETURNING *
      `,
      [estado, descripcion ?? null, idTracking]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Tracking no encontrado' });
      return;
    }

    res.json({ ok: true, data: rows[0] });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar tracking' });
  }
};

export const listarPedidosConTracking = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query(
      `
      SELECT DISTINCT ON (t.codigo_viaje)
        t.id_tracking,
        t.id_pedido,
        t.estado,
        t.descripcion,
        t.created_at,
        t.codigo_viaje,
        COALESCE(p.codigo, 'PED-' || LPAD(p.id_pedido::text, 5, '0')) AS pedido_codigo,
        cl.nombre AS cliente_nombre,
        cl.apellido AS cliente_apellido
      FROM tracking t
      INNER JOIN pedidos p ON p.id_pedido = t.id_pedido
      INNER JOIN clientes cl ON cl.id_cliente = p.id_cliente
      ORDER BY t.codigo_viaje, t.created_at DESC
      `
    );
    res.json({ ok: true, data: rows });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar pedidos con tracking' });
  }
};

export const eliminarTrackingPorPedido = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idPedido = parseId(req.params.id_pedido);
    if (!idPedido) {
      res.status(400).json({ ok: false, mensaje: 'Id de pedido invalido' });
      return;
    }
    await pool.query('DELETE FROM tracking WHERE id_pedido = $1', [idPedido]);
    res.json({ ok: true, mensaje: 'Tracking eliminado exitosamente' });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar tracking' });
  }
};
