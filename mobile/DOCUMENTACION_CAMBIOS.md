# Documentacion tecnica de cambios en `mobile`

Este archivo resume el estado actual del modulo `mobile` y documenta los cambios realizados sobre toda la capa Flutter.

## Alcance

El modulo `mobile` fue reorganizado para:

- funcionar contra el backend HTTP del proyecto
- manejar autenticacion con session persistente
- soportar tracking en primer plano y segundo plano en Android
- mostrar una interfaz de reparto alineada con `DesignSystem_v3.md`
- replicar el lenguaje visual y la jerarquia de `lib/features/delivery`

## Estructura actual

### Entrada de la app

- [`mobile/lib/main.dart`](lib/main.dart)
  - inicializa Flutter
  - inicializa `AuthService`
  - arranca el servicio de tracking en background sin bloquear el arranque
  - inyecta `AuthController` con `Provider`
  - envuelve la app en `runZonedGuarded` para capturar errores de inicio

- [`mobile/lib/app.dart`](lib/app.dart)
  - define `MaterialApp`
  - usa un `AppGate` para decidir entre splash, login o home
  - centraliza el tema visual base
  - muestra una pantalla de carga propia mientras se restablece la sesion

### Configuracion y red

- [`mobile/lib/core/config/app_config.dart`](lib/core/config/app_config.dart)
  - define `API_URL` via `--dart-define`
  - trae fallback por defecto para emulador Android
  - conserva `repartidorRoleId`

- [`mobile/lib/core/network/api_client.dart`](lib/core/network/api_client.dart)
  - encapsula `Dio`
  - inyecta `Authorization: Bearer <token>` automaticamente
  - implementa refresh token al recibir `401`
  - evita refresh infinito con flags `skipAuthRefresh` y `retried`
  - usa timeout de 15 segundos para conexion y respuesta

### Persistencia de sesion

- [`mobile/lib/core/storage/session_store.dart`](lib/core/storage/session_store.dart)
  - persiste token, refresh token y usuario con `flutter_secure_storage`
  - reconstruye la sesion al iniciar la app
  - permite actualizar solo el access token despues del refresh
  - permite limpiar toda la sesion local

### Autenticacion

- [`mobile/lib/services/auth_service.dart`](lib/services/auth_service.dart)
  - login contra `/auth/login`
  - restauracion de sesion via `/auth/me`
  - logout contra `/auth/logout`
  - expone `currentSession`, `currentUser` y estado de sesion

- [`mobile/lib/controllers/auth_controller.dart`](lib/controllers/auth_controller.dart)
  - maneja bootstrap de sesion
  - controla loading y error de login
  - normaliza errores de Dio para UI

### Modelos

- [`mobile/lib/models/login_session.dart`](lib/models/login_session.dart)
  - modelo de sesion autenticada
  - soporta `fromJson`, `toJson` y `copyWith`

- [`mobile/lib/models/session_user.dart`](lib/models/session_user.dart)
  - representa al usuario autenticado
  - incluye `idUsuario`, `idRol`, `idSucursal`, `nombre`, `apellido`, `email`

- [`mobile/lib/models/logistica_model.dart`](lib/models/logistica_model.dart)
  - representa la entidad de logistica activa
  - incluye pedido, repartidor, entrega, estado y metadata visual

- [`mobile/lib/models/route_point_model.dart`](lib/models/route_point_model.dart)
  - representa un punto de recorrido
  - soporta serializacion para cache local y sincronizacion remota

### Servicios de negocio

- [`mobile/lib/services/logistica_service.dart`](lib/services/logistica_service.dart)
  - consulta logistica activa por repartidor
  - consume `/logistica/repartidor/:id`

- [`mobile/lib/services/viajes_service.dart`](lib/services/viajes_service.dart)
  - obtiene y ordena entregas pendientes o en ruta
  - inicia rutas usando `/entregas/:id/iniciar` y `/logistica/:id/estado`
  - sincroniza la entrega activa en cache local
  - dispara `TrackingService.syncTracking()` despues de iniciar una ruta

- [`mobile/lib/services/tracking_gps_service.dart`](lib/services/tracking_gps_service.dart)
  - hace `PUT /tracking-gps`
  - envia latitud, longitud, velocidad, bateria e id_logistica

- [`mobile/lib/services/recorridos_service.dart`](lib/services/recorridos_service.dart)
  - captura puntos de recorrido para entregas activas
  - sincroniza puntos con `/entregas/:id/coordenadas`
  - cachea puntos pendientes cuando falla la red
  - recupera la entrega activa actual del repartidor

- [`mobile/lib/services/recorrido_cache_service.dart`](lib/services/recorrido_cache_service.dart)
  - persiste cache local de recorridos con `SharedPreferences`
  - guarda colas pendientes de subida
  - mantiene la entrega activa por usuario

- [`mobile/lib/services/tracking_service.dart`](lib/services/tracking_service.dart)
  - es el orquestador principal del tracking
  - decide si el tracking puede correr segun rol, horario y entregas activas
  - inicia tracking en foreground o background segun plataforma
  - captura posicion inicial al arrancar
  - ejecuta health checks periodicos
  - filtra escrituras por distancia minima, tiempo minimo y estado ocupado/disponible
  - emite logs por `Stream<TrackingLog>` para la UI

