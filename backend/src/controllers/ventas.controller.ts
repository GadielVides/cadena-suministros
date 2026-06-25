import { Request, Response } from 'express';
import pool from '../db/pool';
import { toNullableNumber } from '../utils/number.utils';
import {
  generarCodigoGeneracion,
  generarNumeroControl,
  generarSelloRecepcion,
  type TipoDocumentoVenta,
} from '../utils/nomenclatura';

interface VentaRow {
  id_venta: number;
  id_cliente: number;
  id_usuario: number;
  id_sucursal: number;
  id_bodega?: number;
  tipo_documento: TipoDocumentoVenta;
  fecha: Date;
  total: number;
  subtotal: number;
  iva: number;
  retencion: number;
  total_pagar: number;
  estado: string;
  codigo_generacion?: string | null;
  numero_control?: string | null;
  sello_recepcion?: string | null;
  documento_origen_id?: number | null;
  cliente_agente_retencion?: boolean;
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

const calcularSubtotal = (cantidad: number, precioUnitario: number): number => {
  return Number((cantidad * precioUnitario).toFixed(2));
};

const roundMoney = (value: number): number => Number(value.toFixed(2));

const normalizarTipoDocumento = (value?: string | null): TipoDocumentoVenta => {
  if (value === 'ccf' || value === 'nce') {
    return value;
  }
  return 'fcf';
};

const normalizarTexto = (value?: string | null): string | null => {
  const texto = value?.trim();
  return texto ? texto : null;
};

const calcularImportesDocumento = (
  montoBase: number,
  tipoDocumento: TipoDocumentoVenta,
  clienteAgenteRetencion: boolean
) => {
  const base = roundMoney(montoBase);

  if (tipoDocumento === 'ccf') {
    const subtotal = roundMoney(base);
    const iva = roundMoney(subtotal * 0.13);
    const retencion = subtotal >= 100 && clienteAgenteRetencion ? roundMoney(subtotal * 0.01) : 0;
    const totalPagar = roundMoney(subtotal + iva - retencion);

    return { subtotal, iva, retencion, totalPagar };
  }

  if (tipoDocumento === 'nce') {
    throw new Error('NCE requiere contexto de documento origen');
  }

  const subtotal = roundMoney(base / 1.13);
  const iva = roundMoney(subtotal * 0.13);
  const retencion = 0;
  const totalPagar = roundMoney(base);

  return { subtotal, iva, retencion, totalPagar };
};

const calcularImportesNce = (
  montoBase: number,
  tipoDocumentoOrigen: TipoDocumentoVenta,
  clienteAgenteRetencion: boolean
) => {
  const importes =
    tipoDocumentoOrigen === 'ccf'
      ? calcularImportesDocumento(montoBase, 'ccf', clienteAgenteRetencion)
      : calcularImportesDocumento(montoBase, 'fcf', clienteAgenteRetencion);

  return {
    subtotal: roundMoney(-importes.subtotal),
    iva: roundMoney(-importes.iva),
    retencion: roundMoney(-importes.retencion),
    totalPagar: roundMoney(-importes.totalPagar),
  };
};

const formatearNombreCompleto = (nombre?: string | null, apellido?: string | null): string | null => {
  const partes = [nombre, apellido].filter((parte): parte is string => Boolean(parte && parte.trim()));
  return partes.length > 0 ? partes.join(' ') : null;
};

const normalizeVentaRow = (row: VentaRow): VentaRow => ({
  ...row,
  tipo_documento: normalizarTipoDocumento(row.tipo_documento),
  codigo_generacion: normalizarTexto(row.codigo_generacion),
  numero_control: normalizarTexto(row.numero_control) ?? generarNumeroControl(row.id_venta, row.id_sucursal, normalizarTipoDocumento(row.tipo_documento)),
  sello_recepcion: normalizarTexto(row.sello_recepcion),
  documento_origen_id: row.documento_origen_id ?? null,
  cliente_agente_retencion: row.cliente_agente_retencion ?? false,
  subtotal: row.subtotal !== 0 || row.iva !== 0 || row.retencion !== 0 || row.total_pagar !== 0
    ? row.subtotal
    : (() => {
        if (normalizarTipoDocumento(row.tipo_documento) === 'nce') return row.subtotal ?? 0;
        return calcularImportesDocumento(Number(row.total ?? 0), normalizarTipoDocumento(row.tipo_documento), row.cliente_agente_retencion ?? false).subtotal;
      })(),
  iva: row.subtotal !== 0 || row.iva !== 0 || row.retencion !== 0 || row.total_pagar !== 0
    ? row.iva
    : (() => {
        if (normalizarTipoDocumento(row.tipo_documento) === 'nce') return row.iva ?? 0;
        return calcularImportesDocumento(Number(row.total ?? 0), normalizarTipoDocumento(row.tipo_documento), row.cliente_agente_retencion ?? false).iva;
      })(),
  retencion: row.subtotal !== 0 || row.iva !== 0 || row.retencion !== 0 || row.total_pagar !== 0
    ? row.retencion
    : (() => {
        if (normalizarTipoDocumento(row.tipo_documento) === 'nce') return row.retencion ?? 0;
        return calcularImportesDocumento(Number(row.total ?? 0), normalizarTipoDocumento(row.tipo_documento), row.cliente_agente_retencion ?? false).retencion;
      })(),
  total_pagar: row.subtotal !== 0 || row.iva !== 0 || row.retencion !== 0 || row.total_pagar !== 0
    ? row.total_pagar
    : (() => {
        if (normalizarTipoDocumento(row.tipo_documento) === 'nce') return row.total_pagar ?? row.total;
        return calcularImportesDocumento(Number(row.total ?? 0), normalizarTipoDocumento(row.tipo_documento), row.cliente_agente_retencion ?? false).totalPagar;
      })(),
});

const seleccionarCamposVenta = (conDte: boolean, conBodega: boolean): string => {
  const campoBodega = conBodega ? 'v.id_bodega,' : '';

  if (conDte) {
    return `
      v.id_venta, v.id_cliente, v.id_usuario, v.id_sucursal, ${campoBodega} v.tipo_documento, v.fecha,
      v.total, v.subtotal, v.iva, v.retencion, v.total_pagar, v.estado,
      v.codigo_generacion, v.numero_control, v.sello_recepcion, v.documento_origen_id,
      v.cliente_agente_retencion
    `;
  }

  return `
      v.id_venta, v.id_cliente, v.id_usuario, v.id_sucursal, ${campoBodega}
      'fcf'::text AS tipo_documento, v.fecha,
      v.total,
      0::numeric AS subtotal,
      0::numeric AS iva,
      0::numeric AS retencion,
      v.total AS total_pagar,
      v.estado,
      NULL::text AS codigo_generacion,
      NULL::text AS numero_control,
      NULL::text AS sello_recepcion,
      NULL::integer AS documento_origen_id,
      false AS cliente_agente_retencion
    `;
};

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

