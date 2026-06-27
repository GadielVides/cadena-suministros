import pool from '../db/pool';
import { Request, Response } from 'express';
import { codigoProducto } from '../utils/nomenclatura';

interface ProductoRow {
  id_producto: number;
  nombre: string;
  descripcion: string | null;
  precio_venta: number;
  precio_costo: number;
  id_categoria: number;
  activo: boolean;
  codigo?: string;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;
  if (!rawValue) return null;
  const parsed = parseInt(rawValue, 10);
  return isNaN(parsed) ? null : parsed;
};

export const listarProductos = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const pagina = parseInt(String(req.query.pagina ?? '1'), 10);
    const limite = parseInt(String(req.query.limite ?? '20'), 10);
    const safePagina = Number.isNaN(pagina) || pagina < 1 ? 1 : pagina;
    const safeLimite = Number.isNaN(limite) || limite < 1 ? 20 : limite;
    const offset = (safePagina - 1) * safeLimite;

    const totalResult = await pool.query<{ total: string }>(
      'SELECT COUNT(*) AS total FROM productos WHERE activo = true'
    );
    const total = Number.parseInt(totalResult.rows[0]?.total ?? '0', 10);

    const { rows } = await pool.query<ProductoRow>(
      `
      SELECT id_producto, nombre, descripcion, precio_venta, precio_costo, id_categoria, activo
      FROM productos
      WHERE activo = true
      ORDER BY id_producto
      LIMIT $1 OFFSET $2
      `,
      [limite, offset]
    );

    res.json({
      ok: true,
      data: rows.map((row) => ({ ...row, codigo: codigoProducto(row.id_producto) })),
      total,
      pagina: safePagina,
      limite: safeLimite,
    });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar productos' });
  }
};

export const obtenerProducto = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idProducto = parseId(req.params.id);

    if (!idProducto) {
      res.status(400).json({ ok: false, mensaje: 'Id de producto invalido' });
      return;
    }

    const { rows } = await pool.query<ProductoRow>(
      `
      SELECT id_producto, nombre, descripcion, precio_venta, precio_costo, id_categoria, activo
      FROM productos
      WHERE id_producto = $1 AND activo = true
      `,
      [idProducto]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Producto no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoProducto(rows[0].id_producto) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener producto' });
  }
};

export const crearProducto = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { nombre, descripcion, precio_venta, precio_costo, id_categoria } =
      req.body as {
        nombre?: string;
        descripcion?: string | null;
        precio_venta?: number;
        precio_costo?: number;
        id_categoria?: number;
      };

    if (!nombre || precio_venta === undefined || precio_costo === undefined || !id_categoria) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const seqResult = await pool.query<{ nextval: string }>("SELECT nextval('productos_id_producto_seq') AS nextval");
    const nextId = Number(seqResult.rows[0].nextval);
    const codigo = codigoProducto(nextId);

    const { rows } = await pool.query<ProductoRow>(
      `
      INSERT INTO productos (
        id_producto,
        codigo,
        nombre,
        descripcion,
        precio_venta,
        precio_costo,
        id_categoria,
        activo
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, true)
      RETURNING id_producto, codigo, nombre, descripcion, precio_venta, precio_costo, id_categoria, activo
      `,
      [nextId, codigo, nombre, descripcion ?? null, precio_venta, precio_costo, id_categoria]
    );

    res.status(201).json({ ok: true, data: { ...rows[0], codigo: codigoProducto(rows[0].id_producto) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al crear producto' });
  }
};

export const actualizarProducto = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idProducto = parseId(req.params.id);
    const { nombre, descripcion, precio_venta, precio_costo, id_categoria } =
      req.body as {
        nombre?: string;
        descripcion?: string | null;
        precio_venta?: number;
        precio_costo?: number;
        id_categoria?: number;
      };

    if (!idProducto) {
      res.status(400).json({ ok: false, mensaje: 'Id de producto invalido' });
      return;
    }

    if (!nombre || precio_venta === undefined || precio_costo === undefined || !id_categoria) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const { rows } = await pool.query<ProductoRow>(
      `
      UPDATE productos
      SET nombre = $1,
          descripcion = $2,
          precio_venta = $3,
          precio_costo = $4,
          id_categoria = $5
      WHERE id_producto = $6 AND activo = true
      RETURNING id_producto, nombre, descripcion, precio_venta, precio_costo, id_categoria, activo
      `,
      [nombre, descripcion ?? null, precio_venta, precio_costo, id_categoria, idProducto]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Producto no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoProducto(rows[0].id_producto) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar producto' });
  }
};

export const eliminarProducto = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idProducto = parseId(req.params.id);

    if (!idProducto) {
      res.status(400).json({ ok: false, mensaje: 'Id de producto invalido' });
      return;
    }

    const { rows } = await pool.query<ProductoRow>(
      `
      UPDATE productos
      SET activo = false
      WHERE id_producto = $1 AND activo = true
      RETURNING id_producto, nombre, descripcion, precio_venta, precio_costo, id_categoria, activo
      `,
      [idProducto]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Producto no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoProducto(rows[0].id_producto) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar producto' });
  }
};