- [`mobile/lib/services/background_tracking_service.dart`](lib/services/background_tracking_service.dart)
  - configura `flutter_background_service` en Android
  - define el servicio de foreground con tipo `location`
  - escucha comandos `start_tracking` y `stop_tracking`
  - ejecuta captura periodica de ubicacion en el isolate de fondo

### UI principal

- [`mobile/lib/features/auth/screens/login_screen.dart`](lib/features/auth/screens/login_screen.dart)
  - login redisenado con estilo Aurora Neumorphic Glass
  - inputs en cards inset
  - boton primario con gradiente
  - manejo visual de errores de autenticacion

- [`mobile/lib/features/repartidor/screens/home_screen.dart`](lib/features/repartidor/screens/home_screen.dart)
  - shell principal del repartidor
  - usa `PageView` con tabs para Inicio, Viajes, Tracking y Usuario
  - agrega bottom bar con animacion liquida tipo "gota"
  - incluye FAB central con notch
  - muestra tarjetas de resumen, listas de entregas y panel de perfil
  - abre modal con detalle de cada logistica

- [`mobile/lib/features/repartidor/screens/viajes_tab.dart`](lib/features/repartidor/screens/viajes_tab.dart)
  - replica la vista de viajes del proyecto de referencia
  - soporta vista de lista y cuadricula con persistencia de preferencia
  - hace polling automatico para reflejar nuevas asignaciones del admin
  - permite iniciar una ruta desde cada entrega
  - mantiene animacion de transicion entre layouts

- [`mobile/lib/features/repartidor/screens/tracking_screen.dart`](lib/features/repartidor/screens/tracking_screen.dart)
  - panel visual para iniciar y detener tracking
  - muestra estado actual, contador de eventos y bitacora reciente
  - escucha el stream de logs de tracking

### Sistema visual

- [`mobile/lib/core/widgets/aurora/aurora_components.dart`](lib/core/widgets/aurora/aurora_components.dart)
  - concentra la paleta Aurora
  - define fondo animado con blobs organicos
  - define cards glass e inset
  - define botones primarios y tactiles
  - define iconos inset
  - define titulos de seccion, tarjetas de estadistica y chips de estado

- [`mobile/lib/core/utils/neumorphic_helper.dart`](lib/core/utils/neumorphic_helper.dart)
  - helper de decoraciones neumorficas reutilizado por la barra inferior y el shell
  - ahora usa los tokens de `DesignSystem_v3.md`

## Design System aplicado

La UI de `mobile` fue alineada con `DesignSystem_v3.md` en estos puntos:

- fondo `Aurora` animado
- paleta principal:
  - `#0F0C29`
  - `#141136`
  - `#EFEFFF`
  - `#E6E6FA`
  - `#6A11CB`
  - `#2575FC`
  - `#A29BFE`
  - `#4A00E0`
  - `#8E2DE2`
  - `#12C2E9`
- sombras duales con fuente de luz superior izquierda
- tarjetas elevadas e inset
- botones tactiles con gradiente primario
- barra inferior con comportamiento liquido y notch central
- tratamiento de texto, iconos y acentos consistente entre pantallas

## Android

- [`mobile/android/app/src/main/AndroidManifest.xml`](android/app/src/main/AndroidManifest.xml)
  - habilita `INTERNET`
  - habilita `ACCESS_NETWORK_STATE`
  - habilita `FOREGROUND_SERVICE_LOCATION`
  - declara el servicio background con `android:foregroundServiceType="location"`
  - deja `usesCleartextTraffic="true"` para desarrollo local

## Dependencias relevantes

Definidas en [`mobile/pubspec.yaml`](pubspec.yaml):

- `dio`
- `provider`
- `flutter_secure_storage`
- `shared_preferences`
- `geolocator`
- `flutter_background_service`
- `flutter_background_service_android`
- `flutter_map`
- `latlong2`
- `battery_plus`
- `connectivity_plus`
- `equatable`

## Comportamiento operativo

- En emulador Android:
  - usar `http://10.0.2.2:3000/api/v1`
- En dispositivo fisico:
  - usar la IP LAN de la PC con el backend
- La app depende de:
  - login valido
  - token + refresh token persistidos
  - permisos de ubicacion
  - permisos de foreground service en Android

## Flujo funcional actual

1. La app arranca.
2. Se restaura la sesion desde storage seguro.
3. Si no hay sesion, se muestra login.
4. Si hay sesion, se entra al shell del repartidor.
5. El home carga entregas activas del backend.
6. Tracking decide si puede iniciar por rol, horario y entregas activas.
7. Si corresponde, captura ubicacion en foreground o background.
8. Los puntos de recorrido se envian al backend y, si falla la red, se cachean localmente.

## Notas tecnicas

- Se eliminaron dependencias visuales de Firebase/Firestore del flujo activo de `mobile`.
- La capa de UI se concentro en widgets reutilizables para mantener consistencia.
- El tracking esta pensado para evitar escrituras innecesarias y reducir ruido de GPS.
- El refresh token ya esta integrado en el cliente HTTP.

## Estado de trabajo

`mobile` ya no es una copia pasiva: ahora funciona como una app independiente conectada al backend actual, con tracking, autenticacion persistente, cache local y una UI alineada al sistema visual Aurora.
