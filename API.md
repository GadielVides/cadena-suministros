# API - Cadena de Suministros

Este documento es un tutorial practico para usar todos los endpoints del backend.

## 1) Base URL

En desarrollo:
- Base: http://localhost:3000/api/v1
- Swagger UI: http://localhost:3000/api/docs
- Swagger JSON: http://localhost:3000/api/docs.json

## 2) Formato de respuesta

Exito:
```json
{
  "ok": true,
  "data": { "...": "..." }
}
```

Error:
```json
{
  "ok": false,
  "mensaje": "Descripcion del error"
}
```

Listas paginadas:
```json
{
  "ok": true,
  "data": ["..."],
  "total": 100,
  "pagina": 1,
  "limite": 20
}
```

## 3) Autenticacion con JWT (token)

### 3.0 Registro publico

Endpoint:
- POST /auth/register

Body:
```json
{
  "nombre": "Maria",
  "apellido": "Lopez",
  "email": "maria@correo.com",
  "password": "123456",
  "id_rol": 2
}
```

Respuesta:
```json
{
  "ok": true,
  "data": {
    "token": "<JWT>",
    "refresh_token": "<REFRESH>",
    "usuario": {
      "id_usuario": 10,
      "id_rol": 2,
      "id_sucursal": null,
      "nombre": "Maria",
      "apellido": "Lopez",
      "email": "maria@correo.com"
    }
  }
}
```

### 3.1 Login

Endpoint:
- POST /auth/login

Body:
```json
{
  "email": "admin@correo.com",
  "password": "123456"
}
```

Respuesta:
```json
{
  "ok": true,
  "data": {
    "token": "<JWT>",
    "refresh_token": "<REFRESH>",
    "usuario": {
      "id_usuario": 1,
      "nombre": "Admin",
      "id_rol": 1,
      "id_sucursal": null
    }
  }
}
```

### 3.2 Usar el token en cada request

Header obligatorio:
```
Authorization: Bearer <JWT>
```

### 3.3 Refresh token

Endpoint:
- POST /auth/refresh

Body:
```json
{
  "refresh_token": "<REFRESH>"
}
```

### 3.4 Logout

Endpoint:
- POST /auth/logout

Body:
```json
{
  "refresh_token": "<REFRESH>"
}
```

### 3.5 Perfil actual

Endpoint:
- GET /auth/me

Header:
```
Authorization: Bearer <JWT>
```

## 4) Roles y permisos

Roles:
- 1: admin
- 2: vendedor
- 3: bodeguero
- 4: repartidor

Cada endpoint valida el rol con JWT. Si no tienes permiso recibes 403.

## 5) Endpoints por modulo

Las rutas listadas a continuacion asumen base `/api/v1`.

### 5.1 Roles (admin)
- GET /roles
- GET /roles/:id
- POST /roles
- PUT /roles/:id
- DELETE /roles/:id

Ejemplo crear:
```json
{
  "nombre": "auditor",
  "descripcion": "Solo lectura"
}
```

### 5.2 Sucursales (admin)
- GET /sucursales
- GET /sucursales/:id
- POST /sucursales
- PUT /sucursales/:id
- DELETE /sucursales/:id

Ejemplo crear:
```json
{
  "nombre": "Sucursal Centro",
  "direccion": "Calle 1",
  "telefono": "555-1234"
}
```

### 5.3 Vehiculos (admin)
- GET /vehiculos
- GET /vehiculos/:id
- POST /vehiculos
- PUT /vehiculos/:id
- DELETE /vehiculos/:id

Ejemplo crear:
```json
{
  "placa": "P123ABC",
  "marca": "Toyota",
  "modelo": "Hilux"
}
```

### 5.4 Usuarios (admin)
- GET /usuarios
- GET /usuarios/:id
- POST /usuarios
- PUT /usuarios/:id
- PUT /usuarios/:id/password
- DELETE /usuarios/:id

Ejemplo crear:
```json
{
  "id_rol": 2,
  "id_sucursal": 1,
  "nombre": "Juan",
  "email": "juan@correo.com",
  "password": "123456"
}
```

### 5.5 Categorias (admin, vendedor, bodeguero)
- GET /categorias
- GET /categorias/:id
- POST /categorias
- PUT /categorias/:id
- DELETE /categorias/:id

Ejemplo crear:
```json
{
  "nombre": "Bebidas",
  "descripcion": "Productos liquidos"
}
```

### 5.6 Productos (admin, vendedor, bodeguero)
- GET /productos?pagina=1&limite=20
- GET /productos/:id
- POST /productos
- PUT /productos/:id
- DELETE /productos/:id

Ejemplo crear:
```json
{
  "nombre": "Agua",
  "descripcion": "Agua 600ml",
  "precio_venta": 1.5,
  "precio_costo": 0.8,
  "id_categoria": 1
}
```

### 5.7 Bodegas (admin, bodeguero)
- GET /bodegas
- GET /bodegas/:id
- POST /bodegas
- PUT /bodegas/:id
- DELETE /bodegas/:id

Ejemplo crear:
```json
{
  "nombre": "Bodega Central",
  "ubicacion": "Zona Industrial",
  "id_sucursal": 1
}
```

### 5.8 Inventario (admin, bodeguero)
- GET /inventario
- GET /inventario/:id
- GET /inventario/bodega/:id_bodega
- GET /inventario/stock-bajo?min=10
- POST /inventario
- PUT /inventario/:id
- DELETE /inventario/:id

