import { Request, Response } from 'express';
import type { PoolClient } from 'pg';
import pool from '../db/pool';
import { toNullableNumber } from '../utils/number.utils';

interface CompraRow {
  id_compra: number;
  id_proveedor: number;
  id_usuario: number;
  id_bodega: number | null;
  fecha: Date;
  total: number;
  estado: 'solicitado' | 'pendiente' | 'en_transito' | 'recibida' | 'anulada' | 'cancelada';
  tipo_compra: 'local' | 'importacion_aerea' | 'importacion_maritima';
  tipo_documento?: 'fcf' | 'ccf' | null;
  condicion_pago?: 'contado' | 'credito';
  terminos_credito?: 'credito_30_dias' | 'credito_60_dias' | 'credito_90_dias' | null;
  codigo_generacion: string | null;
  numero_control: string | null;
  sello_recepcion: string | null;
  numero_importacion: string | null;
  numero_factura: string | null;
  proveedor_nombre?: string;
}

interface DetalleCompraRow {
  id_detalle: number;
  id_compra: number;
  id_producto: number;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  producto_nombre?: string;
}

interface GastoImportacionCatalogoRow {
  id_gasto_importacion_catalogo: number;
  codigo: string;
  nombre: string;
  activo: boolean;
}

interface GastoImportacionRow {
  id_compra_gasto_importacion: number;
  id_compra: number;
  id_gasto_importacion_catalogo: number;
  monto: number | string;
  observacion?: string | null;
  codigo?: string;
  nombre?: string;
}

interface InventarioSaldoRow {
  id_inventario: number;
  cantidad: number | string;
}

interface InventarioNuevoRow {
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

const redondearDinero = (value: number): number => Number(value.toFixed(2));

const columnasExisten = async (tabla: string, columnas: string[]): Promise<boolean> => {
  const { rows } = await pool.query<{ count: string }>(
    `
    SELECT COUNT(*)::text AS count
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = $1
      AND column_name = ANY($2::text[])
    `,
    [tabla, columnas]
  );

  return Number(rows[0]?.count ?? '0') === columnas.length;
};

const normalizarGastoImportacion = (row: GastoImportacionRow): GastoImportacionRow => ({
  ...row,
  id_compra_gasto_importacion: toNullableNumber(row.id_compra_gasto_importacion) ?? row.id_compra_gasto_importacion,
  id_compra: toNullableNumber(row.id_compra) ?? row.id_compra,
  id_gasto_importacion_catalogo: toNullableNumber(row.id_gasto_importacion_catalogo) ?? row.id_gasto_importacion_catalogo,
  monto: toNullableNumber(row.monto) ?? 0,
  observacion: row.observacion ?? null,
  codigo: row.codigo ?? undefined,
  nombre: row.nombre ?? undefined,
});

const normalizarCodigoGastoImportacion = (value: string): string => {
  const codigo = value
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '_')
    .replace(/[^A-Z0-9_]/g, '');

  return codigo || 'GASTO';
};

const parseGastosImportacion = (value: unknown): Array<{ id_gasto_importacion_catalogo: number; monto: number; observacion: string | null }> => {
  if (!Array.isArray(value)) return [];

  return value
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const payload = item as { id_gasto_importacion_catalogo?: number; monto?: number; observacion?: string | null };
      const idGasto = toNullableNumber(payload.id_gasto_importacion_catalogo);
      const monto = toNullableNumber(payload.monto);
      if (idGasto === null || monto === null) return null;
      return {
        id_gasto_importacion_catalogo: idGasto,
        monto,
        observacion: payload.observacion?.trim() ? payload.observacion.trim() : null,
      };
    })
    .filter((item): item is { id_gasto_importacion_catalogo: number; monto: number; observacion: string | null } => item !== null);
};

const camposFaltantesCompraLocalRecibida = (
  codigoGeneracion?: string | null,
  numeroControl?: string | null,
  selloRecepcion?: string | null,
  numeroFactura?: string | null
): string[] => {
  const faltantes: string[] = [];
  if (!codigoGeneracion?.trim()) faltantes.push('codigo de generacion');
  if (!numeroControl?.trim()) faltantes.push('numero de documento');
  if (!selloRecepcion?.trim()) faltantes.push('sello de recepcion');
  if (!numeroFactura?.trim()) faltantes.push('numero de factura');
  return faltantes;
};

const camposFaltantesCompraImportacionRecibida = (
  numeroImportacion?: string | null,
  numeroFactura?: string | null
): string[] => {
  const faltantes: string[] = [];
  if (!numeroImportacion?.trim()) faltantes.push('numero de compra');
  if (!numeroFactura?.trim()) faltantes.push('numero de factura');
  return faltantes;
};

const distribuirGastosImportacion = (detalle: DetalleCompraRow[], totalGastos: number): number[] => {
  if (detalle.length === 0 || totalGastos <= 0) {
    return detalle.map(() => 0);
  }

  const basesPorSubTotal = detalle.map((item) => Math.max(toNullableNumber(item.subtotal) ?? 0, 0));
  const totalBaseSubTotal = basesPorSubTotal.reduce((acc, value) => acc + value, 0);
  const bases = totalBaseSubTotal > 0
    ? basesPorSubTotal
    : detalle.map((item) => Math.max(toNullableNumber(item.cantidad) ?? 0, 0));
  const totalBase = bases.reduce((acc, value) => acc + value, 0);

  if (totalBase <= 0) {
    return detalle.map(() => 0);
  }

  const asignados: number[] = [];
  let acumulado = 0;

  for (let index = 0; index < detalle.length; index += 1) {
    if (index === detalle.length - 1) {
      asignados.push(redondearDinero(totalGastos - acumulado));
      continue;
    }

    const proporcional = redondearDinero(totalGastos * (bases[index] / totalBase));
    asignados.push(proporcional);
    acumulado += proporcional;
  }

  return asignados;
};

