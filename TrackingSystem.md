# Sistema de Tracking GPS — Cadena de Suministros
> Adaptación del sistema de tracking del proyecto de referencia.
> Firebase → Supabase Realtime | Google Maps → flutter_map + Leaflet

---

## 1. Arquitectura General

```
Flutter (Repartidor)
  └── TrackingService
        ├── _isWithinTrackingWindow()     → horario laboral + domingos
        ├── _isTrackingAllowedForUser()   → rol=4, activo, no offline
        ├── BackgroundTrackingService     → Android foreground service
        └── RecorridosService
              └── RecorridoCacheService  → SQLite/SharedPreferences local

          ↓ escribe cada X segundos/metros

Supabase PostgreSQL
  ├── tracking_gps          → posición actual del repartidor (UPSERT)
  └── entrega_coordenadas   → historial de puntos de ruta

          ↓ Supabase Realtime WebSocket

React Web (Admin)
  └── MapaGPSPage (Leaflet)
        ├── Suscripción Realtime a tracking_gps
        ├── Marcadores animados por repartidor
        └── Info window: nombre, estado, velocidad, última actualización
```

---

## 2. Diferencias Firebase → Supabase

| Concepto | Proyecto referencia (Firebase) | Nuestro (Supabase) |
|---|---|---|
| Posición actual | `usuarios/{id}.ubicacion_actual` | tabla `tracking_gps` (UPSERT por id_usuario) |
| Historial de ruta | `recorridos/{id}.cronologia_ruta` | tabla `entrega_coordenadas` |
| Realtime | Firestore streams | Supabase Realtime (WebSocket) |
| Autenticación usuario | Firebase Auth UID | `id_usuario` de nuestro JWT |
| Estado disponibilidad | `usuarios/{id}.estado_disponibilidad` | campo en tabla `usuarios` (agregar) |
| Tracking habilitado | `usuarios/{id}.location_tracking_enabled` | campo en tabla `usuarios` (agregar) |

---

## 3. Cambios en la Base de Datos

### Agregar columnas a tabla `usuarios`

```sql
ALTER TABLE usuarios
ADD COLUMN estado_disponibilidad VARCHAR(20) NOT NULL DEFAULT 'disponible'
  CHECK (estado_disponibilidad IN ('disponible', 'ocupado', 'offline')),
ADD COLUMN location_tracking_enabled BOOLEAN NOT NULL DEFAULT TRUE;
```

### La tabla `tracking_gps` ya existe y es perfecta:
```sql
-- Ya tiene: id_usuario UNIQUE, id_logistica, latitud, longitud, 
--           velocidad, bateria, updated_at
-- El UNIQUE en id_usuario permite el UPSERT eficiente
```

### La tabla `entrega_coordenadas` ya existe:
```sql
-- Ya tiene: id_entrega, id_pedido, latitud, longitud, 
--           lugar_legible, orden, created_at
```

### Activar Realtime en Supabase (si no está activo):
```sql
ALTER PUBLICATION supabase_realtime ADD TABLE tracking_gps;
```

---

## 4. Umbrales y Constantes (idénticos al proyecto referencia)

```dart
// lib/services/tracking_service.dart

// Umbrales de distancia
static const double _minDistanceMeters = 50;          // Escribir si se movió 50m (disponible)
static const double _minRouteCaptureDistanceMeters = 6; // Separación mínima entre puntos de ruta
static const double _minStaleDistanceMeters = 10;     // Forzar refresco si se movió 10m

// Umbrales de tiempo
static const Duration _minTimeBetweenWritesAvailable = Duration(minutes: 5);
static const Duration _maxOccupiedStaleTime = Duration(minutes: 2);
static const Duration _minTimeBetweenRoutePoints = Duration(seconds: 10);
static const Duration _healthCheckInterval = Duration(seconds: 30);
static const Duration _scheduleDecisionCacheTtl = Duration(seconds: 45);
static const Duration _freshStartupLocationWindow = Duration(seconds: 45);
static const Duration _startupLocationRetryDelay = Duration(seconds: 12);
static const int _maxStartupLocationRetries = 3;

// Horario laboral
static const int _workdayStartHour = 7;
static const int _workdayStartMinute = 0;
static const int _workdayEndHour = 17;
static const int _workdayEndMinute = 40;

// Background Android
static const int _backgroundTimerSeconds = 5;         // Timer fijo cada 5s
static const double _backgroundOccupiedMinMeters = 5; // Ocupado: escribir si movió 5m
static const double _backgroundAvailableMinMeters = 50; // Disponible: 50m + 5min
```

---

## 5. Lógica de Escritura GPS

