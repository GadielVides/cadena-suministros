import 'dart:async';
import 'dart:io';

import 'package:battery_plus/battery_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_background_service/flutter_background_service.dart';
import 'package:geolocator/geolocator.dart';

import '../core/config/supabase_config.dart';
import 'recorridos_service.dart';

const String kTrackingNotificationChannelId = 'cs_tracking_channel';
const int kTrackingNotificationId = 9001;

Future<void> initializeBackgroundTrackingService() async {
  if (kIsWeb || !Platform.isAndroid) {
    return;
  }

  final service = FlutterBackgroundService();
  await service.configure(
    androidConfiguration: AndroidConfiguration(
      onStart: backgroundTrackingOnStart,
      autoStart: false,
      isForegroundMode: true,
      notificationChannelId: kTrackingNotificationChannelId,
      initialNotificationTitle: 'Cadena de Suministros',
      initialNotificationContent: 'Tracking activo',
      foregroundServiceNotificationId: kTrackingNotificationId,
    ),
    iosConfiguration: IosConfiguration(autoStart: false),
  );
}

Future<void> startBackgroundTracking(
  String userId, {
  bool forceRestart = false,
  String? sucursalId,
  double? sucursalLat,
  double? sucursalLng,
  double? sucursalRadiusMeters,
}) async {
  if (kIsWeb || !Platform.isAndroid) {
    return;
  }

  try {
    final service = FlutterBackgroundService();
    final running = await service.isRunning();

    if (!running || forceRestart) {
      if (running && forceRestart) {
        service.invoke('stopService');
        await Future.delayed(const Duration(milliseconds: 400));
      }

      await service.startService();
      await Future.delayed(const Duration(milliseconds: 1500));
    }

    service.invoke(
      'start_tracking',
      <String, dynamic>{
        'userId': userId,
        'sucursalId': sucursalId,
        'sucursalLat': sucursalLat,
        'sucursalLng': sucursalLng,
        'sucursalRadiusMeters': sucursalRadiusMeters,
      },
    );
  } catch (e) {
    debugPrint('Error iniciando background tracking: $e');
  }
}

Future<void> stopBackgroundTracking({String? sessionId}) async {
  if (kIsWeb || !Platform.isAndroid) {
    return;
  }

  try {
    final service = FlutterBackgroundService();
    if (sessionId != null) {
      service.invoke('stop_tracking', <String, dynamic>{'sessionId': sessionId});
    } else {
      service.invoke('stop_tracking');
    }
  } catch (e) {
    debugPrint('Error deteniendo background tracking: $e');
  }
}