    const esVendedor = req.usuario?.id_rol === 2;

    const totalResult = await pool.query<{ total: string }>(
      esVendedor
        ? 'SELECT COUNT(*) AS total FROM ventas WHERE id_usuario = $1'
        : 'SELECT COUNT(*) AS total FROM ventas',
      esVendedor ? [req.usuario?.id_usuario] : []
    );
    const total = Number.parseInt(totalResult.rows[0]?.total ?? '0', 10);

    const tieneDte = await columnasExisten('ventas', [
      'tipo_documento',
      'subtotal',
      'iva',
      'retencion',
      'total_pagar',
      'codigo_generacion',
      'numero_control',
      'sello_recepcion',
      'documento_origen_id',
      'cliente_agente_retencion',
      'id_bodega',
    ]);
    const tieneAgenteRetencion = await columnasExisten('clientes', ['agente_retencion']);
    const tieneIdBodegaVenta = await columnasExisten('ventas', ['id_bodega']);
    const selectClienteAgente = tieneAgenteRetencion ? 'c.agente_retencion' : 'false AS agente_retencion';

    const sqlQuery = esVendedor
      ? `
      SELECT ${seleccionarCamposVenta(tieneDte, tieneIdBodegaVenta)},
             c.nombre AS cliente_nombre, c.apellido AS cliente_apellido, ${selectClienteAgente}
      FROM ventas v
      INNER JOIN clientes c ON c.id_cliente = v.id_cliente
      WHERE v.id_usuario = $3
      ORDER BY v.id_venta DESC
      LIMIT $1 OFFSET $2
      `
      : `
      SELECT ${seleccionarCamposVenta(tieneDte, tieneIdBodegaVenta)},
             c.nombre AS cliente_nombre, c.apellido AS cliente_apellido, ${selectClienteAgente}
      FROM ventas v
      INNER JOIN clientes c ON c.id_cliente = v.id_cliente
      ORDER BY v.id_venta DESC
      LIMIT $1 OFFSET $2
      `;

