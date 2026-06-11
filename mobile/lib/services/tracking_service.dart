import 'dart:async';
import 'dart:io';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';
import 'package:battery_plus/battery_plus.dart';
import 'package:geolocator/geolocator.dart';

import '../core/config/app_config.dart';
import '../models/logistica_model.dart';
import 'auth_service.dart';
import 'background_tracking_service.dart';
import 'logistica_service.dart';
import 'recorridos_service.dart';
import 'tracking_gps_service.dart';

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
  TrackingService._();

  static final TrackingService instance = TrackingService._();

  final AuthService _authService = AuthService.instance;
  final LogisticaService _logisticaService = LogisticaService.instance;
  final TrackingGpsService _trackingGpsService = TrackingGpsService.instance;
  final RecorridosService _recorridosService = RecorridosService.instance;
  final Battery _battery = Battery();

  final StreamController<TrackingLog> _logsController = StreamController<TrackingLog>.broadcast();
  Stream<TrackingLog> get logsStream => _logsController.stream;

  StreamSubscription<Position>? _positionSubscription;
  Timer? _healthCheckTimer;
  String? _currentUserId;
  bool _isTracking = false;
  bool _healthCheckRunning = false;
  Position? _lastPosition;
  Position? _lastWritePosition;
  DateTime? _lastWriteAt;
  DateTime? _lastRoutePointAt;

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

  DateTime? _lastScheduleDecisionAt;
  bool? _lastScheduleDecision;
  bool _startupLocationCaptureInProgress = false;
  Timer? _startupLocationRetryTimer;
  int _startupLocationRetryAttempts = 0;

  bool get isTracking => _isTracking;
  String? get currentUserId => _currentUserId;

  Future<bool> _isWithinTrackingWindow(int userId, {bool forceRefresh = false}) async {
    final now = DateTime.now();
    if (now.weekday == DateTime.sunday) {
      _lastScheduleDecisionAt = now;
      _lastScheduleDecision = false;
      return false;
    }

    final inRegularWindow = now.hour > _workdayStartHour ||
        (now.hour == _workdayStartHour && now.minute >= _workdayStartMinute);
    final beforeCutoff = now.hour < _workdayEndHour ||
        (now.hour == _workdayEndHour && now.minute < _workdayEndMinute);

    if (inRegularWindow && beforeCutoff) {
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

  Future<bool> _canTrackUser() async {
    final session = _authService.currentSession ?? await _authService.restoreSession();
    if (session == null) {
      return false;
    }
    return session.usuario.idRol == AppConfig.repartidorRoleId;
  }

  Future<void> startTracking() async {
    final session = _authService.currentSession ?? await _authService.restoreSession();
    if (session == null) {
      return;
    }

    if (!await _canTrackUser()) {
      _emit('Usuario sin rol repartidor; tracking cancelado', false);
      return;
    }

    final allowedWindow = await _isWithinTrackingWindow(session.usuario.idUsuario);
    if (!allowedWindow) {
      _emit('Tracking fuera de horario; no se inicia', false);
      return;
    }

    if (_isTracking && _currentUserId == session.usuario.idUsuario.toString()) {
      if (Platform.isAndroid) {
        await startBackgroundTracking(session.usuario.idUsuario.toString());
      }
      _startHealthCheck(session.usuario.idUsuario);
      return;
    }

    await stopTracking();

    final permission = await _ensureLocationPermission();
    if (!permission) {
      _emit('Permiso de ubicacion denegado', false);
      return;
    }

    _currentUserId = session.usuario.idUsuario.toString();
    _isTracking = true;
    _startHealthCheck(session.usuario.idUsuario);

    final shouldCaptureStartupLocation = _lastWriteAt == null ||
        DateTime.now().difference(_lastWriteAt!) > _freshStartupLocationWindow;
    if (shouldCaptureStartupLocation) {
      await _captureStartupLocation(session.usuario.idUsuario);
    }

    if (Platform.isAndroid) {
      await startBackgroundTracking(_currentUserId!);
      return;
    }

    _positionSubscription = Geolocator.getPositionStream().listen(
      (position) => _updateLocation(session.usuario.idUsuario, position),
      onError: (error) => _emit('Error de ubicacion: $error', false),
    );
  }

  Future<void> syncTracking() async {
    final session = _authService.currentSession ?? await _authService.restoreSession();
    if (session == null) {
      return;
    }

    final allowed = await _canTrackUser();
    final allowedWindow = await _isWithinTrackingWindow(session.usuario.idUsuario, forceRefresh: true);

    if (allowed && allowedWindow && !_isTracking) {
      await startTracking();
      return;
    }

    if ((!allowed || !allowedWindow) && _isTracking) {
      await stopTracking();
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

    _lastPosition = null;
    _lastWritePosition = null;
    _lastWriteAt = null;
    _lastRoutePointAt = null;
    _isTracking = false;
    _currentUserId = null;

    _emit('Tracking detenido', false);
  }

  Future<void> dispose() async {
    await stopTracking();
    await _logsController.close();
  }

  Future<bool> registerCurrentLocationOnAppOpen() async {
    final session = _authService.currentSession ?? await _authService.restoreSession();
    if (session == null) {
      return false;
    }
    final allowedWindow = await _isWithinTrackingWindow(session.usuario.idUsuario);
    if (!allowedWindow) {
      return false;
    }
    return _captureStartupLocation(session.usuario.idUsuario);
  }

  Future<bool> hasActiveDeliveries(int userId) async {
    try {
      final deliveries = await _logisticaService.getActiveByRepartidor(userId);
      debugPrint('TrackingService: ${deliveries.length} entregas activas para usuario $userId');
      return deliveries.isNotEmpty;
    } on DioException catch (error) {
      final statusCode = error.response?.statusCode;
      if (statusCode == 404 || statusCode == 204 || statusCode == 500) {
        _emit('Error en el servidor al validar entregas activas', false);
        debugPrint('TrackingService: server status $statusCode al validar entregas activas para usuario $userId');
        return false;
      }
      _emit('Error consultando entregas activas: ${error.message}', false);
      debugPrint('TrackingService: error consultando entregas activas para usuario $userId -> ${error.message}');
      return false;
    } catch (error) {
      _emit('Error consultando entregas activas: $error', false);
      debugPrint('TrackingService: error consultando entregas activas para usuario $userId -> $error');
      return false;
    }
  }

  void _startHealthCheck(int userId) {
    _healthCheckTimer?.cancel();
    _healthCheckTimer = Timer.periodic(_healthCheckInterval, (_) async {
      await _runHealthCheck(userId);
    });
  }

  Future<void> _runHealthCheck(int userId) async {
    if (!_isTracking || _healthCheckRunning) {
      return;
    }

    _healthCheckRunning = true;
    try {
      final allowedWindow = await _isWithinTrackingWindow(userId, forceRefresh: true);
      if (!allowedWindow) {
        await stopTracking();
        return;
      }

      final activeDeliveries = await hasActiveDeliveries(userId);
      if (!activeDeliveries) {
        final elapsed = _lastWriteAt == null ? null : DateTime.now().difference(_lastWriteAt!);
        if (elapsed != null && elapsed >= _maxOccupiedStaleTime) {
          _emit('Sin entregas activas y tracking stale', false);
        }
      }
    } catch (error) {
      _emit('Health check error: $error', false);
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

      final position = await Geolocator.getCurrentPosition();

      await _updateLocation(userId, position, forceWrite: true);
      return true;
    } catch (error) {
      _scheduleStartupLocationRetry(userId);
      _emit('No se pudo capturar ubicacion inicial: $error', false);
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
      if (!_isTracking || _currentUserId != userId.toString()) {
        return;
      }
      await _captureStartupLocation(userId);
    });
  }

  Future<bool> _ensureLocationPermission() async {
    var permission = await Geolocator.checkPermission();
    if (permission == LocationPermission.denied) {
      permission = await Geolocator.requestPermission();
    }
    return permission == LocationPermission.always || permission == LocationPermission.whileInUse;
  }

  Future<void> _updateLocation(
    int userId,
    Position position, {
    bool forceWrite = false,
  }) async {
    try {
      final activeDeliveries = await _logisticaService.getActiveByRepartidor(userId);
      final hasActive = activeDeliveries.isNotEmpty;
      final isOccupied = hasActive;
      final isAvailable = !hasActive;

      final now = DateTime.now();
      final batteryLevel = await _readBatteryLevel();
      final speedKmh = position.speed >= 0 ? position.speed * 3.6 : 0.0;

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

        final isStale = _lastWriteAt != null &&
            now.difference(_lastWriteAt!) >= _maxOccupiedStaleTime &&
            distanceSinceWrite >= _minStaleDistanceMeters;

        if (isAvailable &&
            distance < _minDistanceMeters &&
            _lastWriteAt != null &&
            now.difference(_lastWriteAt!) < _minTimeBetweenWritesAvailable) {
          _emit('Disponible: sin cambios suficientes, no se escribe', false);
          return;
        }

        if (isOccupied && distance < _minDistanceMeters && !isStale) {
          await _captureRoutePointIfNeeded(userId, position, activeDeliveries);
          _emit('Ocupado: desplazamiento insuficiente, no se escribe', false);
          return;
        }
      }

      final chosenLogisticaId = activeDeliveries.isNotEmpty ? activeDeliveries.first.idLogistica : null;
      await _trackingGpsService.upsertLocation(
        latitud: position.latitude,
        longitud: position.longitude,
        velocidad: isOccupied ? speedKmh : 0.0,
        bateria: batteryLevel,
        idLogistica: chosenLogisticaId,
      );

      _emit(
        isOccupied
            ? 'GPS actualizado con ruta activa'
            : 'GPS actualizado en modo disponible',
        true,
      );

      if (isOccupied) {
        await _captureRoutePointIfNeeded(userId, position, activeDeliveries);
      }

      _lastPosition = position;
      _lastWritePosition = position;
      _lastWriteAt = now;
    } catch (error) {
      _emit('Error actualizando ubicacion: $error', false);
    }
  }

  Future<void> _captureRoutePointIfNeeded(
    int userId,
    Position position,
    List<LogisticaModel> activeDeliveries,
  ) async {
    if (activeDeliveries.isEmpty) {
      return;
    }

    final now = DateTime.now();
    if (_lastRoutePointAt != null &&
        now.difference(_lastRoutePointAt!) < _minTimeBetweenRoutePoints) {
      return;
    }

    if (_lastPosition != null) {
      final routeDistance = Geolocator.distanceBetween(
        _lastPosition!.latitude,
        _lastPosition!.longitude,
        position.latitude,
        position.longitude,
      );

      if (routeDistance < _minRouteCaptureDistanceMeters) {
        return;
      }
    }

    await _recorridosService.capturePointForActiveDeliveries(userId.toString(), position);
    _lastRoutePointAt = now;
  }

  Future<double?> _readBatteryLevel() async {
    try {
      return (await _battery.batteryLevel).toDouble();
    } catch (_) {
      return null;
    }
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
