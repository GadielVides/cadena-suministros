import { Request, Response } from 'express';
import pool from '../db/pool';
import { codigoVehiculo } from '../utils/nomenclatura';

interface VehiculoRow {
  id_vehiculo: number;
  placa: string;
  marca: string | null;
  modelo: string | null;
  tipo: 'moto' | 'camion' | 'pickup' | 'furgon';
  activo: boolean;
  codigo?: string;
}

const tiposVehiculo = new Set(['moto', 'camion', 'pickup', 'furgon']);

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;
  if (!rawValue) return null;
  const parsed = parseInt(rawValue, 10);
  return isNaN(parsed) ? null : parsed;
};

export const listarVehiculos = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<VehiculoRow>(
      `
      SELECT id_vehiculo, placa, marca, modelo, tipo, activo
      FROM vehiculos
      WHERE activo = true
      ORDER BY id_vehiculo
      `
    );

    res.json({ ok: true, data: rows.map((row) => ({ ...row, codigo: codigoVehiculo(row.id_vehiculo) })) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar vehiculos' });
  }
};

export const obtenerVehiculo = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idVehiculo = parseId(req.params.id);

    if (!idVehiculo) {
      res.status(400).json({ ok: false, mensaje: 'Id de vehiculo invalido' });
      return;
    }

    const { rows } = await pool.query<VehiculoRow>(
      `
      SELECT id_vehiculo, placa, marca, modelo, tipo, activo
      FROM vehiculos
      WHERE id_vehiculo = $1 AND activo = true
      `,
      [idVehiculo]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Vehiculo no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoVehiculo(rows[0].id_vehiculo) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener vehiculo' });
  }
};

export const crearVehiculo = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { placa, marca, modelo, tipo } = req.body as {
      placa?: string;
      marca?: string | null;
      modelo?: string | null;
      tipo?: string;
    };

    if (!placa) {
      res.status(400).json({ ok: false, mensaje: 'Placa requerida' });
      return;
    }

    if (!tipo || !tiposVehiculo.has(tipo)) {
      res.status(400).json({ ok: false, mensaje: 'Tipo de vehiculo invalido' });
      return;
    }

    const { rows } = await pool.query<VehiculoRow>(
      `
      INSERT INTO vehiculos (placa, marca, modelo, tipo, activo)
      VALUES ($1, $2, $3, $4, true)
      RETURNING id_vehiculo, placa, marca, modelo, tipo, activo
      `,
      [placa, marca ?? null, modelo ?? null, tipo]
    );

    res.status(201).json({ ok: true, data: { ...rows[0], codigo: codigoVehiculo(rows[0].id_vehiculo) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al crear vehiculo' });
  }
};

export const actualizarVehiculo = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idVehiculo = parseId(req.params.id);
    const { placa, marca, modelo, tipo } = req.body as {
      placa?: string;
      marca?: string | null;
      modelo?: string | null;
      tipo?: string;
    };

    if (!idVehiculo) {
      res.status(400).json({ ok: false, mensaje: 'Id de vehiculo invalido' });
      return;
    }

    if (!placa) {
      res.status(400).json({ ok: false, mensaje: 'Placa requerida' });
      return;
    }

    if (!tipo || !tiposVehiculo.has(tipo)) {
      res.status(400).json({ ok: false, mensaje: 'Tipo de vehiculo invalido' });
      return;
    }

    const { rows } = await pool.query<VehiculoRow>(
      `
      UPDATE vehiculos
      SET placa = $1, marca = $2, modelo = $3, tipo = $4
      WHERE id_vehiculo = $5 AND activo = true
      RETURNING id_vehiculo, placa, marca, modelo, tipo, activo
      `,
      [placa, marca ?? null, modelo ?? null, tipo, idVehiculo]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Vehiculo no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoVehiculo(rows[0].id_vehiculo) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar vehiculo' });
  }
};

export const eliminarVehiculo = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idVehiculo = parseId(req.params.id);

    if (!idVehiculo) {
      res.status(400).json({ ok: false, mensaje: 'Id de vehiculo invalido' });
      return;
    }

    const { rows } = await pool.query<VehiculoRow>(
      `
      UPDATE vehiculos
      SET activo = false
      WHERE id_vehiculo = $1 AND activo = true
      RETURNING id_vehiculo, placa, marca, modelo, tipo, activo
      `,
      [idVehiculo]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Vehiculo no encontrado' });
      return;
    }

    res.json({ ok: true, data: { ...rows[0], codigo: codigoVehiculo(rows[0].id_vehiculo) } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al eliminar vehiculo' });
  }
};
