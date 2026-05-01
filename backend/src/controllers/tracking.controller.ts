import { Request, Response } from 'express';
import pool from '../db/pool';

interface TrackingRow {
  id_tracking: number;
  id_pedido: number;
  estado: string;
  descripcion: string | null;
  id_usuario: number;
  created_at: Date;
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
      SELECT id_tracking, id_pedido, estado, descripcion, id_usuario, created_at
      FROM tracking
      WHERE id_pedido = $1
      ORDER BY created_at ASC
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

    const { rows } = await pool.query<TrackingRow>(
      `
      INSERT INTO tracking (id_pedido, estado, descripcion, id_usuario)
      VALUES ($1, $2, $3, $4)
      RETURNING id_tracking, id_pedido, estado, descripcion, id_usuario, created_at
      `,
      [id_pedido, estado, descripcion ?? null, req.usuario.id_usuario]
    );

    res.status(201).json({ ok: true, data: rows[0] });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al crear tracking' });
  }
};