const obtenerOCrearInventario = async (
  client: PoolClient,
  idProducto: number,
  idBodega: number
): Promise<InventarioNuevoRow> => {
  const inventarioResult = await client.query<InventarioNuevoRow>(
    `
    SELECT id_inventario, cantidad
    FROM inventario
    WHERE id_producto = $1 AND id_bodega = $2
    FOR UPDATE
    `,
    [idProducto, idBodega]
  );

  if (inventarioResult.rows.length > 0) {
    return inventarioResult.rows[0];
  }

  try {
    const insertResult = await client.query<InventarioNuevoRow>(
      `
      INSERT INTO inventario (
        id_bodega,
        id_producto,
        cantidad,
        stock_minimo,
        stock_maximo
      )
      VALUES ($1, $2, 0, 0, 0)
      RETURNING id_inventario, cantidad
      `,
      [idBodega, idProducto]
    );

    return insertResult.rows[0];
  } catch (error) {
    const pgError = error as { code?: string };

    if (pgError.code === '23505') {
      const retryResult = await client.query<InventarioNuevoRow>(
        `
        SELECT id_inventario, cantidad
        FROM inventario
        WHERE id_producto = $1 AND id_bodega = $2
        FOR UPDATE
        `,
        [idProducto, idBodega]
      );

      if (retryResult.rows.length > 0) {
        return retryResult.rows[0];
      }
    }

    throw error;
  }
};

