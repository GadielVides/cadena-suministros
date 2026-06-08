import { Request, Response } from 'express';
import pool from '../db/pool';
import { codigoProveedor } from '../utils/nomenclatura';

interface ProveedorRow {
  id_proveedor: number;
  nombre: string;
  contacto: string | null;
  telefono: string | null;
  email: string | null;
  direccion: string | null;
  activo: boolean;
  codigo?: string;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) {
    return null;
  }

  const parsed = Number.parseInt(rawValue, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

export const listarProveedores = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<ProveedorRow>(
      `
      SELECT id_proveedor, nombre, contacto, telefono, email, direccion, activo
      FROM proveedores
      WHERE activo = true
      ORDER BY id_proveedor
      `
    );

    res.json({ ok: true, data: rows.map((row) => ({ ...row, codigo: codigoProveedor(row.id_proveedor) })) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar proveedores' });
  }
};

export const obtenerProveedor = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idProveedor = parseId(req.params.id);

    if (!idProveedor) {
      res.status(400).json({ ok: false, mensaje: 'Id de proveedor invalido' });
      return;
    }

    const { rows } = await pool.query<ProveedorRow>(
      `
      SELECT id_proveedor, nombre, contacto, telefono, email, direccion, activo
      FROM proveedores
      WHERE id_proveedor = $1 AND activo = true
      `,
      [idProveedor]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Proveedor no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoProveedor(rows[0].id_proveedor) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener proveedor' });
  }
};

export const crearProveedor = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { nombre, contacto, telefono, email, direccion } = req.body as {
      nombre?: string;
      contacto?: string | null;
      telefono?: string | null;
      email?: string | null;
      direccion?: string | null;
    };

    if (!nombre) {
      res.status(400).json({ ok: false, mensaje: 'Nombre requerido' });
      return;
    }

    const { rows } = await pool.query<ProveedorRow>(
      `
      INSERT INTO proveedores (nombre, contacto, telefono, email, direccion, activo)
      VALUES ($1, $2, $3, $4, $5, true)
      RETURNING id_proveedor, nombre, contacto, telefono, email, direccion, activo
      `,
      [nombre, contacto ?? null, telefono ?? null, email ?? null, direccion ?? null]
    );

    res.status(201).json({ ok: true, data: { ...rows[0], codigo: codigoProveedor(rows[0].id_proveedor) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al crear proveedor' });
  }
};

export const actualizarProveedor = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idProveedor = parseId(req.params.id);
    const { nombre, contacto, telefono, email, direccion } = req.body as {
      nombre?: string;
      contacto?: string | null;
      telefono?: string | null;
      email?: string | null;
      direccion?: string | null;
    };

    if (!idProveedor) {
      res.status(400).json({ ok: false, mensaje: 'Id de proveedor invalido' });
      return;
    }

    if (!nombre) {
      res.status(400).json({ ok: false, mensaje: 'Nombre requerido' });
      return;
    }

    const { rows } = await pool.query<ProveedorRow>(
      `
      UPDATE proveedores
      SET nombre = $1, contacto = $2, telefono = $3, email = $4, direccion = $5
      WHERE id_proveedor = $6 AND activo = true
      RETURNING id_proveedor, nombre, contacto, telefono, email, direccion, activo
      `,
      [nombre, contacto ?? null, telefono ?? null, email ?? null, direccion ?? null, idProveedor]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Proveedor no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoProveedor(rows[0].id_proveedor) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar proveedor' });
  }
};

export const eliminarProveedor = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idProveedor = parseId(req.params.id);

    if (!idProveedor) {
      res.status(400).json({ ok: false, mensaje: 'Id de proveedor invalido' });
      return;
    }

    const { rows } = await pool.query<ProveedorRow>(
      `
      UPDATE proveedores
      SET activo = false
      WHERE id_proveedor = $1 AND activo = true
      RETURNING id_proveedor, nombre, contacto, telefono, email, direccion, activo
      `,
      [idProveedor]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Proveedor no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoProveedor(rows[0].id_proveedor) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar proveedor' });
  }
};
