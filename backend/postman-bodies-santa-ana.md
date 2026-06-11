# Bodies para Postman - datos demo Santa Ana

Base URL: `http://localhost:3000/api/v1`

Orden recomendado:

1. Crear `roles` por SQL o con tu usuario admin ya existente.
2. Crear/usar un usuario admin y hacer login para obtener token.
3. Crear sucursales.
4. Crear categorias.
5. Crear bodegas.
6. Crear productos.
7. Crear inventario.
8. Crear proveedores.
9. Crear clientes.
10. Crear vehiculos.

Header para endpoints protegidos:

```txt
Authorization: Bearer TU_TOKEN
Content-Type: application/json
```

Nota sobre vehiculos: tu DDL define `vehiculos.tipo NOT NULL`, pero el controller actual de la API no inserta `tipo`. Aunque abajo incluyo `tipo`, si la API no se actualiza para usarlo, `POST /vehiculos` puede devolver 500.

## Sucursales

Endpoint: `POST /sucursales`

```json
[
  { "nombre": "Sucursal Metrocentro Santa Ana", "direccion": "Boulevard Los 44, frente a Metrocentro, Santa Ana", "telefono": "2440-1001" },
  { "nombre": "Sucursal Centro Historico", "direccion": "4a Calle Poniente y 6a Avenida Sur, Centro de Santa Ana", "telefono": "2440-1002" },
  { "nombre": "Sucursal El Palmar", "direccion": "Final 25 Calle Poniente, Colonia El Palmar, Santa Ana", "telefono": "2440-1003" }
]
```

## Categorias

Endpoint: `POST /categorias`

```json
[
  { "nombre": "Telefonos", "descripcion": "Smartphones y telefonos moviles" },
  { "nombre": "Laptops", "descripcion": "Computadoras portatiles para estudio y oficina" },
  { "nombre": "Componentes", "descripcion": "Piezas internas para PC y laptop" },
  { "nombre": "Perifericos", "descripcion": "Mouse, teclados, camaras y accesorios de entrada" },
  { "nombre": "Almacenamiento", "descripcion": "USB, discos duros, SSD y memorias" },
  { "nombre": "Redes", "descripcion": "Routers, switches, cables y adaptadores de red" },
  { "nombre": "Audio", "descripcion": "Audifonos, bocinas y microfonos" },
  { "nombre": "Accesorios", "descripcion": "Cargadores, fundas, cables y protectores" }
]
```

## Bodegas

Endpoint: `POST /bodegas`

Asume que las sucursales anteriores quedaron con `id_sucursal` 1, 2 y 3.

```json
[
  { "nombre": "Bodega Central El Palmar", "ubicacion": "Final 25 Calle Poniente, Colonia El Palmar, Santa Ana", "id_sucursal": 3 },
  { "nombre": "Bodega Metrocentro", "ubicacion": "Pasaje interno de carga, Boulevard Los 44, Santa Ana", "id_sucursal": 1 },
  { "nombre": "Bodega Centro Historico", "ubicacion": "6a Avenida Sur, entre 3a y 5a Calle Poniente, Santa Ana", "id_sucursal": 2 }
]
```

## Productos

Endpoint: `POST /productos`

Asume categorias con IDs 1 a 8 en el orden anterior.

