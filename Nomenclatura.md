# Nomenclatura y Documentos — Cadena de Suministros
> Códigos de negocio, numeración DTE simulada y tipos de compra.
> Aplica a backend (Node.js) + frontend (React) + base de datos (Supabase).

---

## 1. Filosofía General

Cada registro tiene DOS identificadores:

```
id_venta = 47              → identificador interno (PK, para JOINs, nunca visible al usuario)
codigo   = "VTA-00047"     → código de negocio (visible al usuario, editable en algunos casos)
```

Los códigos de negocio se generan automáticamente pero algunos son editables.
**Ningún código puede repetirse** — todos tienen restricción `UNIQUE` en la base de datos.

---

## 2. Tabla de Nomenclaturas

### Módulos maestros (calculados, no almacenados)
Generados en el backend al devolver datos. No ocupan columna en DB.

| Módulo | Prefijo | Formato | Ejemplo |
|---|---|---|---|
| Categorías | `CAT` | `CAT-{id 3 dígitos}` | `CAT-001` |
| Bodegas | `BOD` | `BOD-{id 3 dígitos}` | `BOD-003` |
| Sucursales | `SUC` | `SUC-{id 3 dígitos}` | `SUC-001` |
| Vehículos | `VEH` | `VEH-{id 3 dígitos}` | `VEH-002` |
| Roles | `ROL` | `ROL-{id 3 dígitos}` | `ROL-001` |

### Módulos de personas (almacenados, no editables)
Generados automáticamente al crear. Columna `codigo VARCHAR(15) UNIQUE`.

| Módulo | Prefijo | Formato | Ejemplo |
|---|---|---|---|
| Usuarios | `USR` | `USR-{id 5 dígitos}` | `USR-00001` |
| Clientes | `CLI` | `CLI-{id 5 dígitos}` | `CLI-00042` |
| Proveedores | `PRV` | `PRV-{id 5 dígitos}` | `PRV-00007` |

### Módulos de productos (almacenados, no editables)
| Módulo | Prefijo | Formato | Ejemplo |
|---|---|---|---|
| Productos | `PRD` | `PRD-{id 5 dígitos}` | `PRD-00123` |

### Módulos operativos (almacenados, editables por admin)
| Módulo | Prefijo | Formato | Ejemplo |
|---|---|---|---|
| Pedidos | `PED` | `PED-{id 5 dígitos}` | `PED-00047` |
| Logística | `LOG` | `LOG-{id 5 dígitos}` | `LOG-00012` |
| Entregas | `ENT` | `ENT-{id 5 dígitos}` | `ENT-00012` |
| Reclamos | `RCL` | `RCL-{id 5 dígitos}` | `RCL-00003` |
| Kardex | `KDX` | `KDX-{id 7 dígitos}` | `KDX-0000089` |

### Módulos con DTE simulado (ver sección 3 y 4)
| Módulo | Sistema | Detalle |
|---|---|---|
| Ventas | DTE simulado | `codigo_generacion` + `numero_control` + `sello_recepcion` |
| Compras locales | DTE simulado | igual que ventas + `numero_factura` opcional |
| Compras importación aérea | Numeración propia | `RTA-0001-2026` + `numero_factura` |
| Compras importación marítima | Numeración propia | `RET-0001-2026` + `numero_factura` |

---

## 3. Sistema DTE Simulado — Ventas y Compras Locales

Imita el sistema de **Documentos Tributarios Electrónicos (DTE)** del
Ministerio de Hacienda de El Salvador.

### Campos DTE

| Campo | Tipo | Descripción |
|---|---|---|
| `codigo_generacion` | UUID v4 | Identificador único del documento. Se genera al CREAR. |
| `numero_control` | `DTE-01-SXXXXXXXX-NNNNNNNNNNNNNNN` | Número secuencial por sucursal. Se genera al CREAR. |
| `sello_recepcion` | SHA-1 hex (40 chars) | Hash de autenticidad. Se genera al COMPLETAR. |

### Formato numero_control

```
DTE-01-S00000001-N000000000000047
│      │         │
│      │         └── id del documento, 15 dígitos con ceros a la izquierda
│      └──────────── id de sucursal, 8 dígitos con ceros a la izquierda
└─────────────────── prefijo fijo DTE versión 01
```