    const sqlParams = esVendedor
      ? [safeLimite, offset, req.usuario?.id_usuario]
      : [safeLimite, offset];

    const { rows } = await pool.query<VentaRow>(sqlQuery, sqlParams);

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

    const tieneDte = await columnasExisten('ventas', [
      'tipo_documento',
      'subtotal',
      'iva',
      'retencion',
      'total_pagar',
      'codigo_generacion',
      'numero_control',
      'sello_recepcion',
      'documento_origen_id',
      'cliente_agente_retencion',
    ]);
    const tieneAgenteRetencion = await columnasExisten('clientes', ['agente_retencion']);
    const tieneIdBodegaVenta = await columnasExisten('ventas', ['id_bodega']);
    const selectClienteAgente = tieneAgenteRetencion ? 'c.agente_retencion' : 'false AS agente_retencion';

    const esVendedor = req.usuario?.id_rol === 2;

    const sqlQuery = esVendedor
      ? `
      SELECT ${seleccionarCamposVenta(tieneDte, tieneIdBodegaVenta)},
             c.nombre AS cliente_nombre, c.apellido AS cliente_apellido, ${selectClienteAgente}
      FROM ventas v
      INNER JOIN clientes c ON c.id_cliente = v.id_cliente
      WHERE v.id_venta = $1 AND v.id_usuario = $2
      `
      : `
      SELECT ${seleccionarCamposVenta(tieneDte, tieneIdBodegaVenta)},
             c.nombre AS cliente_nombre, c.apellido AS cliente_apellido, ${selectClienteAgente}
      FROM ventas v
      INNER JOIN clientes c ON c.id_cliente = v.id_cliente
      WHERE v.id_venta = $1
      `;

    const sqlParams = esVendedor ? [idVenta, req.usuario?.id_usuario] : [idVenta];

    const ventaResult = await pool.query<VentaRow>(sqlQuery, sqlParams);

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
    tipo_documento,
    documento_origen_id,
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
      tipo_documento?: TipoDocumentoVenta;
      documento_origen_id?: number | null;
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

  const tipoDocumento = normalizarTipoDocumento(tipo_documento);
  const esNotaCredito = tipoDocumento === 'nce';