Ejemplo crear:
```json
{
  "id_producto": 1,
  "id_bodega": 1,
  "cantidad": 100,
  "stock_minimo": 10
}
```

### 5.9 Kardex (admin, bodeguero)
- GET /kardex?pagina=1&limite=20
- GET /kardex/inventario/:id_inventario
- POST /kardex/ajuste

Ejemplo ajuste:
```json
{
  "id_inventario": 1,
  "tipo_movimiento": "ajuste",
  "cantidad": 5,
  "motivo": "correccion",
  "id_usuario": 1
}
```

### 5.10 Proveedores (admin, bodeguero)
- GET /proveedores
- GET /proveedores/:id
- POST /proveedores
- PUT /proveedores/:id
- DELETE /proveedores/:id

Ejemplo crear:
```json
{
  "nombre": "Proveedor ABC",
  "contacto": "Luis",
  "telefono": "555-7890",
  "email": "abc@proveedor.com",
  "direccion": "Zona 5"
}
```

### 5.11 Compras (admin, bodeguero)
- GET /compras
- GET /compras/:id
- POST /compras
- PUT /compras/:id/recibir
- PUT /compras/:id/cancelar

Ejemplo crear compra:
```json
{
  "id_proveedor": 1,
  "id_bodega": 1,
  "detalle": [
    { "id_producto": 1, "cantidad": 10, "precio_unitario": 1.2 },
    { "id_producto": 2, "cantidad": 5, "precio_unitario": 2.5 }
  ]
}
```

Ejemplo recibir compra:
```json
{
  "id_bodega": 1
}
```

### 5.12 Clientes (admin, vendedor)
- GET /clientes
- GET /clientes/:id
- POST /clientes
- PUT /clientes/:id
- DELETE /clientes/:id

Ejemplo crear:
```json
{
  "nombre": "Maria",
  "apellido": "Lopez",
  "email": "maria@correo.com",
  "telefono": "555-0000",
  "direccion": "Zona 1"
}
```

### 5.13 Ventas (admin, vendedor)
- GET /ventas?pagina=1&limite=20
- GET /ventas/:id
- POST /ventas
- PUT /ventas/:id/completar
- PUT /ventas/:id/cancelar

Ejemplo crear venta:
```json
{
  "id_cliente": 1,
  "id_sucursal": 1,
  "id_bodega": 1,
  "direccion_entrega": "Zona 10",
  "detalle": [
    { "id_producto": 1, "cantidad": 2, "precio_unitario": 1.5, "costo_unitario": 0.8 }
  ]
}
```

Ejemplo cancelar venta:
```json
{
  "id_bodega": 1
}
```

### 5.14 Pedidos (admin, vendedor)
- GET /pedidos
- GET /pedidos/:id
- POST /pedidos
- PUT /pedidos/:id/aprobar
- PUT /pedidos/:id/despachar
- PUT /pedidos/:id/cancelar

Ejemplo crear:
```json
{
  "id_venta": 1
}
```

### 5.15 Logistica (admin)
- GET /logistica
- GET /logistica/:id
- POST /logistica
- PUT /logistica/:id
- DELETE /logistica/:id

Ejemplo crear:
```json
{
  "id_pedido": 1,
  "id_vehiculo": 1,
  "id_usuario": 10,
  "fecha_programada": "2026-05-15T10:00:00.000Z",
  "observaciones": "Ruta preferida"
}
```

### 5.16 Entregas (admin, repartidor)
- GET /entregas
- GET /entregas/:id
- POST /entregas
- PUT /entregas/:id
- DELETE /entregas/:id

Ejemplo crear:
```json
{
  "id_logistica": 1,
  "fecha_salida": "2026-05-15T12:00:00.000Z",
  "observaciones": "Salida en tiempo"
}
```

### 5.17 Tracking GPS (repartidor)
- GET /tracking-gps
- GET /tracking-gps/:id
- POST /tracking-gps
- PUT /tracking-gps/:id
- DELETE /tracking-gps/:id

Ejemplo crear:
```json
{
  "id_entrega": 1,
  "latitud": 14.6349,
  "longitud": -90.5069
}
```

### 5.18 Tracking de estados (admin, repartidor)
- GET /tracking
- GET /tracking/:id
- POST /tracking
- PUT /tracking/:id
- DELETE /tracking/:id

Ejemplo crear:
```json
{
  "id_entrega": 1,
  "estado": "en_ruta",
  "descripcion": "Salida de bodega"
}
```

### 5.19 Reclamos (admin, vendedor)
- GET /reclamos?pagina=1&limite=20
- GET /reclamos/:id
- POST /reclamos
- PUT /reclamos/:id
- DELETE /reclamos/:id

Ejemplo crear:
```json
{
  "id_cliente": 1,
  "id_venta": 1,
  "descripcion": "Producto defectuoso"
}
```

## 6) Consejos de uso

- Siempre usa el header Authorization con el token.
- Revisa /api/docs para ver ejemplos en Swagger.
- Si recibes 401, revisa el token o renuevalo con /auth/refresh.

## 7) Ejemplo rapido con curl

Login:
```
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@correo.com","password":"123456"}'
```

Listar productos:
```
curl -X GET "http://localhost:3000/api/v1/productos?pagina=1&limite=20" \
  -H "Authorization: Bearer <JWT>"
```