```json
[
  { "nombre": "Samsung Galaxy A15 128GB", "descripcion": "Telefono Android 6GB RAM, color negro", "precio_venta": 189.99, "precio_costo": 155.00, "id_categoria": 1 },
  { "nombre": "Xiaomi Redmi Note 13 256GB", "descripcion": "Telefono Android 8GB RAM, color azul", "precio_venta": 249.99, "precio_costo": 205.00, "id_categoria": 1 },
  { "nombre": "Motorola Moto G54 128GB", "descripcion": "Telefono Android dual SIM", "precio_venta": 219.99, "precio_costo": 178.00, "id_categoria": 1 },
  { "nombre": "iPhone 12 64GB Reacondicionado", "descripcion": "Telefono iOS grado A", "precio_venta": 399.99, "precio_costo": 330.00, "id_categoria": 1 },
  { "nombre": "Tecno Spark 20 128GB", "descripcion": "Telefono Android economico", "precio_venta": 149.99, "precio_costo": 118.00, "id_categoria": 1 },
  { "nombre": "HP 15 Ryzen 5 512GB", "descripcion": "Laptop 15 pulgadas, 8GB RAM, SSD 512GB", "precio_venta": 579.99, "precio_costo": 495.00, "id_categoria": 2 },
  { "nombre": "Lenovo IdeaPad 3 i5", "descripcion": "Laptop Intel i5, 8GB RAM, SSD 512GB", "precio_venta": 629.99, "precio_costo": 535.00, "id_categoria": 2 },
  { "nombre": "Dell Latitude 5400 Reacondicionada", "descripcion": "Laptop empresarial i5, 16GB RAM", "precio_venta": 419.99, "precio_costo": 350.00, "id_categoria": 2 },
  { "nombre": "Acer Aspire 5 Ryzen 7", "descripcion": "Laptop 16GB RAM, SSD 1TB", "precio_venta": 749.99, "precio_costo": 650.00, "id_categoria": 2 },
  { "nombre": "Asus Vivobook 14", "descripcion": "Laptop compacta para estudiantes", "precio_venta": 529.99, "precio_costo": 445.00, "id_categoria": 2 },
  { "nombre": "Memoria RAM DDR4 8GB Kingston", "descripcion": "Modulo RAM para laptop 3200MHz", "precio_venta": 29.99, "precio_costo": 20.00, "id_categoria": 3 },
  { "nombre": "Memoria RAM DDR4 16GB Crucial", "descripcion": "Modulo RAM para PC 3200MHz", "precio_venta": 54.99, "precio_costo": 39.00, "id_categoria": 3 },
  { "nombre": "Fuente EVGA 600W", "descripcion": "Fuente de poder 80 Plus", "precio_venta": 69.99, "precio_costo": 52.00, "id_categoria": 3 },
  { "nombre": "Tarjeta Madre MSI B550M", "descripcion": "Motherboard AMD micro ATX", "precio_venta": 119.99, "precio_costo": 95.00, "id_categoria": 3 },
  { "nombre": "Procesador Ryzen 5 5600G", "descripcion": "Procesador AMD con graficos integrados", "precio_venta": 159.99, "precio_costo": 132.00, "id_categoria": 3 },
  { "nombre": "Mouse Logitech M185", "descripcion": "Mouse inalambrico compacto", "precio_venta": 14.99, "precio_costo": 8.50, "id_categoria": 4 },
  { "nombre": "Mouse Gamer Redragon Cobra", "descripcion": "Mouse RGB 10000 DPI", "precio_venta": 29.99, "precio_costo": 19.50, "id_categoria": 4 },
  { "nombre": "Teclado Logitech K120", "descripcion": "Teclado USB espanol", "precio_venta": 13.99, "precio_costo": 8.00, "id_categoria": 4 },
  { "nombre": "Teclado Mecanico Redragon Kumara", "descripcion": "Teclado mecanico compacto RGB", "precio_venta": 49.99, "precio_costo": 35.00, "id_categoria": 4 },
  { "nombre": "Webcam Logitech C270", "descripcion": "Camara HD 720p USB", "precio_venta": 34.99, "precio_costo": 24.00, "id_categoria": 4 },
  { "nombre": "USB Kingston 32GB", "descripcion": "Memoria USB 3.2", "precio_venta": 7.99, "precio_costo": 4.20, "id_categoria": 5 },
  { "nombre": "USB Kingston 64GB", "descripcion": "Memoria USB 3.2", "precio_venta": 10.99, "precio_costo": 6.10, "id_categoria": 5 },
  { "nombre": "USB SanDisk 128GB", "descripcion": "Memoria USB alta velocidad", "precio_venta": 18.99, "precio_costo": 12.00, "id_categoria": 5 },
  { "nombre": "SSD Kingston 480GB", "descripcion": "Unidad SATA 2.5 pulgadas", "precio_venta": 39.99, "precio_costo": 29.00, "id_categoria": 5 },
  { "nombre": "SSD NVMe Crucial 1TB", "descripcion": "Unidad M.2 NVMe PCIe", "precio_venta": 79.99, "precio_costo": 61.00, "id_categoria": 5 },
  { "nombre": "Router TP-Link Archer C6", "descripcion": "Router doble banda AC1200", "precio_venta": 49.99, "precio_costo": 35.00, "id_categoria": 6 },
  { "nombre": "Router Mercusys AC12G", "descripcion": "Router gigabit doble banda", "precio_venta": 39.99, "precio_costo": 27.00, "id_categoria": 6 },
  { "nombre": "Switch TP-Link 8 Puertos", "descripcion": "Switch gigabit no administrable", "precio_venta": 27.99, "precio_costo": 18.00, "id_categoria": 6 },
  { "nombre": "Cable UTP Cat6 5m", "descripcion": "Cable de red armado", "precio_venta": 5.99, "precio_costo": 2.50, "id_categoria": 6 },
  { "nombre": "Adaptador WiFi USB TP-Link", "descripcion": "Adaptador nano 300Mbps", "precio_venta": 14.99, "precio_costo": 9.00, "id_categoria": 6 },
  { "nombre": "Audifonos JBL Tune 510BT", "descripcion": "Audifonos bluetooth", "precio_venta": 49.99, "precio_costo": 34.00, "id_categoria": 7 },
  { "nombre": "Audifonos Sony MDR-ZX110", "descripcion": "Audifonos cableados", "precio_venta": 19.99, "precio_costo": 12.50, "id_categoria": 7 },
  { "nombre": "Bocina Logitech Z120", "descripcion": "Parlantes USB compactos", "precio_venta": 17.99, "precio_costo": 11.00, "id_categoria": 7 },
  { "nombre": "Microfono Fifine K669B", "descripcion": "Microfono USB para streaming", "precio_venta": 44.99, "precio_costo": 31.00, "id_categoria": 7 },
  { "nombre": "Audifonos Gamer HyperX Cloud Stinger", "descripcion": "Headset con microfono", "precio_venta": 59.99, "precio_costo": 43.00, "id_categoria": 7 },
  { "nombre": "Cargador USB-C Samsung 25W", "descripcion": "Cargador rapido tipo C", "precio_venta": 19.99, "precio_costo": 11.00, "id_categoria": 8 },
  { "nombre": "Cable USB-C 1m Anker", "descripcion": "Cable carga rapida", "precio_venta": 9.99, "precio_costo": 5.00, "id_categoria": 8 },
  { "nombre": "Power Bank Xiaomi 10000mAh", "descripcion": "Bateria externa compacta", "precio_venta": 29.99, "precio_costo": 20.00, "id_categoria": 8 },
  { "nombre": "Funda iPhone 12 Transparente", "descripcion": "Funda TPU transparente", "precio_venta": 7.99, "precio_costo": 2.50, "id_categoria": 8 },
  { "nombre": "Protector Vidrio Galaxy A15", "descripcion": "Vidrio templado 9H", "precio_venta": 5.99, "precio_costo": 1.50, "id_categoria": 8 },
  { "nombre": "Monitor Samsung 24 FHD", "descripcion": "Monitor LED 24 pulgadas", "precio_venta": 139.99, "precio_costo": 108.00, "id_categoria": 4 },
  { "nombre": "Monitor LG 27 FHD", "descripcion": "Monitor IPS 27 pulgadas", "precio_venta": 189.99, "precio_costo": 150.00, "id_categoria": 4 },
  { "nombre": "Impresora Epson L3250", "descripcion": "Multifuncional EcoTank WiFi", "precio_venta": 229.99, "precio_costo": 185.00, "id_categoria": 4 },
  { "nombre": "Tinta Epson 544 Negro", "descripcion": "Botella de tinta original", "precio_venta": 12.99, "precio_costo": 8.00, "id_categoria": 8 },
  { "nombre": "Hub USB-C 6 en 1", "descripcion": "Adaptador HDMI, USB y lector SD", "precio_venta": 34.99, "precio_costo": 22.00, "id_categoria": 8 },
  { "nombre": "Base Enfriadora Laptop", "descripcion": "Base con ventiladores LED", "precio_venta": 24.99, "precio_costo": 15.00, "id_categoria": 8 },
  { "nombre": "Pasta Termica Arctic MX-4", "descripcion": "Compuesto termico para CPU", "precio_venta": 8.99, "precio_costo": 4.80, "id_categoria": 3 },
  { "nombre": "Disco Duro Externo Seagate 1TB", "descripcion": "Disco portable USB 3.0", "precio_venta": 64.99, "precio_costo": 49.00, "id_categoria": 5 },
  { "nombre": "Case Gamer Aerocool RGB", "descripcion": "Gabinete ATX con ventilador", "precio_venta": 59.99, "precio_costo": 42.00, "id_categoria": 3 },
  { "nombre": "UPS Forza 750VA", "descripcion": "Respaldo de energia para PC", "precio_venta": 69.99, "precio_costo": 51.00, "id_categoria": 8 }
]
```