const revertirRecepcionCompra = async (
  client: PoolClient,
  idCompra: number,
  idBodegaOrigen: number,
  idUsuario: number,
  detalleOriginal: DetalleCompraRow[],
  totalGastosImportacion: number,
  terceroNombre: string | null
): Promise<void> => {
  const gastosDistribuidos = distribuirGastosImportacion(detalleOriginal, totalGastosImportacion);

  for (const [index, item] of detalleOriginal.entries()) {
    const inventario = await obtenerOCrearInventario(client, item.id_producto, idBodegaOrigen);
    const saldoAnterior = toNullableNumber(inventario.cantidad);
    const cantidad = toNullableNumber(item.cantidad);

    if (saldoAnterior === null || cantidad === null) {
      throw new Error('Error al normalizar cantidades de compra');
    }

    const saldoActual = saldoAnterior - cantidad;
    if (saldoActual < 0) {
      throw new Error('No se puede editar una compra ya consumida por inventario');
    }

    const subtotalBase = toNullableNumber(item.subtotal) ?? calcularSubtotal(cantidad, toNullableNumber(item.precio_unitario) ?? 0);
    const gastoAsignado = gastosDistribuidos[index] ?? 0;
    const costoTotal = redondearDinero(subtotalBase + gastoAsignado);
    const costoUnitario = cantidad > 0 ? redondearDinero(costoTotal / cantidad) : redondearDinero(toNullableNumber(item.precio_unitario) ?? 0);

    await client.query(
      'UPDATE inventario SET cantidad = $1 WHERE id_inventario = $2',
      [saldoActual, inventario.id_inventario]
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
        sucursal_nombre,
        costo_unitario,
        costo_total
      )
      VALUES ($1, 'ajuste', $2, $3, $4, 'reversion_compra', $5, 'compra', $6, 'Proveedor', $7, NULL, $8, $9)
      `,
      [
        inventario.id_inventario,
        -cantidad,
        saldoAnterior,
        saldoActual,
        idUsuario,
        idCompra,
        terceroNombre,
        -costoUnitario,
        -costoTotal,
      ]
    );
  }
};

const normalizarEstadoCompra = (value?: string | null): CompraRow['estado'] => {
  if (value === 'solicitado' || value === 'pendiente' || value === 'en_transito' || value === 'recibida') {
    return value;
  }
  if (value === 'cancelada' || value === 'anulada') {
    return 'anulada';
  }
  return 'solicitado';
};

const normalizarCondicionPago = (value?: string | null): CompraRow['condicion_pago'] => {
  if (value === 'credito') return 'credito';
  return 'contado';
};

const normalizarTerminosCredito = (value?: string | null): CompraRow['terminos_credito'] => {
  if (value === 'credito_30_dias' || value === 'credito_60_dias' || value === 'credito_90_dias') {
    return value;
  }
  return null;
};

const normalizarTipoDocumentoCompra = (value?: string | null): 'fcf' | 'ccf' => {
  if (value === 'ccf') return 'ccf';
  return 'fcf';
};

const inferirTipoImportacion = (
  numeroImportacion: string
): 'importacion_aerea' | 'importacion_maritima' | null => {
  const codigo = numeroImportacion.trim().toUpperCase();

  if (codigo.startsWith('RTA')) {
    return 'importacion_aerea';
  }

  if (codigo.startsWith('RET')) {
    return 'importacion_maritima';
  }

  return null;
};

const generarNumeroImportacionCompra = (
  tipo: 'importacion_aerea' | 'importacion_maritima',
  correlativo: number
): string => {
  const prefijo = tipo === 'importacion_aerea' ? 'RTA' : 'RET';
  const numero = String(correlativo).padStart(4, '0');
  return `${prefijo}${numero}`;
};

const generarNumeroDocumentoCompra = (
  idCompra: number,
  estado: CompraRow['estado']
): string => {
  const prefijo = estado === 'solicitado' ? 'COT' : 'PED';
  return `${prefijo}-${String(idCompra).padStart(5, '0')}`;
};

const obtenerSiguienteCorrelativoImportacion = async (
  client: PoolClient
): Promise<number> => {
  const { rows } = await client.query<{ numero_importacion: string | null }>(
    `
    SELECT numero_importacion
    FROM compras
    WHERE tipo_compra IN ('importacion_aerea', 'importacion_maritima')
      AND numero_importacion IS NOT NULL
    `
  );

  let maxCorrelativo = 0;

  for (const row of rows) {
    const match = row.numero_importacion?.toUpperCase().match(/^(?:RTA|RET)-?(\d+)/);
    if (!match) continue;

    const numero = Number.parseInt(match[1], 10);
    if (!Number.isNaN(numero)) {
      maxCorrelativo = Math.max(maxCorrelativo, numero);
    }
  }

  return maxCorrelativo + 1;
};

const normalizeCompraRow = (row: CompraRow): CompraRow => ({
  ...row,
  estado: normalizarEstadoCompra(row.estado),
  tipo_documento: normalizarTipoDocumentoCompra(row.tipo_documento ?? null),
  condicion_pago: normalizarCondicionPago(row.condicion_pago ?? null),
  terminos_credito: normalizarTerminosCredito(row.terminos_credito ?? null),
  codigo_generacion: row.codigo_generacion ?? null,
  numero_control: row.numero_control ?? null,
  sello_recepcion: row.sello_recepcion ?? null,
  numero_importacion: row.numero_importacion ?? null,
  numero_factura: row.numero_factura ?? null,
});

const seleccionarCamposCompra = (conExtras: boolean): string => {
  if (conExtras) {
    return `
      c.id_compra, c.id_proveedor, c.id_usuario, c.id_bodega, c.fecha, c.total, c.estado,
      c.tipo_compra, c.tipo_documento, c.condicion_pago, c.terminos_credito, c.codigo_generacion, c.numero_control, c.sello_recepcion,
      c.numero_importacion, c.numero_factura
    `;
  }

  return `
      c.id_compra, c.id_proveedor, c.id_usuario, c.id_bodega, c.fecha, c.total, c.estado,
      c.tipo_compra,
      NULL::text AS tipo_documento,
      NULL::text AS condicion_pago,
      NULL::text AS terminos_credito,
      c.codigo_generacion, c.numero_control, c.sello_recepcion,
      c.numero_importacion, c.numero_factura
    `;
};

const aplicarRecepcionCompra = async (
  client: PoolClient,
  idCompra: number,
  idBodegaDestino: number,
  idUsuario: number
): Promise<void> => {
  const compraResult = await client.query<{ proveedor_nombre: string }>(
    `
    SELECT p.nombre AS proveedor_nombre
    FROM compras c
    INNER JOIN proveedores p ON p.id_proveedor = c.id_proveedor
    WHERE c.id_compra = $1
    FOR UPDATE
    `,
    [idCompra]
  );

  if (compraResult.rows.length === 0) {
    throw new Error('Compra no encontrada para recepcion');
  }

  const detalleResult = await client.query<DetalleCompraRow>(
    `
    SELECT dc.id_detalle, dc.id_compra, dc.id_producto, dc.cantidad, dc.precio_unitario, dc.subtotal,
           p.nombre AS producto_nombre
    FROM detalle_compras dc
    INNER JOIN productos p ON p.id_producto = dc.id_producto
    WHERE dc.id_compra = $1
    ORDER BY id_detalle
    `,
    [idCompra]
  );

  const sucursalResult = await client.query<{ sucursal_nombre: string }>(
    `
    SELECT s.nombre AS sucursal_nombre
    FROM bodegas b
    INNER JOIN sucursales s ON s.id_sucursal = b.id_sucursal
    WHERE b.id_bodega = $1
    `,
    [idBodegaDestino]
  );

  const sucursalNombre = sucursalResult.rows[0]?.sucursal_nombre ?? null;
  const terceroNombre = compraResult.rows[0].proveedor_nombre ?? null;
  const gastosResult = await client.query<GastoImportacionRow>(
    `
    SELECT
      cg.id_compra_gasto_importacion,
      cg.id_compra,
      cg.id_gasto_importacion_catalogo,
      cg.monto,
      cg.observacion,
      gc.codigo,
      gc.nombre
    FROM compras_gastos_importacion cg
    INNER JOIN gastos_importacion_catalogo gc ON gc.id_gasto_importacion_catalogo = cg.id_gasto_importacion_catalogo
    WHERE cg.id_compra = $1
    ORDER BY cg.id_compra_gasto_importacion
    `,
    [idCompra]
  );

  const totalGastosImportacion = gastosResult.rows.reduce(
    (acc, row) => acc + (toNullableNumber(row.monto) ?? 0),
    0
  );
  const gastosDistribuidos = distribuirGastosImportacion(detalleResult.rows, totalGastosImportacion);

  for (const [index, item] of detalleResult.rows.entries()) {
    const inventario = await obtenerOCrearInventario(client, item.id_producto, idBodegaDestino);
    const saldoAnterior = toNullableNumber(inventario.cantidad);
    const cantidad = toNullableNumber(item.cantidad);

    if (saldoAnterior === null || cantidad === null) {
      throw new Error('Error al normalizar cantidades de compra');
    }

    const saldoActual = saldoAnterior + cantidad;
    const subtotalBase = toNullableNumber(item.subtotal) ?? calcularSubtotal(cantidad, toNullableNumber(item.precio_unitario) ?? 0);
    const gastoAsignado = gastosDistribuidos[index] ?? 0;
    const costoTotal = redondearDinero(subtotalBase + gastoAsignado);
    const costoUnitario = cantidad > 0 ? redondearDinero(costoTotal / cantidad) : redondearDinero(toNullableNumber(item.precio_unitario) ?? 0);

    await client.query(
      'UPDATE inventario SET cantidad = $1 WHERE id_inventario = $2',
      [saldoActual, inventario.id_inventario]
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
        sucursal_nombre,
        costo_unitario,
        costo_total
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
      `,
      [
        inventario.id_inventario,
        'entrada',
        cantidad,
        saldoAnterior,
        saldoActual,
        'compra',
        idUsuario,
        'compra',
        idCompra,
        'Proveedor',
        terceroNombre,
        sucursalNombre,
        costoUnitario,
        costoTotal,
      ]
    );

    const productoResult = await client.query<{ precio_costo: number; precio_venta: number }>(
      `
      SELECT precio_costo, precio_venta
      FROM productos
      WHERE id_producto = $1
      FOR UPDATE
      `,
      [item.id_producto]
    );

    if (productoResult.rows.length === 0) {
      throw new Error('Producto no encontrado');
    }

    const precioCostoActual = toNullableNumber(productoResult.rows[0].precio_costo);
    const precioVentaActual = toNullableNumber(productoResult.rows[0].precio_venta);
    const factorVenta = precioCostoActual !== null && precioCostoActual > 0 && precioVentaActual !== null
      ? precioVentaActual / precioCostoActual
      : null;
    const nuevoPrecioCosto = costoUnitario;
    const nuevoPrecioVenta = factorVenta !== null
      ? redondearDinero(nuevoPrecioCosto * factorVenta)
      : nuevoPrecioCosto;

    await client.query(
      `
      UPDATE productos
      SET precio_costo = $1,
          precio_venta = $2
      WHERE id_producto = $3
      `,
      [nuevoPrecioCosto, nuevoPrecioVenta, item.id_producto]
    );
  }

  await client.query('UPDATE compras SET estado = $1 WHERE id_compra = $2', ['recibida', idCompra]);
};