  if (!id_cliente || !id_sucursal || !id_bodega || !detalle || detalle.length === 0 || (!esNotaCredito && !direccion_entrega)) {
    res.status(400).json({ ok: false, mensaje: 'Datos incompletos' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const tieneDte = await columnasExisten('ventas', [
      'tipo_documento',
      'subtotal',
      'iva',
      'retencion',
      'total_pagar',
      'codigo_generacion',
      'numero_control',
      'sello_recepcion',
      'documento_origen_id',
      'cliente_agente_retencion',
    ]);
    const tieneAgenteRetencion = await columnasExisten('clientes', ['agente_retencion']);
    const tieneIdBodegaVenta = await columnasExisten('ventas', ['id_bodega']);

    const total = detalle.reduce((acc, item) => {
      return acc + calcularSubtotal(item.cantidad, item.precio_unitario);
    }, 0);

    const ventaResult = await client.query<VentaRow>(
      `
      ${tieneIdBodegaVenta
        ? `INSERT INTO ventas (id_cliente, id_usuario, id_sucursal, id_bodega, fecha, total, estado)
           VALUES ($1, $2, $3, $4, COALESCE($5, NOW()), $6, 'pendiente')
           RETURNING id_venta, id_cliente, id_usuario, id_sucursal, id_bodega, fecha, total, estado`
        : `INSERT INTO ventas (id_cliente, id_usuario, id_sucursal, fecha, total, estado)
           VALUES ($1, $2, $3, COALESCE($4, NOW()), $5, 'pendiente')
           RETURNING id_venta, id_cliente, id_usuario, id_sucursal, fecha, total, estado`
      }
      `,
      tieneIdBodegaVenta
        ? [id_cliente, req.usuario.id_usuario, id_sucursal, id_bodega, fecha ?? null, total]
        : [id_cliente, req.usuario.id_usuario, id_sucursal, fecha ?? null, total]
    );

    const venta = ventaResult.rows[0];
    const codigoGeneracion = generarCodigoGeneracion();
    const numeroControl = generarNumeroControl(venta.id_venta, id_sucursal, tipoDocumento);

    const contextoResult = await client.query<{
      cliente_nombre: string;
      cliente_apellido: string;
      sucursal_nombre: string;
      agente_retencion: boolean;
    }>(
      `
      SELECT c.nombre AS cliente_nombre, c.apellido AS cliente_apellido, s.nombre AS sucursal_nombre, ${tieneAgenteRetencion ? 'c.agente_retencion' : 'false AS agente_retencion'}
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
    const clienteAgenteRetencion = Boolean(contextoResult.rows[0].agente_retencion);

    let documentoOrigenId: number | null = esNotaCredito ? (documento_origen_id ?? null) : null;
    let importesDocumento: { subtotal: number; iva: number; retencion: number; totalPagar: number };
    const montoBaseDocumento = roundMoney(detalle.reduce((acc, item) => acc + calcularSubtotal(item.cantidad, item.precio_unitario), 0));

    if (esNotaCredito) {
      if (!documentoOrigenId) {
        await client.query('ROLLBACK');
        res.status(400).json({ ok: false, mensaje: 'Documento de origen requerido para nota de credito' });
        return;
      }

      const origenResult = await client.query<{
        id_venta: number;
        tipo_documento: TipoDocumentoVenta;
        id_cliente: number;
        estado: string;
      }>(
        `
        SELECT id_venta, tipo_documento, id_cliente, estado
        FROM ventas
        WHERE id_venta = $1
        `,
        [documentoOrigenId]
      );

      if (origenResult.rows.length === 0) {
        await client.query('ROLLBACK');
        res.status(404).json({ ok: false, mensaje: 'Documento de origen no encontrado' });
        return;
      }

      if (origenResult.rows[0].estado !== 'completada') {
        await client.query('ROLLBACK');
        res.status(400).json({ ok: false, mensaje: 'El documento de origen debe estar completado' });
        return;
      }

      const documentoOrigenTipo = normalizarTipoDocumento(origenResult.rows[0].tipo_documento);
      if (documentoOrigenTipo === 'nce') {
        await client.query('ROLLBACK');
        res.status(400).json({ ok: false, mensaje: 'El documento de origen no puede ser una nota de credito' });
        return;
      }

      if (origenResult.rows[0].id_cliente !== id_cliente) {
        await client.query('ROLLBACK');
        res.status(400).json({ ok: false, mensaje: 'El cliente no coincide con el documento de origen' });
        return;
      }

      importesDocumento = calcularImportesNce(montoBaseDocumento, documentoOrigenTipo, clienteAgenteRetencion);
    } else {
      importesDocumento = calcularImportesDocumento(montoBaseDocumento, tipoDocumento, clienteAgenteRetencion);
    }
    const totalFinal = importesDocumento.totalPagar;

    if (tieneDte) {
      await client.query(
        `
        UPDATE ventas
        SET codigo_generacion = $1,
            numero_control = $2,
            tipo_documento = $3,
            subtotal = $4,
            iva = $5,
            retencion = $6,
            total_pagar = $7,
            total = $7,
            documento_origen_id = $8,
            cliente_agente_retencion = $9
        WHERE id_venta = $10
        `,
        [
          codigoGeneracion,
          numeroControl,
          tipoDocumento,
          importesDocumento.subtotal,
          importesDocumento.iva,
          importesDocumento.retencion,
          totalFinal,
          documentoOrigenId,
          clienteAgenteRetencion,
          venta.id_venta,
        ]
      );
    } else {
      await client.query(
        `
        UPDATE ventas
        SET total = $1
        WHERE id_venta = $2
        `,
        [totalFinal, venta.id_venta]
      );
    }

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

      if (!esNotaCredito && saldoAnterior < cantidadSalida) {
        await client.query('ROLLBACK');
        res.status(400).json({ ok: false, mensaje: 'Stock insuficiente' });
        return;
      }

      const saldoActual = esNotaCredito ? saldoAnterior + cantidadSalida : saldoAnterior - cantidadSalida;

      const productoResult = await client.query<{ precio_costo: string | number }>(
        'SELECT precio_costo FROM productos WHERE id_producto = $1',
        [item.id_producto]
      );
      const costoUnitario = toNullableNumber(productoResult.rows[0]?.precio_costo) ?? 0;
      const costoTotal = roundMoney(cantidadSalida * costoUnitario);

      const subtotal = esNotaCredito ? roundMoney(-calcularSubtotal(cantidadSalida, item.precio_unitario)) : calcularSubtotal(cantidadSalida, item.precio_unitario);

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
        [venta.id_venta, item.id_producto, item.cantidad, item.precio_unitario, costoUnitario, subtotal]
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
          sucursal_nombre,
          costo_unitario,
          costo_total
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        `,
        [
          inventarioResult.rows[0].id_inventario,
          esNotaCredito ? 'entrada' : 'salida',
          cantidadSalida,
          saldoAnterior,
          saldoActual,
          esNotaCredito ? 'nota_credito' : 'venta',
          req.usuario.id_usuario,
          esNotaCredito ? 'nota_credito' : 'venta',
          venta.id_venta,
          'Cliente',
          terceroNombre,
          sucursalNombre,
          costoUnitario,
          costoTotal,
        ]
      );
    }

    if (!esNotaCredito) {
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
    }

    await client.query('COMMIT');

    res.status(201).json({
      ok: true,
      data: {
        ...venta,
        codigo_generacion: codigoGeneracion,
        numero_control: numeroControl,
        sello_recepcion: null,
        tipo_documento: tipoDocumento,
        subtotal: importesDocumento.subtotal,
        iva: importesDocumento.iva,
        retencion: importesDocumento.retencion,
        total_pagar: totalFinal,
        documento_origen_id: documentoOrigenId,
        cliente_agente_retencion: clienteAgenteRetencion,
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

    const tieneDte = await columnasExisten('ventas', [
      'tipo_documento',
      'subtotal',
      'iva',
      'retencion',
      'total_pagar',
      'codigo_generacion',
      'numero_control',
      'sello_recepcion',
      'documento_origen_id',
      'cliente_agente_retencion',
    ]);

    const { rows } = await pool.query<VentaRow>(
      `
      UPDATE ventas v
      SET estado = 'completada'
      WHERE id_venta = $1
      RETURNING ${seleccionarCamposVenta(tieneDte, false)}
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
  } catch (error) {
    console.error('Error al completar venta', error);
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

  if (!idVenta) {
    res.status(400).json({ ok: false, mensaje: 'Id de venta invalido' });
    return;
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const tieneTipoDocumentoVenta = await columnasExisten('ventas', ['tipo_documento']);
    const tieneIdBodegaVenta = await columnasExisten('ventas', ['id_bodega']);

    const ventaResult = await client.query<{
      id_venta: number;
      id_cliente: number;
      id_sucursal: number;
      id_bodega: number | null;
      tipo_documento: string;
      fecha: Date | string;
      estado: string;
    }>(
      `
      SELECT
        id_venta,
        id_cliente,
        id_sucursal,
        ${tieneIdBodegaVenta ? 'id_bodega,' : 'NULL::integer AS id_bodega,'}
        ${tieneTipoDocumentoVenta ? 'tipo_documento,' : 'NULL::text AS tipo_documento,'}
        fecha,
        estado
      FROM ventas
      WHERE id_venta = $1
      FOR UPDATE
      `,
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

    const tipoDocumento = normalizarTipoDocumento(ventaResult.rows[0].tipo_documento);
    if (tipoDocumento === 'nce') {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'La nota de credito no se anula desde este flujo' });
      return;
    }

    const idBodegaVenta =
      toNullableNumber(ventaResult.rows[0].id_bodega) ??
      (await (async () => {
        const tieneContextoKardex = await columnasExisten('kardex', ['referencia_tipo', 'referencia_id']);
        if (!tieneContextoKardex) {
          return null;
        }

        const respaldoBodega = await client.query<{ id_bodega: number | null }>(
          `
          SELECT MIN(inv.id_bodega)::int AS id_bodega
          FROM kardex k
          INNER JOIN inventario inv ON inv.id_inventario = k.id_inventario
          WHERE k.referencia_tipo = 'venta'
            AND k.referencia_id = $1
          `,
          [idVenta]
        );

        return toNullableNumber(respaldoBodega.rows[0]?.id_bodega ?? null);
      })());

    if (idBodegaVenta === null) {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'No se pudo determinar la bodega original de la venta' });
      return;
    }

    const fechaVenta = new Date(ventaResult.rows[0].fecha);
    const horasTranscurridas = (Date.now() - fechaVenta.getTime()) / (1000 * 60 * 60);
    if (horasTranscurridas > 24) {
      await client.query('ROLLBACK');
      res.status(400).json({ ok: false, mensaje: 'Solo se puede anular dentro de las 24 horas de emitida' });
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
        [item.id_producto, idBodegaVenta]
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
      const costoUnitario = toNullableNumber(item.costo_unitario) ?? 0;
      const costoTotal = roundMoney(cantidadEntrada * costoUnitario);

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
          sucursal_nombre,
          costo_unitario,
          costo_total
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
        `,
        [
          inventarioResult.rows[0].id_inventario,
          'entrada',
          cantidadEntrada,
          saldoAnterior,
          saldoActual,
          'ajuste',
          req.usuario.id_usuario,
          'venta',
          idVenta,
          'Cliente',
          terceroNombre,
          sucursalNombre,
          costoUnitario,
          costoTotal,
        ]
      );
    }

    await client.query('COMMIT');

    res.json({ ok: true, data: { id_venta: idVenta, estado: 'cancelada' } });
  } catch (error) {
    const detalleError = error instanceof Error ? error.message : String(error);
    console.error('Error al cancelar venta', error);
    await client.query('ROLLBACK');
    res.status(500).json({ ok: false, mensaje: 'Error al cancelar venta', detalle: detalleError });
  } finally {
    client.release();
  }
};