## Inventario

Endpoint: `POST /inventario`

Asume bodegas IDs 1, 2 y 3, y productos IDs 1 a 50.

```json
[
  { "id_bodega": 1, "id_producto": 1, "cantidad": 18, "stock_minimo": 5, "stock_maximo": 40 },
  { "id_bodega": 1, "id_producto": 2, "cantidad": 16, "stock_minimo": 5, "stock_maximo": 35 },
  { "id_bodega": 1, "id_producto": 3, "cantidad": 14, "stock_minimo": 4, "stock_maximo": 30 },
  { "id_bodega": 2, "id_producto": 4, "cantidad": 8, "stock_minimo": 2, "stock_maximo": 18 },
  { "id_bodega": 2, "id_producto": 5, "cantidad": 20, "stock_minimo": 6, "stock_maximo": 45 },
  { "id_bodega": 1, "id_producto": 6, "cantidad": 9, "stock_minimo": 2, "stock_maximo": 20 },
  { "id_bodega": 1, "id_producto": 7, "cantidad": 7, "stock_minimo": 2, "stock_maximo": 18 },
  { "id_bodega": 3, "id_producto": 8, "cantidad": 6, "stock_minimo": 2, "stock_maximo": 15 },
  { "id_bodega": 2, "id_producto": 9, "cantidad": 5, "stock_minimo": 1, "stock_maximo": 12 },
  { "id_bodega": 3, "id_producto": 10, "cantidad": 10, "stock_minimo": 3, "stock_maximo": 24 },
  { "id_bodega": 1, "id_producto": 11, "cantidad": 35, "stock_minimo": 8, "stock_maximo": 80 },
  { "id_bodega": 1, "id_producto": 12, "cantidad": 24, "stock_minimo": 6, "stock_maximo": 60 },
  { "id_bodega": 1, "id_producto": 13, "cantidad": 12, "stock_minimo": 3, "stock_maximo": 25 },
  { "id_bodega": 1, "id_producto": 14, "cantidad": 9, "stock_minimo": 2, "stock_maximo": 20 },
  { "id_bodega": 1, "id_producto": 15, "cantidad": 10, "stock_minimo": 2, "stock_maximo": 22 },
  { "id_bodega": 2, "id_producto": 16, "cantidad": 45, "stock_minimo": 10, "stock_maximo": 100 },
  { "id_bodega": 2, "id_producto": 17, "cantidad": 28, "stock_minimo": 8, "stock_maximo": 70 },
  { "id_bodega": 2, "id_producto": 18, "cantidad": 40, "stock_minimo": 10, "stock_maximo": 100 },
  { "id_bodega": 2, "id_producto": 19, "cantidad": 18, "stock_minimo": 5, "stock_maximo": 45 },
  { "id_bodega": 2, "id_producto": 20, "cantidad": 14, "stock_minimo": 4, "stock_maximo": 35 },
  { "id_bodega": 3, "id_producto": 21, "cantidad": 80, "stock_minimo": 20, "stock_maximo": 180 },
  { "id_bodega": 3, "id_producto": 22, "cantidad": 75, "stock_minimo": 20, "stock_maximo": 160 },
  { "id_bodega": 3, "id_producto": 23, "cantidad": 50, "stock_minimo": 15, "stock_maximo": 120 },
  { "id_bodega": 1, "id_producto": 24, "cantidad": 22, "stock_minimo": 6, "stock_maximo": 55 },
  { "id_bodega": 1, "id_producto": 25, "cantidad": 16, "stock_minimo": 4, "stock_maximo": 40 },
  { "id_bodega": 3, "id_producto": 26, "cantidad": 14, "stock_minimo": 4, "stock_maximo": 35 },
  { "id_bodega": 3, "id_producto": 27, "cantidad": 16, "stock_minimo": 4, "stock_maximo": 40 },
  { "id_bodega": 3, "id_producto": 28, "cantidad": 25, "stock_minimo": 6, "stock_maximo": 60 },
  { "id_bodega": 3, "id_producto": 29, "cantidad": 60, "stock_minimo": 15, "stock_maximo": 140 },
  { "id_bodega": 3, "id_producto": 30, "cantidad": 20, "stock_minimo": 5, "stock_maximo": 50 },
  { "id_bodega": 2, "id_producto": 31, "cantidad": 18, "stock_minimo": 5, "stock_maximo": 45 },
  { "id_bodega": 2, "id_producto": 32, "cantidad": 22, "stock_minimo": 6, "stock_maximo": 55 },
  { "id_bodega": 2, "id_producto": 33, "cantidad": 20, "stock_minimo": 5, "stock_maximo": 50 },
  { "id_bodega": 2, "id_producto": 34, "cantidad": 10, "stock_minimo": 3, "stock_maximo": 25 },
  { "id_bodega": 2, "id_producto": 35, "cantidad": 12, "stock_minimo": 3, "stock_maximo": 30 },
  { "id_bodega": 1, "id_producto": 36, "cantidad": 35, "stock_minimo": 8, "stock_maximo": 80 },
  { "id_bodega": 1, "id_producto": 37, "cantidad": 60, "stock_minimo": 15, "stock_maximo": 140 },
  { "id_bodega": 1, "id_producto": 38, "cantidad": 18, "stock_minimo": 5, "stock_maximo": 45 },
  { "id_bodega": 2, "id_producto": 39, "cantidad": 30, "stock_minimo": 8, "stock_maximo": 70 },
  { "id_bodega": 2, "id_producto": 40, "cantidad": 45, "stock_minimo": 10, "stock_maximo": 100 },
  { "id_bodega": 1, "id_producto": 41, "cantidad": 8, "stock_minimo": 2, "stock_maximo": 18 },
  { "id_bodega": 1, "id_producto": 42, "cantidad": 6, "stock_minimo": 2, "stock_maximo": 15 },
  { "id_bodega": 3, "id_producto": 43, "cantidad": 7, "stock_minimo": 2, "stock_maximo": 18 },
  { "id_bodega": 3, "id_producto": 44, "cantidad": 40, "stock_minimo": 10, "stock_maximo": 100 },
  { "id_bodega": 1, "id_producto": 45, "cantidad": 20, "stock_minimo": 5, "stock_maximo": 50 },
  { "id_bodega": 2, "id_producto": 46, "cantidad": 22, "stock_minimo": 6, "stock_maximo": 55 },
  { "id_bodega": 1, "id_producto": 47, "cantidad": 28, "stock_minimo": 8, "stock_maximo": 70 },
  { "id_bodega": 3, "id_producto": 48, "cantidad": 12, "stock_minimo": 3, "stock_maximo": 30 },
  { "id_bodega": 1, "id_producto": 49, "cantidad": 9, "stock_minimo": 2, "stock_maximo": 20 },
  { "id_bodega": 3, "id_producto": 50, "cantidad": 10, "stock_minimo": 3, "stock_maximo": 25 }
]
```