export const listarCompras = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const tieneExtras = await columnasExisten('compras', ['condicion_pago', 'terminos_credito']);
    const { rows } = await pool.query<CompraRow>(
      `
      SELECT ${seleccionarCamposCompra(tieneExtras)},
             p.nombre AS proveedor_nombre
      FROM compras c
      INNER JOIN proveedores p ON p.id_proveedor = c.id_proveedor
      ORDER BY c.id_compra DESC
      `
    );

    res.json({ ok: true, data: rows.map(normalizeCompraRow) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar compras' });
  }
};

export const obtenerCompra = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCompra = parseId(req.params.id);

    if (!idCompra) {
      res.status(400).json({ ok: false, mensaje: 'Id de compra invalido' });
      return;
    }

    const tieneExtras = await columnasExisten('compras', ['condicion_pago', 'terminos_credito']);
    const compraResult = await pool.query<CompraRow>(
      `
      SELECT ${seleccionarCamposCompra(tieneExtras)},
             p.nombre AS proveedor_nombre
      FROM compras c
      INNER JOIN proveedores p ON p.id_proveedor = c.id_proveedor
      WHERE c.id_compra = $1
      `,
      [idCompra]
    );

    if (compraResult.rows.length === 0) {
      res.status(404).json({ ok: false, mensaje: 'Compra no encontrada' });
      return;
    }

    const detalleResult = await pool.query<DetalleCompraRow>(
      `
      SELECT dc.id_detalle, dc.id_compra, dc.id_producto, dc.cantidad, dc.precio_unitario, dc.subtotal,
             p.nombre AS producto_nombre
      FROM detalle_compras dc
      INNER JOIN productos p ON p.id_producto = dc.id_producto
      WHERE dc.id_compra = $1
      ORDER BY id_detalle
      `,
      [idCompra]
    );

    const gastosResult = await pool.query<GastoImportacionRow>(
      `
      SELECT
        cg.id_compra_gasto_importacion,
        cg.id_compra,
        cg.id_gasto_importacion_catalogo,
        cg.monto,
        cg.observacion,
        gc.codigo,
        gc.nombre
      FROM compras_gastos_importacion cg
      INNER JOIN gastos_importacion_catalogo gc ON gc.id_gasto_importacion_catalogo = cg.id_gasto_importacion_catalogo
      WHERE cg.id_compra = $1
      ORDER BY cg.id_compra_gasto_importacion
      `,
      [idCompra]
    );

    res.json({
      ok: true,
      data: {
        ...normalizeCompraRow(compraResult.rows[0]),
        detalle: detalleResult.rows,
        gastos_importacion: gastosResult.rows.map(normalizarGastoImportacion),
      },
    });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener compra' });
  }
};

export const listarCatalogoGastosImportacion = async (
  _req: Request,
  res: Response
): Promise<void> => {
  try {
    const { rows } = await pool.query<GastoImportacionCatalogoRow>(
      `
      SELECT id_gasto_importacion_catalogo, codigo, nombre, activo
      FROM gastos_importacion_catalogo
      WHERE activo = true
      ORDER BY nombre
      `
    );

    res.json({ ok: true, data: rows });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al listar gastos de importacion' });
  }
};

export const crearCatalogoGastoImportacion = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const { codigo, nombre } = req.body as { codigo?: string; nombre?: string };
  const nombreNormalizado = nombre?.trim();

  if (!nombreNormalizado) {
    res.status(400).json({ ok: false, mensaje: 'Ingresa el nombre del gasto' });
    return;
  }

  const codigoNormalizado = normalizarCodigoGastoImportacion(codigo?.trim() || nombreNormalizado);

  try {
    const { rows } = await pool.query<GastoImportacionCatalogoRow>(
      `
      INSERT INTO gastos_importacion_catalogo (codigo, nombre, activo)
      VALUES ($1, $2, true)
      RETURNING id_gasto_importacion_catalogo, codigo, nombre, activo
      `,
      [codigoNormalizado, nombreNormalizado]
    );

    res.status(201).json({ ok: true, data: rows[0] });
  } catch (error) {
    const code = (error as { code?: string } | undefined)?.code;
    if (code === '23505') {
      res.status(400).json({ ok: false, mensaje: 'Ya existe un gasto con ese codigo' });
      return;
    }

    console.error('Error al crear catalogo de gasto de importacion', error);
    res.status(500).json({ ok: false, mensaje: 'Error al crear gasto de importacion' });
  }
};

