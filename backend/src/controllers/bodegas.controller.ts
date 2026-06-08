import { Request, Response } from 'express';
import pool from '../db/pool';
import { codigoBodega } from '../utils/nomenclatura';

interface BodegaRow {
  id_bodega: number;
  nombre: string;
  ubicacion: string | null;
  id_sucursal: number;
  activo: boolean;
  codigo?: string;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;
  if (!rawValue) return null;
  const parsed = parseInt(rawValue, 10);
  return isNaN(parsed) ? null : parsed;
};

export const listarBodegas = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<BodegaRow>(
      `
      SELECT id_bodega, nombre, ubicacion, id_sucursal, activo
      FROM bodegas
      WHERE activo = true
      ORDER BY id_bodega
      `
    );

    res.json({ ok: true, data: rows.map((row) => ({ ...row, codigo: codigoBodega(row.id_bodega) })) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar bodegas' });
  }
};

export const obtenerBodega = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idBodega = parseId(req.params.id);

    if (!idBodega) {
      res.status(400).json({ ok: false, mensaje: 'Id de bodega invalido' });
      return;
    }

    const { rows } = await pool.query<BodegaRow>(
      `
      SELECT id_bodega, nombre, ubicacion, id_sucursal, activo
      FROM bodegas
      WHERE id_bodega = $1 AND activo = true
      `,
      [idBodega]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Bodega no encontrada' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoBodega(rows[0].id_bodega) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener bodega' });
  }
};

export const crearBodega = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { nombre, ubicacion, id_sucursal } = req.body as {
      nombre?: string;
      ubicacion?: string | null;
      id_sucursal?: number;
    };

    if (!nombre || !id_sucursal) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const { rows } = await pool.query<BodegaRow>(
      `
      INSERT INTO bodegas (nombre, ubicacion, id_sucursal, activo)
      VALUES ($1, $2, $3, true)
      RETURNING id_bodega, nombre, ubicacion, id_sucursal, activo
      `,
      [nombre, ubicacion ?? null, id_sucursal]
    );

    res.status(201).json({ ok: true, data: { ...rows[0], codigo: codigoBodega(rows[0].id_bodega) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al crear bodega' });
  }
};

export const actualizarBodega = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idBodega = parseId(req.params.id);
    const { nombre, ubicacion, id_sucursal } = req.body as {
      nombre?: string;
      ubicacion?: string | null;
      id_sucursal?: number;
    };

    if (!idBodega) {
      res.status(400).json({ ok: false, mensaje: 'Id de bodega invalido' });
      return;
    }

    if (!nombre || !id_sucursal) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const { rows } = await pool.query<BodegaRow>(
      `
      UPDATE bodegas
      SET nombre = $1, ubicacion = $2, id_sucursal = $3
      WHERE id_bodega = $4 AND activo = true
      RETURNING id_bodega, nombre, ubicacion, id_sucursal, activo
      `,
      [nombre, ubicacion ?? null, id_sucursal, idBodega]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Bodega no encontrada' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoBodega(rows[0].id_bodega) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar bodega' });
  }
};

export const eliminarBodega = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idBodega = parseId(req.params.id);

    if (!idBodega) {
      res.status(400).json({ ok: false, mensaje: 'Id de bodega invalido' });
      return;
    }

    const { rows } = await pool.query<BodegaRow>(
      `
      UPDATE bodegas
      SET activo = false
      WHERE id_bodega = $1 AND activo = true
      RETURNING id_bodega, nombre, ubicacion, id_sucursal, activo
      `,
      [idBodega]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Bodega no encontrada' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoBodega(rows[0].id_bodega) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar bodega' });
  }
};
