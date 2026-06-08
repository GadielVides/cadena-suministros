import { Request, Response } from 'express';
import pool from '../db/pool';
import { codigoSucursal } from '../utils/nomenclatura';

interface SucursalRow {
  id_sucursal: number;
  nombre: string;
  direccion: string | null;
  telefono: string | null;
  activo: boolean;
  codigo?: string;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;
  if (!rawValue) return null;
  const parsed = parseInt(rawValue, 10);
  return isNaN(parsed) ? null : parsed;
};

export const listarSucursales = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<SucursalRow>(
      `
      SELECT id_sucursal, nombre, direccion, telefono, activo
      FROM sucursales
      WHERE activo = true
      ORDER BY id_sucursal
      `
    );

    res.json({ ok: true, data: rows.map((row) => ({ ...row, codigo: codigoSucursal(row.id_sucursal) })) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar sucursales' });
  }
};

export const obtenerSucursal = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idSucursal = parseId(req.params.id);

    if (!idSucursal) {
      res.status(400).json({ ok: false, mensaje: 'Id de sucursal invalido' });
      return;
    }

    const { rows } = await pool.query<SucursalRow>(
      `
      SELECT id_sucursal, nombre, direccion, telefono, activo
      FROM sucursales
      WHERE id_sucursal = $1 AND activo = true
      `,
      [idSucursal]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Sucursal no encontrada' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoSucursal(rows[0].id_sucursal) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener sucursal' });
  }
};

export const crearSucursal = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { nombre, direccion, telefono } = req.body as {
      nombre?: string;
      direccion?: string | null;
      telefono?: string | null;
    };

    if (!nombre) {
      res.status(400).json({ ok: false, mensaje: 'Nombre requerido' });
      return;
    }

    const { rows } = await pool.query<SucursalRow>(
      `
      INSERT INTO sucursales (nombre, direccion, telefono, activo)
      VALUES ($1, $2, $3, true)
      RETURNING id_sucursal, nombre, direccion, telefono, activo
      `,
      [nombre, direccion ?? null, telefono ?? null]
    );

    res.status(201).json({ ok: true, data: { ...rows[0], codigo: codigoSucursal(rows[0].id_sucursal) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al crear sucursal' });
  }
};

export const actualizarSucursal = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idSucursal = parseId(req.params.id);
    const { nombre, direccion, telefono } = req.body as {
      nombre?: string;
      direccion?: string | null;
      telefono?: string | null;
    };

    if (!idSucursal) {
      res.status(400).json({ ok: false, mensaje: 'Id de sucursal invalido' });
      return;
    }

    if (!nombre) {
      res.status(400).json({ ok: false, mensaje: 'Nombre requerido' });
      return;
    }

    const { rows } = await pool.query<SucursalRow>(
      `
      UPDATE sucursales
      SET nombre = $1, direccion = $2, telefono = $3
      WHERE id_sucursal = $4 AND activo = true
      RETURNING id_sucursal, nombre, direccion, telefono, activo
      `,
      [nombre, direccion ?? null, telefono ?? null, idSucursal]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Sucursal no encontrada' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoSucursal(rows[0].id_sucursal) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar sucursal' });
  }
};

export const eliminarSucursal = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idSucursal = parseId(req.params.id);

    if (!idSucursal) {
      res.status(400).json({ ok: false, mensaje: 'Id de sucursal invalido' });
      return;
    }

    const { rows } = await pool.query<SucursalRow>(
      `
      UPDATE sucursales
      SET activo = false
      WHERE id_sucursal = $1 AND activo = true
      RETURNING id_sucursal, nombre, direccion, telefono, activo
      `,
      [idSucursal]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Sucursal no encontrada' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoSucursal(rows[0].id_sucursal) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar sucursal' });
  }
};