export const crearCompra = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const { id_proveedor, fecha, detalle, id_bodega, tipo_compra, tipo_documento, numero_importacion, codigo_generacion, numero_control, sello_recepcion, numero_factura, estado, condicion_pago, terminos_credito, gastos_importacion } = req.body as {
    id_proveedor?: number;
    fecha?: string;
    id_bodega?: number | null;
    tipo_compra?: 'local' | 'importacion_aerea' | 'importacion_maritima' | 'importacion';
    tipo_documento?: 'fcf' | 'ccf';
    numero_importacion?: string | null;
    estado?: CompraRow['estado'];
    condicion_pago?: CompraRow['condicion_pago'];
    terminos_credito?: CompraRow['terminos_credito'];
    codigo_generacion?: string | null;
    numero_control?: string | null;
    sello_recepcion?: string | null;
    numero_factura?: string | null;
    gastos_importacion?: Array<{
      id_gasto_importacion_catalogo: number;
      monto: number;
      observacion?: string | null;
    }>;
    detalle?: Array<{
      id_producto: number;
      cantidad: number;
      precio_unitario: number;
    }>;
  };

  if (!id_proveedor || !detalle || detalle.length === 0) {
    res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
    return;
  }

  const tipoCompraSolicitado = tipo_compra ?? 'local';
  const numeroImportacionIngresado = numero_importacion?.trim() ?? '';
  const tipoDocumentoCompra = normalizarTipoDocumentoCompra(tipo_documento ?? null);
  const tipoCompraImportacion: CompraRow['tipo_compra'] | null = tipoCompraSolicitado === 'local'
    ? null
    : (tipoCompraSolicitado === 'importacion_maritima' ? 'importacion_maritima' : 'importacion_aerea');
  const estadoCompra = normalizarEstadoCompra(estado ?? 'solicitado');
  const condicionPago = normalizarCondicionPago(condicion_pago ?? null);
  const terminosCredito = condicionPago === 'credito' ? normalizarTerminosCredito(terminos_credito ?? null) : null;

  if (condicionPago === 'credito' && !terminosCredito) {
    res.status(400).json({ ok: false, mensaje: 'Selecciona los terminos del credito' });
    return;
  }

  if (estadoCompra === 'recibida') {
    const requiereDteCompleto = tipoCompraSolicitado === 'local';
    const faltantes = requiereDteCompleto
      ? camposFaltantesCompraLocalRecibida(codigo_generacion, numero_control, sello_recepcion, numero_factura)
      : camposFaltantesCompraImportacionRecibida(numeroImportacionIngresado, numero_factura);

    if (faltantes.length > 0) {
      res.status(400).json({
        ok: false,
        mensaje: `Para una compra ${requiereDteCompleto ? 'local' : 'de importacion'} recibida debes completar: ${faltantes.join(', ')}`,
      });
      return;
    }
  }

  if (tipoCompraSolicitado !== 'local' && !numeroImportacionIngresado) {
    res.status(400).json({ ok: false, mensaje: 'Ingresa el numero de compra de importacion' });
    return;
  }

  const tipoCompra: CompraRow['tipo_compra'] = tipoCompraSolicitado === 'local'
    ? 'local'
    : (tipoCompraImportacion as CompraRow['tipo_compra']);

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const tieneExtras = await columnasExisten('compras', ['condicion_pago', 'terminos_credito']);

    const total = detalle.reduce((acc, item) => {
      return acc + calcularSubtotal(item.cantidad, item.precio_unitario);
    }, 0);
    const gastosImportacionPayload = parseGastosImportacion(gastos_importacion);

    let numeroImportacion: string | null = null;
    if (tipoCompra !== 'local') {
      const prefijoEsperado = tipoCompra === 'importacion_aerea' ? 'RTA' : 'RET';
      if (numeroImportacionIngresado) {
        const numeroNormalizado = numeroImportacionIngresado.toUpperCase().replace(/\s+/g, '');
        if (!numeroNormalizado.startsWith(prefijoEsperado)) {
          await client.query('ROLLBACK');
          res.status(400).json({ ok: false, mensaje: `El numero de importacion debe iniciar con ${prefijoEsperado}` });
          return;
        }
        numeroImportacion = numeroNormalizado;
      } else {
        const siguienteCorrelativo = await obtenerSiguienteCorrelativoImportacion(client);
        numeroImportacion = generarNumeroImportacionCompra(tipoCompra, siguienteCorrelativo);
      }
    }

    const fechaCompra = fecha ?? new Date().toISOString().slice(0, 10);

    const compraResult = await client.query<CompraRow>(
      `
      ${tieneExtras
        ? `INSERT INTO compras (
             id_proveedor,
             id_usuario,
             id_bodega,
             fecha,
             total,
             estado,
             tipo_compra,
             tipo_documento,
             condicion_pago,
             terminos_credito,
             codigo_generacion,
             numero_control,
             sello_recepcion,
             numero_importacion,
             numero_factura
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
           RETURNING id_compra, id_proveedor, id_usuario, fecha, total, estado,
                     id_bodega, tipo_compra, tipo_documento, condicion_pago, terminos_credito, codigo_generacion, numero_control, sello_recepcion,
                     numero_importacion, numero_factura`
        : `INSERT INTO compras (
             id_proveedor,
             id_usuario,
             id_bodega,
             fecha,
             total,
             estado,
             tipo_compra,
             tipo_documento,
             codigo_generacion,
             numero_control,
             sello_recepcion,
             numero_importacion,
             numero_factura
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
           RETURNING id_compra, id_proveedor, id_usuario, fecha, total, estado,
                     id_bodega, tipo_compra, tipo_documento, NULL::text AS condicion_pago, NULL::text AS terminos_credito, codigo_generacion, numero_control, sello_recepcion,
                     numero_importacion, numero_factura`
      }
      `,
      tieneExtras
        ? [
            id_proveedor,
            req.usuario.id_usuario,
            id_bodega ?? null,
            fechaCompra,
            total,
            estadoCompra,
            tipoCompra,
            tipoDocumentoCompra,
            condicionPago,
            terminosCredito,
            codigo_generacion ?? null,
            numero_control ?? null,
            sello_recepcion ?? null,
            numeroImportacion,
            numero_factura ?? null,
          ]
        : [
            id_proveedor,
            req.usuario.id_usuario,
            id_bodega ?? null,
            fechaCompra,
            total,
            estadoCompra,
            tipoCompra,
            tipoDocumentoCompra,
            codigo_generacion ?? null,
            numero_control ?? null,
            sello_recepcion ?? null,
            numeroImportacion,
            numero_factura ?? null,
          ]
    );

    const compra = compraResult.rows[0];
    const numeroDocumentoAuto = !numero_control?.trim() && estadoCompra !== 'recibida'
      ? generarNumeroDocumentoCompra(compra.id_compra, estadoCompra)
      : null;

    if (numeroDocumentoAuto) {
      const compraActualizada = await client.query<CompraRow>(
        `
        UPDATE compras
        SET numero_control = $1
        WHERE id_compra = $2
        RETURNING id_compra, id_proveedor, id_usuario, id_bodega, fecha, total, estado,
                  tipo_compra, condicion_pago, terminos_credito, codigo_generacion, numero_control, sello_recepcion,
                  numero_importacion, numero_factura
        `,
        [numeroDocumentoAuto, compra.id_compra]
      );

      if (compraActualizada.rows[0]) {
        Object.assign(compra, compraActualizada.rows[0]);
      }
    }

    const detalleRows: DetalleCompraRow[] = [];

    for (const item of detalle) {
      const subtotal = calcularSubtotal(item.cantidad, item.precio_unitario);

      const detalleResult = await client.query<DetalleCompraRow>(
        `
        INSERT INTO detalle_compras (id_compra, id_producto, cantidad, precio_unitario, subtotal)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id_detalle, id_compra, id_producto, cantidad, precio_unitario, subtotal
        `,
        [compra.id_compra, item.id_producto, item.cantidad, item.precio_unitario, subtotal]
      );

      detalleRows.push(detalleResult.rows[0]);
    }

    if (gastosImportacionPayload.length > 0) {
      for (const gasto of gastosImportacionPayload) {
        await client.query(
          `
          INSERT INTO compras_gastos_importacion (
            id_compra,
            id_gasto_importacion_catalogo,
            monto,
            observacion
          )
          VALUES ($1, $2, $3, $4)
          `,
          [compra.id_compra, gasto.id_gasto_importacion_catalogo, gasto.monto, gasto.observacion]
        );
      }
    }

    if (estadoCompra === 'recibida') {
      const idBodegaDestino = id_bodega ?? compra.id_bodega;

      if (!idBodegaDestino) {
        throw new Error('Id de bodega requerido para compra recibida');
      }

      await aplicarRecepcionCompra(client, compra.id_compra, idBodegaDestino, req.usuario.id_usuario);
    }

    await client.query('COMMIT');

    res.status(201).json({
      ok: true,
      data: {
        ...normalizeCompraRow(compra),
        detalle: detalleRows,
      },
    });
  } catch (error) {
    console.error('Error al crear compra', error);
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al crear compra' });
  } finally {
    client.release();
  }
};