Ejemplo real:
```
Venta id=47, sucursal id=1
→ DTE-01-S00000001-N000000000000047
```

### Generación en backend (TypeScript)

```typescript
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

// Generar UUID v4 para codigo_generacion
export const generarCodigoGeneracion = (): string => uuidv4();

// Generar numero_control
export const generarNumeroControl = (
  id: number,
  id_sucursal: number
): string => {
  const sucursal = String(id_sucursal).padStart(8, '0');
  const numero = String(id).padStart(15, '0');
  return `DTE-01-S${sucursal}-N${numero}`;
};

// Generar sello_recepcion (se genera al completar el documento)
export const generarSelloRecepcion = (
  codigoGeneracion: string,
  fecha: Date
): string => {
  const input = `${codigoGeneracion}${fecha.toISOString()}`;
  return crypto.createHash('sha1').update(input).digest('hex').toUpperCase();
};
```

### Cuándo se genera cada campo

| Evento | Campos que se generan |
|---|---|
| `POST /ventas` (crear) | `codigo_generacion` (UUID) + `numero_control` |
| `PUT /ventas/:id/completar` | `sello_recepcion` |
| `POST /compras` local (crear) | `codigo_generacion` + `numero_control` |
| `PUT /compras/:id/recibir` local | `sello_recepcion` |

---

## 4. Sistema de Importación — Compras

### Dos subtipos de importación

| Tipo | Prefijo | Formato | Ejemplo |
|---|---|---|---|
| Aérea | `RTA` | `RTA-{correlativo 4 dígitos}-{año}` | `RTA-0001-2026` |
| Marítima/Terrestre | `RET` | `RET-{correlativo 4 dígitos}-{año}` | `RET-0003-2026` |

### Reglas

- El correlativo es **por tipo y por año** — reinicia en `0001` cada año
- El `numero_factura` es **opcional** para locales, **recomendado** para importaciones
- No tienen `sello_recepcion` ni `codigo_generacion` — esos son solo para DTE local

### Generación en backend

```typescript
export const generarNumeroImportacion = (
  tipo: 'importacion_aerea' | 'importacion_maritima',
  correlativo: number,
  año: number = new Date().getFullYear()
): string => {
  const prefijo = tipo === 'importacion_aerea' ? 'RTA' : 'RET';
  const num = String(correlativo).padStart(4, '0');
  return `${prefijo}-${num}-${año}`;
};

// Para obtener el siguiente correlativo:
// SELECT COUNT(*) FROM compras 
// WHERE tipo_compra = $1 
// AND EXTRACT(YEAR FROM fecha) = $2
```

---

## 5. Cambios en la Base de Datos

### 5.1 Columna `codigo` en módulos de personas y operativos

```sql
-- Usuarios
ALTER TABLE usuarios ADD COLUMN codigo VARCHAR(15) UNIQUE;
UPDATE usuarios SET codigo = 'USR-' || LPAD(id_usuario::text, 5, '0');
ALTER TABLE usuarios ALTER COLUMN codigo SET NOT NULL;

-- Clientes
ALTER TABLE clientes ADD COLUMN codigo VARCHAR(15) UNIQUE;
UPDATE clientes SET codigo = 'CLI-' || LPAD(id_cliente::text, 5, '0');
ALTER TABLE clientes ALTER COLUMN codigo SET NOT NULL;

-- Proveedores
ALTER TABLE proveedores ADD COLUMN codigo VARCHAR(15) UNIQUE;
UPDATE proveedores SET codigo = 'PRV-' || LPAD(id_proveedor::text, 5, '0');
ALTER TABLE proveedores ALTER COLUMN codigo SET NOT NULL;

-- Productos
ALTER TABLE productos ADD COLUMN codigo VARCHAR(15) UNIQUE;
UPDATE productos SET codigo = 'PRD-' || LPAD(id_producto::text, 5, '0');
ALTER TABLE productos ALTER COLUMN codigo SET NOT NULL;

-- Pedidos
ALTER TABLE pedidos ADD COLUMN codigo VARCHAR(15) UNIQUE;
UPDATE pedidos SET codigo = 'PED-' || LPAD(id_pedido::text, 5, '0');
ALTER TABLE pedidos ALTER COLUMN codigo SET NOT NULL;

-- Logistica
ALTER TABLE logistica ADD COLUMN codigo VARCHAR(15) UNIQUE;
UPDATE logistica SET codigo = 'LOG-' || LPAD(id_logistica::text, 5, '0');
ALTER TABLE logistica ALTER COLUMN codigo SET NOT NULL;

-- Entregas
ALTER TABLE entregas ADD COLUMN codigo VARCHAR(15) UNIQUE;
UPDATE entregas SET codigo = 'ENT-' || LPAD(id_entrega::text, 5, '0');
ALTER TABLE entregas ALTER COLUMN codigo SET NOT NULL;

-- Reclamos
ALTER TABLE reclamos ADD COLUMN codigo VARCHAR(15) UNIQUE;
UPDATE reclamos SET codigo = 'RCL-' || LPAD(id_reclamo::text, 5, '0');
ALTER TABLE reclamos ALTER COLUMN codigo SET NOT NULL;
```