### Modo DISPONIBLE (estado_disponibilidad = 'disponible')
```
Escribir en tracking_gps SI:
  ✅ Se movió >= 50 metros desde última escritura
  ✅ Han pasado >= 5 minutos desde última escritura
  ✅ O es la primera ubicación

No escribir SI:
  ❌ Distancia < 50m
  ❌ Tiempo < 5 minutos (aunque se movió 50m)

Velocidad guardada: 0.0 (no mostrar velocidad cuando está disponible)
```

### Modo OCUPADO (estado_disponibilidad = 'ocupado')
```
Escribir en tracking_gps SI:
  ✅ Se movió >= 50 metros (escritura normal)
  ✅ O han pasado > 2 minutos sin escribir Y se movió >= 10m (anti-stale)

No escribir SI:
  ❌ Distancia < 50m Y tiempo < 2 minutos

Velocidad guardada: velocidad real en km/h
```

### Background Android (cada 5 segundos)
```
Ocupado:   escribir si movió >= 5m
Disponible: escribir si movió >= 50m Y pasaron >= 5 minutos
```

---

## 6. Ventana Horaria de Tracking

```dart
Future<bool> _isWithinTrackingWindow(String userId) async {
  final now = DateTime.now();

  // Domingo: nunca rastrea
  if (now.weekday == DateTime.sunday) return false;

  // Horario regular 7:00 - 17:40: siempre rastrea
  final isRegular = now.hour >= 7 && 
    !(now.hour > 17 || (now.hour == 17 && now.minute >= 40));
  if (isRegular) return true;

  // Fuera de horario: solo si tiene entregas en_camino activas
  // Caché de 45s para no consultar Supabase en cada tick
  return await _hasActiveDeliveries(userId);
}
```

---

## 7. Estructura de Archivos Flutter

```
mobile/lib/
├── main.dart                          # Inicializa background en Android
├── services/
│   ├── tracking_service.dart          # Coordinador principal (ADAPTAR)
│   ├── background_tracking_service.dart # Android foreground service (ADAPTAR)
│   ├── recorridos_service.dart        # Captura puntos de ruta (ADAPTAR)
│   └── recorrido_cache_service.dart   # Cache local SharedPreferences (REUTILIZAR sin cambios)
├── models/
│   └── route_point_model.dart         # Modelo de punto de ruta (REUTILIZAR sin cambios)
└── features/
    └── repartidor/
        ├── screens/
        │   ├── login_screen.dart
        │   ├── entregas_screen.dart   # Lista de pedidos asignados
        │   ├── en_ruta_screen.dart    # GPS activo + botón completar
        │   └── completar_entrega_screen.dart # Foto + receptor
        └── widgets/
```

---

## 8. Adaptaciones Firebase → Supabase en TrackingService

### Reemplazar escritura en Firestore

```dart
// ANTES (Firebase):
await _firestore.collection('usuarios').doc(userId).update({
  'ubicacion_actual': GeoPoint(lat, lng),
  'ultima_actualizacion': FieldValue.serverTimestamp(),
  'speed': speedKmh,
});

// DESPUÉS (Supabase REST API):
await supabase.from('tracking_gps').upsert({
  'id_usuario': int.parse(userId),
  'id_logistica': idLogistica,
  'latitud': position.latitude,
  'longitud': position.longitude,
  'velocidad': speedKmh,
  'bateria': batteryLevel,
  'updated_at': DateTime.now().toIso8601String(),
}, onConflict: 'id_usuario');
```

### Verificar rol y estado

```dart
// ANTES (Firebase):
final doc = await _firestore.collection('usuarios').doc(userId).get();
final data = doc.data();
final enabled = data['location_tracking_enabled'] == true;
final role = data['rol'];
final availability = data['estado_disponibilidad'];

// DESPUÉS (Supabase REST):
final response = await supabase
  .from('usuarios')
  .select('id_rol, activo, estado_disponibilidad, location_tracking_enabled')
  .eq('id_usuario', userId)
  .single();

final enabled = response['location_tracking_enabled'] == true;
final role = response['id_rol'];           // 4 = repartidor
final availability = response['estado_disponibilidad'];
```

### Verificar entregas activas

```dart
// ANTES (Firebase):
final snapshot = await _firestore
  .collection('entregas')
  .where('repartidor_id', isEqualTo: userId)
  .where('estado_entrega', isEqualTo: 'en_ruta')
  .limit(1)
  .get();
return snapshot.docs.isNotEmpty;

// DESPUÉS (Supabase):
final response = await supabase
  .from('logistica')
  .select('id_logistica')
  .eq('id_repartidor', userId)
  .eq('estado', 'en_camino')
  .limit(1);
return (response as List).isNotEmpty;
```

---

## 9. Adaptación de RecorridosService → entrega_coordenadas