## Proveedores

Endpoint: `POST /proveedores`

```json
[
  { "nombre": "TecnoMayoreo Santa Ana", "contacto": "Carlos Menendez", "telefono": "2445-2101", "email": "ventas@tecnomayoreo.com.sv", "direccion": "Carretera a Metapan km 67, Santa Ana" },
  { "nombre": "Distribuidora Digital Los 44", "contacto": "Patricia Molina", "telefono": "2445-2102", "email": "pedidos@digitallos44.com.sv", "direccion": "Boulevard Los 44, Santa Ana" },
  { "nombre": "Importadora Byte SV", "contacto": "Roberto Aguilar", "telefono": "2445-2103", "email": "compras@bytesv.com", "direccion": "Colonia Santa Lucia, Santa Ana" },
  { "nombre": "Accesorios TecnoPlus", "contacto": "Ana Guardado", "telefono": "2445-2104", "email": "contacto@tecnoplus.com.sv", "direccion": "Avenida Independencia Sur, Santa Ana" },
  { "nombre": "Redes y Cables Occidente", "contacto": "Jorge Calderon", "telefono": "2445-2105", "email": "ventas@redesoccidente.com", "direccion": "Colonia El Molino, Santa Ana" },
  { "nombre": "CompuRepuestos SA", "contacto": "Marta Rivas", "telefono": "2445-2106", "email": "mayoreo@compurepuestos.com", "direccion": "Urbanizacion Arizona, Santa Ana" },
  { "nombre": "AudioTech Distribuciones", "contacto": "Samuel Herrera", "telefono": "2445-2107", "email": "ventas@audiotech.com.sv", "direccion": "Colonia El Trebol, Santa Ana" },
  { "nombre": "Laptop Center Occidente", "contacto": "Lorena Pineda", "telefono": "2445-2108", "email": "info@laptopcenter.com.sv", "direccion": "Calle Libertad Poniente, Santa Ana" },
  { "nombre": "Mobile Parts Santa Ana", "contacto": "Kevin Alfaro", "telefono": "2445-2109", "email": "ventas@mobileparts.com.sv", "direccion": "Barrio San Miguelito, Santa Ana" },
  { "nombre": "Soluciones UPS y Energia", "contacto": "Elena Quintanilla", "telefono": "2445-2110", "email": "pedidos@upsenergia.com.sv", "direccion": "Colonia Altos del Palmar, Santa Ana" }
]
```