@pragma('vm:entry-point')
void backgroundTrackingOnStart(ServiceInstance service) async {
  WidgetsFlutterBinding.ensureInitialized();

  final supabase = SupabaseConfig.client;
  final battery = Battery();

  String? currentUserId;
  Timer? timer;
  Position? lastPosition;
  Position? lastRouteCapturePosition;
  DateTime? lastWriteAt;
  Position? lastWritePosition;
  DateTime? lastRoutePointAt;
  bool isUpdatingLocation = false;
  String availabilityState = 'offline';

  const double minDistanceMeters = 5.0;
  const double minDistanceMetersAvailable = 50.0;
  const Duration minTimeBetweenWritesAvailable = Duration(minutes: 5);
  const Duration maxTimeWithoutWrite = Duration(minutes: 2);
  const double minStaleDistanceMeters = 10.0;
  const Duration minTimeBetweenRoutePoints = Duration(seconds: 10);
  const double minRouteCaptureDistanceMeters = 6.0;
  const int updateIntervalSeconds = 5;
  const int workdayStartHour = 7;
  const int workdayStartMinute = 0;
  const int workdayEndHour = 17;
  const int workdayEndMinute = 40;

  Future<Map<String, dynamic>?> loadUserRow(int userId) async {
    final rows = (await supabase
        .from('usuarios')
        .select('id_usuario,id_rol,activo,estado_disponibilidad,location_tracking_enabled')
        .eq('id_usuario', userId)
        .limit(1)) as List<Map<String, dynamic>>;

    if (rows.isEmpty) {
      return null;
    }

    return rows.first;
  }

  bool isSunday(DateTime now) => now.weekday == DateTime.sunday;

  bool isWithinRegularWindow(DateTime now) {
    final afterStart = now.hour > workdayStartHour ||
        (now.hour == workdayStartHour && now.minute >= workdayStartMinute);
    final beforeEnd = now.hour < workdayEndHour ||
        (now.hour == workdayEndHour && now.minute < workdayEndMinute);
    return afterStart && beforeEnd;
  }

  Future<bool> hasActiveDeliveries(int userId) async {
    try {
      final rows = (await supabase
          .from('logistica')
          .select('id_logistica')
          .eq('id_repartidor', userId)
          .eq('estado', 'en_camino')
          .limit(1)) as List<Map<String, dynamic>>;
      return rows.isNotEmpty;
    } catch (_) {
      return false;
    }
  }

  Future<bool> isWithinTrackingWindow(int userId) async {
    final now = DateTime.now();
    if (isSunday(now)) {
      return false;
    }

    if (isWithinRegularWindow(now)) {
      return true;
    }

    return hasActiveDeliveries(userId);
  }

  Future<String> desiredAvailabilityForSchedule(
    int userId, {
    required bool inWindow,
  }) async {
    if (!inWindow) {
      return 'offline';
    }

    final row = await loadUserRow(userId);
    if (row == null) {
      return 'offline';
    }

    final enabled = row['location_tracking_enabled'] == true;
    final role = (row['id_rol'] as num?)?.toInt() ?? 0;
    final active = row['activo'] == true;
    if (!enabled || role != 4 || !active) {
      return 'offline';
    }

    return await hasActiveDeliveries(userId) ? 'ocupado' : 'disponible';
  }

  Future<void> syncAvailabilityWithSchedule(
    int userId, {
    required bool inWindow,
  }) async {
    final desired = await desiredAvailabilityForSchedule(userId, inWindow: inWindow);
    final row = await loadUserRow(userId);
    if (row == null) {
      return;
    }

    final current = (row['estado_disponibilidad'] as String?) ?? 'offline';
    if (current == desired) {
      return;
    }

    await supabase
        .from('usuarios')
        .update(<String, dynamic>{
          'estado_disponibilidad': desired,
          if (desired == 'offline') 'ultima_conexion': DateTime.now().toIso8601String(),
        })
        .eq('id_usuario', userId);
  }

  Future<double?> readBatteryLevel() async {
    try {
      return (await battery.batteryLevel).toDouble();
    } catch (_) {
      return null;
    }
  }

  Future<int?> resolveActiveLogisticaId(int userId) async {
    try {
      final rows = (await supabase
          .from('logistica')
          .select('id_logistica')
          .eq('id_repartidor', userId)
          .eq('estado', 'en_camino')
          .limit(1)) as List<Map<String, dynamic>>;

      if (rows.isEmpty) {
        return null;
      }

      return (rows.first['id_logistica'] as num?)?.toInt();
    } catch (_) {
      return null;
    }
  }

  Future<void> registerRoutePointIfNeeded(
    int userId,
    Position position,
  ) async {
    if (availabilityState != 'ocupado' && availabilityState != 'disponible') {
      return;
    }

    final now = DateTime.now();
    if (lastRoutePointAt != null &&
        now.difference(lastRoutePointAt!) < minTimeBetweenRoutePoints) {
      return;
    }

    if (lastRouteCapturePosition != null) {
      final routeDistance = Geolocator.distanceBetween(
        lastRouteCapturePosition!.latitude,
        lastRouteCapturePosition!.longitude,
        position.latitude,
        position.longitude,
      );

      if (routeDistance < minRouteCaptureDistanceMeters) {
        return;
      }
    }

    final captured = await RecorridosService.instance.capturePointForActiveDeliveries(
      userId.toString(),
      position,
    );
    if (captured > 0) {
      lastRoutePointAt = now;
      lastRouteCapturePosition = position;
    }
  }

  Future<void> stopTimer({bool markOffline = false}) async {
    timer?.cancel();
    timer = null;

    final uidRaw = currentUserId;
    currentUserId = null;
    lastPosition = null;
    lastRouteCapturePosition = null;
    lastWriteAt = null;
    lastWritePosition = null;
    lastRoutePointAt = null;
    availabilityState = 'offline';

    if (markOffline && uidRaw != null) {
      final uid = int.tryParse(uidRaw);
      if (uid != null) {
        try {
          await supabase
              .from('usuarios')
              .update(<String, dynamic>{
                'estado_disponibilidad': 'offline',
                'ultima_conexion': DateTime.now().toIso8601String(),
              })
              .eq('id_usuario', uid);
        } catch (e) {
          debugPrint('Error marcando usuario offline: $e');
        }
      }
    }
  }

  Future<void> updateLocation(
    String userId, {
    Position? providedPosition,
  }) async {
    if (isUpdatingLocation) {
      return;
    }

    isUpdatingLocation = true;
    try {
      final parsedUserId = int.tryParse(userId);
      if (parsedUserId == null) {
        return;
      }

      final canTrackNow = await isWithinTrackingWindow(parsedUserId);
      if (!canTrackNow) {
        await syncAvailabilityWithSchedule(parsedUserId, inWindow: false);
        return;
      }

      final permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        return;
      }

      final position = providedPosition ??
          await Geolocator.getCurrentPosition(
            desiredAccuracy: LocationAccuracy.high,
          );

      final availabilityNow = await desiredAvailabilityForSchedule(
        parsedUserId,
        inWindow: true,
      );
      await syncAvailabilityWithSchedule(parsedUserId, inWindow: true);

      final speedKmh = position.speed >= 0 ? position.speed * 3.6 : 0.0;
      final batteryLevel = await readBatteryLevel();
      final logisticaId = await resolveActiveLogisticaId(parsedUserId);

      if (lastPosition != null) {
        final distance = Geolocator.distanceBetween(
          lastPosition!.latitude,
          lastPosition!.longitude,
          position.latitude,
          position.longitude,
        );

        final distanceSinceWrite = lastWritePosition == null
            ? distance
            : Geolocator.distanceBetween(
                lastWritePosition!.latitude,
                lastWritePosition!.longitude,
                position.latitude,
                position.longitude,
              );

        final stale = lastWriteAt != null &&
            DateTime.now().difference(lastWriteAt!) >= maxTimeWithoutWrite &&
            distanceSinceWrite >= minStaleDistanceMeters;

        if (availabilityNow == 'disponible') {
          if (distance < minDistanceMetersAvailable) {
            await registerRoutePointIfNeeded(parsedUserId, position);
            return;
          }

          if (lastWriteAt != null &&
              DateTime.now().difference(lastWriteAt!) < minTimeBetweenWritesAvailable) {
            await registerRoutePointIfNeeded(parsedUserId, position);
            return;
          }
        } else if (availabilityNow == 'ocupado' && distance < minDistanceMeters && !stale) {
          await registerRoutePointIfNeeded(parsedUserId, position);
          return;
        }
      }

      await supabase.from('tracking_gps').upsert(
        <String, dynamic>{
          'id_usuario': parsedUserId,
          'id_logistica': logisticaId,
          'latitud': position.latitude,
          'longitud': position.longitude,
          'velocidad': availabilityNow == 'ocupado' ? speedKmh : 0.0,
          'bateria': batteryLevel,
          'updated_at': DateTime.now().toIso8601String(),
        },
        onConflict: 'id_usuario',
      );

      lastPosition = position;
      lastWriteAt = DateTime.now();
      lastWritePosition = position;

      await registerRoutePointIfNeeded(parsedUserId, position);
    } catch (e) {
      debugPrint('Background updateLocation error: $e');
    } finally {
      isUpdatingLocation = false;
    }
  }

  service.on('start_tracking').listen((event) async {
    final userId = event?['userId']?.toString();
    if (userId == null || userId.isEmpty) {
      return;
    }

    currentUserId = userId;
    final parsed = int.tryParse(userId);
    if (parsed != null) {
      await syncAvailabilityWithSchedule(parsed, inWindow: true);
    }

    await updateLocation(userId);

    timer?.cancel();
    timer = Timer.periodic(const Duration(seconds: updateIntervalSeconds), (_) async {
      final id = currentUserId;
      if (id == null) {
        return;
      }
      await updateLocation(id);
    });
  });

  service.on('stopService').listen((event) async {
    await stopTimer(markOffline: true);
    if (event != null && event['androidServiceInstance'] != null) {
      final serviceInstance = event['androidServiceInstance'] as AndroidServiceInstance;
      await serviceInstance.stopSelf();
    }
  });

  service.on('stop_tracking').listen((_) async {
    await stopTimer(markOffline: true);
  });
}