### Persistir puntos de ruta

```dart
// ANTES (Firebase subcollection):
await _firestore
  .collection('recorridos')
  .doc(entregaId)
  .collection('puntos')
  .add({...});

// DESPUÉS (Supabase batch insert):
final puntos = cache.puntos.asMap().entries.map((e) => {
  'id_entrega': int.parse(entregaId),
  'id_pedido': idPedido,
  'latitud': e.value.lat,
  'longitud': e.value.lng,
  'lugar_legible': e.value.calle,
  'orden': e.key + 1,
  'created_at': e.value.timestamp.toIso8601String(),
}).toList();

await supabase.from('entrega_coordenadas').insert(puntos);
```

---

## 10. React Web — Supabase Realtime en MapaGPSPage

### Reemplazar polling por WebSocket

```typescript
// ANTES (polling cada 10s con React Query):
useQuery(['tracking-gps'], fetchTracking, { refetchInterval: 10000 });

// DESPUÉS (Supabase Realtime):
import { createClient } from '@supabase/supabase-js';

useEffect(() => {
  // Carga inicial
  fetchTrackingData();

  // Suscripción Realtime
  const channel = supabase
    .channel('tracking-gps-changes')
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'tracking_gps' },
      (payload) => {
        // Actualizar marcador del repartidor afectado
        updateMarker(payload.new);
      }
    )
    .subscribe();

  return () => supabase.removeChannel(channel);
}, []);
```

### Animación de marcadores (mismo principio que el proyecto referencia)

```typescript
// Interpolar posición cada ~66ms (~15 FPS) como en el proyecto referencia
const ANIMATION_FPS = 15;
const ANIMATION_INTERVAL = 1000 / ANIMATION_FPS;

useEffect(() => {
  const timer = setInterval(() => {
    setMarkers(prev => prev.map(marker => {
      if (!marker.targetLat) return marker;
      // Interpolación lineal hacia target
      return {
        ...marker,
        lat: lerp(marker.lat, marker.targetLat, 0.1),
        lng: lerp(marker.lng, marker.targetLng, 0.1),
      };
    }));
  }, ANIMATION_INTERVAL);
  return () => clearInterval(timer);
}, []);
```

---

## 11. Dependencias Flutter a instalar

```yaml
# pubspec.yaml en /mobile
dependencies:
  flutter:
    sdk: flutter
  
  # Supabase (reemplaza Firebase)
  supabase_flutter: ^2.0.0
  
  # GPS
  geolocator: ^12.0.0
  
  # Background service (Android)
  flutter_background_service: ^5.0.0
  flutter_background_service_android: ^6.0.0
  
  # Cache local (REUTILIZAR sin cambios)
  shared_preferences: ^2.0.0
  
  # Mapa (reemplaza Google Maps)
  flutter_map: ^7.0.0
  latlong2: ^0.9.0
  
  # Utilidades
  battery_plus: ^6.0.0    # nivel de batería
  connectivity_plus: ^6.0.0  # detectar offline
  
  # Serialización
  json_annotation: ^4.8.0

dev_dependencies:
  build_runner: ^2.4.0
  json_serializable: ^6.7.0
```

---

## 12. Orden de Implementación

```
Fase 1 — Setup Flutter
  1. flutter create en /mobile
  2. Instalar dependencias
  3. Configurar Supabase client con variables de entorno
  4. Configurar permisos Android (ACCESS_BACKGROUND_LOCATION)

Fase 2 — Autenticación
  5. LoginScreen → POST /api/v1/auth/login
  6. Guardar token JWT en flutter_secure_storage
  7. Interceptor HTTP con JWT

Fase 3 — Tracking Core (adaptar del proyecto referencia)
  8. RecorridoCacheService → REUTILIZAR sin cambios
  9. TrackingService → adaptar escrituras a Supabase
  10. BackgroundTrackingService → adaptar a Supabase

Fase 4 — Pantallas del repartidor
  11. EntregasScreen → GET /api/v1/logistica/repartidor/:id
  12. EnRutaScreen → GPS activo + flutter_map
  13. CompletarEntregaScreen → foto + receptor + PUT /entregas/:id/completar

Fase 5 — React Web Realtime
  14. Instalar @supabase/supabase-js en /web
  15. Reemplazar polling en MapaGPSPage por Supabase Realtime
  16. Agregar animación de marcadores interpolada
```

---

## 13. Variables de Entorno Flutter

```dart
// lib/core/config/supabase_config.dart
class SupabaseConfig {
  static const String url = String.fromEnvironment(
    'SUPABASE_URL',
    defaultValue: 'https://wqpibnqajphejrlocdka.supabase.co',
  );
  static const String anonKey = String.fromEnvironment(
    'SUPABASE_ANON_KEY',
    defaultValue: '',
  );
  static const String apiUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'http://10.0.2.2:3000/api/v1', // localhost en emulador Android
  );
}
```