export const actualizarCompra = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const idCompra = parseId(req.params.id);
  const {
    id_proveedor,
    fecha,
    detalle,
    id_bodega,
    tipo_compra,
    tipo_documento,
    numero_importacion,
    codigo_generacion,
    numero_control,
    sello_recepcion,
    numero_factura,
    estado,
    condicion_pago,
    terminos_credito,
    gastos_importacion,
  } = req.body as {
    id_proveedor?: number;
    fecha?: string;
    id_bodega?: number | null;
    tipo_compra?: 'local' | 'importacion_aerea' | 'importacion_maritima' | 'importacion';
    tipo_documento?: 'fcf' | 'ccf';
    numero_importacion?: string | null;
    estado?: CompraRow['estado'];
    condicion_pago?: CompraRow['condicion_pago'];
    terminos_credito?: CompraRow['terminos_credito'];
    codigo_generacion?: string | null;
    numero_control?: string | null;
    sello_recepcion?: string | null;
    numero_factura?: string | null;
    gastos_importacion?: Array<{
      id_gasto_importacion_catalogo: number;
      monto: number;
      observacion?: string | null;
    }>;
    detalle?: Array<{
      id_producto: number;
      cantidad: number;
      precio_unitario: number;
    }>;
  };

  if (!idCompra) {
    res.status(400).json({ ok: false, mensaje: 'Id de compra invalido' });
    return;
  }

  if (!id_proveedor || !detalle || detalle.length === 0) {
    res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
    return;
  }

  const tipoCompraSolicitado = tipo_compra ?? 'local';
  const numeroImportacionIngresado = numero_importacion?.trim() ?? '';
  const tipoDocumentoCompra = normalizarTipoDocumentoCompra(tipo_documento ?? null);
  const tipoCompraImportacion: CompraRow['tipo_compra'] | null = tipoCompraSolicitado === 'local'
    ? null
    : (tipoCompraSolicitado === 'importacion_maritima' ? 'importacion_maritima' : 'importacion_aerea');
  const estadoCompra = normalizarEstadoCompra(estado ?? 'solicitado');
  const condicionPago = normalizarCondicionPago(condicion_pago ?? null);
  const terminosCredito = condicionPago === 'credito' ? normalizarTerminosCredito(terminos_credito ?? null) : null;

  if (condicionPago === 'credito' && !terminosCredito) {
    res.status(400).json({ ok: false, mensaje: 'Selecciona los terminos del credito' });
    return;
  }

  if (estadoCompra === 'recibida') {
    const requiereDteCompleto = tipoCompraSolicitado === 'local';
    const faltantes = requiereDteCompleto
      ? camposFaltantesCompraLocalRecibida(codigo_generacion, numero_control, sello_recepcion, numero_factura)
      : camposFaltantesCompraImportacionRecibida(numeroImportacionIngresado, numero_factura);

    if (faltantes.length > 0) {
      res.status(400).json({
        ok: false,
        mensaje: `Para una compra ${requiereDteCompleto ? 'local' : 'de importacion'} recibida debes completar: ${faltantes.join(', ')}`,
      });
      return;
    }
  }

  if (tipoCompraSolicitado !== 'local' && !numeroImportacionIngresado) {
    res.status(400).json({ ok: false, mensaje: 'Ingresa el numero de compra de importacion' });
    return;
  }

  const tipoCompra: CompraRow['tipo_compra'] = tipoCompraSolicitado === 'local'
    ? 'local'
    : (tipoCompraImportacion as CompraRow['tipo_compra']);

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const tieneExtras = await columnasExisten('compras', ['condicion_pago', 'terminos_credito']);

    const compraActualResult = await client.query<CompraRow>(
      `
      SELECT ${seleccionarCamposCompra(tieneExtras)}
      FROM compras c
      WHERE c.id_compra = $1
      FOR UPDATE
      `,
      [idCompra]
    );

    if (compraActualResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Compra no encontrada' });
      return;
    }

    const compraActual = normalizeCompraRow(compraActualResult.rows[0]);
    const estadoActual = normalizarEstadoCompra(compraActual.estado);

    if (estadoActual === 'anulada') {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'La compra anulada ya no se puede editar' });
      return;
    }

    if (estadoActual === 'recibida' && estadoCompra !== 'recibida') {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'Una compra recibida solo puede editarse manteniendo el estado recibida' });
      return;
    }

    const proveedorResult = await client.query<{ proveedor_nombre: string }>(
      `
      SELECT p.nombre AS proveedor_nombre
      FROM compras c
      INNER JOIN proveedores p ON p.id_proveedor = c.id_proveedor
      WHERE c.id_compra = $1
      FOR UPDATE
      `,
      [idCompra]
    );

    if (proveedorResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Compra no encontrada' });
      return;
    }

    const terceroNombre = proveedorResult.rows[0].proveedor_nombre ?? null;

    if (estadoActual === 'recibida') {
      const detalleOriginalResult = await client.query<DetalleCompraRow>(
        `
        SELECT dc.id_detalle, dc.id_compra, dc.id_producto, dc.cantidad, dc.precio_unitario, dc.subtotal,
               p.nombre AS producto_nombre
        FROM detalle_compras dc
        INNER JOIN productos p ON p.id_producto = dc.id_producto
        WHERE dc.id_compra = $1
        ORDER BY id_detalle
        `,
        [idCompra]
      );

      const gastosOriginalResult = await client.query<GastoImportacionRow>(
        `
        SELECT
          cg.id_compra_gasto_importacion,
          cg.id_compra,
          cg.id_gasto_importacion_catalogo,
          cg.monto,
          cg.observacion,
          gc.codigo,
          gc.nombre
        FROM compras_gastos_importacion cg
        INNER JOIN gastos_importacion_catalogo gc ON gc.id_gasto_importacion_catalogo = cg.id_gasto_importacion_catalogo
        WHERE cg.id_compra = $1
        ORDER BY cg.id_compra_gasto_importacion
        `,
        [idCompra]
      );

      const idBodegaOrigen = compraActual.id_bodega ?? id_bodega ?? null;

      if (!idBodegaOrigen) {
        await client.query('ROLLBACK');
        res.status(400).json({ ok: false, mensaje: 'Id de bodega requerido para revertir compra recibida' });
        return;
      }

      await revertirRecepcionCompra(
        client,
        idCompra,
        idBodegaOrigen,
        req.usuario.id_usuario,
        detalleOriginalResult.rows,
        gastosOriginalResult.rows.reduce((acc, row) => acc + (toNullableNumber(row.monto) ?? 0), 0),
        terceroNombre
      );
    }

    const total = detalle.reduce((acc, item) => acc + calcularSubtotal(item.cantidad, item.precio_unitario), 0);

    let numeroImportacion: string | null = null;
    if (tipoCompra !== 'local') {
      const prefijoEsperado = tipoCompra === 'importacion_aerea' ? 'RTA' : 'RET';
      if (numeroImportacionIngresado) {
        const numeroNormalizado = numeroImportacionIngresado.toUpperCase().replace(/\s+/g, '');
        if (!numeroNormalizado.startsWith(prefijoEsperado)) {
          await client.query('ROLLBACK');
          res.status(400).json({ ok: false, mensaje: `El numero de importacion debe iniciar con ${prefijoEsperado}` });
          return;
        }
        numeroImportacion = numeroNormalizado;
      } else {
        const siguienteCorrelativo = await obtenerSiguienteCorrelativoImportacion(client);
        numeroImportacion = generarNumeroImportacionCompra(tipoCompra, siguienteCorrelativo);
      }
    }

    const fechaCompra = fecha ?? new Date().toISOString().slice(0, 10);

    const compraResult = await client.query<CompraRow>(
      `
      ${tieneExtras
        ? `UPDATE compras
           SET id_proveedor = $1,
               id_usuario = $2,
               id_bodega = $3,
               fecha = $4,
               total = $5,
               estado = $6,
               tipo_compra = $7,
               tipo_documento = $8,
               condicion_pago = $9,
               terminos_credito = $10,
               codigo_generacion = $11,
               numero_control = $12,
               sello_recepcion = $13,
               numero_importacion = $14,
               numero_factura = $15
           WHERE id_compra = $16
           RETURNING id_compra, id_proveedor, id_usuario, fecha, total, estado,
                     id_bodega, tipo_compra, tipo_documento, condicion_pago, terminos_credito, codigo_generacion, numero_control, sello_recepcion,
                     numero_importacion, numero_factura`
        : `UPDATE compras
           SET id_proveedor = $1,
               id_usuario = $2,
               id_bodega = $3,
               fecha = $4,
               total = $5,
               estado = $6,
               tipo_compra = $7,
               tipo_documento = $8,
               codigo_generacion = $9,
               numero_control = $10,
               sello_recepcion = $11,
               numero_importacion = $12,
               numero_factura = $13
           WHERE id_compra = $14
           RETURNING id_compra, id_proveedor, id_usuario, fecha, total, estado,
                     id_bodega, tipo_compra, tipo_documento, NULL::text AS condicion_pago, NULL::text AS terminos_credito, codigo_generacion, numero_control, sello_recepcion,
                     numero_importacion, numero_factura`
      }
      `,
      tieneExtras
        ? [
            id_proveedor,
            req.usuario.id_usuario,
            id_bodega ?? null,
            fechaCompra,
            total,
            estadoCompra,
            tipoCompra,
            tipoDocumentoCompra,
            condicionPago,
            terminosCredito,
            codigo_generacion ?? null,
            numero_control ?? null,
            sello_recepcion ?? null,
            numeroImportacion,
            numero_factura ?? null,
            idCompra,
          ]
        : [
            id_proveedor,
            req.usuario.id_usuario,
            id_bodega ?? null,
            fechaCompra,
            total,
            estadoCompra,
            tipoCompra,
            tipoDocumentoCompra,
            codigo_generacion ?? null,
            numero_control ?? null,
            sello_recepcion ?? null,
            numeroImportacion,
            numero_factura ?? null,
            idCompra,
      ]
    );

    const compra = compraResult.rows[0];
    const numeroDocumentoAuto = !numero_control?.trim() && estadoCompra !== 'recibida'
      ? generarNumeroDocumentoCompra(compra.id_compra, estadoCompra)
      : null;

    if (numeroDocumentoAuto) {
      const compraActualizada = await client.query<CompraRow>(
        `
        UPDATE compras
        SET numero_control = $1
        WHERE id_compra = $2
        RETURNING id_compra, id_proveedor, id_usuario, fecha, total, estado,
                  id_bodega, tipo_compra, tipo_documento, condicion_pago, terminos_credito, codigo_generacion, numero_control, sello_recepcion,
                  numero_importacion, numero_factura
        `,
        [numeroDocumentoAuto, compra.id_compra]
      );

      if (compraActualizada.rows[0]) {
        Object.assign(compra, compraActualizada.rows[0]);
      }
    }

    await client.query('DELETE FROM detalle_compras WHERE id_compra = $1', [idCompra]);

    const detalleRows: DetalleCompraRow[] = [];
    for (const item of detalle) {
      const subtotal = calcularSubtotal(item.cantidad, item.precio_unitario);
      const detalleResult = await client.query<DetalleCompraRow>(
        `
        INSERT INTO detalle_compras (id_compra, id_producto, cantidad, precio_unitario, subtotal)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id_detalle, id_compra, id_producto, cantidad, precio_unitario, subtotal
        `,
        [idCompra, item.id_producto, item.cantidad, item.precio_unitario, subtotal]
      );
      detalleRows.push(detalleResult.rows[0]);
    }

    const gastosImportacionPayload = parseGastosImportacion(gastos_importacion);
    await client.query('DELETE FROM compras_gastos_importacion WHERE id_compra = $1', [idCompra]);
    for (const gasto of gastosImportacionPayload) {
      await client.query(
        `
        INSERT INTO compras_gastos_importacion (
          id_compra,
          id_gasto_importacion_catalogo,
          monto,
          observacion
        )
        VALUES ($1, $2, $3, $4)
        `,
        [idCompra, gasto.id_gasto_importacion_catalogo, gasto.monto, gasto.observacion]
      );
    }

    if (estadoCompra === 'recibida') {
      const idBodegaDestino = id_bodega ?? compra.id_bodega;

      if (!idBodegaDestino) {
        throw new Error('Id de bodega requerido para compra recibida');
      }

      await aplicarRecepcionCompra(client, idCompra, idBodegaDestino, req.usuario.id_usuario);
    }

    await client.query('COMMIT');

    res.json({
      ok: true,
      data: {
        ...normalizeCompraRow(compra),
        detalle: detalleRows,
      },
    });
  } catch (error) {
    console.error('Error al actualizar compra', error);
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al actualizar compra' });
  } finally {
    client.release();
  }
};

