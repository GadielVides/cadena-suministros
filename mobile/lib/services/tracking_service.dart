import 'dart:async';
import 'dart:io';

import 'package:battery_plus/battery_plus.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter_background_service/flutter_background_service.dart';
import 'package:geolocator/geolocator.dart';
import '../core/network/api_client.dart';
import '../models/session_user.dart';
import 'auth_service.dart';
import 'background_tracking_service.dart';
import 'recorridos_service.dart';

class TrackingLog {
  final String message;
  final DateTime timestamp;
  final bool wasWritten;

  const TrackingLog({
    required this.message,
    required this.timestamp,
    required this.wasWritten,
  });
}

class TrackingService {
  TrackingService._internal();

  factory TrackingService() => _instance;

  static final TrackingService _instance = TrackingService._internal();
  static final TrackingService instance = _instance;

  final AuthService _authService = AuthService.instance;
  final ApiClient _api = ApiClient.instance;
  final RecorridosService _recorridosService = RecorridosService.instance;
  final Battery _battery = Battery();

  final StreamController<TrackingLog> _logsController = StreamController<TrackingLog>.broadcast();

  Stream<TrackingLog> get logsStream => _logsController.stream;
  bool get isTracking => _isTracking;
  String? get currentUserId => _currentUserId?.toString();

  StreamSubscription<Position>? _positionSubscription;
  Timer? _healthCheckTimer;
  Timer? _startupLocationRetryTimer;

  int? _currentUserId;
  bool _isTracking = false;
  bool _healthCheckRunning = false;
  bool _startupLocationCaptureInProgress = false;
  int _startupLocationRetryAttempts = 0;

  Position? _lastPosition;
  Position? _lastWritePosition;
  Position? _lastRouteCapturePosition;
  DateTime? _lastWriteAt;
  DateTime? _lastRoutePointAt;

  DateTime? _lastScheduleDecisionAt;
  bool? _lastScheduleDecision;

  static const double _minDistanceMeters = 50;
  static const double _minRouteCaptureDistanceMeters = 6;
  static const double _minStaleDistanceMeters = 10;
  static const Duration _minTimeBetweenWritesAvailable = Duration(minutes: 5);
  static const Duration _maxOccupiedStaleTime = Duration(minutes: 2);
  static const Duration _minTimeBetweenRoutePoints = Duration(seconds: 10);
  static const Duration _healthCheckInterval = Duration(seconds: 30);
  static const Duration _scheduleDecisionCacheTtl = Duration(seconds: 45);
  static const Duration _freshStartupLocationWindow = Duration(seconds: 45);
  static const Duration _startupLocationRetryDelay = Duration(seconds: 12);
  static const int _maxStartupLocationRetries = 3;
  static const int _workdayStartHour = 7;
  static const int _workdayStartMinute = 0;
  static const int _workdayEndHour = 17;
  static const int _workdayEndMinute = 40;

  Future<SessionUser?> _currentUser() async {
    final session = _authService.currentSession ?? await _authService.restoreSession();
    return session?.usuario;
  }

  Future<Map<String, dynamic>?> _loadUserRow(int userId) async {
    final response = await _api.client.get('/usuarios/$userId/estado-tracking');
    return response.data['data'] as Map<String, dynamic>?;
  }

  bool _isSunday(DateTime now) => now.weekday == DateTime.sunday;

  bool _isInRegularWindow(DateTime now) {
    final afterStart = now.hour > _workdayStartHour ||
        (now.hour == _workdayStartHour && now.minute >= _workdayStartMinute);
    final beforeEnd = now.hour < _workdayEndHour ||
        (now.hour == _workdayEndHour && now.minute < _workdayEndMinute);
    return afterStart && beforeEnd;
  }

  Future<bool> _isWithinTrackingWindow(
    int userId, {
    bool forceRefresh = false,
  }) async {
    if (kDebugMode) {
      return true;
    }
    final now = DateTime.now();

    if (_isSunday(now)) {
      _lastScheduleDecisionAt = now;
      _lastScheduleDecision = false;
      return false;
    }

    if (_isInRegularWindow(now)) {
      _lastScheduleDecisionAt = now;
      _lastScheduleDecision = true;
      return true;
    }

    if (!forceRefresh &&
        _lastScheduleDecisionAt != null &&
        _lastScheduleDecision != null &&
        now.difference(_lastScheduleDecisionAt!) < _scheduleDecisionCacheTtl) {
      return _lastScheduleDecision!;
    }

    final hasActive = await hasActiveDeliveries(userId);
    _lastScheduleDecisionAt = now;
    _lastScheduleDecision = hasActive;
    return hasActive;
  }

