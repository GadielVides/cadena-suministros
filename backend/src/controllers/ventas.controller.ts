import { Request, Response } from 'express';
import pool from '../db/pool';
import { toNullableNumber } from '../utils/number.utils';
import {
  generarCodigoGeneracion,
  generarNumeroControl,
  generarSelloRecepcion,
} from '../utils/nomenclatura';

interface VentaRow {
  id_venta: number;
  id_cliente: number;
  id_usuario: number;
  id_sucursal: number;
  fecha: Date;
  total: number;
  estado: string;
  codigo_generacion?: string | null;
  numero_control?: string | null;
  sello_recepcion?: string | null;
  cliente_nombre?: string;
  cliente_apellido?: string;
}

interface DetalleVentaRow {
  id_detalle: number;
  id_venta: number;
  id_producto: number;
  cantidad: number;
  precio_unitario: number;
  costo_unitario: number;
  subtotal: number;
  producto_nombre?: string;
}

interface InventarioSaldoRow {
  id_inventario: number;
  cantidad: number | string;
}

const parseId = (value: string | string[] | undefined): number | null => {
  const rawValue = Array.isArray(value) ? value[0] : value;

  if (!rawValue) {
    return null;
  }

  const parsed = Number.parseInt(rawValue, 10);
  return Number.isNaN(parsed) ? null : parsed;
};

const calcularSubtotal = (cantidad: number, precioUnitario: number): number => {
  return Number((cantidad * precioUnitario).toFixed(2));
};

const formatearNombreCompleto = (nombre?: string | null, apellido?: string | null): string | null => {
  const partes = [nombre, apellido].filter((parte): parte is string => Boolean(parte && parte.trim()));
  return partes.length > 0 ? partes.join(' ') : null;
};

const normalizeVentaRow = (row: VentaRow): VentaRow => ({
  ...row,
  codigo_generacion: row.codigo_generacion ?? null,
  numero_control: row.numero_control ?? null,
  sello_recepcion: row.sello_recepcion ?? null,
});

export const listarVentas = async (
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
      'SELECT COUNT(*) AS total FROM ventas'
    );
    const total = Number.parseInt(totalResult.rows[0]?.total ?? '0', 10);

    const { rows } = await pool.query<VentaRow>(
      `
      SELECT v.id_venta, v.id_cliente, v.id_usuario, v.id_sucursal, v.fecha, v.total, v.estado,
             v.codigo_generacion, v.numero_control, v.sello_recepcion,
             c.nombre AS cliente_nombre, c.apellido AS cliente_apellido
      FROM ventas v
      INNER JOIN clientes c ON c.id_cliente = v.id_cliente
      ORDER BY v.id_venta DESC
      LIMIT $1 OFFSET $2
      `,
      [limite, offset]
    );

    res.json({ ok: true, data: rows.map(normalizeVentaRow), total, pagina: safePagina, limite: safeLimite });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar ventas' });
  }
};

export const obtenerVenta = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idVenta = parseId(req.params.id);

    if (!idVenta) {
      res.status(400).json({ ok: false, mensaje: 'Id de venta invalido' });
      return;
    }

    const ventaResult = await pool.query<VentaRow>(
      `
      SELECT v.id_venta, v.id_cliente, v.id_usuario, v.id_sucursal, v.fecha, v.total, v.estado,
             v.codigo_generacion, v.numero_control, v.sello_recepcion,
             c.nombre AS cliente_nombre, c.apellido AS cliente_apellido
      FROM ventas v
      INNER JOIN clientes c ON c.id_cliente = v.id_cliente
      WHERE v.id_venta = $1
      `,
      [idVenta]
    );

    if (ventaResult.rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Venta no encontrada' });
      return;
    }

    const detalleResult = await pool.query<DetalleVentaRow>(
      `
      SELECT dv.id_detalle, dv.id_venta, dv.id_producto, dv.cantidad, dv.precio_unitario, dv.costo_unitario, dv.subtotal,
             p.nombre AS producto_nombre
      FROM detalle_ventas dv
      INNER JOIN productos p ON p.id_producto = dv.id_producto
      WHERE dv.id_venta = $1
      ORDER BY id_detalle
      `,
      [idVenta]
    );

    res.json({ ok: true, data: { ...normalizeVentaRow(ventaResult.rows[0]), detalle: detalleResult.rows } });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener venta' });
  }
};