export const recibirCompra = async (
  req: Request,
  res: Response
): Promise<void> => {
  if (!req.usuario) {
    res.status(401).json({ ok: false, mensaje: 'No autenticado' });
    return;
  }

  const idCompra = parseId(req.params.id);
  const { id_bodega } = req.body as { id_bodega?: number };

  if (!idCompra) {
    res.status(400).json({ ok: false, mensaje: 'Id de compra invalido' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const tieneExtras = await columnasExisten('compras', ['condicion_pago', 'terminos_credito']);

    const compraResult = await client.query<CompraRow>(
      `
      SELECT ${seleccionarCamposCompra(tieneExtras)},
             p.nombre AS proveedor_nombre
      FROM compras c
      INNER JOIN proveedores p ON p.id_proveedor = c.id_proveedor
      WHERE c.id_compra = $1
      FOR UPDATE
      `,
      [idCompra]
    );

    if (compraResult.rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ ok: false, mensaje: 'Compra no encontrada' });
      return;
    }

    if (normalizarEstadoCompra(compraResult.rows[0].estado) === 'recibida' || normalizarEstadoCompra(compraResult.rows[0].estado) === 'anulada') {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'Compra no disponible para recepcion' });
      return;
    }

    const idBodegaDestino = id_bodega ?? compraResult.rows[0].id_bodega;

    if (!idBodegaDestino) {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'Id de bodega requerido' });
      return;
    }

    await aplicarRecepcionCompra(client, idCompra, idBodegaDestino, req.usuario.id_usuario);

    await client.query('COMMIT');

    res.json({
      ok: true,
      data: {
        id_compra: idCompra,
        estado: 'recibida',
      },
    });
  } catch (error) {
    console.error('Error al recibir compra', error);
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al recibir compra' });
  } finally {
    client.release();
  }
};

export const cancelarCompra = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const idCompra = parseId(req.params.id);

    if (!idCompra) {
      res.status(400).json({ ok: false, mensaje: 'Id de compra invalido' });
      return;
    }

    const tieneExtras = await columnasExisten('compras', ['condicion_pago', 'terminos_credito']);
    const { rows } = await pool.query<CompraRow>(
      `
      UPDATE compras
      SET estado = 'anulada'
      WHERE id_compra = $1 AND estado NOT IN ('recibida', 'anulada', 'cancelada')
      RETURNING id_compra, id_proveedor, id_usuario, fecha, total, estado,
                id_bodega, tipo_compra, tipo_documento,
                ${tieneExtras ? 'condicion_pago, terminos_credito,' : 'NULL::text AS condicion_pago, NULL::text AS terminos_credito,'}
                codigo_generacion, numero_control, sello_recepcion,
                numero_importacion, numero_factura
      `,
      [idCompra]
    );

    if (rows.length === 0) {
      res.status(400).json({ ok: false, mensaje: 'Compra no disponible para anulacion' });
      return;
    }

    res.json({ ok: true, data: normalizeCompraRow(rows[0]) });
  } catch {
    res.status(500).json({ ok: false, mensaje: 'Error al cancelar compra' });
  }
};
