import { Request, Response } from 'express';
import pool from '../db/pool';
import { codigoCliente } from '../utils/nomenclatura';
import { toNullableNumber } from '../utils/number.utils';

interface ClienteRow {
  id_cliente: number;
  nombre: string;
  apellido: string;
  email: string | null;
  telefono: string | null;
  direccion: string | null;
  sobrenombre?: string | null;
  latitud?: number | string | null;
  longitud?: number | string | null;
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

interface CamposClienteDisponibles {
  agenteRetencion: boolean;
  sobrenombre: boolean;
  latitud: boolean;
  longitud: boolean;
}

const obtenerCamposCliente = async (): Promise<CamposClienteDisponibles> => {
  const [agenteRetencion, sobrenombre, latitud, longitud] = await Promise.all([
    tieneColumna('agente_retencion'),
    tieneColumna('sobrenombre'),
    tieneColumna('latitud'),
    tieneColumna('longitud'),
  ]);

  return { agenteRetencion, sobrenombre, latitud, longitud };
};

const construirSelectCliente = (campos: CamposClienteDisponibles): string => `
  id_cliente,
  nombre,
  apellido,
  email,
  telefono,
  direccion,
  ${campos.sobrenombre ? 'sobrenombre' : 'NULL::text AS sobrenombre'},
  ${campos.latitud ? 'latitud' : 'NULL::numeric AS latitud'},
  ${campos.longitud ? 'longitud' : 'NULL::numeric AS longitud'},
  ${campos.agenteRetencion ? 'agente_retencion' : 'false AS agente_retencion'},
  activo
`;

const normalizarCliente = (row: ClienteRow) => ({
  ...row,
  codigo: codigoCliente(row.id_cliente),
  agente_retencion: Boolean(row.agente_retencion),
  sobrenombre: row.sobrenombre ?? null,
  latitud: toNullableNumber(row.latitud),
  longitud: toNullableNumber(row.longitud),
});

export const listarClientes = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const campos = await obtenerCamposCliente();

    const { rows } = await pool.query<ClienteRow>(
      `
      SELECT ${construirSelectCliente(campos)}
      FROM clientes
      WHERE activo = true
      ORDER BY id_cliente
      `
    );

    res.json({ ok: true, data: rows.map(normalizarCliente) });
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

    const campos = await obtenerCamposCliente();

    const { rows } = await pool.query<ClienteRow>(
      `
      SELECT ${construirSelectCliente(campos)}
      FROM clientes
      WHERE id_cliente = $1 AND activo = true
      `,
      [idCliente]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Cliente no encontrado' });
      return;
    }

    res.json({ ok: true, data: normalizarCliente(rows[0]) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener cliente' });
  }
};

export const crearCliente = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { nombre, apellido, email, telefono, direccion, sobrenombre, latitud, longitud, agente_retencion } = req.body as {
      nombre?: string;
      apellido?: string;
      email?: string | null;
      telefono?: string | null;
      direccion?: string | null;
      sobrenombre?: string | null;
      latitud?: number | string | null;
      longitud?: number | string | null;
      agente_retencion?: boolean;
    };

    if (!nombre || !apellido) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const campos = await obtenerCamposCliente();
    const columnas = ['nombre', 'apellido', 'email', 'telefono', 'direccion'];
    const valores = ['$1', '$2', '$3', '$4', '$5'];
    const params: Array<string | number | boolean | null> = [
      nombre,
      apellido,
      email ?? null,
      telefono ?? null,
      direccion ?? null,
    ];
    let indice = 6;

    if (campos.sobrenombre) {
      columnas.push('sobrenombre');
      valores.push(`$${indice}`);
      params.push(sobrenombre ?? null);
      indice += 1;
    }

    if (campos.latitud) {
      columnas.push('latitud');
      valores.push(`$${indice}`);
      params.push(toNullableNumber(latitud));
      indice += 1;
    }

    if (campos.longitud) {
      columnas.push('longitud');
      valores.push(`$${indice}`);
      params.push(toNullableNumber(longitud));
      indice += 1;
    }

    if (campos.agenteRetencion) {
      columnas.push('agente_retencion');
      valores.push(`$${indice}`);
      params.push(Boolean(agente_retencion));
      indice += 1;
    }

    const insertSql = `
      INSERT INTO clientes (${columnas.join(', ')}, activo)
      VALUES (${valores.join(', ')}, true)
      RETURNING ${construirSelectCliente(campos)}
    `;

    const { rows } = await pool.query<ClienteRow>(insertSql, params);

    res.status(201).json({ ok: true, data: normalizarCliente(rows[0]) });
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
    const { nombre, apellido, email, telefono, direccion, sobrenombre, latitud, longitud, agente_retencion } = req.body as {
      nombre?: string;
      apellido?: string;
      email?: string | null;
      telefono?: string | null;
      direccion?: string | null;
      sobrenombre?: string | null;
      latitud?: number | string | null;
      longitud?: number | string | null;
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

    const campos = await obtenerCamposCliente();
    const setParts = [
      'nombre = $1',
      'apellido = $2',
      'email = $3',
      'telefono = $4',
      'direccion = $5',
    ];
    const updateParams: Array<string | number | boolean | null> = [
      nombre,
      apellido,
      email ?? null,
      telefono ?? null,
      direccion ?? null,
    ];
    let indice = 6;

    if (campos.sobrenombre) {
      setParts.push(`sobrenombre = $${indice}`);
      updateParams.push(sobrenombre ?? null);
      indice += 1;
    }

    if (campos.latitud) {
      setParts.push(`latitud = $${indice}`);
      updateParams.push(toNullableNumber(latitud));
      indice += 1;
    }

    if (campos.longitud) {
      setParts.push(`longitud = $${indice}`);
      updateParams.push(toNullableNumber(longitud));
      indice += 1;
    }

    if (campos.agenteRetencion) {
      setParts.push(`agente_retencion = $${indice}`);
      updateParams.push(Boolean(agente_retencion));
      indice += 1;
    }

    updateParams.push(idCliente);

    const updateSql = `
      UPDATE clientes
      SET ${setParts.join(', ')}
      WHERE id_cliente = $${indice} AND activo = true
      RETURNING ${construirSelectCliente(campos)}
    `;

    const { rows } = await pool.query<ClienteRow>(updateSql, updateParams);

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Cliente no encontrado' });
      return;
    }

    res.json({ ok: true, data: normalizarCliente(rows[0]) });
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

    const campos = await obtenerCamposCliente();
    const deleteSql = `
      UPDATE clientes
      SET activo = false
      WHERE id_cliente = $1 AND activo = true
      RETURNING ${construirSelectCliente(campos)}
    `;

    const { rows } = await pool.query<ClienteRow>(deleteSql, [idCliente]);

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Cliente no encontrado' });
      return;
    }

    res.json({ ok: true, data: normalizarCliente(rows[0]) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar cliente' });
  }
};