  Future<bool> _isTrackingAllowedForUser(int userId) async {
    try {
      final row = await _loadUserRow(userId);
      if (row == null) {
        debugPrint('User not found for tracking: $userId');
        return false;
      }

      final enabled = row['location_tracking_enabled'] == true;
      final role = (row['id_rol'] as num?)?.toInt() ?? 0;
      final active = row['activo'] == true;

      if (!enabled || !active) {
        return false;
      }

      return role == 4;
    } catch (e) {
      debugPrint('Error verifying tracking permission: $e');
      return false;
    }
  }

  Future<void> startTracking({bool captureStartupLocation = true}) async {
    final user = await _currentUser();
    if (user == null) {
      return;
    }

    final userId = user.idUsuario;

    if (_isTracking && _currentUserId == userId) {
      final alive = await _isTrackingAlive();
      if (alive) {
        _startHealthCheck(userId);
        if (Platform.isAndroid) {
          await startBackgroundTracking(userId.toString());
        }
        return;
      }

      await _forceCleanup();
    }

    if (_isTracking && _currentUserId != null && _currentUserId != userId) {
      await stopTracking();
    }

    final withinWindow = await _isWithinTrackingWindow(userId);
    if (!withinWindow) {
      await _syncAvailabilityWithSchedule(userId, inWindow: false);
      return;
    }

    final allowed = await _isTrackingAllowedForUser(userId);
    if (!allowed) {
      await _syncAvailabilityWithSchedule(userId, inWindow: false);
      return;
    }

    await _syncAvailabilityWithSchedule(userId, inWindow: true);

    final permissionOk = await _ensureLocationPermission();
    if (!permissionOk) {
      _emit('Permiso de ubicacion denegado', false);
      return;
    }

    _currentUserId = userId;
    _isTracking = true;
    _lastPosition = null;
    _lastWritePosition = null;
    _lastRouteCapturePosition = null;
    _lastWriteAt = null;
    _lastRoutePointAt = null;

    _startHealthCheck(userId);

    if (captureStartupLocation) {
      final shouldCaptureStartupLocation = _lastWriteAt == null ||
          DateTime.now().difference(_lastWriteAt!) > _freshStartupLocationWindow;
      if (shouldCaptureStartupLocation) {
        await _captureStartupLocation(userId);
      }
    }

    if (Platform.isAndroid) {
      await startBackgroundTracking(userId.toString());
      return;
    }

    _positionSubscription?.cancel();
    _positionSubscription = Geolocator.getPositionStream(
      locationSettings: const LocationSettings(
        accuracy: LocationAccuracy.high,
        distanceFilter: 5,
      ),
    ).listen(
      (position) {
        _updateLocation(userId, position);
      },
      onError: (error) {
        _emit('Error de ubicacion: $error', false);
      },
    );
  }

  Future<void> syncTracking() async {
    final user = await _currentUser();
    if (user == null) {
      return;
    }

    final userId = user.idUsuario;
    final withinWindow = await _isWithinTrackingWindow(userId, forceRefresh: true);
    final row = await _loadUserRow(userId);
    if (row == null) {
      return;
    }

    final enabled = row['location_tracking_enabled'] == true;
    final role = (row['id_rol'] as num?)?.toInt() ?? 0;
    
    final desiredAvailability = await _syncAvailabilityWithSchedule(
      userId,
      inWindow: withinWindow,
    );
    
    final shouldTrack = enabled && role == 4 && desiredAvailability != 'offline';

    debugPrint('🔄 [APP] syncTracking: enabled=$enabled, role=$role, desiredAvailability=$desiredAvailability, shouldTrack=$shouldTrack, isTracking=$_isTracking');

    if (shouldTrack && !_isTracking) {
      await startTracking();
      return;
    }

    if (!shouldTrack && _isTracking) {
      await stopTracking();
      return;
    }

    if (shouldTrack && _isTracking && Platform.isAndroid) {
      await startBackgroundTracking(userId.toString());
    }

    if (shouldTrack && _isTracking) {
      _startHealthCheck(userId);
    }
  }

