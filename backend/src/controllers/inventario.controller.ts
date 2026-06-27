import { Request, Response } from 'express';
import pool from '../db/pool';
import { codigoProducto } from '../utils/nomenclatura';

interface InventarioRow {
  id_inventario: number;
  id_bodega: number;
  id_producto: number;
  cantidad: number;
  stock_minimo: number;
  stock_maximo: number;
  bodega_nombre: string;
  producto_nombre: string;
  producto_descripcion: string | null;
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

export const listarInventario = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<InventarioRow>(
      `
      SELECT
        i.id_inventario,
        i.id_bodega,
        i.id_producto,
        i.cantidad,
        i.stock_minimo,
        i.stock_maximo,
        b.nombre AS bodega_nombre,
        p.nombre AS producto_nombre,
        p.descripcion AS producto_descripcion
      FROM inventario i
      INNER JOIN bodegas b ON b.id_bodega = i.id_bodega
      INNER JOIN productos p ON p.id_producto = i.id_producto
      ORDER BY i.id_inventario
      `
    );

    res.json({ ok: true, data: rows.map((row) => ({ ...row, codigo: codigoProducto(row.id_producto) })) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar inventario' });
  }
};

export const listarInventarioPorBodega = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idBodega = parseId(req.params.id_bodega);

    if (!idBodega) {
      res.status(400).json({ ok: false, mensaje: 'Id de bodega invalido' });
      return;
    }

    const { rows } = await pool.query<InventarioRow>(
      `
      SELECT
        i.id_inventario,
        i.id_bodega,
        i.id_producto,
        i.cantidad,
        i.stock_minimo,
        i.stock_maximo,
        b.nombre AS bodega_nombre,
        p.nombre AS producto_nombre,
        p.descripcion AS producto_descripcion
      FROM inventario i
      INNER JOIN bodegas b ON b.id_bodega = i.id_bodega
      INNER JOIN productos p ON p.id_producto = i.id_producto
      WHERE i.id_bodega = $1
      ORDER BY i.id_inventario
      `,
      [idBodega]
    );

    res.json({ ok: true, data: rows.map((row) => ({ ...row, codigo: codigoProducto(row.id_producto) })) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar inventario' });
  }
};

export const listarInventarioPorProducto = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idProducto = parseId(req.params.id_producto);

    if (!idProducto) {
      res.status(400).json({ ok: false, mensaje: 'Id de producto invalido' });
      return;
    }

    const { rows } = await pool.query<InventarioRow>(
      `
      SELECT
        i.id_inventario,
        i.id_bodega,
        i.id_producto,
        i.cantidad,
        i.stock_minimo,
        i.stock_maximo,
        b.nombre AS bodega_nombre,
        p.nombre AS producto_nombre,
        p.descripcion AS producto_descripcion
      FROM inventario i
      INNER JOIN bodegas b ON b.id_bodega = i.id_bodega
      INNER JOIN productos p ON p.id_producto = i.id_producto
      WHERE i.id_producto = $1
      ORDER BY b.nombre
      `,
      [idProducto]
    );

    res.json({ ok: true, data: rows.map((row) => ({ ...row, codigo: codigoProducto(row.id_producto) })) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar inventario por producto' });
  }
};

export const listarStockBajo = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<InventarioRow>(
      `
      SELECT
        i.id_inventario,
        i.id_bodega,
        i.id_producto,
        i.cantidad,
        i.stock_minimo,
        i.stock_maximo,
        b.nombre AS bodega_nombre,
        p.nombre AS producto_nombre,
        p.descripcion AS producto_descripcion
      FROM inventario i
      INNER JOIN bodegas b ON b.id_bodega = i.id_bodega
      INNER JOIN productos p ON p.id_producto = i.id_producto
      WHERE i.cantidad <= i.stock_minimo
      ORDER BY i.cantidad ASC
      `
    );

    res.json({ ok: true, data: rows.map((row) => ({ ...row, codigo: codigoProducto(row.id_producto) })) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar stock bajo' });
  }
};

export const obtenerInventario = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idInventario = parseId(req.params.id);

    if (!idInventario) {
      res.status(400).json({ ok: false, mensaje: 'Id de inventario invalido' });
      return;
    }

    const { rows } = await pool.query<InventarioRow>(
      `
      SELECT
        i.id_inventario,
        i.id_bodega,
        i.id_producto,
        i.cantidad,
        i.stock_minimo,
        i.stock_maximo,
        b.nombre AS bodega_nombre,
        p.nombre AS producto_nombre,
        p.descripcion AS producto_descripcion
      FROM inventario i
      INNER JOIN bodegas b ON b.id_bodega = i.id_bodega
      INNER JOIN productos p ON p.id_producto = i.id_producto
      WHERE i.id_inventario = $1
      `,
      [idInventario]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Inventario no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoProducto(rows[0].id_producto) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener inventario' });
  }
};

export const crearInventario = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const client = await pool.connect();

  try {
    const { id_bodega, id_producto, cantidad, stock_minimo, stock_maximo } =
      req.body as {
        id_bodega?: number;
        id_producto?: number;
        cantidad?: number;
        stock_minimo?: number;
        stock_maximo?: number;
      };

    if (!id_bodega || !id_producto) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const cantidadInicial = cantidad ?? 0;
    const stockMinimo = stock_minimo ?? 0;
    const stockMaximo = stock_maximo ?? 0;

    await client.query('BEGIN');

    const checkExist = await client.query(
      'SELECT id_inventario FROM inventario WHERE id_bodega = $1 AND id_producto = $2 FOR UPDATE',
      [id_bodega, id_producto]
    );

    if (checkExist.rows.length > 0) {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'El producto ya está registrado en esta bodega' });
      return;
    }

    const { rows } = await client.query<InventarioRow>(
      `
      INSERT INTO inventario (
        id_bodega,
        id_producto,
        cantidad,
        stock_minimo,
        stock_maximo
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id_inventario, id_bodega, id_producto, cantidad, stock_minimo, stock_maximo
      `,
      [id_bodega, id_producto, cantidadInicial, stockMinimo, stockMaximo]
    );

    if (cantidadInicial > 0) {
      await client.query(
        `
        INSERT INTO kardex (
          id_inventario,
          tipo_movimiento,
          cantidad,
          saldo_anterior,
          saldo_actual,
          motivo,
          id_usuario
        )
        VALUES ($1, 'entrada', $2, 0, $2, 'ajuste', $3)
        `,
        [rows[0].id_inventario, cantidadInicial, req.usuario.id_usuario]
      );
    }

    await client.query('COMMIT');

    res.status(201).json({ ok: true, data: { ...rows[0], codigo: codigoProducto(rows[0].id_producto) } });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al crear inventario' });
  } finally {
    client.release();
  }
};

export const actualizarInventario = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idInventario = parseId(req.params.id);
    const { stock_minimo, stock_maximo } = req.body as {
      stock_minimo?: number;
      stock_maximo?: number;
    };

    if (!idInventario) {
      res.status(400).json({ ok: false, mensaje: 'Id de inventario invalido' });
      return;
    }

    if (stock_minimo === undefined || stock_maximo === undefined) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const { rows } = await pool.query<InventarioRow>(
      `
      UPDATE inventario
      SET stock_minimo = $1, stock_maximo = $2
      WHERE id_inventario = $3
      RETURNING id_inventario, id_bodega, id_producto, cantidad, stock_minimo, stock_maximo
      `,
      [stock_minimo, stock_maximo, idInventario]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Inventario no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoProducto(rows[0].id_producto) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar inventario' });
  }
};
