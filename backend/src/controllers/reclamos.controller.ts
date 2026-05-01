import { Request, Response } from 'express';
import pool from '../db/pool';

interface ReclamoRow {
  id_reclamo: number;
  id_pedido: number;
  id_cliente: number;
  id_usuario: number;
  tipo: string;
  descripcion: string;
  estado: string;
  created_at: Date;
  updated_at: Date;
  cliente_nombre?: string;
  cliente_apellido?: string;
  pedido_estado?: string;
  pedido_direccion?: string;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) {
    return null;
  }

  const parsed = Number.parseInt(rawValue, 10);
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

export const listarReclamos = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { pagina, limite, offset } = parsePagination(
      req.query.pagina,
      req.query.limite
    );

    const totalResult = await pool.query<{ total: string }>(
      'SELECT COUNT(*) AS total FROM reclamos'
    );
    const total = Number.parseInt(totalResult.rows[0]?.total ?? '0', 10);

    const { rows } = await pool.query<ReclamoRow>(
      `
      SELECT r.id_reclamo, r.id_pedido, r.id_cliente, r.id_usuario, r.tipo,
             r.descripcion, r.estado, r.created_at, r.updated_at,
             c.nombre AS cliente_nombre, c.apellido AS cliente_apellido,
             p.estado AS pedido_estado, p.direccion_entrega AS pedido_direccion
      FROM reclamos r
      INNER JOIN clientes c ON c.id_cliente = r.id_cliente
      INNER JOIN pedidos p ON p.id_pedido = r.id_pedido
      ORDER BY r.id_reclamo DESC
      LIMIT $1 OFFSET $2
      `,
      [limite, offset]
    );

    res.json({ ok: true, data: rows, total, pagina, limite });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar reclamos' });
  }
};

export const obtenerReclamo = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idReclamo = parseId(req.params.id);

    if (!idReclamo) {
      res.status(400).json({ ok: false, mensaje: 'Id de reclamo invalido' });
      return;
    }

    const { rows } = await pool.query<ReclamoRow>(
      `
      SELECT r.id_reclamo, r.id_pedido, r.id_cliente, r.id_usuario, r.tipo,
             r.descripcion, r.estado, r.created_at, r.updated_at,
             c.nombre AS cliente_nombre, c.apellido AS cliente_apellido,
             p.estado AS pedido_estado, p.direccion_entrega AS pedido_direccion
      FROM reclamos r
      INNER JOIN clientes c ON c.id_cliente = r.id_cliente
      INNER JOIN pedidos p ON p.id_pedido = r.id_pedido
      WHERE r.id_reclamo = $1
      `,
      [idReclamo]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Reclamo no encontrado' });
      return;
    }

    res.json({ ok: true, data: rows[0] });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener reclamo' });
  }
};

export const crearReclamo = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  try {
    const { id_pedido, id_cliente, tipo, descripcion } = req.body as {
      id_pedido?: number;
      id_cliente?: number;
      tipo?: string;
      descripcion?: string;
    };

    if (!id_pedido || !id_cliente || !tipo || !descripcion) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const { rows } = await pool.query<ReclamoRow>(
      `
      INSERT INTO reclamos (id_pedido, id_cliente, id_usuario, tipo, descripcion, estado)
      VALUES ($1, $2, $3, $4, $5, 'abierto')
      RETURNING id_reclamo, id_pedido, id_cliente, id_usuario, tipo,
                descripcion, estado, created_at, updated_at
      `,
      [id_pedido, id_cliente, req.usuario.id_usuario, tipo, descripcion]
    );

    res.status(201).json({ ok: true, data: rows[0] });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al crear reclamo' });
  }
};

export const actualizarEstadoReclamo = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idReclamo = parseId(req.params.id);
    const { estado } = req.body as { estado?: string };

    if (!idReclamo) {
      res.status(400).json({ ok: false, mensaje: 'Id de reclamo invalido' });
      return;
    }

    if (!estado) {
      res.status(400).json({ ok: false, mensaje: 'Estado requerido' });
      return;
    }

    const { rows } = await pool.query<ReclamoRow>(
      `
      UPDATE reclamos
      SET estado = $1, updated_at = NOW()
      WHERE id_reclamo = $2
      RETURNING id_reclamo, id_pedido, id_cliente, id_usuario, tipo,
                descripcion, estado, created_at, updated_at
      `,
      [estado, idReclamo]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Reclamo no encontrado' });
      return;
    }

    res.json({ ok: true, data: rows[0] });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar reclamo' });
  }
};