### 5.2 Campos DTE en ventas

```sql
ALTER TABLE ventas
ADD COLUMN codigo_generacion UUID DEFAULT gen_random_uuid(),
ADD COLUMN numero_control VARCHAR(40) UNIQUE,
ADD COLUMN sello_recepcion VARCHAR(100);

-- Generar numero_control para ventas existentes
UPDATE ventas 
SET numero_control = 'DTE-01-S' || LPAD(id_sucursal::text, 8, '0') 
                   || '-N' || LPAD(id_venta::text, 15, '0');
```

### 5.3 Campos de compras (tipo + DTE + importación)

```sql
ALTER TABLE compras
ADD COLUMN tipo_compra VARCHAR(30) NOT NULL DEFAULT 'local'
  CHECK (tipo_compra IN ('local', 'importacion_aerea', 'importacion_maritima')),
ADD COLUMN codigo_generacion VARCHAR(40),
ADD COLUMN numero_control VARCHAR(40),
ADD COLUMN sello_recepcion VARCHAR(100),
ADD COLUMN numero_importacion VARCHAR(20) UNIQUE,
ADD COLUMN numero_factura VARCHAR(50);
```

> **Importante:** Los campos DTE de compras (`codigo_generacion`, `numero_control`, `sello_recepcion`)
> son **entrada manual del usuario** — los proporciona el proveedor en su factura.
> No se autogeneran. Todos son opcionales para compras locales.
> El `numero_importacion` sí se autogenera en el backend (RTA/RET).

---

## 6. Cambios en el Backend

### 6.1 Instalar uuid

```bash
cd backend
npm install uuid
npm install -D @types/uuid
```

### 6.2 Archivo de utilidades `src/utils/nomenclatura.ts`

```typescript
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';

// ── Módulos maestros (calculados, no almacenados) ──────────────────
export const codigoCategoria = (id: number) =>
  `CAT-${String(id).padStart(3, '0')}`;

export const codigoBodega = (id: number) =>
  `BOD-${String(id).padStart(3, '0')}`;

export const codigoSucursal = (id: number) =>
  `SUC-${String(id).padStart(3, '0')}`;

export const codigoVehiculo = (id: number) =>
  `VEH-${String(id).padStart(3, '0')}`;

export const codigoRol = (id: number) =>
  `ROL-${String(id).padStart(3, '0')}`;

// ── Módulos operativos (almacenados) ──────────────────────────────
export const codigoUsuario = (id: number) =>
  `USR-${String(id).padStart(5, '0')}`;

export const codigoCliente = (id: number) =>
  `CLI-${String(id).padStart(5, '0')}`;

export const codigoProveedor = (id: number) =>
  `PRV-${String(id).padStart(5, '0')}`;

export const codigoProducto = (id: number) =>
  `PRD-${String(id).padStart(5, '0')}`;

export const codigoPedido = (id: number) =>
  `PED-${String(id).padStart(5, '0')}`;

export const codigoLogistica = (id: number) =>
  `LOG-${String(id).padStart(5, '0')}`;

export const codigoEntrega = (id: number) =>
  `ENT-${String(id).padStart(5, '0')}`;

export const codigoReclamo = (id: number) =>
  `RCL-${String(id).padStart(5, '0')}`;

export const codigoKardex = (id: number) =>
  `KDX-${String(id).padStart(7, '0')}`;

// ── DTE Simulado ───────────────────────────────────────────────────
export const generarCodigoGeneracion = (): string => uuidv4();

export const generarNumeroControl = (
  id: number,
  id_sucursal: number
): string => {
  const s = String(id_sucursal).padStart(8, '0');
  const n = String(id).padStart(15, '0');
  return `DTE-01-S${s}-N${n}`;
};

export const generarSelloRecepcion = (
  codigoGeneracion: string,
  fecha: Date = new Date()
): string => {
  const input = `${codigoGeneracion}${fecha.toISOString()}`;
  return crypto.createHash('sha1').update(input).digest('hex').toUpperCase();
};

// ── Importación ────────────────────────────────────────────────────
export const generarNumeroImportacion = (
  tipo: 'importacion_aerea' | 'importacion_maritima',
  correlativo: number,
  año: number = new Date().getFullYear()
): string => {
  const prefijo = tipo === 'importacion_aerea' ? 'RTA' : 'RET';
  const num = String(correlativo).padStart(4, '0');
  return `${prefijo}-${num}-${año}`;
};
```

