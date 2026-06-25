# Mapeo Delivery → Cadena de Suministros
> Guía de adaptación de pantallas /delivery (delivery-hermaco) → /mobile (cadena-suministros)
> Firebase + Google Maps → Supabase + flutter_map
> Complementa TrackingSystem.md (servicios) — este archivo cubre UI/pantallas.

---

## 1. Alcance

Origen: `C:\Users\gadie\Documents\delivery-hermaco\lib\features\delivery\`
Destino: `C:\Users\gadie\Documents\cadena-suministros\mobile\lib\features\repartidor\`

Esta app móvil es **solo para el rol repartidor** (id_rol = 4).
NO se copian pantallas de admin/super_admin del proyecto de referencia —
esas viven en la web React (`/web`).

---

## 2. Mapeo de Pantallas

| Origen (delivery-hermaco) | Destino (cadena-suministros) | Acción |
|---|---|---|
| `viajes_tab.dart` | `entregas_tab.dart` | Adaptar — cambiar fuente de datos y términos |
| `ubicaciones_tab.dart` | `mapa_tab.dart` | Reescribir mapa — Google Maps → flutter_map |
| `home_tab.dart` | `home_tab.dart` | Adaptar — cambiar fuente de datos |
| `complete_delivery_tab.dart` | `completar_entrega_tab.dart` | Adaptar — cambiar endpoint de completar |
| `repartidor_complete_delivery_screen.dart` | `completar_entrega_screen.dart` | Adaptar |
| `repartidor_dashboard_screen.dart` | `repartidor_dashboard_screen.dart` | Adaptar |
| `repartidor_main_screen.dart` | `repartidor_main_screen.dart` | Adaptar — quitar tabs de admin si las hay |
| `usuario_tab.dart` | `perfil_tab.dart` | Adaptar — cambiar a `GET /auth/me` |
| `deliveries_list_screen.dart` | ⏸️ Evaluar después | Puede ser redundante con `entregas_tab.dart` |
| `create_delivery_screen.dart` | ❌ No aplica | Las ventas/pedidos se crean en la web, no en la app |
| `admin_create_delivery_screen.dart` | ❌ No aplica | Es de admin, vive en la web |

---

## 3. Mapeo de Modelos

### DeliveryModel → estructura distribuida

En delivery-hermaco, `DeliveryModel` es **una sola entidad** de Firestore con todos los campos.
En tu esquema, esa misma información está repartida en 3 tablas relacionadas:

```
DeliveryModel (Firestore, 1 documento)
  │
  ├── id, repartidorId, estadoEntrega          → logistica (id_logistica, id_repartidor, estado)
  ├── direccionDestino, destinoGps             → pedidos (direccion_entrega, latitud, longitud)
  ├── destinoLugarNombre                       → pedidos.lugar_legible
  ├── nombreCliente                            → clientes.nombre (via JOIN ventas→clientes)
  ├── horaPrometida                            → pedidos.fecha_estimada
  ├── nombreReceptor, dpiFoto, comentarios      → entregas (nombre_receptor, observaciones)
  └── cronologiaRuta                           → entrega_coordenadas
```

### Endpoint que reemplaza a Firestore para listar entregas del repartidor

```
GET /api/v1/logistica/repartidor/:id_usuario
```

✅ **Ya extendido y confirmado.** Devuelve logística con JOIN directo a
`usuarios`, `vehiculos`, `pedidos`, `clientes` (un solo salto `pedidos.id_cliente → clientes`,
sin pasar por `ventas`) y `LEFT JOIN entregas`.

### Payload real confirmado del backend

```json
{
  "id_logistica": 12,
  "id_pedido": 47,
  "id_repartidor": 8,
  "id_admin": 1,
  "id_vehiculo": 3,
  "id_entrega": null,
  "estado": "asignado",
  "fecha_creacion": "2026-05-20T14:30:00.000Z",
  "repartidor_nombre": "Juan",
  "repartidor_apellido": "Pérez",
  "repartidor_codigo": "USR-00008",
  "vehiculo_placa": "P123ABC",
  "vehiculo_codigo": "VEH-003",
  "pedido_direccion": "Calle Principal, Santa Ana",
  "pedido_estado": "en_camino",
  "pedido_codigo": "PED-00047",
  "pedido_latitud": 13.973215,
  "pedido_longitud": -89.569937,
  "pedido_lugar_legible": "Avenida Santa Ana California, Santa Ana",
  "cliente_nombre": "Luis",
  "cliente_apellido": "Mejía",
  "codigo": "LOG-00012"
}
```

### Modelo Dart nuevo — EntregaModel (reemplaza DeliveryModel)

```dart
// mobile/lib/models/entrega_model.dart
class EntregaModel {
  final int idLogistica;
  final int idPedido;
  final int idRepartidor;
  final int idAdmin;
  final int idVehiculo;
  final int? idEntrega;             // null hasta que se inicia ruta
  final String estado;              // 'asignado' | 'en_camino' | 'completado' | 'cancelado'
  final DateTime fechaCreacion;

