import { Request, Response } from 'express';
import pool from '../db/pool';
import { codigoRol } from '../utils/nomenclatura';

interface RolRow {
  id_rol: number;
  nombre: string;
  descripcion: string | null;
  codigo?: string;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;
  if (!rawValue) return null;
  const parsed = parseInt(rawValue, 10);
  return isNaN(parsed) ? null : parsed;
};

export const listarRoles = async (_req: Request, res: Response): Promise<void> => {
  try {
    const { rows } = await pool.query<RolRow>(
      'SELECT id_rol, nombre, descripcion FROM roles ORDER BY id_rol'
    );

    res.json({ ok: true, data: rows.map((row) => ({ ...row, codigo: codigoRol(row.id_rol) })) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar roles' });
  }
};

export const obtenerRol = async (req: Request, res: Response): Promise<void> => {
  try {
    const idRol = parseId(req.params.id);

    if (!idRol) {
      res.status(400).json({ ok: false, mensaje: 'Id de rol invalido' });
      return;
    }

    const { rows } = await pool.query<RolRow>(
      'SELECT id_rol, nombre, descripcion FROM roles WHERE id_rol = $1',
      [idRol]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Rol no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoRol(rows[0].id_rol) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener rol' });
  }
};

export const crearRol = async (req: Request, res: Response): Promise<void> => {
  try {
    const { nombre, descripcion } = req.body as {
      nombre?: string;
      descripcion?: string | null;
    };

    if (!nombre) {
      res.status(400).json({ ok: false, mensaje: 'Nombre requerido' });
      return;
    }

    const { rows } = await pool.query<RolRow>(
      `
      INSERT INTO roles (nombre, descripcion)
      VALUES ($1, $2)
      RETURNING id_rol, nombre, descripcion
      `,
      [nombre, descripcion ?? null]
    );

    res.status(201).json({ ok: true, data: { ...rows[0], codigo: codigoRol(rows[0].id_rol) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al crear rol' });
  }
};

export const actualizarRol = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idRol = parseId(req.params.id);
    const { nombre, descripcion } = req.body as {
      nombre?: string;
      descripcion?: string | null;
    };

    if (!idRol) {
      res.status(400).json({ ok: false, mensaje: 'Id de rol invalido' });
      return;
    }

    if (!nombre) {
      res.status(400).json({ ok: false, mensaje: 'Nombre requerido' });
      return;
    }

    const { rows } = await pool.query<RolRow>(
      `
      UPDATE roles
      SET nombre = $1, descripcion = $2
      WHERE id_rol = $3
      RETURNING id_rol, nombre, descripcion
      `,
      [nombre, descripcion ?? null, idRol]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Rol no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoRol(rows[0].id_rol) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar rol' });
  }
};

export const eliminarRol = async (req: Request, res: Response): Promise<void> => {
  try {
    const idRol = parseId(req.params.id);

    if (!idRol) {
      res.status(400).json({ ok: false, mensaje: 'Id de rol invalido' });
      return;
    }

    const { rows } = await pool.query<RolRow>(
      'DELETE FROM roles WHERE id_rol = $1 RETURNING id_rol, nombre, descripcion',
      [idRol]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Rol no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoRol(rows[0].id_rol) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar rol' });
  }
};