## Clientes

Endpoint: `POST /clientes`

```json
[
  { "nombre": "Andrea", "apellido": "Lopez", "email": "andrea.lopez@mail.com", "telefono": "7001-1001", "direccion": "Colonia El Palmar, Santa Ana" },
  { "nombre": "Mario", "apellido": "Hernandez", "email": "mario.hernandez@mail.com", "telefono": "7001-1002", "direccion": "Residencial Ciudad Real, Santa Ana" },
  { "nombre": "Gabriela", "apellido": "Martinez", "email": "gabriela.martinez@mail.com", "telefono": "7001-1003", "direccion": "Colonia Santa Lucia, Santa Ana" },
  { "nombre": "Diego", "apellido": "Ramirez", "email": "diego.ramirez@mail.com", "telefono": "7001-1004", "direccion": "Barrio San Miguelito, Santa Ana" },
  { "nombre": "Karla", "apellido": "Flores", "email": "karla.flores@mail.com", "telefono": "7001-1005", "direccion": "Colonia El Molino, Santa Ana" },
  { "nombre": "Rene", "apellido": "Castro", "email": "rene.castro@mail.com", "telefono": "7001-1006", "direccion": "Avenida Independencia Sur, Santa Ana" },
  { "nombre": "Sofia", "apellido": "Mendoza", "email": "sofia.mendoza@mail.com", "telefono": "7001-1007", "direccion": "Colonia Altos del Palmar, Santa Ana" },
  { "nombre": "Luis", "apellido": "Mejia", "email": "luis.mejia@mail.com", "telefono": "7001-1008", "direccion": "Urbanizacion Arizona, Santa Ana" },
  { "nombre": "Paola", "apellido": "Vargas", "email": "paola.vargas@mail.com", "telefono": "7001-1009", "direccion": "Colonia El Trebol, Santa Ana" },
  { "nombre": "Oscar", "apellido": "Sanchez", "email": "oscar.sanchez@mail.com", "telefono": "7001-1010", "direccion": "Calle Libertad Poniente, Santa Ana" },
  { "nombre": "Marcela", "apellido": "Rivas", "email": "marcela.rivas@mail.com", "telefono": "7001-1011", "direccion": "Colonia San Rafael, Santa Ana" },
  { "nombre": "Fernando", "apellido": "Alvarez", "email": "fernando.alvarez@mail.com", "telefono": "7001-1012", "direccion": "Barrio Santa Barbara, Santa Ana" },
  { "nombre": "Daniela", "apellido": "Pineda", "email": "daniela.pineda@mail.com", "telefono": "7001-1013", "direccion": "Colonia Lamatepec, Santa Ana" },
  { "nombre": "Manuel", "apellido": "Guardado", "email": "manuel.guardado@mail.com", "telefono": "7001-1014", "direccion": "Colonia San Luis, Santa Ana" },
  { "nombre": "Rebeca", "apellido": "Cortez", "email": "rebeca.cortez@mail.com", "telefono": "7001-1015", "direccion": "Urbanizacion Procavia, Santa Ana" },
  { "nombre": "Javier", "apellido": "Escobar", "email": "javier.escobar@mail.com", "telefono": "7001-1016", "direccion": "Residencial Luna Maya, Santa Ana" },
  { "nombre": "Natalia", "apellido": "Morales", "email": "natalia.morales@mail.com", "telefono": "7001-1017", "direccion": "Colonia Jardines del Tecana, Santa Ana" },
  { "nombre": "Ricardo", "apellido": "Navas", "email": "ricardo.navas@mail.com", "telefono": "7001-1018", "direccion": "Colonia San Ernesto, Santa Ana" },
  { "nombre": "Beatriz", "apellido": "Campos", "email": "beatriz.campos@mail.com", "telefono": "7001-1019", "direccion": "Barrio Nuevo, Santa Ana" },
  { "nombre": "Edwin", "apellido": "Moran", "email": "edwin.moran@mail.com", "telefono": "7001-1020", "direccion": "Colonia El Mora, Santa Ana" },
  { "nombre": "Claudia", "apellido": "Arias", "email": "claudia.arias@mail.com", "telefono": "7001-1021", "direccion": "Residencial Barcelona, Santa Ana" },
  { "nombre": "Kevin", "apellido": "Villatoro", "email": "kevin.villatoro@mail.com", "telefono": "7001-1022", "direccion": "Colonia San Juan, Santa Ana" },
  { "nombre": "Melissa", "apellido": "Quintanilla", "email": "melissa.quintanilla@mail.com", "telefono": "7001-1023", "direccion": "Colonia Rio Zarco, Santa Ana" },
  { "nombre": "Victor", "apellido": "Aguirre", "email": "victor.aguirre@mail.com", "telefono": "7001-1024", "direccion": "Lotificacion San Miguel, Santa Ana" },
  { "nombre": "Carmen", "apellido": "Barrera", "email": "carmen.barrera@mail.com", "telefono": "7001-1025", "direccion": "Colonia Las Arboledas, Santa Ana" },
  { "nombre": "Mauricio", "apellido": "Chavez", "email": "mauricio.chavez@mail.com", "telefono": "7001-1026", "direccion": "Colonia El Bosque, Santa Ana" },
  { "nombre": "Alejandra", "apellido": "Reyes", "email": "alejandra.reyes@mail.com", "telefono": "7001-1027", "direccion": "Colonia San Jose, Santa Ana" },
  { "nombre": "Bryan", "apellido": "Alfaro", "email": "bryan.alfaro@mail.com", "telefono": "7001-1028", "direccion": "Residencial Los Heroes, Santa Ana" },
  { "nombre": "Fabiola", "apellido": "Guzman", "email": "fabiola.guzman@mail.com", "telefono": "7001-1029", "direccion": "Colonia IVU, Santa Ana" },
  { "nombre": "Nelson", "apellido": "Salazar", "email": "nelson.salazar@mail.com", "telefono": "7001-1030", "direccion": "Colonia El Milagro, Santa Ana" },
  { "nombre": "Patricia", "apellido": "Orellana", "email": "patricia.orellana@mail.com", "telefono": "7001-1031", "direccion": "Colonia Buenos Aires, Santa Ana" },
  { "nombre": "Hector", "apellido": "Fuentes", "email": "hector.fuentes@mail.com", "telefono": "7001-1032", "direccion": "Colonia Santa Elena, Santa Ana" },
  { "nombre": "Veronica", "apellido": "Caceres", "email": "veronica.caceres@mail.com", "telefono": "7001-1033", "direccion": "Colonia La Esperanza, Santa Ana" },
  { "nombre": "Emerson", "apellido": "Lemus", "email": "emerson.lemus@mail.com", "telefono": "7001-1034", "direccion": "Barrio San Lorenzo, Santa Ana" },
  { "nombre": "Glenda", "apellido": "Portillo", "email": "glenda.portillo@mail.com", "telefono": "7001-1035", "direccion": "Colonia Las Delicias, Santa Ana" },
  { "nombre": "Cristian", "apellido": "Zelaya", "email": "cristian.zelaya@mail.com", "telefono": "7001-1036", "direccion": "Colonia El Paraiso, Santa Ana" },
  { "nombre": "Roxana", "apellido": "Galdamez", "email": "roxana.galdamez@mail.com", "telefono": "7001-1037", "direccion": "Colonia San Miguel, Santa Ana" },
  { "nombre": "Jonathan", "apellido": "Cruz", "email": "jonathan.cruz@mail.com", "telefono": "7001-1038", "direccion": "Colonia La Realidad, Santa Ana" },
  { "nombre": "Silvia", "apellido": "Benitez", "email": "silvia.benitez@mail.com", "telefono": "7001-1039", "direccion": "Colonia El Carmen, Santa Ana" },
  { "nombre": "Raul", "apellido": "Dominguez", "email": "raul.dominguez@mail.com", "telefono": "7001-1040", "direccion": "Colonia San Antonio, Santa Ana" }
]
```

## Vehiculos

Endpoint: `POST /vehiculos`

```json
[
  { "placa": "P123ABC", "marca": "Toyota", "modelo": "Hilux", "tipo": "pickup" },
  { "placa": "P456DEF", "marca": "Nissan", "modelo": "Frontier", "tipo": "pickup" },
  { "placa": "C789GHI", "marca": "Hyundai", "modelo": "H100", "tipo": "furgon" },
  { "placa": "M321JKL", "marca": "Yamaha", "modelo": "YBR125", "tipo": "moto" }
]
```