export const crearVenta = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const {
    id_cliente,
    id_sucursal,
    id_bodega,
    fecha,
    direccion_entrega,
    latitud,
    longitud,
    lugar_legible,
    detalle,
  } =
    req.body as {
      id_cliente?: number;
      id_sucursal?: number;
      id_bodega?: number;
      fecha?: string;
      direccion_entrega?: string;
      latitud?: number | null;
      longitud?: number | null;
      lugar_legible?: string | null;
      detalle?: Array<{
        id_producto: number;
        cantidad: number;
        precio_unitario: number;
        costo_unitario: number;
      }>;
    };

  if (!id_cliente || !id_sucursal || !id_bodega || !direccion_entrega || !detalle || detalle.length === 0) {
    res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const total = detalle.reduce((acc, item) => {
      return acc + calcularSubtotal(item.cantidad, item.precio_unitario);
    }, 0);

    const ventaResult = await client.query<VentaRow>(
      `
      INSERT INTO ventas (id_cliente, id_usuario, id_sucursal, fecha, total, estado)
      VALUES ($1, $2, $3, COALESCE($4, NOW()), $5, 'pendiente')
      RETURNING id_venta, id_cliente, id_usuario, id_sucursal, fecha, total, estado
      `,
      [id_cliente, req.usuario.id_usuario, id_sucursal, fecha ?? null, total]
    );

    const venta = ventaResult.rows[0];
    const codigoGeneracion = generarCodigoGeneracion();
    const numeroControl = generarNumeroControl(venta.id_venta, id_sucursal);

    const contextoResult = await client.query<{
      cliente_nombre: string;
      cliente_apellido: string;
      sucursal_nombre: string;
    }>(
      `
      SELECT c.nombre AS cliente_nombre, c.apellido AS cliente_apellido, s.nombre AS sucursal_nombre
      FROM clientes c
      INNER JOIN sucursales s ON s.id_sucursal = $2
      WHERE c.id_cliente = $1
      `,
      [id_cliente, id_sucursal]
    );

    if (contextoResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'Cliente o sucursal no encontrado' });
      return;
    }

    const terceroNombre = formatearNombreCompleto(
      contextoResult.rows[0].cliente_nombre,
      contextoResult.rows[0].cliente_apellido
    );
    const sucursalNombre = contextoResult.rows[0].sucursal_nombre ?? null;

    await client.query(
      `
      UPDATE ventas
      SET codigo_generacion = $1, numero_control = $2
      WHERE id_venta = $3
      `,
      [codigoGeneracion, numeroControl, venta.id_venta]
    );

    const detalleRows: DetalleVentaRow[] = [];

    for (const item of detalle) {
      const inventarioResult = await client.query<InventarioSaldoRow>(
        `
        SELECT id_inventario, cantidad
        FROM inventario
        WHERE id_producto = $1 AND id_bodega = $2
        FOR UPDATE
        `,
        [item.id_producto, id_bodega]
      );

      if (inventarioResult.rows.length === 0) {
        await client.query('ROLLBACK');
        res.status(400).json({ ok: false, mensaje: 'Inventario no encontrado' });
        return;
      }

      const saldoAnterior = toNullableNumber(inventarioResult.rows[0].cantidad);
      const cantidadSalida = toNullableNumber(item.cantidad);

      if (saldoAnterior === null || cantidadSalida === null) {
        await client.query('ROLLBACK');
        res.status(500).json({ ok: false, mensaje: 'Error al normalizar cantidades de venta' });
        return;
      }

      if (saldoAnterior < cantidadSalida) {
        await client.query('ROLLBACK');
        res.status(400).json({ ok: false, mensaje: 'Stock insuficiente' });
        return;
      }

      const saldoActual = saldoAnterior - cantidadSalida;

      const subtotal = calcularSubtotal(cantidadSalida, item.precio_unitario);

      const detalleResult = await client.query<DetalleVentaRow>(
        `
        INSERT INTO detalle_ventas (
          id_venta,
          id_producto,
          cantidad,
          precio_unitario,
          costo_unitario,
          subtotal
        )
        VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id_detalle, id_venta, id_producto, cantidad, precio_unitario, costo_unitario, subtotal
      `,
        [venta.id_venta, item.id_producto, item.cantidad, item.precio_unitario, item.costo_unitario, subtotal]
      );

      detalleRows.push(detalleResult.rows[0]);

      await client.query(
        'UPDATE inventario SET cantidad = $1 WHERE id_inventario = $2',
        [saldoActual, inventarioResult.rows[0].id_inventario]
      );

      await client.query(
        `
        INSERT INTO kardex (
          id_inventario,
          tipo_movimiento,
          cantidad,
          saldo_anterior,
          saldo_actual,
          motivo,
          id_usuario,
          referencia_tipo,
          referencia_id,
          tercero_tipo,
          tercero_nombre,
          sucursal_nombre
        )
        VALUES ($1, 'salida', $2, $3, $4, 'venta', $5, 'venta', $6, 'Cliente', $7, $8)
        `,
        [
          inventarioResult.rows[0].id_inventario,
          cantidadSalida,
          saldoAnterior,
          saldoActual,
          req.usuario.id_usuario,
          venta.id_venta,
          terceroNombre,
          sucursalNombre,
        ]
      );
    }

    await client.query(
      `
      INSERT INTO pedidos (
        id_venta,
        id_cliente,
        direccion_entrega,
        latitud,
        longitud,
        lugar_legible,
        estado
      )
      VALUES ($1, $2, $3, $4, $5, $6, 'pendiente')
      `,
      [
        venta.id_venta,
        id_cliente,
        direccion_entrega,
        toNullableNumber(latitud),
        toNullableNumber(longitud),
        lugar_legible ?? null,
      ]
    );

    await client.query('COMMIT');

    res.status(201).json({
      ok: true,
      data: {
        ...venta,
        codigo_generacion: codigoGeneracion,
        numero_control: numeroControl,
        sello_recepcion: null,
        detalle: detalleRows,
      },
    });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al crear venta' });
  } finally {
    client.release();
  }
};