  final String repartidorNombre;
  final String repartidorApellido;
  final String? repartidorCodigo;

  final String vehiculoPlaca;
  final String? vehiculoCodigo;

  final String pedidoDireccion;
  final String pedidoEstado;        // 'pendiente' | 'en_camino' | 'entregado' | 'fallido'
  final String? pedidoCodigo;
  final double? pedidoLatitud;
  final double? pedidoLongitud;
  final String? pedidoLugarLegible;

  final String clienteNombre;
  final String clienteApellido;

  final String? codigo;             // código de logística, ej. LOG-00012

  EntregaModel({
    required this.idLogistica,
    required this.idPedido,
    required this.idRepartidor,
    required this.idAdmin,
    required this.idVehiculo,
    this.idEntrega,
    required this.estado,
    required this.fechaCreacion,
    required this.repartidorNombre,
    required this.repartidorApellido,
    this.repartidorCodigo,
    required this.vehiculoPlaca,
    this.vehiculoCodigo,
    required this.pedidoDireccion,
    required this.pedidoEstado,
    this.pedidoCodigo,
    this.pedidoLatitud,
    this.pedidoLongitud,
    this.pedidoLugarLegible,
    required this.clienteNombre,
    required this.clienteApellido,
    this.codigo,
  });

  factory EntregaModel.fromJson(Map<String, dynamic> json) => EntregaModel(
    idLogistica: json['id_logistica'] as int,
    idPedido: json['id_pedido'] as int,
    idRepartidor: json['id_repartidor'] as int,
    idAdmin: json['id_admin'] as int,
    idVehiculo: json['id_vehiculo'] as int,
    idEntrega: json['id_entrega'] as int?,
    estado: json['estado'] as String,
    fechaCreacion: DateTime.parse(json['fecha_creacion'] as String),
    repartidorNombre: json['repartidor_nombre'] as String? ?? '',
    repartidorApellido: json['repartidor_apellido'] as String? ?? '',
    repartidorCodigo: json['repartidor_codigo'] as String?,
    vehiculoPlaca: json['vehiculo_placa'] as String? ?? '',
    vehiculoCodigo: json['vehiculo_codigo'] as String?,
    pedidoDireccion: json['pedido_direccion'] as String? ?? '',
    pedidoEstado: json['pedido_estado'] as String? ?? 'pendiente',
    pedidoCodigo: json['pedido_codigo'] as String?,
    pedidoLatitud: (json['pedido_latitud'] as num?)?.toDouble(),
    pedidoLongitud: (json['pedido_longitud'] as num?)?.toDouble(),
    pedidoLugarLegible: json['pedido_lugar_legible'] as String?,
    clienteNombre: json['cliente_nombre'] as String? ?? '',
    clienteApellido: json['cliente_apellido'] as String? ?? '',
    codigo: json['codigo'] as String?,
  );

  /// Nombre completo del cliente, útil directo en UI
  String get clienteNombreCompleto => '$clienteNombre $clienteApellido'.trim();

  /// true si tiene coordenadas válidas para mostrar marcador en el mapa
  bool get tieneCoordenadas => pedidoLatitud != null && pedidoLongitud != null;
}
```

> **Nota de mapeo de estados:** `estado` (de `logistica`) usa `'asignado'/'en_camino'/'completado'/'cancelado'`.
> `pedidoEstado` (de `pedidos`) usa `'pendiente'/'en_camino'/'entregado'/'fallido'`.
> Son dos máquinas de estado distintas — no asumir que son el mismo valor.
> Recordar también la sección 4: en delivery-hermaco era `'en_ruta'`, aquí es `'en_camino'`.
    fechaCreacion: DateTime.parse(json['fecha_creacion']),
    idEntrega: json['id_entrega'],
    nombreReceptor: json['nombre_receptor'],
    observaciones: json['observaciones'],
  );
}
```

### UserModel → usar el usuario ya guardado en el auth store (Flutter)

No se necesita un modelo nuevo — usar la sesión JWT decodificada que ya
maneja `TrackingService` (id_usuario, id_rol, id_sucursal desde el login).

---

## 4. Mapeo de Estados (IMPORTANTE — nombres distintos)

