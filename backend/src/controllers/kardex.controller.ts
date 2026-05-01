import { Request, Response } from 'express';
import pool from '../db/pool';

interface KardexRow {
  id_kardex: number;
  id_inventario: number;
  tipo_movimiento: string;
  cantidad: number;
  saldo_anterior: number;
  saldo_actual: number;
  motivo: string;
  id_usuario: number;
  created_at: Date;
  id_bodega: number;
  id_producto: number;
  bodega_nombre: string;
  producto_nombre: string;
}

interface InventarioSaldoRow {
  id_inventario: number;
  cantidad: number;
}

const parseId = (value: string): number | null => {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

const parsePagination = (
  paginaRaw: string | string[] | undefined,
  limiteRaw: string | string[] | undefined
): { pagina: number; limite: number; offset: number } => {
  const paginaValue = Array.isArray(paginaRaw) ? paginaRaw[0] : paginaRaw;
  const limiteValue = Array.isArray(limiteRaw) ? limiteRaw[0] : limiteRaw;

  const pagina = Number.parseInt(paginaValue ?? '1', 10);
  const limite = Number.parseInt(limiteValue ?? '20', 10);

  const safePagina = Number.isNaN(pagina) || pagina < 1 ? 1 : pagina;
  const safeLimite = Number.isNaN(limite) || limite < 1 ? 20 : limite;
  const offset = (safePagina - 1) * safeLimite;

  return { pagina: safePagina, limite: safeLimite, offset };
};

export const listarKardex = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { pagina, limite, offset } = parsePagination(
      req.query.pagina,
      req.query.limite
    );

    const totalResult = await pool.query<{ total: string }>(
      'SELECT COUNT(*) AS total FROM kardex'
    );
    const total = Number.parseInt(totalResult.rows[0]?.total ?? '0', 10);

    const { rows } = await pool.query<KardexRow>(
      `
      SELECT
        k.id_kardex,
        k.id_inventario,
        k.tipo_movimiento,
        k.cantidad,
        k.saldo_anterior,
        k.saldo_actual,
        k.motivo,
        k.id_usuario,
        k.created_at,
        i.id_bodega,
        i.id_producto,
        b.nombre AS bodega_nombre,
        p.nombre AS producto_nombre
      FROM kardex k
      INNER JOIN inventario i ON i.id_inventario = k.id_inventario
      INNER JOIN bodegas b ON b.id_bodega = i.id_bodega
      INNER JOIN productos p ON p.id_producto = i.id_producto
      ORDER BY k.id_kardex DESC
      LIMIT $1 OFFSET $2
      `,
      [limite, offset]
    );

    res.json({ ok: true, data: rows, total, pagina, limite });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar kardex' });
  }
};

export const listarKardexPorInventario = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idInventario = parseId(req.params.id_inventario);

    if (!idInventario) {
      res.status(400).json({ ok: false, mensaje: 'Id de inventario invalido' });
      return;
    }

    const { rows } = await pool.query<KardexRow>(
      `
      SELECT
        k.id_kardex,
        k.id_inventario,
        k.tipo_movimiento,
        k.cantidad,
        k.saldo_anterior,
        k.saldo_actual,
        k.motivo,
        k.id_usuario,
        k.created_at,
        i.id_bodega,
        i.id_producto,
        b.nombre AS bodega_nombre,
        p.nombre AS producto_nombre
      FROM kardex k
      INNER JOIN inventario i ON i.id_inventario = k.id_inventario
      INNER JOIN bodegas b ON b.id_bodega = i.id_bodega
      INNER JOIN productos p ON p.id_producto = i.id_producto
      WHERE k.id_inventario = $1
      ORDER BY k.id_kardex DESC
      `,
      [idInventario]
    );

    res.json({ ok: true, data: rows });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar kardex' });
  }
};

export const crearAjusteKardex = async (
  req: Request,
  res: Response
): Promise<void> => {
  const { id_inventario, cantidad } = req.body as {
    id_inventario?: number;
    cantidad?: number;
  };

  if (!id_inventario || cantidad === undefined) {
    res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
    return;
  }

  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const inventarioResult = await client.query<InventarioSaldoRow>(
      'SELECT id_inventario, cantidad FROM inventario WHERE id_inventario = $1 FOR UPDATE',
      [id_inventario]
    );

    if (inventarioResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Inventario no encontrado' });
      return;
    }

    const saldoAnterior = inventarioResult.rows[0].cantidad;
    const saldoActual = saldoAnterior + cantidad;

    await client.query(
      'UPDATE inventario SET cantidad = $1 WHERE id_inventario = $2',
      [saldoActual, id_inventario]
    );

    const { rows } = await client.query<KardexRow>(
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
      VALUES ($1, 'ajuste', $2, $3, $4, 'ajuste', $5)
      RETURNING id_kardex, id_inventario, tipo_movimiento, cantidad, saldo_anterior, saldo_actual, motivo, id_usuario, created_at
      `,
      [id_inventario, cantidad, saldoAnterior, saldoActual, req.usuario.id_usuario]
    );

    await client.query('COMMIT');

    res.status(201).json({ ok: true, data: rows[0] });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al ajustar inventario' });
  } finally {
    client.release();
  }
};
