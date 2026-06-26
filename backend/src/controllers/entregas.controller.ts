import { Request, Response } from 'express';
import pool from '../db/pool';
import { toNullableNumber } from '../utils/number.utils';
import { codigoEntrega } from '../utils/nomenclatura';

interface EntregaRow {
  id_entrega: number | string;
  id_logistica: number | string;
  fecha_inicio_ruta: Date | null;
  fecha_entrega: Date | null;
  direccion_destino_real: string | null;
  nombre_receptor: string | null;
  observaciones: string | null;
  codigo?: string;
}

interface EntregaFotoRow {
  id_foto: number | string;
  id_entrega: number | string;
  url: string;
  orden: number | string | null;
  created_at: Date;
}

interface EntregaCoordenadaRow {
  id_coordenada: number | string;
  id_entrega: number | string;
  id_pedido: number | string;
  latitud: number | string;
  longitud: number | string;
  lugar_legible: string | null;
  orden: number | string | null;
  created_at: Date;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) {
    return null;
  }

  const parsed = Number.parseInt(rawValue, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

const normalizeEntregaRow = (row: EntregaRow): EntregaRow => ({
  ...row,
  id_entrega: toNullableNumber(row.id_entrega) ?? row.id_entrega,
  id_logistica: toNullableNumber(row.id_logistica) ?? row.id_logistica,
  codigo: codigoEntrega(toNullableNumber(row.id_entrega) ?? Number(row.id_entrega)),
});

const normalizeEntregaFotoRow = (row: EntregaFotoRow): EntregaFotoRow => ({
  ...row,
  id_foto: toNullableNumber(row.id_foto) ?? row.id_foto,
  id_entrega: toNullableNumber(row.id_entrega) ?? row.id_entrega,
  orden: toNullableNumber(row.orden),
});

const normalizeEntregaCoordenadaRow = (
  row: EntregaCoordenadaRow
): EntregaCoordenadaRow => ({
  ...row,
  id_coordenada: toNullableNumber(row.id_coordenada) ?? row.id_coordenada,
  id_entrega: toNullableNumber(row.id_entrega) ?? row.id_entrega,
  id_pedido: toNullableNumber(row.id_pedido) ?? row.id_pedido,
  latitud: toNullableNumber(row.latitud) ?? row.latitud,
  longitud: toNullableNumber(row.longitud) ?? row.longitud,
  orden: toNullableNumber(row.orden),
});

export const obtenerEntrega = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idEntrega = parseId(req.params.id);

    if (!idEntrega) {
      res.status(400).json({ ok: false, mensaje: 'Id de entrega invalido' });
      return;
    }

    const entregaResult = await pool.query<EntregaRow>(
      `
      SELECT id_entrega, id_logistica, fecha_inicio_ruta, fecha_entrega,
             direccion_destino_real, nombre_receptor, observaciones
      FROM entregas
      WHERE id_entrega = $1
      `,
      [idEntrega]
    );

    if (entregaResult.rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Entrega no encontrada' });
      return;
    }

    const fotosResult = await pool.query<EntregaFotoRow>(
      `
      SELECT id_foto, id_entrega, url, orden, created_at
      FROM entrega_fotos
      WHERE id_entrega = $1
      ORDER BY orden ASC, id_foto ASC
      `,
      [idEntrega]
    );

    res.json({
      ok: true,
      data: {
        ...normalizeEntregaRow(entregaResult.rows[0]),
        fotos: fotosResult.rows.map(normalizeEntregaFotoRow),
      },
    });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener entrega' });
  }
};