| delivery-hermaco | cadena-suministros | Tabla |
|---|---|---|
| `'pendiente'` | `'pendiente'` | pedidos.estado — **igual** |
| `'en_ruta'` | `'en_camino'` | pedidos.estado / logistica.estado — **diferente** ⚠️ |
| (no existe) | `'entregado'` | pedidos.estado |
| (no existe) | `'fallido'` | pedidos.estado |
| `'asignado'` (logística) | `'asignado'` | logistica.estado — igual |
| (no existe) | `'completado'` | logistica.estado |
| (no existe) | `'cancelado'` | logistica.estado |

**Regla de adaptación:** en todo el código copiado de `viajes_tab.dart` y
`ubicaciones_tab.dart`, reemplazar el string literal `'en_ruta'` por `'en_camino'`.
Buscar también comparaciones como `estadoEntrega == 'en_ruta'`.

---

## 5. Mapeo de Términos UI (texto visible al usuario)

| Texto original | Texto nuevo | Pantalla |
|---|---|---|
| "Mis Viajes" | "Mis Entregas" | viajes_tab → entregas_tab |
| "Entregas" | "Entregas" | igual |
| "Iniciar ruta" | "Iniciar ruta" | igual — coincide con `PUT /entregas/:id/iniciar` |
| "Solicitar cambios" | Evaluar si aplica (no hay endpoint equivalente) | viajes_tab |
| "Ubicaciones" | "Mapa" o "Ubicaciones" (a elección) | ubicaciones_tab → mapa_tab |
| "Factura" | "Pedido" o "Código de pedido" | ubicaciones_tab |
| "Abrir en Google Maps" | igual — reutilizar sin cambios | ubicaciones_tab |
| "Abrir en Waze" | igual — reutilizar sin cambios | ubicaciones_tab |

---

## 6. Reescritura del Mapa — Google Maps → flutter_map

### Imports a reemplazar

```dart
// ANTES (delivery-hermaco):
import 'package:google_maps_flutter/google_maps_flutter.dart';

// DESPUÉS (cadena-suministros):
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart' as ll;
```

### Tipos equivalentes

| Google Maps | flutter_map | Notas |
|---|---|---|
| `GoogleMap` | `FlutterMap` | Widget raíz del mapa |
| `GoogleMapController` | `MapController` | Control programático de cámara |
| `LatLng` (google_maps_flutter) | `ll.LatLng` (latlong2) | Mismo concepto, paquete distinto |
| `Marker` | `Marker` (de flutter_map) | API diferente, ver ejemplo abajo |
| `Set<Marker>` | `List<Marker>` | flutter_map usa lista, no set |
| `CameraPosition` | `MapOptions(center: ..., zoom: ...)` | Configuración inicial |
| tiles de Google | `TileLayer(urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png')` | Capa base OpenStreetMap |

### Centro inicial del mapa — usar GPS actual del repartidor

```dart
// En mapa_tab.dart — NO usar SucursalesConfig, usar posición GPS actual:
import 'package:geolocator/geolocator.dart';

Future<ll.LatLng> _obtenerCentroInicial() async {
  try {
    final position = await Geolocator.getCurrentPosition(
      desiredAccuracy: LocationAccuracy.medium,
    );
    return ll.LatLng(position.latitude, position.longitude);
  } catch (_) {
    // Fallback si no hay GPS disponible aún
    return const ll.LatLng(13.6929, -89.2182); // San Salvador centro, ajustar
  }
}
```

### Ejemplo de FlutterMap con marcadores de entregas

```dart
FlutterMap(
  mapController: _mapController,
  options: MapOptions(
    initialCenter: _centroInicial,
    initialZoom: 14,
  ),
  children: [
    TileLayer(
      urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
      userAgentPackageName: 'com.cadena.cadena_suministros',
    ),
    MarkerLayer(
      markers: _buildEntregaMarkers(entregas),
    ),
  ],
)

List<Marker> _buildEntregaMarkers(List<EntregaModel> entregas) {
  return entregas
      .where((e) => e.tieneCoordenadas)
      .where((e) => e.pedidoEstado == 'pendiente' || e.pedidoEstado == 'en_camino')
      .map((e) => Marker(
            point: ll.LatLng(e.pedidoLatitud!, e.pedidoLongitud!),
            width: 40,
            height: 40,
            child: const Icon(Icons.location_pin, color: Colors.red, size: 36),
          ))
      .toList();
}
```

### Deep links externos — reutilizar SIN cambios

```dart
// Estos abren apps externas, no dependen de Firebase ni Google Maps SDK:
// "Abrir en Google Maps" y "Abrir en Waze" se mantienen igual

Future<void> abrirEnGoogleMaps(double lat, double lng) async {
  final url = 'https://www.google.com/maps/search/?api=1&query=$lat,$lng';
  await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
}

Future<void> abrirEnWaze(double lat, double lng) async {
  final url = 'https://waze.com/ul?ll=$lat,$lng&navigate=yes';
  await launchUrl(Uri.parse(url), mode: LaunchMode.externalApplication);
}
```