### 6.3 Agregar código en los controllers

**Patrón para módulos maestros** (categorías, bodegas, etc.):
```typescript
// En el SELECT, agregar campo calculado:
import { codigoCategoria } from '../utils/nomenclatura';

// Al devolver la data, mapear:
const data = rows.map(row => ({
  ...row,
  codigo: codigoCategoria(row.id_categoria),
}));
res.json({ ok: true, data });
```

**Patrón para módulos de personas** (clientes, proveedores):
```typescript
// Al crear, generar código:
import { codigoCliente } from '../utils/nomenclatura';

// Después del INSERT, actualizar con el código:
const { rows } = await pool.query(
  `INSERT INTO clientes (...) VALUES (...) RETURNING id_cliente`
);
const id = rows[0].id_cliente;
await pool.query(
  `UPDATE clientes SET codigo = $1 WHERE id_cliente = $2`,
  [codigoCliente(id), id]
);
```

**En ventas (DTE — autogenerado):**
```typescript
import {
  generarCodigoGeneracion,
  generarNumeroControl,
  generarSelloRecepcion,
} from '../utils/nomenclatura';

// POST /ventas — al crear:
const codigoGen = generarCodigoGeneracion();
// ... INSERT INTO ventas ...
const id = rows[0].id_venta;
const numControl = generarNumeroControl(id, id_sucursal);
await pool.query(
  `UPDATE ventas SET codigo_generacion=$1, numero_control=$2 WHERE id_venta=$3`,
  [codigoGen, numControl, id]
);

// PUT /ventas/:id/completar — al completar:
const sello = generarSelloRecepcion(codigoGeneracion, new Date());
await pool.query(
  `UPDATE ventas SET estado='completada', sello_recepcion=$1 WHERE id_venta=$2`,
  [sello, id]
);
```

**En compras local (DTE — entrada manual del proveedor):**
```typescript
// POST /compras — campos DTE vienen del body (todos opcionales)
// El proveedor proporciona estos datos en su factura física/digital
const {
  id_proveedor, id_bodega, tipo_compra,
  codigo_generacion,  // opcional — lo da el proveedor
  numero_control,     // opcional — lo da el proveedor
  sello_recepcion,    // opcional — lo da el proveedor
  numero_factura,     // opcional para locales
  detalle
} = req.body;
// Guardar directamente en INSERT sin generar nada
```

**En compras importación (numero_importacion — autogenerado):**
```typescript
import { generarNumeroImportacion } from '../utils/nomenclatura';

// Obtener correlativo del año actual para ese tipo
const { rows: countRows } = await pool.query(
  `SELECT COUNT(*) as total FROM compras
   WHERE tipo_compra = $1
   AND EXTRACT(YEAR FROM fecha) = $2`,
  [tipo_compra, new Date().getFullYear()]
);
const correlativo = Number(countRows[0].total) + 1;
const numeroImportacion = generarNumeroImportacion(
  tipo_compra as 'importacion_aerea' | 'importacion_maritima',
  correlativo
);
// Incluir numero_importacion en el INSERT
```

---

