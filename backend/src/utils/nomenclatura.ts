import { randomUUID, createHash } from 'crypto';

export const codigoCategoria = (id: number): string => `CAT-${String(id).padStart(3, '0')}`;
export const codigoBodega = (id: number): string => `BOD-${String(id).padStart(3, '0')}`;
export const codigoSucursal = (id: number): string => `SUC-${String(id).padStart(3, '0')}`;
export const codigoVehiculo = (id: number): string => `VEH-${String(id).padStart(3, '0')}`;
export const codigoRol = (id: number): string => `ROL-${String(id).padStart(3, '0')}`;

export const codigoUsuario = (id: number): string => `USR-${String(id).padStart(5, '0')}`;
export const codigoCliente = (id: number): string => `CLI-${String(id).padStart(5, '0')}`;
export const codigoProveedor = (id: number): string => `PRV-${String(id).padStart(5, '0')}`;
export const codigoProducto = (id: number): string => `PRD-${String(id).padStart(5, '0')}`;

export const codigoPedido = (id: number): string => `PED-${String(id).padStart(5, '0')}`;
export const codigoLogistica = (id: number): string => `LOG-${String(id).padStart(5, '0')}`;
export const codigoEntrega = (id: number): string => `ENT-${String(id).padStart(5, '0')}`;
export const codigoReclamo = (id: number): string => `RCL-${String(id).padStart(5, '0')}`;
export const codigoKardex = (id: number): string => `KDX-${String(id).padStart(7, '0')}`;

export const generarCodigoGeneracion = (): string => randomUUID();

export const generarNumeroControl = (id: number, idSucursal: number): string => {
  const sucursal = String(idSucursal).padStart(8, '0');
  const numero = String(id).padStart(15, '0');
  return `DTE-01-S${sucursal}-N${numero}`;
};

export const generarSelloRecepcion = (
  codigoGeneracion: string,
  fecha: Date = new Date()
): string => {
  const input = `${codigoGeneracion}${fecha.toISOString()}`;
  return createHash('sha1').update(input).digest('hex').toUpperCase();
};

export const generarNumeroImportacion = (
  tipo: 'importacion_aerea' | 'importacion_maritima',
  correlativo: number,
  anio: number = new Date().getFullYear()
): string => {
  const prefijo = tipo === 'importacion_aerea' ? 'RTA' : 'RET';
  const num = String(correlativo).padStart(4, '0');
  return `${prefijo}-${num}-${anio}`;
};