  Future<void> stopTracking() async {
    if (!_isTracking) {
      return;
    }

    if (Platform.isAndroid) {
      await stopBackgroundTracking();
    }

    await _positionSubscription?.cancel();
    _positionSubscription = null;

    _healthCheckTimer?.cancel();
    _healthCheckTimer = null;

    _startupLocationRetryTimer?.cancel();
    _startupLocationRetryTimer = null;
    _startupLocationRetryAttempts = 0;

    _currentUserId = null;
    _isTracking = false;
    _lastPosition = null;
    _lastWritePosition = null;
    _lastRouteCapturePosition = null;
    _lastWriteAt = null;
    _lastRoutePointAt = null;

    _emit('Tracking detenido', false);
  }

  Future<bool> registerCurrentLocationOnAppOpen() async {
    final user = await _currentUser();
    if (user == null) {
      return false;
    }

    final withinWindow = await _isWithinTrackingWindow(user.idUsuario);
    if (!withinWindow) {
      return false;
    }

    return _captureStartupLocation(user.idUsuario);
  }

  Future<bool> hasActiveDeliveries(int userId) async {
    try {
      final response = await _api.client.get('/logistica/repartidor/$userId');
      final data = (response.data['data'] as List<dynamic>?) ?? [];
      return data.any((item) =>
          (item as Map<String, dynamic>)['estado']?.toString().toLowerCase() == 'en_camino');
    } catch (e) {
      debugPrint('Error verificando entregas activas: $e');
      return false;
    }
  }

  Future<void> forceReset(String userId) async {
    final parsed = int.tryParse(userId);
    await _forceCleanup();
    if (parsed != null) {
      _currentUserId = parsed;
      await startTracking();
    } else {
      await startTracking();
    }
  }

  Future<void> dispose() async {
    await stopTracking();
    await _logsController.close();
  }

  void _startHealthCheck(int userId) {
    _healthCheckTimer?.cancel();
    _healthCheckTimer = Timer.periodic(_healthCheckInterval, (_) async {
      await _runHealthCheck(userId);
    });
  }

  Future<void> _runHealthCheck(int userId) async {
    if (!_isTracking || _currentUserId != userId || _healthCheckRunning) {
      return;
    }

    _healthCheckRunning = true;
    try {
      final withinWindow = await _isWithinTrackingWindow(userId, forceRefresh: true);
      if (!withinWindow) {
        await _syncAvailabilityWithSchedule(userId, inWindow: false);
        await stopTracking();
        return;
      }

      final row = await _loadUserRow(userId);
      if (row == null) {
        return;
      }

      final enabled = row['location_tracking_enabled'] == true;
      final role = (row['id_rol'] as num?)?.toInt() ?? 0;
      final availability = (row['estado_disponibilidad'] as String?) ?? 'offline';

      if (!enabled || role != 4) {
        await stopTracking();
        return;
      }

      if (availability == 'ocupado') {
        final stale = _lastWriteAt == null ||
            DateTime.now().difference(_lastWriteAt!) >= _maxOccupiedStaleTime;

        if (stale && Platform.isAndroid) {
          await startBackgroundTracking(userId.toString());
        }
      }
    } catch (e) {
      debugPrint('Health check error: $e');
    } finally {
      _healthCheckRunning = false;
    }
  }

  Future<bool> _captureStartupLocation(int userId) async {
    if (_startupLocationCaptureInProgress) {
      return false;
    }

    _startupLocationCaptureInProgress = true;
    try {
      final serviceEnabled = await Geolocator.isLocationServiceEnabled();
      if (!serviceEnabled) {
        _scheduleStartupLocationRetry(userId);
        return false;
      }

      final position = await Geolocator.getCurrentPosition(
        desiredAccuracy: LocationAccuracy.high,
        timeLimit: const Duration(seconds: 10),
      );

      return _updateLocation(userId, position, forceWrite: true);
    } catch (e) {
      _scheduleStartupLocationRetry(userId);
      _emit('No se pudo capturar ubicacion inicial: $e', false);
      return false;
    } finally {
      _startupLocationCaptureInProgress = false;
    }
  }

  void _scheduleStartupLocationRetry(int userId) {
    if (_startupLocationRetryAttempts >= _maxStartupLocationRetries) {
      return;
    }

    if (_startupLocationRetryTimer?.isActive == true) {
      return;
    }

    _startupLocationRetryAttempts++;
    _startupLocationRetryTimer = Timer(_startupLocationRetryDelay, () async {
      if (!_isTracking || _currentUserId != userId) {
        return;
      }
      await _captureStartupLocation(userId);
    });
  }

  Future<bool> _ensureLocationPermission() async {
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied ||
        permission == LocationPermission.deniedForever) {
      permission = await Geolocator.requestPermission();
    }

