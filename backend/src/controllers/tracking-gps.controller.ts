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
  estado_disponibilidad?: string;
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

  const bateriaInt = bateria !== undefined && bateria !== null ? Math.round(bateria) : null;
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const updateResult = await client.query<TrackingGpsRow>(
      `
      UPDATE tracking_gps
      SET id_logistica = $2,
          latitud = $3,
          longitud = $4,
          velocidad = $5,
          bateria = $6,
          updated_at = NOW()
      WHERE id_usuario = $1
      RETURNING id, id_usuario, id_logistica, latitud, longitud, velocidad, bateria, updated_at
      `,
      [req.usuario.id_usuario, id_logistica ?? null, latitud, longitud, velocidad ?? null, bateriaInt]
    );

    if (updateResult.rows.length > 0) {
      await client.query('COMMIT');
      console.log(`📡 [API] GPS UPDATE: usuario=${req.usuario.id_usuario} bateria=${bateriaInt} velocidad=${velocidad} logistica=${id_logistica}`);
      res.json({ ok: true, data: updateResult.rows[0] });
      return;
    }

    const insertResult = await client.query<TrackingGpsRow>(
      `
      INSERT INTO tracking_gps (id_usuario, id_logistica, latitud, longitud, velocidad, bateria)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, id_usuario, id_logistica, latitud, longitud, velocidad, bateria, updated_at
      `,
      [req.usuario.id_usuario, id_logistica ?? null, latitud, longitud, velocidad ?? null, bateriaInt]
    );

    await client.query('COMMIT');
    console.log(`📡 [API] GPS INSERT: usuario=${req.usuario.id_usuario} bateria=${bateriaInt} velocidad=${velocidad} logistica=${id_logistica}`);
    res.json({ ok: true, data: insertResult.rows[0] });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error al actualizar GPS:', error, {
      usuario: req.usuario?.id_usuario,
      body: req.body,
    });
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar GPS' });
  } finally {
    client.release();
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
             u.nombre AS usuario_nombre, u.apellido AS usuario_apellido, u.estado_disponibilidad
      FROM tracking_gps t
      INNER JOIN usuarios u ON u.id_usuario = t.id_usuario
      ORDER BY t.updated_at DESC
      `
    );

    console.log(`📡 [API] LISTAR GPS: count=${rows.length}`);
    res.json({ ok: true, data: rows });
  } catch (error) {
    console.error('Error al listar tracking GPS', error);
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
             u.nombre AS usuario_nombre, u.apellido AS usuario_apellido, u.estado_disponibilidad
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
  } catch (error) {
    console.error('Error al obtener tracking GPS', error);
    res.status(500).json({ ok: false, mensaje: 'Error al obtener tracking GPS' });
  }
};
