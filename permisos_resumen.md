# Resumen de Permisos y Discrepancias de Acceso

Este documento detalla la configuración de acceso por rol en la aplicación web y la API de backend, identificando los bloqueos ("Sin permisos" - HTTP 403) que experimentan los roles **Vendedor (2)** y **Bodeguero (3)**.

---

## Matriz de Permisos (Frontend vs. Backend)

| Módulo / Ruta Web | Acceso Frontend | Operación Backend | Rol Admin (1) | Rol Vendedor (2) | Rol Bodeguero (3) | Estado / Conflicto |
| :--- | :--- | :--- | :---: | :---: | :---: | :--- |
| **Productos** (`/productos`) | Admin, Vendedor, Bodeguero | Listar / Ver<br>Crear / Editar<br>Eliminar | ✅<br>✅<br>✅ | ✅<br>✅<br>❌ | ✅<br>✅<br>❌ | **Resuelto:** Vendedor, Bodeguero y Admin pueden crear/editar productos. Eliminación exclusiva de Admin. |
| **Kardex** (`/kardex`) | Admin, Vendedor, Bodeguero | Listar / Ver<br>Ajustes | ✅<br>✅ | ✅<br>✅ | ✅<br>✅ | **Resuelto:** Todos los roles (Admin, Vendedor, Bodeguero) tienen acceso completo a ver y ajustar kardex. |
| **Logística** (`/logistica`) | Admin, Bodeguero | Listar / Ver<br>Obtener Detalle<br>Crear<br>Editar | ✅<br>✅ (o Repartidor)<br>✅<br>✅ | ❌<br>❌<br>❌<br>❌ | ✅<br>✅ (o Repartidor)<br>✅<br>✅ | **Resuelto:** Bodeguero y Admin tienen acceso de lectura y escritura en Logística. |
| **Vehículos** (`/vehiculos`) | Admin, Bodeguero | Listar<br>Ver Detalle / Crear / Editar | ✅<br>✅ | ❌<br>❌ | ✅<br>✅ | **Resuelto:** Bodeguero tiene permisos completos para listar, ver detalle y crear/editar vehículos. |
| **Bodegas** (`/bodegas`) | Admin, Bodeguero | Listar / Ver Detalle<br>Crear / Editar / Eliminar | ✅<br>✅ | ✅ (Lectura)<br>❌ | ✅<br>✅<br>❌ | **Resuelto:** Vendedor puede leer bodegas (necesario para POS). Bodeguero puede crear/editar bodegas. |
| **Categorías** (`/categorias`) | Admin, Vendedor, Bodeguero | Listar / Ver Detalle<br>Crear / Editar / Eliminar | ✅<br>✅ | ✅<br>❌ (403) | ✅<br>❌ (403) | **Restricción:** Vendedor y Bodeguero solo pueden leer categorías. Creación/Edición exclusiva de Admin. |
| **Pedidos** (`/pedidos`) | Admin, Vendedor | Listar<br>Ver Detalle<br>Editar / Estado | ✅<br>✅<br>✅ | ✅<br>✅<br>✅ | ❌<br>❌ (o Repartidor)<br>❌ | **Resuelto:** Vendedor y Admin pueden listar, ver detalles, editar y cambiar estado de los pedidos. |
| **Reclamos** (`/reclamos`) | Admin, Vendedor | Listar / Ver / Crear<br>Actualizar Estado | ✅<br>✅ | ✅<br>✅ | ❌<br>❌ | **Resuelto:** Vendedor ahora puede resolver y cambiar estados de reclamos. |
| **Inventario** (`/inventario`) | Admin, Vendedor, Bodeguero | Listar<br>Ver Detalle / Crear / Editar | ✅<br>✅ | ✅<br>✅ | ✅<br>✅ | **Resuelto:** Vendedor, Bodeguero y Admin tienen acceso completo a inventario. |
| **Clientes** (`/clientes`) | Admin, Vendedor | Listar / Ver / Crear / Editar<br>Eliminar | ✅<br>✅ | ✅<br>❌ (403) | ❌<br>❌ | Operación normal. Eliminación exclusiva de Admin. |
| **Ventas / POS** (`/ventas`, `/pos`) | Admin, Vendedor | Todo | ✅ | ✅ | ❌ | Operación normal. Bodeguero no tiene acceso. |
| **Compras** (`/compras`) | Admin, Bodeguero | Listar / Ver / Crear / Editar<br>Cancelar Compra | ✅<br>✅ | ❌<br>❌ | ✅<br>❌ (403) | Operación normal. Cancelar compras es exclusivo de Admin. |

---

## Estado de Implementación: Permisos Corregidos (Opción A)

Se han modificado las rutas del backend para igualar los accesos requeridos en el frontend.

### 1. Rol Vendedor (ID: 2)
*   **Productos**: Habilitado para listar, crear (`POST /`) y editar (`PUT /:id`).
*   **Kardex**: Habilitado para listar, ver por inventario y realizar ajustes manuales (`POST /ajuste`).
*   **Inventario**: Habilitado para listar, ver detalles, crear y actualizar registros.
*   **Bodegas**: Habilitado para listar y obtener detalles (necesario para el POS y Kardex).
*   **Ventas/POS**: Acceso completo a la creación y gestión de ventas.
*   **Reclamos**: Habilitado para crear reclamos y actualizar su estado (`PUT /:id/estado`).
*   **Pedidos**: Habilitado para listar, ver detalles, editar y actualizar estado (`PUT /:id` e `PUT /:id/estado`).


### 2. Rol Bodeguero (ID: 3)
*   **Logística**: Habilitado para listar, ver detalles, crear y actualizar asignaciones de logística.
*   **Vehículos**: Habilitado para listar, ver detalles y crear/actualizar vehículos.
*   **Bodegas**: Habilitado para crear y editar bodegas.
*   **Productos**: Habilitado para listar, crear y actualizar productos.
*   **Inventario**: Habilitado para listar, ver detalles, crear y actualizar registros.
