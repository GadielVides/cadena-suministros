import { Request, Response } from 'express';
import pool from '../db/pool';

interface TrackingGpsRow {
  id: number;
  id_usuario: number;
  id_logistica: number | null;
  latitud: number;
  longitud: number;
  velocidad: number | null;
  bateria: number | null;
  updated_at: Date;
  usuario_nombre?: string;
  usuario_apellido?: string;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) {
    return null;
  }

  const parsed = Number.parseInt(rawValue, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

export const actualizarGPS = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const { id_logistica, latitud, longitud, velocidad, bateria } = req.body as {
    id_logistica?: number;
    latitud?: number;
    longitud?: number;
    velocidad?: number | null;
    bateria?: number | null;
  };

  if (latitud === undefined || longitud === undefined) {
    res.status(400).json({ ok: false, mensaje: 'Latitud y longitud requeridas' });
    return;
  }

  try {
    const { rows } = await pool.query<TrackingGpsRow>(
      `
      INSERT INTO tracking_gps (id_usuario, id_logistica, latitud, longitud, velocidad, bateria)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT (id_usuario)
      DO UPDATE SET
        id_logistica = EXCLUDED.id_logistica,
        latitud = EXCLUDED.latitud,
        longitud = EXCLUDED.longitud,
        velocidad = EXCLUDED.velocidad,
        bateria = EXCLUDED.bateria,
        updated_at = NOW()
      RETURNING id, id_usuario, id_logistica, latitud, longitud, velocidad, bateria, updated_at
      `,
      [req.usuario.id_usuario, id_logistica ?? null, latitud, longitud, velocidad ?? null, bateria ?? null]
    );

    res.json({ ok: true, data: rows[0] });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar GPS' });
  }
};

export const listarTrackingGPS = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<TrackingGpsRow>(
      `
      SELECT t.id, t.id_usuario, t.id_logistica, t.latitud, t.longitud, t.velocidad, t.bateria, t.updated_at,
             u.nombre AS usuario_nombre, u.apellido AS usuario_apellido
      FROM tracking_gps t
      INNER JOIN usuarios u ON u.id_usuario = t.id_usuario
      ORDER BY t.updated_at DESC
      `
    );

    res.json({ ok: true, data: rows });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar tracking GPS' });
  }
};

export const obtenerTrackingGPS = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idUsuario = parseId(req.params.id_usuario);

    if (!idUsuario) {
      res.status(400).json({ ok: false, mensaje: 'Id de usuario invalido' });
      return;
    }

    const { rows } = await pool.query<TrackingGpsRow>(
      `
      SELECT t.id, t.id_usuario, t.id_logistica, t.latitud, t.longitud, t.velocidad, t.bateria, t.updated_at,
             u.nombre AS usuario_nombre, u.apellido AS usuario_apellido
      FROM tracking_gps t
      INNER JOIN usuarios u ON u.id_usuario = t.id_usuario
      WHERE t.id_usuario = $1
      `,
      [idUsuario]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Tracking no encontrado' });
      return;
    }

    res.json({ ok: true, data: rows[0] });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener tracking GPS' });
  }
};