    return permission == LocationPermission.always ||
        permission == LocationPermission.whileInUse;
  }

  Future<bool> _updateLocation(
    int userId,
    Position position, {
    bool forceWrite = false,
  }) async {
    try {
      final now = DateTime.now();
      debugPrint('🔄 [APP] _updateLocation llamada para userId: $userId');
      final withinWindow = await _isWithinTrackingWindow(userId, forceRefresh: true);
      if (!withinWindow) {
        debugPrint('🕒 [APP] Tracking fuera de horario, deteniendo.');
        await _syncAvailabilityWithSchedule(userId, inWindow: false);
        return false;
      }

      final row = await _loadUserRow(userId);
      if (row == null) {
        debugPrint('⚠️ [APP] Usuario no encontrado para tracking: $userId');
        return false;
      }

      final availability = await _syncAvailabilityWithSchedule(
        userId,
        inWindow: true,
      );
      final isOccupied = availability == 'ocupado';
      final isAvailable = availability == 'disponible';
      final speedKmh = position.speed >= 0 ? position.speed * 3.6 : 0.0;
      final batteryLevel = await _readBatteryLevel();
      final activeLogisticaId = await _resolveActiveLogisticaId(userId);

      debugPrint('🚗 [APP] Velocidad: ${speedKmh.toStringAsFixed(1)} km/h, Batería: $batteryLevel%, Estado: $availability');

      double dynamicDistanceThreshold = 5.0;
      if (speedKmh > 60.0) {
        dynamicDistanceThreshold = 50.0;
      } else if (speedKmh > 30.0) {
        dynamicDistanceThreshold = 25.0;
      } else if (speedKmh > 10.0) {
        dynamicDistanceThreshold = 10.0;
      }

      if (!forceWrite && _lastPosition != null) {
        final distance = Geolocator.distanceBetween(
          _lastPosition!.latitude,
          _lastPosition!.longitude,
          position.latitude,
          position.longitude,
        );

        final distanceSinceWrite = _lastWritePosition == null
            ? distance
            : Geolocator.distanceBetween(
                _lastWritePosition!.latitude,
                _lastWritePosition!.longitude,
                position.latitude,
                position.longitude,
              );

        final stale = _lastWriteAt != null &&
            now.difference(_lastWriteAt!) >= _maxOccupiedStaleTime &&
            distanceSinceWrite >= _minStaleDistanceMeters;

        if (isAvailable) {
          if (!kDebugMode && distance < _minDistanceMeters) {
            debugPrint('[APP] Disponible: desplazamiento ${distance.toStringAsFixed(1)}m < ${_minDistanceMeters.toStringAsFixed(0)}m, no se escribe');
            await _captureRoutePointIfNeeded(
              userId: userId,
              position: position,
              isOccupied: isOccupied,
              availability: availability,
            );
            return false;
          }

          if (!kDebugMode && _lastWriteAt != null &&
              now.difference(_lastWriteAt!) < _minTimeBetweenWritesAvailable) {
            debugPrint('[APP] Disponible: esperando ventana de writes (${now.difference(_lastWriteAt!).inMinutes} min transcurridos), no se escribe');
            await _captureRoutePointIfNeeded(
              userId: userId,
              position: position,
              isOccupied: isOccupied,
              availability: availability,
            );
            return false;
          }
        } else if (isOccupied && !kDebugMode && distance < dynamicDistanceThreshold && !stale) {
          debugPrint('[APP] Ocupado: desplazamiento ${distance.toStringAsFixed(1)}m < ${dynamicDistanceThreshold}m (Speed: ${speedKmh.toStringAsFixed(1)}km/h) y no expiro stale time, no se escribe');
          await _captureRoutePointIfNeeded(
            userId: userId,
            position: position,
            isOccupied: isOccupied,
            availability: availability,
          );
          return false;
        }
      }

      debugPrint('📡 [APP] ESCRIBIENDO UBICACIÓN: lat=${position.latitude}, lon=${position.longitude}, logistica=$activeLogisticaId');

      await _api.client.put('/tracking-gps', data: {
        'id_logistica': activeLogisticaId,
        'latitud': position.latitude,
        'longitud': position.longitude,
        'velocidad': isOccupied ? speedKmh : 0.0,
        'bateria': batteryLevel,
      });

      debugPrint('✅ [APP] Ubicación escrita exitosamente en API');

      _lastPosition = position;
      _lastWritePosition = position;
      _lastWriteAt = now;

      await _captureRoutePointIfNeeded(
        userId: userId,
        position: position,
        isOccupied: isOccupied,
        availability: availability,
      );

      _emit(
        isOccupied
            ? 'GPS actualizado con ruta activa'
            : 'GPS actualizado en modo disponible',
        true,
      );
      return true;
    } catch (e) {
      debugPrint('❌ [APP] Error actualizando ubicacion: $e');
      _emit('Error actualizando ubicacion: $e', false);
      return false;
    }
  }

  Future<void> _captureRoutePointIfNeeded({
    required int userId,
    required Position position,
    required bool isOccupied,
    required String availability,
  }) async {
    if (!isOccupied && availability != 'disponible') {
      return;
    }

    final now = DateTime.now();
    if (_lastRoutePointAt != null &&
        now.difference(_lastRoutePointAt!) < _minTimeBetweenRoutePoints) {
      return;
    }

    if (_lastRouteCapturePosition != null) {
      final routeDistance = Geolocator.distanceBetween(
        _lastRouteCapturePosition!.latitude,
        _lastRouteCapturePosition!.longitude,
        position.latitude,
        position.longitude,
      );

      if (routeDistance < _minRouteCaptureDistanceMeters) {
        return;
      }
    }

    final captured = await _recorridosService.capturePointForActiveDeliveries(
      userId.toString(),
      position,
    );
    if (captured > 0) {
      _lastRoutePointAt = now;
      _lastRouteCapturePosition = position;
    }
  }

  Future<int?> _resolveActiveLogisticaId(int userId) async {
    try {
      final response = await _api.client.get('/logistica/repartidor/$userId');
      final data = (response.data['data'] as List<dynamic>?) ?? [];
      final match = data.firstWhere(
        (item) => (item as Map<String, dynamic>)['estado']?.toString().toLowerCase() == 'en_camino',
        orElse: () => null,
      );
      return match != null ? (match['id_logistica'] as num?)?.toInt() : null;
    } catch (_) {
      return null;
    }
  }

  Future<double?> _readBatteryLevel() async {
    try {
      return (await _battery.batteryLevel).toDouble();
    } catch (_) {
      return null;
    }
  }

  Future<bool> _isTrackingAlive() async {
    if (_currentUserId == null) {
      return false;
    }

    if (Platform.isAndroid) {
      try {
        final service = FlutterBackgroundService();
        return await service.isRunning();
      } catch (_) {
        return false;
      }
    }

    return _positionSubscription != null;
  }

  Future<void> _forceCleanup() async {
    _isTracking = false;
    _currentUserId = null;

    await _positionSubscription?.cancel();
    _positionSubscription = null;

    _healthCheckTimer?.cancel();
    _healthCheckTimer = null;

    _startupLocationRetryTimer?.cancel();
    _startupLocationRetryTimer = null;
    _startupLocationRetryAttempts = 0;

    _lastPosition = null;
    _lastWritePosition = null;
    _lastRouteCapturePosition = null;
    _lastWriteAt = null;
    _lastRoutePointAt = null;
  }

  Future<String> _syncAvailabilityWithSchedule(
    int userId, {
    required bool inWindow,
  }) async {
    final desired = await _desiredAvailabilityForSchedule(
      userId,
      inWindow: inWindow,
    );

    final row = await _loadUserRow(userId);
    if (row == null) {
      return desired;
    }

    final current = (row['estado_disponibilidad'] as String?) ?? 'offline';
    if (current == desired) {
      return desired;
    }

    await _api.client.put('/usuarios/$userId/estado-tracking', data: {
      'estado_disponibilidad': desired,
    });

    return desired;
  }

  Future<String> _desiredAvailabilityForSchedule(
    int userId, {
    required bool inWindow,
  }) async {
    if (!inWindow) {
      return 'offline';
    }

    final row = await _loadUserRow(userId);
    if (row == null) {
      return 'offline';
    }

    final enabled = row['location_tracking_enabled'] == true;
    final role = (row['id_rol'] as num?)?.toInt() ?? 0;
    final active = row['activo'] == true;
    if (!enabled || role != 4 || !active) {
      return 'offline';
    }

    final hasActive = await hasActiveDeliveries(userId);
    return hasActive ? 'ocupado' : 'disponible';
  }

  void _emit(String message, bool wasWritten) {
    _logsController.add(
      TrackingLog(
        message: message,
        timestamp: DateTime.now(),
        wasWritten: wasWritten,
      ),
    );
  }
}
