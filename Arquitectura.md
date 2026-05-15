# Arquitectura del Sistema — Cadena de Suministros

> **Versión:** 1.0  
> **Stack:** Node.js + TypeScript · PostgreSQL · React.js · Flutter  
> **Repositorio:** https://github.com/GadielVides/cadena-suministros

---

## Índice

1. [Visión General](#1-visión-general)
2. [Stack Tecnológico](#2-stack-tecnológico)
3. [Estructura del Repositorio](#3-estructura-del-repositorio)
4. [Base de Datos](#4-base-de-datos)
5. [Backend — Node.js + TypeScript](#5-backend--nodejs--typescript)
6. [Autenticación y Seguridad](#6-autenticación-y-seguridad)
7. [CRUD por Módulo](#7-crud-por-módulo)
8. [Flujo de Negocio](#8-flujo-de-negocio)
9. [GPS Tracking en Tiempo Real](#9-gps-tracking-en-tiempo-real)
10. [Frontend Web — React.js](#10-frontend-web--reactjs)
11. [App Móvil — Flutter](#11-app-móvil--flutter)
12. [Despliegue](#12-despliegue)
13. [Variables de Entorno](#13-variables-de-entorno)
14. [Convenciones de Código](#14-convenciones-de-código)

---

## 1. Visión General

Sistema de gestión de cadena de suministros orientado a **reventa** (sin manufactura). Cubre el ciclo completo:

```
Compra a Proveedor → Inventario (Kardex) → Venta → Pedido → Logística → Entrega con GPS
```

### Principios de diseño

- **Backend como única fuente de verdad**: ni el frontend web ni la app móvil tocan la base de datos directamente.
- **Seguridad por roles**: cada endpoint valida el rol del usuario mediante JWT.
- **Trazabilidad total**: todo movimiento de inventario queda registrado en el Kardex.
- **Tiempo real sin polling**: Supabase Realtime empuja cambios de GPS al frontend.
- **Offline-first en móvil**: Flutter guarda coordenadas localmente y sincroniza al recuperar señal.

---

## 2. Stack Tecnológico

| Capa | Tecnología | Hosting | Notas |
|---|---|---|---|
| Backend API | Node.js + Express + TypeScript | Railway | Puerto 3000 |
| Base de Datos | PostgreSQL 17 | Supabase | 23 tablas |
| Tiempo Real | Supabase Realtime | Supabase | Solo `tracking_gps` |
| Frontend Web | React.js + Tailwind CSS | Netlify | Panel administrativo |
| App Móvil | Flutter (Dart) | — | Solo repartidores |
| Mapas Web | Leaflet + OpenStreetMap | — | Sin costo |
| Mapas Móvil | flutter_map | — | Sin costo |
| Control de Versiones | GitHub | — | Monorepo |
| Almacenamiento Fotos | Supabase Storage | Supabase | Evidencia de entregas |

---

## 3. Estructura del Repositorio

```
cadena-suministros/
│
├── backend/                        # API REST — Node.js + TypeScript
│   ├── src/
│   │   ├── index.ts                # Entry point, configura Express
│   │   ├── docs/
│   │   │   └── swagger.ts           # Configuracion OpenAPI/Swagger
│   │   ├── db/
│   │   │   └── pool.ts             # Pool de conexiones PostgreSQL
│   │   ├── middlewares/
│   │   │   ├── auth.middleware.ts  # Verifica JWT y rol
│   │   │   └── error.middleware.ts # Manejo global de errores
│   │   ├── types/
│   │   │   └── express.d.ts        # Extensión del Request con usuario
│   │   ├── routes/
│   │   │   ├── auth.routes.ts
│   │   │   ├── roles.routes.ts
│   │   │   ├── sucursales.routes.ts
│   │   │   ├── vehiculos.routes.ts
│   │   │   ├── usuarios.routes.ts
│   │   │   ├── categorias.routes.ts
│   │   │   ├── productos.routes.ts
│   │   │   ├── bodegas.routes.ts
│   │   │   ├── inventario.routes.ts
│   │   │   ├── kardex.routes.ts
│   │   │   ├── proveedores.routes.ts
│   │   │   ├── compras.routes.ts
│   │   │   ├── clientes.routes.ts
│   │   │   ├── ventas.routes.ts
│   │   │   ├── pedidos.routes.ts
│   │   │   ├── logistica.routes.ts
│   │   │   ├── entregas.routes.ts
│   │   │   ├── tracking.routes.ts
│   │   │   ├── tracking-gps.routes.ts
│   │   │   └── reclamos.routes.ts
│   │   └── controllers/
│   │       ├── auth.controller.ts
│   │       ├── roles.controller.ts
│   │       ├── sucursales.controller.ts
│   │       ├── vehiculos.controller.ts
│   │       ├── usuarios.controller.ts
│   │       ├── categorias.controller.ts
│   │       ├── productos.controller.ts
│   │       ├── bodegas.controller.ts
│   │       ├── inventario.controller.ts
│   │       ├── kardex.controller.ts
│   │       ├── proveedores.controller.ts
│   │       ├── compras.controller.ts
│   │       ├── clientes.controller.ts
│   │       ├── ventas.controller.ts
│   │       ├── pedidos.controller.ts
│   │       ├── logistica.controller.ts
│   │       ├── entregas.controller.ts
│   │       ├── tracking.controller.ts
│   │       ├── tracking-gps.controller.ts
│   │       └── reclamos.controller.ts
│   ├── .env                        # Variables de entorno (no se sube a GitHub)
│   ├── .env.example                # Plantilla de variables (sí se sube)
│   ├── package.json
│   └── tsconfig.json
│
├── web/                            # Panel administrativo — React.js
├── mobile/                         # App repartidor — Flutter
├── database/
│   └── BD_Cadena_de_suministro.sql # Script DDL completo
├── .gitignore
└── Arquitectura.md                 # Este archivo
```

---

## 4. Base de Datos

### Grupos funcionales (23 tablas)

```
GRUPO 1 — Usuarios y Estructura
  roles · sucursales · vehiculos · usuarios

GRUPO 2 — Productos
  categorias · productos

GRUPO 3 — Bodegas e Inventario
  bodegas · inventario · kardex

GRUPO 4 — Proveedores y Compras
  proveedores · compras · detalle_compras

GRUPO 5 — Clientes, Ventas y Pedidos
  clientes · ventas · detalle_ventas · pedidos

GRUPO 6 — Logística y Entregas
  logistica · entregas · entrega_fotos · entrega_coordenadas · tracking_gps

GRUPO 7 — Tracking de Estados
  tracking

GRUPO 8 — Reclamos
  reclamos
```

### Roles del sistema (tabla `roles`)

| id_rol | nombre | Descripción |
|---|---|---|
| 1 | admin | Acceso total al sistema |
| 2 | vendedor | Gestiona clientes, ventas y pedidos |
| 3 | bodeguero | Gestiona inventario y compras |
| 4 | repartidor | Solo accede desde la app móvil |

### Regla del Kardex

Cada vez que el stock cambia, el backend **obligatoriamente** inserta una fila en `kardex`:

```
Compra recibida   → movimiento_tipo: 'entrada', motivo: 'compra'
Venta completada  → movimiento_tipo: 'salida',  motivo: 'venta'
Ajuste manual     → movimiento_tipo: 'ajuste',  motivo: 'ajuste'
```

---

## 5. Backend — Node.js + TypeScript

### Archivos base

#### `src/db/pool.ts`
Pool de conexiones a PostgreSQL usando la librería `pg`.

#### `src/index.ts`
- Carga variables de entorno con `dotenv`
- Configura middlewares globales: `cors`, `express.json()`
- Monta todas las rutas bajo el prefijo `/api/v1`
- Registra el middleware global de errores al final
- Expone `GET /health` para verificar estado del servidor y DB
- Expone `GET /api/docs` (Swagger UI) y `GET /api/docs.json` (OpenAPI JSON)

#### `src/docs/swagger.ts`
- Configura OpenAPI 3.0 con BearerAuth
- Define servidor base `/api/v1` y respuestas estandar

#### `src/types/express.d.ts`
Extiende el tipo `Request` de Express para agregar el usuario autenticado:
```typescript
declare global {
  namespace Express {
    interface Request {
      usuario?: {
        id_usuario: number;
        id_rol: number;
        id_sucursal: number | null;
      };
    }
  }
}

export {};
```

### Documentacion API (Swagger)

La documentacion OpenAPI se genera desde los comentarios `@openapi` en rutas.

- UI: `/api/docs`
- JSON: `/api/docs.json`

### Patrón de rutas y controladores

Cada módulo sigue el mismo patrón:

```
routes/modulo.routes.ts
  └── define método HTTP + path + middlewares + controlador

controllers/modulo.controller.ts
  └── contiene la lógica: query SQL → respuesta JSON
```

### Respuestas estándar de la API

**Éxito:**
```json
{
  "ok": true,
  "data": { ... }
}
```

**Error:**
```json
{
  "ok": false,
  "mensaje": "Descripción del error"
}
```

**Lista paginada:**
```json
{
  "ok": true,
  "data": [ ... ],
  "total": 100,
  "pagina": 1,
  "limite": 20
}
```

---

## 6. Autenticación y Seguridad

### Flujo de autenticación

```
1. POST /api/v1/auth/login
   Body: { email, password }

2. Backend busca usuario por email
3. Compara password con bcryptjs (hash en DB)
4. Si válido → genera JWT con payload:
   { id_usuario, id_rol, id_sucursal, iat, exp }

5. Responde con:
   { token, refresh_token, usuario: { nombre, rol } }

6. Cliente guarda token y lo envía en cada petición:
   Header: Authorization: Bearer <token>
```

### Tokens

| Token | Duración | Uso |
|---|---|---|
| Access Token (JWT) | 15 minutos (admin/vendedor/bodeguero) | Peticiones normales |
| Access Token (JWT) | 30 días (repartidor) | App móvil siempre activa |
| Refresh Token | 7 días | Renovar access token silenciosamente |

### Endpoints de Auth

| Método | Endpoint | Descripción |
|---|---|---|
| POST | `/api/v1/auth/login` | Login, devuelve tokens |
| POST | `/api/v1/auth/refresh` | Renueva access token con refresh token |
| POST | `/api/v1/auth/logout` | Invalida refresh token |
| GET | `/api/v1/auth/me` | Devuelve datos del usuario autenticado |

### Middleware de autenticación (`auth.middleware.ts`)

```
verificarToken(req, res, next)
  └── Lee header Authorization
  └── Verifica firma JWT con JWT_SECRET
  └── Inyecta req.usuario
  └── Si inválido → 401 Unauthorized

verificarRol(...roles: number[])
  └── Middleware factory
  └── Verifica que req.usuario.id_rol esté en la lista
  └── Si no tiene permiso → 403 Forbidden
```

### Uso en rutas

```typescript
// Solo admin
router.delete('/:id', verificarToken, verificarRol(1), eliminarProducto);

// Admin y vendedor
router.get('/', verificarToken, verificarRol(1, 2), listarProductos);

// Admin, vendedor y bodeguero
router.get('/:id', verificarToken, verificarRol(1, 2, 3), obtenerProducto);

// Repartidor (app móvil)
router.post('/gps', verificarToken, verificarRol(4), actualizarGPS);
```

---

## 7. CRUD por Módulo

Prefijo base de todos los endpoints: `/api/v1`

---

### 7.1 Auth
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| POST | `/auth/login` | Público | Login |
| POST | `/auth/refresh` | Público | Renovar token |
| POST | `/auth/logout` | Autenticado | Cerrar sesión |
| GET | `/auth/me` | Autenticado | Perfil propio |

---

### 7.2 Roles
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/roles` | Admin(1) | Listar roles |
| GET | `/roles/:id` | Admin(1) | Obtener rol |
| POST | `/roles` | Admin(1) | Crear rol |
| PUT | `/roles/:id` | Admin(1) | Actualizar rol |
| DELETE | `/roles/:id` | Admin(1) | Eliminar rol |

---

### 7.3 Sucursales
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/sucursales` | Admin(1) | Listar sucursales |
| GET | `/sucursales/:id` | Admin(1) | Obtener sucursal |
| POST | `/sucursales` | Admin(1) | Crear sucursal |
| PUT | `/sucursales/:id` | Admin(1) | Actualizar sucursal |
| DELETE | `/sucursales/:id` | Admin(1) | Desactivar (soft delete) |

---

### 7.4 Vehículos
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/vehiculos` | Admin(1) | Listar vehículos |
| GET | `/vehiculos/:id` | Admin(1) | Obtener vehículo |
| POST | `/vehiculos` | Admin(1) | Crear vehículo |
| PUT | `/vehiculos/:id` | Admin(1) | Actualizar vehículo |
| DELETE | `/vehiculos/:id` | Admin(1) | Desactivar vehículo |

---

### 7.5 Usuarios
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/usuarios` | Admin(1) | Listar usuarios |
| GET | `/usuarios/:id` | Admin(1) | Obtener usuario |
| POST | `/usuarios` | Admin(1) | Crear usuario (hashea password) |
| PUT | `/usuarios/:id` | Admin(1) | Actualizar usuario |
| PUT | `/usuarios/:id/password` | Admin(1) | Cambiar contraseña |
| DELETE | `/usuarios/:id` | Admin(1) | Desactivar usuario |

---

### 7.6 Categorías
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/categorias` | Admin(1), Vendedor(2), Bodeguero(3) | Listar |
| GET | `/categorias/:id` | Admin(1), Vendedor(2), Bodeguero(3) | Obtener |
| POST | `/categorias` | Admin(1) | Crear |
| PUT | `/categorias/:id` | Admin(1) | Actualizar |
| DELETE | `/categorias/:id` | Admin(1) | Eliminar |

---

### 7.7 Productos
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/productos` | Admin(1), Vendedor(2), Bodeguero(3) | Listar con paginación |
| GET | `/productos/:id` | Admin(1), Vendedor(2), Bodeguero(3) | Obtener producto |
| POST | `/productos` | Admin(1), Bodeguero(3) | Crear producto |
| PUT | `/productos/:id` | Admin(1), Bodeguero(3) | Actualizar producto |
| DELETE | `/productos/:id` | Admin(1) | Desactivar producto |

---

### 7.8 Bodegas
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/bodegas` | Admin(1), Bodeguero(3) | Listar bodegas |
| GET | `/bodegas/:id` | Admin(1), Bodeguero(3) | Obtener bodega |
| POST | `/bodegas` | Admin(1) | Crear bodega |
| PUT | `/bodegas/:id` | Admin(1) | Actualizar bodega |
| DELETE | `/bodegas/:id` | Admin(1) | Desactivar bodega |

---

### 7.9 Inventario
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/inventario` | Admin(1), Bodeguero(3) | Listar todo el inventario |
| GET | `/inventario/bodega/:id_bodega` | Admin(1), Bodeguero(3) | Inventario de una bodega |
| GET | `/inventario/stock-bajo` | Admin(1), Bodeguero(3) | Productos bajo stock mínimo |
| GET | `/inventario/:id` | Admin(1), Bodeguero(3) | Obtener registro |
| POST | `/inventario` | Admin(1), Bodeguero(3) | Crear registro de inventario |
| PUT | `/inventario/:id` | Admin(1), Bodeguero(3) | Actualizar stock mínimo/máximo |

> **Nota:** El stock (`cantidad`) no se edita directamente. Solo cambia mediante compras, ventas o ajustes que generan movimiento en Kardex.

---

### 7.10 Kardex
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/kardex` | Admin(1), Bodeguero(3) | Listar movimientos (paginado) |
| GET | `/kardex/inventario/:id_inventario` | Admin(1), Bodeguero(3) | Historial de un producto/bodega |
| POST | `/kardex/ajuste` | Admin(1), Bodeguero(3) | Registrar ajuste manual de stock |

> **Nota:** Las entradas por compra y salidas por venta las genera el backend automáticamente. El endpoint `/ajuste` es solo para correcciones manuales.

---

### 7.11 Proveedores
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/proveedores` | Admin(1), Bodeguero(3) | Listar proveedores |
| GET | `/proveedores/:id` | Admin(1), Bodeguero(3) | Obtener proveedor |
| POST | `/proveedores` | Admin(1), Bodeguero(3) | Crear proveedor |
| PUT | `/proveedores/:id` | Admin(1), Bodeguero(3) | Actualizar proveedor |
| DELETE | `/proveedores/:id` | Admin(1) | Desactivar proveedor |

---

### 7.12 Compras
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/compras` | Admin(1), Bodeguero(3) | Listar compras |
| GET | `/compras/:id` | Admin(1), Bodeguero(3) | Obtener compra con detalle |
| POST | `/compras` | Admin(1), Bodeguero(3) | Crear compra con detalle |
| PUT | `/compras/:id/recibir` | Admin(1), Bodeguero(3) | Marcar como recibida → actualiza inventario + kardex |
| PUT | `/compras/:id/cancelar` | Admin(1) | Cancelar compra pendiente |

> **Flujo al recibir compra:**
> 1. Cambia `estado` a `'recibida'`
> 2. Por cada ítem en `detalle_compras`: incrementa `inventario.cantidad`
> 3. Inserta fila en `kardex` (entrada, motivo: compra)

---

### 7.13 Clientes
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/clientes` | Admin(1), Vendedor(2) | Listar clientes |
| GET | `/clientes/:id` | Admin(1), Vendedor(2) | Obtener cliente |
| POST | `/clientes` | Admin(1), Vendedor(2) | Crear cliente |
| PUT | `/clientes/:id` | Admin(1), Vendedor(2) | Actualizar cliente |
| DELETE | `/clientes/:id` | Admin(1) | Desactivar cliente |

---

### 7.14 Ventas
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/ventas` | Admin(1), Vendedor(2) | Listar ventas |
| GET | `/ventas/:id` | Admin(1), Vendedor(2) | Obtener venta con detalle |
| POST | `/ventas` | Admin(1), Vendedor(2) | Crear venta → descuenta stock + kardex |
| PUT | `/ventas/:id/completar` | Admin(1), Vendedor(2) | Marcar completada |
| PUT | `/ventas/:id/cancelar` | Admin(1) | Cancelar → devuelve stock + kardex |

> **Flujo al crear venta:**
> 1. Verifica stock disponible por cada producto
> 2. Inserta en `ventas` y `detalle_ventas`
> 3. Descuenta `inventario.cantidad` por cada ítem
> 4. Inserta fila en `kardex` (salida, motivo: venta)
> 5. Crea automáticamente el registro en `pedidos` (estado: pendiente)

---

### 7.15 Pedidos
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/pedidos` | Admin(1), Vendedor(2) | Listar pedidos |
| GET | `/pedidos/:id` | Admin(1), Vendedor(2), Repartidor(4) | Obtener pedido |
| PUT | `/pedidos/:id/estado` | Admin(1) | Cambiar estado manualmente |

---

### 7.16 Logística
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/logistica` | Admin(1) | Listar asignaciones |
| GET | `/logistica/:id` | Admin(1), Repartidor(4) | Obtener asignación |
| POST | `/logistica` | Admin(1) | Asignar repartidor + vehículo a pedido |
| PUT | `/logistica/:id/estado` | Admin(1), Repartidor(4) | Cambiar estado |
| GET | `/logistica/repartidor/:id_usuario` | Repartidor(4) | Mis entregas activas |

---

### 7.17 Entregas
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/entregas/:id` | Admin(1), Repartidor(4) | Obtener entrega |
| PUT | `/entregas/:id/iniciar` | Repartidor(4) | Registrar inicio de ruta |
| PUT | `/entregas/:id/completar` | Repartidor(4) | Registrar entrega + receptor |
| POST | `/entregas/:id/fotos` | Repartidor(4) | Subir foto de evidencia (URL Supabase Storage) |
| POST | `/entregas/:id/coordenadas` | Repartidor(4) | Guardar punto del historial de ruta |

---

### 7.18 Tracking GPS (Tiempo Real)
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| PUT | `/tracking-gps` | Repartidor(4) | Actualizar posición actual (upsert) |
| GET | `/tracking-gps` | Admin(1) | Ver posición actual de todos los repartidores |
| GET | `/tracking-gps/:id_usuario` | Admin(1) | Ver posición de un repartidor |

> **Nota:** La app Flutter hace `PUT /tracking-gps` cada 10 segundos. Supabase Realtime detecta el cambio en la tabla `tracking_gps` y lo empuja al frontend React sin necesidad de polling.

---

### 7.19 Tracking de Estados
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/tracking/pedido/:id_pedido` | Admin(1), Vendedor(2), Repartidor(4) | Historial de estados de un pedido |
| POST | `/tracking` | Admin(1), Repartidor(4) | Registrar nuevo estado |

---

### 7.20 Reclamos
| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| GET | `/reclamos` | Admin(1) | Listar reclamos |
| GET | `/reclamos/:id` | Admin(1), Vendedor(2) | Obtener reclamo |
| POST | `/reclamos` | Admin(1), Vendedor(2) | Crear reclamo |
| PUT | `/reclamos/:id/estado` | Admin(1) | Cambiar estado del reclamo |

---

## 8. Flujo de Negocio

### Flujo completo de una venta con entrega

```
[Vendedor - Web]
  POST /ventas
    → Verifica stock
    → Inserta ventas + detalle_ventas
    → Descuenta inventario
    → Inserta kardex (salida)
    → Crea pedido (estado: pendiente)

[Admin - Web]
  POST /logistica
    → Asigna repartidor + vehículo al pedido
    → Pedido pasa a estado: en_camino
    → Se crea registro en entregas

[Repartidor - App Flutter]
  PUT /entregas/:id/iniciar
    → Registra fecha_inicio_ruta

  PUT /tracking-gps  (cada 10 segundos)
    → Actualiza latitud/longitud en tracking_gps
    → Supabase Realtime → Web actualiza mapa en vivo

  POST /entregas/:id/coordenadas  (puntos del historial)
    → Guarda ruta recorrida en entrega_coordenadas

  PUT /entregas/:id/completar
    → Registra nombre_receptor, observaciones
    → Pedido pasa a estado: entregado
    → Logística pasa a estado: completado

  POST /entregas/:id/fotos
    → Sube URL de foto de evidencia a entrega_fotos
```

---

## 9. GPS Tracking en Tiempo Real

```
Flutter App
  └── Obtiene coordenadas GPS del dispositivo
  └── Si hay conexión → PUT /api/v1/tracking-gps (cada 10s)
  └── Si no hay conexión → guarda en SQLite/Hive local
  └── Al recuperar conexión → sincroniza cola pendiente

Backend Node.js
  └── Recibe coordenadas
  └── Hace UPSERT en tracking_gps (una fila por repartidor)

Supabase Realtime
  └── Detecta cambio en tracking_gps
  └── Emite evento por WebSocket al frontend React

React Web
  └── Escucha canal Supabase Realtime
  └── Actualiza marcador en mapa Leaflet automáticamente
```

### Configuración Supabase Realtime

En el script SQL está comentado. Descomentar en Supabase:
```sql
ALTER PUBLICATION supabase_realtime ADD TABLE tracking_gps;
```

---

## 10. Frontend Web — React.js

> Desarrollo pendiente. Se construye en `/web`.

### Páginas principales

| Ruta | Rol | Descripción |
|---|---|---|
| `/login` | Todos | Autenticación |
| `/dashboard` | Admin | Resumen general |
| `/productos` | Admin, Bodeguero | CRUD productos |
| `/inventario` | Admin, Bodeguero | Stock por bodega |
| `/compras` | Admin, Bodeguero | Gestión de compras |
| `/ventas` | Admin, Vendedor | Gestión de ventas |
| `/pedidos` | Admin, Vendedor | Estado de pedidos |
| `/logistica` | Admin | Asignación de repartidores |
| `/mapa` | Admin | Mapa en vivo con GPS |
| `/reclamos` | Admin, Vendedor | Gestión de reclamos |
| `/usuarios` | Admin | CRUD usuarios |

---

## 11. App Móvil — Flutter

> Desarrollo pendiente. Se construye en `/mobile`.

### Pantallas principales

| Pantalla | Descripción |
|---|---|
| Login | Autenticación del repartidor |
| Mis Entregas | Lista de pedidos asignados |
| Detalle Entrega | Info del pedido + mapa de ruta |
| En Ruta | Activa GPS tracking, botón completar |
| Captura Foto | Evidencia de entrega |

### Paquetes Flutter clave

| Paquete | Uso |
|---|---|
| `flutter_map` | Mapa con OpenStreetMap |
| `geolocator` | GPS del dispositivo |
| `sqflite` o `hive` | Almacenamiento offline |
| `dio` | Cliente HTTP |
| `flutter_secure_storage` | Guardar JWT de forma segura |

---

## 12. Despliegue

### Backend → Railway

```
Root Directory:   backend
Build Command:    npm run build
Start Command:    npm start
```

Variables de entorno: configurar en el panel de Railway (ver sección 13).

### Frontend → Netlify

```
Base directory:   web
Build command:    npm run build
Publish directory: web/dist
```

### Base de Datos → Supabase

1. Crear proyecto en supabase.com
2. Ir a SQL Editor
3. Ejecutar `database/BD_Cadena_de_suministro.sql`
4. Descomentar: `ALTER PUBLICATION supabase_realtime ADD TABLE tracking_gps;`
5. Copiar credenciales de conexión al `.env` del backend

---

## 13. Variables de Entorno

### `backend/.env.example`

```env
# Servidor
PORT=3000

# Base de Datos (local)
DB_HOST=localhost
DB_PORT=5433
DB_NAME=cadena_suministros
DB_USER=postgres
DB_PASSWORD=

# Base de Datos (Supabase — producción)
# DB_HOST=db.xxxx.supabase.co
# DB_PORT=5432
# DB_NAME=postgres
# DB_USER=postgres
# DB_PASSWORD=

# JWT
JWT_SECRET=cambia_esto_por_una_clave_muy_larga_y_segura
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
JWT_REPARTIDOR_EXPIRES_IN=30d

# Supabase Storage (para fotos de evidencia)
SUPABASE_URL=https://xxxx.supabase.co
SUPABASE_ANON_KEY=
```

---

## 14. Convenciones de Código

### Commits (Conventional Commits)

```
feat:     nueva funcionalidad
fix:      corrección de bug
chore:    tareas de configuración
docs:     documentación
refactor: refactorización sin cambio de funcionalidad
test:     pruebas
```

Ejemplos:
```
feat: agregar CRUD de productos
fix: corregir descuento de stock en cancelación de venta
chore: configurar variables de entorno para Railway
docs: actualizar Arquitectura.md con endpoints de reclamos
```

### Nomenclatura

| Elemento | Convención | Ejemplo |
|---|---|---|
| Archivos | kebab-case | `auth.controller.ts` |
| Variables/funciones | camelCase | `obtenerProducto` |
| Tipos/Interfaces TS | PascalCase | `ProductoRow` |
| Tablas DB | snake_case | `detalle_ventas` |
| Endpoints | kebab-case | `/tracking-gps` |

### Estructura de un controlador

```typescript
// Siempre async/await
// Siempre try/catch
// Siempre respuesta estándar { ok, data } o { ok, mensaje }
// Nunca lógica de negocio en las rutas

export const listarProductos = async (req: Request, res: Response) => {
  try {
    const { rows } = await pool.query('SELECT * FROM productos WHERE activo = true');
    res.json({ ok: true, data: rows });
  } catch (error) {
    res.status(500).json({ ok: false, mensaje: 'Error al obtener productos' });
  }
};
```

---

*Última actualización: Mayo 2026*