---

## 7. Reemplazo de FirestoreService → ViajesService HTTP

### Método a reemplazar

```dart
// ANTES (delivery-hermaco):
FirestoreService.getDeliveriesByRepartidor(repartidorId)
  → Stream<List<DeliveryModel>> desde Firestore

// DESPUÉS (cadena-suministros):
// mobile/lib/services/entregas_service.dart
class EntregasService {
  final ApiClient _api; // cliente HTTP con JWT ya configurado

  Future<List<EntregaModel>> obtenerEntregasDelRepartidor(int idUsuario) async {
    final response = await _api.get('/logistica/repartidor/$idUsuario');
    final data = response.data['data'] as List;
    return data.map((json) => EntregaModel.fromJson(json)).toList();
  }
}
```

**Diferencia importante:** Firestore usaba **streams en tiempo real**.
La API REST no tiene eso nativamente. Opciones:
- Polling cada 15-30 segundos con un `Timer.periodic` (más simple)
- Pull-to-refresh manual + polling de baja frecuencia como respaldo (recomendado)

---

## 8. ViajesFocusTarget — reutilizar casi sin cambios

Es lógica de UI pura (qué tarjeta resaltar/hacer scroll hacia ella), no depende
de Firebase ni del backend. Copiar tal cual a:

```
mobile/lib/features/repartidor/models/entregas_focus_target.dart
```

Solo renombrar `ViajesFocusTarget` → `EntregasFocusTarget` si se quiere
consistencia, pero funcionalmente no requiere cambios.

---

## 9. Orden de Implementación

```
1. Crear mobile/lib/models/entrega_model.dart (sección 3)
2. Crear mobile/lib/services/entregas_service.dart (sección 7)
3. Copiar y renombrar entregas_focus_target.dart (sección 8) — sin cambios
4. Adaptar home_tab.dart — cambiar fuente de datos a EntregasService
5. Adaptar viajes_tab.dart → entregas_tab.dart
   - Cambiar 'en_ruta' → 'en_camino' en TODAS las comparaciones
   - Cambiar FirestoreService → EntregasService
   - Mantener UI, animaciones y estructura visual igual
6. Reescribir ubicaciones_tab.dart → mapa_tab.dart
   - GoogleMap → FlutterMap (sección 6)
   - Centro inicial = GPS actual (no SucursalesConfig)
   - Mantener botones "Abrir en Google Maps" / "Abrir en Waze" sin cambios
7. Adaptar complete_delivery_tab.dart → completar_entrega_tab.dart
   - Conectar a PUT /entregas/:id/completar
8. Adaptar usuario_tab.dart → perfil_tab.dart
   - Conectar a GET /auth/me
9. Adaptar repartidor_main_screen.dart — ensamblar los tabs anteriores
10. flutter analyze → revisar 0 errores nuevos
```

---

## 10. Instrucción para el Agente (Codex CLI)

```
Lee TrackingSystem.md y este Mapeo_Delivery.md antes de continuar.

IMPORTANTE: Trabaja únicamente dentro de:
C:\Users\gadie\Documents\cadena-suministros\mobile

El proyecto de referencia (solo lectura) está en:
C:\Users\gadie\Documents\delivery-hermaco

Sigue el orden de la sección 9 de Mapeo_Delivery.md.

Reglas obligatorias:
1. Reemplaza TODO 'en_ruta' por 'en_camino' (sección 4 — los estados 
   tienen nombres distintos entre proyectos)
2. GoogleMap/Marker/LatLng/GoogleMapController → flutter_map/latlong2 
   (sección 6) — esto es una reescritura del widget, no un renombrado simple
3. FirestoreService → EntregasService con llamadas HTTP a la API REST 
   existente (sección 7)
4. Mantén las animaciones, transiciones, estilos visuales y estructura 
   de UI EXACTAMENTE iguales al original — solo cambia la fuente de 
   datos y los nombres de estado
5. "Abrir en Google Maps" y "Abrir en Waze" se copian SIN cambios 
   (son deep links externos, no dependen de Firebase)
6. ViajesFocusTarget se copia prácticamente sin cambios (lógica de UI pura)
7. NO copies create_delivery_screen.dart ni admin_create_delivery_screen.dart 
   — esas pantallas son de admin y viven en la web React, no en esta app

Empieza con el paso 1 de la sección 9 y reporta archivo por archivo 
qué hiciste antes de seguir al siguiente paso.
```

---

*Mapeo_Delivery.md v1.0 — Adaptación de pantallas /delivery a Cadena de Suministros*