## 7. Cambios en el Frontend React

### 7.1 Mostrar código en tablas

Todas las tablas deben mostrar el `codigo` como primera columna visible:

```tsx
// Ejemplo en ClientesPage DataTable columns:
{ key: 'codigo',  label: 'Código',  render: (row) => (
  <span className="font-mono text-[#A29BFE] text-sm">{row.codigo}</span>
)}
```

### 7.2 Formulario de compras — selector de tipo y campos condicionales

```tsx
// En ComprasPage modal crear:
<select name="tipo_compra" className="input-neumorphic">
  <option value="local">Local (DTE)</option>
  <option value="importacion_aerea">Importación Aérea (RTA)</option>
  <option value="importacion_maritima">Importación Marítima (RET)</option>
</select>

// Si tipo = local: mostrar campos DTE opcionales (los da el proveedor)
{tipo_compra === 'local' && (
  <>
    <input name="codigo_generacion" placeholder="Código de generación (opcional)" />
    <input name="numero_control" placeholder="Número de control (opcional)" />
    <input name="sello_recepcion" placeholder="Sello de recepción (opcional)" />
    <input name="numero_factura" placeholder="Número de factura (opcional)" />
  </>
)}

// Si tipo = importacion_*: solo numero_factura, numero_importacion lo genera el backend
{(tipo_compra === 'importacion_aerea' || tipo_compra === 'importacion_maritima') && (
  <input name="numero_factura" placeholder="Número de factura" />
  // numero_importacion: se muestra como texto informativo después de crear
  // Ejemplo: "Se generará: RTA-0001-2026"
)}
```

### 7.3 Vista de venta completada — mostrar DTE

```tsx
// En detalle de venta completada:
<div className="glass-card-3d">
  <h3>Documento Tributario Electrónico</h3>
  <div className="grid grid-cols-1 gap-2">
    <div>
      <span className="text-white/40 text-xs">Código de Generación</span>
      <p className="font-mono text-sm text-[#A29BFE]">{venta.codigo_generacion}</p>
    </div>
    <div>
      <span className="text-white/40 text-xs">Número de Control</span>
      <p className="font-mono text-sm text-white">{venta.numero_control}</p>
    </div>
    <div>
      <span className="text-white/40 text-xs">Sello de Recepción</span>
      <p className="font-mono text-xs text-white/60 break-all">{venta.sello_recepcion ?? '—'}</p>
    </div>
  </div>
</div>
```

---

## 8. Instrucción para el Agente

```
Read Nomenclatura.md, Arquitectura.md and API.md before implementing.

Implement the full nomenclatura system:

STEP 1 — Backend utilities:
- Install uuid: npm install uuid && npm install -D @types/uuid
- Create src/utils/nomenclatura.ts with all functions from section 6.2

STEP 2 — Database migrations (already run in Supabase, just update controllers):
- Columns already added: codigo, codigo_generacion, numero_control, 
  sello_recepcion, tipo_compra, numero_importacion, numero_factura

STEP 3 — Update controllers:
- Maestros (categorias, bodegas, sucursales, vehiculos, roles):
  Add calculated codigo field in response (no DB column needed)
- Personas (usuarios, clientes, proveedores, productos):
  Generate and save codigo on INSERT using pool.query UPDATE
- Operativos (pedidos, logistica, entregas, reclamos, kardex):
  Generate and save codigo on INSERT
- Ventas: 
  On POST: generate codigo_generacion + numero_control
  On PUT /completar: generate sello_recepcion
- Compras local:
  On POST: generate codigo_generacion + numero_control
  On PUT /recibir: generate sello_recepcion
- Compras importacion:
  On POST: generate numero_importacion (RTA/RET + correlativo + año)
  numero_factura is optional (local) or stored as provided

STEP 4 — Update frontend React:
- All DataTable components: add codigo as first visible column
  Style: font-mono text-[#A29BFE]
- ComprasPage create modal: add tipo_compra selector (3 options)
  Show numero_factura field for all types (optional for local)
- VentasPage detail view: show DTE fields when estado=completada

Run npx tsc --noEmit on backend → 0 errors
Run npx tsc --noEmit on web → 0 errors
```

---

*Nomenclatura.md v1.0 — Códigos de negocio y DTE simulado*
