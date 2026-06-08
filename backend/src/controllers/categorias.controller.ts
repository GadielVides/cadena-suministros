import { Request, Response } from 'express';
import pool from '../db/pool';
import { codigoCategoria } from '../utils/nomenclatura';

interface CategoriaRow {
  id_categoria: number;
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

export const listarCategorias = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<CategoriaRow>(
      'SELECT id_categoria, nombre, descripcion FROM categorias ORDER BY id_categoria'
    );

    res.json({ ok: true, data: rows.map((row) => ({ ...row, codigo: codigoCategoria(row.id_categoria) })) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar categorias' });
  }
};

export const obtenerCategoria = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCategoria = parseId(req.params.id);

    if (!idCategoria) {
      res.status(400).json({ ok: false, mensaje: 'Id de categoria invalido' });
      return;
    }

    const { rows } = await pool.query<CategoriaRow>(
      'SELECT id_categoria, nombre, descripcion FROM categorias WHERE id_categoria = $1',
      [idCategoria]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Categoria no encontrada' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoCategoria(rows[0].id_categoria) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener categoria' });
  }
};

export const crearCategoria = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { nombre, descripcion } = req.body as {
      nombre?: string;
      descripcion?: string | null;
    };

    if (!nombre) {
      res.status(400).json({ ok: false, mensaje: 'Nombre requerido' });
      return;
    }

    const { rows } = await pool.query<CategoriaRow>(
      `
      INSERT INTO categorias (nombre, descripcion)
      VALUES ($1, $2)
      RETURNING id_categoria, nombre, descripcion
      `,
      [nombre, descripcion ?? null]
    );

    res.status(201).json({ ok: true, data: { ...rows[0], codigo: codigoCategoria(rows[0].id_categoria) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al crear categoria' });
  }
};

export const actualizarCategoria = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCategoria = parseId(req.params.id);
    const { nombre, descripcion } = req.body as {
      nombre?: string;
      descripcion?: string | null;
    };

    if (!idCategoria) {
      res.status(400).json({ ok: false, mensaje: 'Id de categoria invalido' });
      return;
    }

    if (!nombre) {
      res.status(400).json({ ok: false, mensaje: 'Nombre requerido' });
      return;
    }

    const { rows } = await pool.query<CategoriaRow>(
      `
      UPDATE categorias
      SET nombre = $1, descripcion = $2
      WHERE id_categoria = $3
      RETURNING id_categoria, nombre, descripcion
      `,
      [nombre, descripcion ?? null, idCategoria]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Categoria no encontrada' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoCategoria(rows[0].id_categoria) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar categoria' });
  }
};

export const eliminarCategoria = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCategoria = parseId(req.params.id);

    if (!idCategoria) {
      res.status(400).json({ ok: false, mensaje: 'Id de categoria invalido' });
      return;
    }

    const { rows } = await pool.query<CategoriaRow>(
      'DELETE FROM categorias WHERE id_categoria = $1 RETURNING id_categoria, nombre, descripcion',
      [idCategoria]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Categoria no encontrada' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoCategoria(rows[0].id_categoria) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar categoria' });
  }
};