---

## 14. Archivos del Proyecto Referencia — Estado de Reutilización

| Archivo | Acción | Cambios necesarios |
|---|---|---|
| `recorrido_cache_service.dart` | ✅ Reutilizar completo | Ninguno — usa SharedPreferences puro |
| `tracking_service.dart` | 🔄 Adaptar | Reemplazar Firestore por Supabase REST |
| `background_tracking_service.dart` | 🔄 Adaptar | Reemplazar Firestore por Supabase REST |
| `recorridos_service.dart` | 🔄 Adaptar | Reemplazar Firestore por Supabase REST |
| `delivery_completion_service.dart` | 🔄 Adaptar | Reemplazar Firestore + Storage por nuestro backend API |
| `bitacora_global_service.dart` | ⏸️ Opcional | Solo si se quiere bitácora de sesiones |

---

## 15. Ubicación de Archivos a Reutilizar

Los archivos del proyecto de referencia están en:

```
C:\Users\gadie\Documents\delivery-hermaco\lib\
├── services\
│   ├── recorrido_cache_service.dart   ← COPIAR SIN CAMBIOS
│   ├── tracking_service.dart          ← COPIAR Y ADAPTAR
│   ├── background_tracking_service.dart ← COPIAR Y ADAPTAR
│   └── recorridos_service.dart        ← COPIAR Y ADAPTAR
└── models\
    └── route_point_model.dart         ← COPIAR SIN CAMBIOS
```

### Destino en el nuevo proyecto

```
C:\Users\gadie\Documents\cadena-suministros\mobile\lib\
├── services\
│   ├── recorrido_cache_service.dart   ← pegar aquí
│   ├── tracking_service.dart          ← pegar aquí
│   ├── background_tracking_service.dart ← pegar aquí
│   └── recorridos_service.dart        ← pegar aquí
└── models\
    └── route_point_model.dart         ← pegar aquí
```

### Archivos que se copian SIN cambiar ninguna línea

- `recorrido_cache_service.dart` — usa solo `SharedPreferences` y lógica Dart pura
- `route_point_model.dart` — modelo de datos sin dependencias externas

---

## 16. Crear el Proyecto Flutter (Solo Android)

### Verificar Flutter instalado

```bash
flutter doctor
```

Debe mostrar ✅ en Android toolchain. Si no está instalado, descargar desde:
**https://docs.flutter.dev/get-started/install/windows**

### Crear el proyecto dentro de /mobile

Desde la raíz del monorepo `cadena-suministros/`:

```bash
cd mobile
flutter create . --platforms android --org com.cadena --project-name cadena_suministros
```

El `.` crea el proyecto **en la carpeta actual** (`mobile/`) sin crear subcarpeta.

### Resultado esperado

```
cadena-suministros/
└── mobile/
    ├── android/          ← solo esta plataforma
    ├── lib/
    │   └── main.dart
    ├── test/
    ├── pubspec.yaml
    ├── pubspec.lock
    └── README.md
```

**No se crean:** `ios/`, `windows/`, `linux/`, `macos/`, `web/`

### Verificar que solo tiene Android

```bash
ls mobile/
```

Debe mostrar `android/` pero NO `ios/`, `windows/`, etc.

---

## 17. Configuración Android para GPS en Background

En `mobile/android/app/src/main/AndroidManifest.xml` agregar estos permisos:

```xml
<manifest ...>
  <!-- Permisos GPS -->
  <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
  <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
  <uses-permission android:name="android.permission.ACCESS_BACKGROUND_LOCATION" />

  <!-- Foreground service para tracking en segundo plano -->
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
  <uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />

  <!-- Batería -->
  <uses-permission android:name="android.permission.BATTERY_STATS" />

  <application ...>
    <!-- Foreground service declaration -->
    <service
      android:name="id.flutter.flutter_background_service.BackgroundService"
      android:foregroundServiceType="location"
      android:exported="false" />
  </application>
</manifest>
```

---

## 18. Gitignore para Flutter en el monorepo

Agregar al `.gitignore` de la raíz:

```
# Flutter
mobile/.dart_tool/
mobile/.flutter-plugins
mobile/.flutter-plugins-dependencies
mobile/build/
mobile/.packages
mobile/pubspec.lock
mobile/android/.gradle/
mobile/android/local.properties
mobile/android/app/google-services.json
mobile/*.g.dart
```

---

*TrackingSystem.md v2.0 — GPS Tracking Flutter + Supabase para Cadena de Suministros*
