import { Request, Response } from 'express';
import pool from '../db/pool';
import { codigoCliente } from '../utils/nomenclatura';

interface ClienteRow {
  id_cliente: number;
  nombre: string;
  apellido: string;
  email: string | null;
  telefono: string | null;
  direccion: string | null;
  agente_retencion: boolean;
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

const tieneColumna = async (columna: string): Promise<boolean> => {
  const { rows } = await pool.query<{ existe: boolean }>(
    `
    SELECT EXISTS (
      SELECT 1
      FROM information_schema.columns
      WHERE table_schema = 'public'
        AND table_name = 'clientes'
        AND column_name = $1
    ) AS existe
    `,
    [columna]
  );

  return Boolean(rows[0]?.existe);
};

export const listarClientes = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const tieneAgenteRetencion = await tieneColumna('agente_retencion');
    const selectAgente = tieneAgenteRetencion ? ', agente_retencion' : ', false AS agente_retencion';

    const { rows } = await pool.query<ClienteRow>(
      `
      SELECT id_cliente, nombre, apellido, email, telefono, direccion${selectAgente}, activo
      FROM clientes
      WHERE activo = true
      ORDER BY id_cliente
      `
    );

    res.json({ ok: true, data: rows.map((row) => ({ ...row, codigo: codigoCliente(row.id_cliente), agente_retencion: Boolean(row.agente_retencion) })) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar clientes' });
  }
};

export const obtenerCliente = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCliente = parseId(req.params.id);

    if (!idCliente) {
      res.status(400).json({ ok: false, mensaje: 'Id de cliente invalido' });
      return;
    }

    const tieneAgenteRetencion = await tieneColumna('agente_retencion');
    const selectAgente = tieneAgenteRetencion ? ', agente_retencion' : ', false AS agente_retencion';

    const { rows } = await pool.query<ClienteRow>(
      `
      SELECT id_cliente, nombre, apellido, email, telefono, direccion${selectAgente}, activo
      FROM clientes
      WHERE id_cliente = $1 AND activo = true
      `,
      [idCliente]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Cliente no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoCliente(rows[0].id_cliente) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener cliente' });
  }
};

export const crearCliente = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { nombre, apellido, email, telefono, direccion, agente_retencion } = req.body as {
      nombre?: string;
      apellido?: string;
      email?: string | null;
      telefono?: string | null;
      direccion?: string | null;
      agente_retencion?: boolean;
    };

    if (!nombre || !apellido) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const tieneAgenteRetencion = await tieneColumna('agente_retencion');
    const insertSql = tieneAgenteRetencion
      ? `
        INSERT INTO clientes (nombre, apellido, email, telefono, direccion, agente_retencion, activo)
        VALUES ($1, $2, $3, $4, $5, $6, true)
        RETURNING id_cliente, nombre, apellido, email, telefono, direccion, agente_retencion, activo
        `
      : `
        INSERT INTO clientes (nombre, apellido, email, telefono, direccion, activo)
        VALUES ($1, $2, $3, $4, $5, true)
        RETURNING id_cliente, nombre, apellido, email, telefono, direccion, false AS agente_retencion, activo
        `;

    const insertParams = tieneAgenteRetencion
      ? [nombre, apellido, email ?? null, telefono ?? null, direccion ?? null, Boolean(agente_retencion)]
      : [nombre, apellido, email ?? null, telefono ?? null, direccion ?? null];

    const { rows } = await pool.query<ClienteRow>(insertSql, insertParams);

    res.status(201).json({ ok: true, data: { ...rows[0], codigo: codigoCliente(rows[0].id_cliente) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al crear cliente' });
  }
};

export const actualizarCliente = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCliente = parseId(req.params.id);
    const { nombre, apellido, email, telefono, direccion, agente_retencion } = req.body as {
      nombre?: string;
      apellido?: string;
      email?: string | null;
      telefono?: string | null;
      direccion?: string | null;
      agente_retencion?: boolean;
    };

    if (!idCliente) {
      res.status(400).json({ ok: false, mensaje: 'Id de cliente invalido' });
      return;
    }

    if (!nombre || !apellido) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const tieneAgenteRetencion = await tieneColumna('agente_retencion');
    const updateSql = tieneAgenteRetencion
      ? `
        UPDATE clientes
        SET nombre = $1, apellido = $2, email = $3, telefono = $4, direccion = $5, agente_retencion = $6
        WHERE id_cliente = $7 AND activo = true
        RETURNING id_cliente, nombre, apellido, email, telefono, direccion, agente_retencion, activo
        `
      : `
        UPDATE clientes
        SET nombre = $1, apellido = $2, email = $3, telefono = $4, direccion = $5
        WHERE id_cliente = $6 AND activo = true
        RETURNING id_cliente, nombre, apellido, email, telefono, direccion, false AS agente_retencion, activo
        `;

    const updateParams = tieneAgenteRetencion
      ? [nombre, apellido, email ?? null, telefono ?? null, direccion ?? null, Boolean(agente_retencion), idCliente]
      : [nombre, apellido, email ?? null, telefono ?? null, direccion ?? null, idCliente];

    const { rows } = await pool.query<ClienteRow>(updateSql, updateParams);

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Cliente no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoCliente(rows[0].id_cliente) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar cliente' });
  }
};

export const eliminarCliente = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCliente = parseId(req.params.id);

    if (!idCliente) {
      res.status(400).json({ ok: false, mensaje: 'Id de cliente invalido' });
      return;
    }

    const tieneAgenteRetencion = await tieneColumna('agente_retencion');
    const deleteSql = tieneAgenteRetencion
      ? `
        UPDATE clientes
        SET activo = false
        WHERE id_cliente = $1 AND activo = true
        RETURNING id_cliente, nombre, apellido, email, telefono, direccion, agente_retencion, activo
        `
      : `
        UPDATE clientes
        SET activo = false
        WHERE id_cliente = $1 AND activo = true
        RETURNING id_cliente, nombre, apellido, email, telefono, direccion, false AS agente_retencion, activo
        `;

    const { rows } = await pool.query<ClienteRow>(deleteSql, [idCliente]);

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Cliente no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoCliente(rows[0].id_cliente) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar cliente' });
  }
};