export const completarVenta = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idVenta = parseId(req.params.id);

    if (!idVenta) {
      res.status(400).json({ ok: false, mensaje: 'Id de venta invalido' });
      return;
    }

    const { rows } = await pool.query<VentaRow>(
      `
      UPDATE ventas
      SET estado = 'completada'
      WHERE id_venta = $1
      RETURNING id_venta, id_cliente, id_usuario, id_sucursal, fecha, total, estado,
                codigo_generacion, numero_control, sello_recepcion
      `,
      [idVenta]
    );

    if (rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Venta no encontrada' });
      return;
    }

    const venta = rows[0];
    const selloRecepcion = venta.codigo_generacion
      ? generarSelloRecepcion(venta.codigo_generacion, new Date())
      : null;

    if (selloRecepcion) {
      await pool.query(
        `
        UPDATE ventas
        SET sello_recepcion = $1
        WHERE id_venta = $2
        `,
        [selloRecepcion, idVenta]
      );
    }

    res.json({
      ok: true,
      data: {
        ...normalizeVentaRow({
          ...venta,
          sello_recepcion: selloRecepcion ?? venta.sello_recepcion ?? null,
        }),
      },
    });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al completar venta' });
  }
};

export const cancelarVenta = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const idVenta = parseId(req.params.id);
  const { id_bodega } = req.body as { id_bodega?: number };

  if (!idVenta) {
    res.status(400).json({ ok: false, mensaje: 'Id de venta invalido' });
    return;
  }

  if (!id_bodega) {
    res.status(400).json({ ok: false, mensaje: 'Id de bodega requerido' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const ventaResult = await client.query<{
      id_venta: number;
      id_cliente: number;
      id_sucursal: number;
      estado: string;
    }>(
      'SELECT id_venta, id_cliente, id_sucursal, estado FROM ventas WHERE id_venta = $1 FOR UPDATE',
      [idVenta]
    );

    if (ventaResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Venta no encontrada' });
      return;
    }

    if (ventaResult.rows[0].estado === 'cancelada') {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'Venta ya cancelada' });
      return;
    }

    const contextoResult = await client.query<{
      cliente_nombre: string;
      cliente_apellido: string;
      sucursal_nombre: string;
    }>(
      `
      SELECT c.nombre AS cliente_nombre, c.apellido AS cliente_apellido, s.nombre AS sucursal_nombre
      FROM clientes c
      INNER JOIN ventas v ON v.id_cliente = c.id_cliente
      INNER JOIN sucursales s ON s.id_sucursal = v.id_sucursal
      WHERE v.id_venta = $1
      `,
      [idVenta]
    );

    if (contextoResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'Contexto de venta no encontrado' });
      return;
    }

    const terceroNombre = formatearNombreCompleto(
      contextoResult.rows[0].cliente_nombre,
      contextoResult.rows[0].cliente_apellido
    );
    const sucursalNombre = contextoResult.rows[0].sucursal_nombre ?? null;

    await client.query(
      'UPDATE ventas SET estado = $1 WHERE id_venta = $2',
      ['cancelada', idVenta]
    );

    const detalleResult = await client.query<DetalleVentaRow>(
      `
      SELECT id_detalle, id_venta, id_producto, cantidad, precio_unitario, costo_unitario, subtotal
      FROM detalle_ventas
      WHERE id_venta = $1
      ORDER BY id_detalle
      `,
      [idVenta]
    );

    for (const item of detalleResult.rows) {
      const inventarioResult = await client.query<InventarioSaldoRow>(
        `
        SELECT id_inventario, cantidad
        FROM inventario
        WHERE id_producto = $1 AND id_bodega = $2
        FOR UPDATE
        `,
        [item.id_producto, id_bodega]
      );

      if (inventarioResult.rows.length === 0) {
        await client.query('ROLLBACK');
        res.status(400).json({ ok: false, mensaje: 'Inventario no encontrado' });
        return;
      }

      const saldoAnterior = toNullableNumber(inventarioResult.rows[0].cantidad);
      const cantidadEntrada = toNullableNumber(item.cantidad);

      if (saldoAnterior === null || cantidadEntrada === null) {
        await client.query('ROLLBACK');
        res.status(500).json({ ok: false, mensaje: 'Error al normalizar cantidades de venta' });
        return;
      }

      const saldoActual = saldoAnterior + cantidadEntrada;

      await client.query(
        'UPDATE inventario SET cantidad = $1 WHERE id_inventario = $2',
        [saldoActual, inventarioResult.rows[0].id_inventario]
      );

      await client.query(
        `
        INSERT INTO kardex (
          id_inventario,
          tipo_movimiento,
          cantidad,
          saldo_anterior,
          saldo_actual,
          motivo,
          id_usuario,
          referencia_tipo,
          referencia_id,
          tercero_tipo,
          tercero_nombre,
          sucursal_nombre
        )
        VALUES ($1, 'entrada', $2, $3, $4, 'ajuste', $5, 'venta', $6, 'Cliente', $7, $8)
        `,
        [
          inventarioResult.rows[0].id_inventario,
          cantidadEntrada,
          saldoAnterior,
          saldoActual,
          req.usuario.id_usuario,
          idVenta,
          terceroNombre,
          sucursalNombre,
        ]
      );
    }

    await client.query('COMMIT');

    res.json({ ok: true, data: { id_venta: idVenta, estado: 'cancelada' } });
  } catch {
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al cancelar venta' });
  } finally {
    client.release();
  }
};
