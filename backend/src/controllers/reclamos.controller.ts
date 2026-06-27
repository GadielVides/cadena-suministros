import { Request, Response } from 'express';
import pool from '../db/pool';
import { codigoReclamo } from '../utils/nomenclatura';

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
  pedido_codigo?: string;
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

export const listarReclamos = async (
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
      'SELECT COUNT(*) AS total FROM reclamos'
    );
    const total = Number.parseInt(totalResult.rows[0]?.total ?? '0', 10);

    const { rows } = await pool.query<ReclamoRow>(
      `
      SELECT r.id_reclamo, r.id_pedido, r.id_cliente, r.id_usuario, r.tipo,
             r.descripcion, r.estado, r.created_at, r.updated_at,
             c.nombre AS cliente_nombre, c.apellido AS cliente_apellido,
             p.estado AS pedido_estado, p.direccion_entrega AS pedido_direccion,
             COALESCE(p.codigo, 'PED-' || LPAD(p.id_pedido::text, 5, '0')) AS pedido_codigo
      FROM reclamos r
      INNER JOIN clientes c ON c.id_cliente = r.id_cliente
      INNER JOIN pedidos p ON p.id_pedido = r.id_pedido
      ORDER BY r.id_reclamo DESC
      LIMIT $1 OFFSET $2
      `,
      [limite, offset]
    );

    res.json({
      ok: true,
      data: rows.map((row) => ({ ...row, codigo: codigoReclamo(row.id_reclamo) })),
      total,
      pagina: safePagina,
      limite: safeLimite,
    });
  } catch (error) {
    console.error('Error in listarReclamos:', error);
    res.status(500).json({ ok: false, mensaje: 'Error al listar reclamos', error: (error as Error).message });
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
             p.estado AS pedido_estado, p.direccion_entrega AS pedido_direccion,
             COALESCE(p.codigo, 'PED-' || LPAD(p.id_pedido::text, 5, '0')) AS pedido_codigo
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

    res.json({ ok: true, data: { ...rows[0], codigo: codigoReclamo(rows[0].id_reclamo) } });
  } catch (error) {
    console.error('Error in obtenerReclamo:', error);
    res.status(500).json({ ok: false, mensaje: 'Error al obtener reclamo', error: (error as Error).message });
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

    res.status(201).json({ ok: true, data: { ...rows[0], codigo: codigoReclamo(rows[0].id_reclamo) } });
  } catch (error) {
    console.error('Error in crearReclamo:', error);
    res.status(500).json({ ok: false, mensaje: 'Error al crear reclamo', error: (error as Error).message });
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

    res.json({ ok: true, data: { ...rows[0], codigo: codigoReclamo(rows[0].id_reclamo) } });
  } catch (error) {
    console.error('Error in actualizarEstadoReclamo:', error);
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar reclamo', error: (error as Error).message });
  }
};