export const iniciarEntrega = async (
  req: Request,
  res: Response
): Promise<void> => {
  const idEntrega = parseId(req.params.id);

  if (!idEntrega) {
    res.status(400).json({ ok: false, mensaje: 'Id de entrega invalido' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const entregaResult = await client.query<EntregaRow>(
      `
      UPDATE entregas
      SET fecha_inicio_ruta = NOW()
      WHERE id_entrega = $1
      RETURNING id_entrega, id_logistica, fecha_inicio_ruta, fecha_entrega,
                direccion_destino_real, nombre_receptor, observaciones
      `,
      [idEntrega]
    );

    if (entregaResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Entrega no encontrada' });
      return;
    }

    const entrega = entregaResult.rows[0];
    const idLogistica = entrega.id_logistica;

    const logisticaResult = await client.query<{ id_pedido: number; id_repartidor: number }>(
      'SELECT id_pedido, id_repartidor FROM logistica WHERE id_logistica = $1',
      [idLogistica]
    );

    if (logisticaResult.rows.length > 0) {
      const idPedido = logisticaResult.rows[0].id_pedido;
      const idRepartidor = logisticaResult.rows[0].id_repartidor;

      await client.query(
        'UPDATE pedidos SET estado = $1 WHERE id_pedido = $2',
        ['en_camino', idPedido]
      );

      await client.query(
        "UPDATE usuarios SET estado_disponibilidad = 'ocupado' WHERE id_usuario = $1",
        [idRepartidor]
      );
    }

    await client.query(
      'UPDATE logistica SET estado = $1 WHERE id_logistica = $2',
      ['en_camino', idLogistica]
    );

    await client.query('COMMIT');

    res.json({ ok: true, data: normalizeEntregaRow(entrega) });
  } catch (error) {
    console.error('Error al iniciar entrega', error);
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al iniciar entrega' });
  } finally {
    client.release();
  }
};

export const completarEntrega = async (
  req: Request,
  res: Response
): Promise<void> => {
  const idEntrega = parseId(req.params.id);
  const { nombre_receptor, observaciones, direccion_destino_real } = req.body as {
    nombre_receptor?: string;
    observaciones?: string | null;
    direccion_destino_real?: string | null;
  };

  if (!idEntrega) {
    res.status(400).json({ ok: false, mensaje: 'Id de entrega invalido' });
    return;
  }

  if (!nombre_receptor) {
    res.status(400).json({ ok: false, mensaje: 'Nombre receptor requerido' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const entregaResult = await client.query<EntregaRow>(
      `
      UPDATE entregas
      SET fecha_entrega = NOW(), nombre_receptor = $1, observaciones = $2,
          direccion_destino_real = $3
      WHERE id_entrega = $4
      RETURNING id_entrega, id_logistica, fecha_inicio_ruta, fecha_entrega,
                direccion_destino_real, nombre_receptor, observaciones
      `,
      [nombre_receptor, observaciones ?? null, direccion_destino_real ?? null, idEntrega]
    );

    if (entregaResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Entrega no encontrada' });
      return;
    }

    const logisticaIdResult = await client.query<{ id_logistica: number }>(
      'SELECT id_logistica FROM entregas WHERE id_entrega = $1',
      [idEntrega]
    );

    const idLogistica = logisticaIdResult.rows[0].id_logistica;

    const pedidoResult = await client.query<{ id_pedido: number }>(
      'SELECT id_pedido FROM logistica WHERE id_logistica = $1',
      [idLogistica]
    );

    const idPedido = pedidoResult.rows[0].id_pedido;

    await client.query('UPDATE pedidos SET estado = $1 WHERE id_pedido = $2', [
      'entregado',
      idPedido,
    ]);

    await client.query('UPDATE logistica SET estado = $1 WHERE id_logistica = $2', [
      'completado',
      idLogistica,
    ]);

    await client.query(
      "UPDATE usuarios SET estado_disponibilidad = 'disponible' WHERE id_usuario = (SELECT id_repartidor FROM logistica WHERE id_logistica = $1)",
      [idLogistica]
    );

    await client.query('COMMIT');

    res.json({ ok: true, data: normalizeEntregaRow(entregaResult.rows[0]) });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al completar entrega' });
  } finally {
    client.release();
  }
};

export const subirFotosEntrega = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idEntrega = parseId(req.params.id);
    const { url, orden } = req.body as { url?: string; orden?: number };

    if (!idEntrega) {
      res.status(400).json({ ok: false, mensaje: 'Id de entrega invalido' });
      return;
    }

    if (!url) {
      res.status(400).json({ ok: false, mensaje: 'URL requerida' });
      return;
    }

    const { rows } = await pool.query<EntregaFotoRow>(
      `
      INSERT INTO entrega_fotos (id_entrega, url, orden)
      VALUES ($1, $2, $3)
      RETURNING id_foto, id_entrega, url, orden, created_at
      `,
      [idEntrega, url, orden ?? null]
    );

    res.status(201).json({ ok: true, data: normalizeEntregaFotoRow(rows[0]) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al subir foto' });
  }
};

export const guardarCoordenadasEntrega = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idEntrega = parseId(req.params.id);
    const { id_pedido, latitud, longitud, lugar_legible, orden } = req.body as {
      id_pedido?: number;
      latitud?: number;
      longitud?: number;
      lugar_legible?: string | null;
      orden?: number;
    };

    if (!idEntrega) {
      res.status(400).json({ ok: false, mensaje: 'Id de entrega invalido' });
      return;
    }

    if (!id_pedido || latitud === undefined || longitud === undefined) {
      res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
      return;
    }

    const { rows } = await pool.query<EntregaCoordenadaRow>(
      `
      INSERT INTO entrega_coordenadas (
        id_entrega,
        id_pedido,
        latitud,
        longitud,
        lugar_legible,
        orden
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id_coordenada, id_entrega, id_pedido, latitud, longitud, lugar_legible, orden, created_at
      `,
      [idEntrega, id_pedido, latitud, longitud, lugar_legible ?? null, orden ?? null]
    );

    res.status(201).json({
      ok: true,
      data: normalizeEntregaCoordenadaRow(rows[0]),
    });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al guardar coordenadas' });
  }
};
