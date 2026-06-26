import 'dart:async';
import 'dart:io';

import 'package:battery_plus/battery_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_background_service/flutter_background_service.dart';
import 'package:geolocator/geolocator.dart';
import 'package:dio/dio.dart';

import '../core/network/api_client.dart';
import '../core/storage/session_store.dart';
import 'recorridos_service.dart';
import 'package:permission_handler/permission_handler.dart';

const String kTrackingNotificationChannelId = 'my_foreground';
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
    var status = await Permission.notification.status;
    if (!status.isGranted) {
      status = await Permission.notification.request();
    }

    var locStatus = await Permission.locationAlways.status;
    if (!locStatus.isGranted) {
      locStatus = await Permission.locationAlways.request();
      if (!locStatus.isGranted) {
        locStatus = await Permission.location.request();
      }
    }

    if (!status.isGranted) {
      debugPrint('No notification permissions granted, background service cannot start safely on Android 13+');
      return;
    }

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
  await SessionStore.instance.initialize();

  final api = ApiClient.instance;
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
    try {
      final response = await api.client.get('/usuarios/$userId/estado-tracking');
      return response.data['data'] as Map<String, dynamic>?;
    } on DioException catch (e) {
      if (e.response?.statusCode == 401) {
        debugPrint('AUTH_EXPIRED: tracking detenido por sesión expirada para usuario $userId');
      } else {
        debugPrint('Error loadUserRow: $e');
      }
      return null;
    } catch (e) {
      debugPrint('Error loadUserRow: $e');
      return null;
    }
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
      final response = await api.client.get('/logistica/repartidor/$userId');
      final data = (response.data['data'] as List<dynamic>?) ?? [];
      return data.any((item) =>
          (item as Map<String, dynamic>)['estado']?.toString().toLowerCase() == 'en_camino');
    } on DioException catch (e) {
      if (e.response?.statusCode == 401) {
        debugPrint('AUTH_EXPIRED: tracking detenido por sesión expirada para usuario $userId');
      } else {
        debugPrint('Error checking active deliveries: $e');
      }
      return false;
    } catch (e) {
      debugPrint('Error checking active deliveries: $e');
      return false;
    }
  }

  Future<bool> isWithinTrackingWindow(int userId) async {
    if (kDebugMode) {
      return true;
    }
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

    try {
      await api.client.put('/usuarios/$userId/estado-tracking', data: <String, dynamic>{
        'estado_disponibilidad': desired,
      });
    } on DioException catch (e) {
      if (e.response?.statusCode == 401) {
        debugPrint('AUTH_EXPIRED: tracking detenido por sesión expirada para usuario $userId');
      } else {
        debugPrint('Error updating availability for user $userId: $e');
      }
    } catch (e) {
      debugPrint('Error updating availability for user $userId: $e');
    }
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
      final response = await api.client.get('/logistica/repartidor/$userId');
      final data = (response.data['data'] as List<dynamic>?) ?? [];
      final match = data.firstWhere(
        (item) => (item as Map<String, dynamic>)['estado']?.toString().toLowerCase() == 'en_camino',
        orElse: () => null,
      );
      return match != null ? (match['id_logistica'] as num?)?.toInt() : null;
    } on DioException catch (e) {
      if (e.response?.statusCode == 401) {
        debugPrint('AUTH_EXPIRED: tracking detenido por sesión expirada para usuario $userId');
      } else {
        debugPrint('Error resolving active logistica id: $e');
      }
      return null;
    } catch (e) {
      debugPrint('Error resolving active logistica id: $e');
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
          await api.client.put('/usuarios/$uid/estado-tracking', data: <String, dynamic>{
            'estado_disponibilidad': 'offline',
          });
        } on DioException catch (e) {
          if (e.response?.statusCode == 401) {
            debugPrint('AUTH_EXPIRED: tracking detenido por sesión expirada para usuario $uid');
          } else {
            debugPrint('Error marcando usuario offline: $e');
          }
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

      debugPrint('🔄 [BG] updateLocation llamada para userId: $userId');
      final canTrackNow = await isWithinTrackingWindow(parsedUserId);
      if (!canTrackNow) {
        debugPrint('🕒 [BG] Tracking fuera de horario, deteniendo.');
        await syncAvailabilityWithSchedule(parsedUserId, inWindow: false);
        return;
      }

      final permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        debugPrint('🚫 [BG] Sin permiso de ubicación, no se actualiza');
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

      debugPrint('🚗 [BG] Velocidad: ${speedKmh.toStringAsFixed(1)} km/h, Batería: $batteryLevel%, Estado: $availabilityNow');

      double dynamicDistanceThreshold = 5.0;
      if (speedKmh > 60.0) {
        dynamicDistanceThreshold = 50.0;
      } else if (speedKmh > 30.0) {
        dynamicDistanceThreshold = 25.0;
      } else if (speedKmh > 10.0) {
        dynamicDistanceThreshold = 10.0;
      }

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
          if (!kDebugMode && distance < minDistanceMetersAvailable) {
            debugPrint('[BG] Disponible: desplazamiento ${distance.toStringAsFixed(1)}m < ${minDistanceMetersAvailable.toStringAsFixed(0)}m, no se escribe');
            await registerRoutePointIfNeeded(parsedUserId, position);
            return;
          }

          if (!kDebugMode && lastWriteAt != null &&
              DateTime.now().difference(lastWriteAt!) < minTimeBetweenWritesAvailable) {
            debugPrint('[BG] Disponible: esperando ventana de writes (${DateTime.now().difference(lastWriteAt!).inMinutes} min transcurridos), no se escribe');
            await registerRoutePointIfNeeded(parsedUserId, position);
            return;
          }
        } else if (availabilityNow == 'ocupado' && !kDebugMode && distance < dynamicDistanceThreshold && !stale) {
          debugPrint('[BG] Ocupado: desplazamiento ${distance.toStringAsFixed(1)}m < ${dynamicDistanceThreshold}m (Speed: ${speedKmh.toStringAsFixed(1)}km/h) y no expiro stale time, no se escribe');
          await registerRoutePointIfNeeded(parsedUserId, position);
          return;
        }
      }

      debugPrint('📡 [BG] ESCRIBIENDO UBICACIÓN: lat=${position.latitude}, lon=${position.longitude}, logistica=$logisticaId');

      await api.client.put('/tracking-gps', data: <String, dynamic>{
        'id_logistica': logisticaId,
        'latitud': position.latitude,
        'longitud': position.longitude,
        'velocidad': availabilityNow == 'ocupado' ? speedKmh : 0.0,
        'bateria': batteryLevel,
      });

      debugPrint('✅ [BG] Ubicación escrita exitosamente en API');

      lastPosition = position;
      lastWriteAt = DateTime.now();
      lastWritePosition = position;

      await registerRoutePointIfNeeded(parsedUserId, position);
    } on DioException catch (e) {
      if (e.response?.statusCode == 401) {
        debugPrint('AUTH_EXPIRED: tracking detenido por sesión expirada para usuario $userId');
        await stopTimer(markOffline: false);
      } else {
        debugPrint('❌ [BG] Background updateLocation error: $e');
      }
    } catch (e) {
      debugPrint('❌ [BG] Background updateLocation error: $e');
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
