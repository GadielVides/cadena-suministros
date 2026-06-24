import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/route_point_model.dart';

class RecorridoCacheData {
  final String entregaId;
  final String repartidorId;
  final int idPedido;
  final DateTime fechaInicio;
  final List<RoutePointModel> puntos;

  const RecorridoCacheData({
    required this.entregaId,
    required this.repartidorId,
    required this.idPedido,
    required this.fechaInicio,
    required this.puntos,
  });
}

class PendingRecorridoUpload {
  final String entregaId;
  final String repartidorId;
  final int idPedido;
  final DateTime fechaInicio;
  final List<RoutePointModel> puntos;
  final DateTime queuedAt;
  final int retryCount;
  final String? lastError;

  const PendingRecorridoUpload({
    required this.entregaId,
    required this.repartidorId,
    required this.idPedido,
    required this.fechaInicio,
    required this.puntos,
    required this.queuedAt,
    this.retryCount = 0,
    this.lastError,
  });

  PendingRecorridoUpload copyWith({
    int? retryCount,
    String? lastError,
  }) {
    return PendingRecorridoUpload(
      entregaId: entregaId,
      repartidorId: repartidorId,
      idPedido: idPedido,
      fechaInicio: fechaInicio,
      puntos: puntos,
      queuedAt: queuedAt,
      retryCount: retryCount ?? this.retryCount,
      lastError: lastError ?? this.lastError,
    );
  }
}

/// Cache local liviano para acumular puntos del recorrido por entrega.
class RecorridoCacheService {
  RecorridoCacheService._internal();

  factory RecorridoCacheService() => _instance;

  static final RecorridoCacheService _instance = RecorridoCacheService._internal();
  static final RecorridoCacheService instance = _instance;

  static const String _keyPrefix = 'recorrido_cache_v1_';
  static const String _pendingUploadsKey = 'recorrido_pending_uploads_v1';
  static const String _activeDeliveryByUserKey = 'recorrido_active_delivery_by_user_v1';

  final Map<String, RecorridoCacheData> _memory = {};

  String _key(String entregaId) => '$_keyPrefix$entregaId';

  Future<SharedPreferences> _prefsFresh() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.reload();
    return prefs;
  }

  Future<int> appendPoint({
    required String entregaId,
    required String repartidorId,
    required int idPedido,
    required Position position,
  }) async {
    final current = await getCache(entregaId);
    final speedKmh = position.speed >= 0 ? position.speed * 3.6 : 0.0;

    final nuevoPunto = RoutePointModel(
      timestamp: position.timestamp ?? DateTime.now(),
      lat: position.latitude,
      lng: position.longitude,
      speed: speedKmh,
      calle: '',
      referencia: '',
    );

    final puntos = [...(current?.puntos ?? const <RoutePointModel>[]), nuevoPunto];

    final data = RecorridoCacheData(
      entregaId: entregaId,
      repartidorId: repartidorId,
      idPedido: idPedido,
      fechaInicio: current?.fechaInicio ?? DateTime.now(),
      puntos: puntos,
    );

    _memory[entregaId] = data;
    await _persist(entregaId, data);
    return puntos.length;
  }

  Future<RecorridoCacheData?> getCache(String entregaId) async {
    final prefs = await _prefsFresh();
    final raw = prefs.getString(_key(entregaId));

    if (raw == null || raw.isEmpty) {
      return _memory[entregaId];
    }

    try {
      final map = jsonDecode(raw) as Map<String, dynamic>;
      final pointsRaw = map['puntos'] as List<dynamic>? ?? const [];

      final data = RecorridoCacheData(
        entregaId: map['entrega_id'] as String? ?? entregaId,
        repartidorId: map['repartidor_id'] as String? ?? '',
        idPedido: (map['id_pedido'] as num?)?.toInt() ?? 0,
        fechaInicio: DateTime.fromMillisecondsSinceEpoch(
          (map['fecha_inicio_ms'] as num?)?.toInt() ?? DateTime.now().millisecondsSinceEpoch,
        ),
        puntos: pointsRaw
            .map((item) => _pointFromJson(item as Map<String, dynamic>))
            .toList(),
      );

      _memory[entregaId] = data;
      return data;
    } catch (e) {
      debugPrint('Error reading recorrido cache $entregaId: $e');
      return _memory[entregaId];
    }
  }

  Future<void> clearCache(String entregaId) async {
    _memory.remove(entregaId);
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_key(entregaId));
  }

  Future<List<RecorridoCacheData>> getAllCaches() async {
    final prefs = await _prefsFresh();
    final keys = prefs.getKeys().where((k) => k.startsWith(_keyPrefix));
    final all = <RecorridoCacheData>[];

    for (final key in keys) {
      final entregaId = key.substring(_keyPrefix.length);
      final cache = await getCache(entregaId);
      if (cache != null) {
        all.add(cache);
      }
    }

    return all;
  }

  Future<int> purgeStaleCaches({
    Duration maxAge = const Duration(hours: 24),
    String? repartidorId,
  }) async {
    final all = await getAllCaches();
    if (all.isEmpty) return 0;

    final now = DateTime.now();
    int removed = 0;

    for (final cache in all) {
      if (repartidorId != null && cache.repartidorId != repartidorId) {
        continue;
      }

      if (cache.puntos.isEmpty) {
        await clearCache(cache.entregaId);
        removed++;
        continue;
      }

      final lastPointAt = cache.puntos.last.timestamp;
      final isStale = now.difference(lastPointAt) > maxAge;
      if (isStale) {
        await clearCache(cache.entregaId);
        removed++;
      }
    }

    if (removed > 0) {
      debugPrint('Purged stale recorrido caches: $removed');
    }
    return removed;
  }

  Future<RecorridoCacheData?> findBestCacheForUser({
    required String repartidorId,
    String? preferredEntregaId,
    int minPoints = 1,
  }) async {
    if (preferredEntregaId != null) {
      final preferred = await getCache(preferredEntregaId);
      if (preferred != null &&
          preferred.repartidorId == repartidorId &&
          preferred.puntos.length >= minPoints) {
        return preferred;
      }
    }

    final activeEntregaId = await getActiveDeliveryForUser(repartidorId);
    if (activeEntregaId != null && activeEntregaId.isNotEmpty) {
      final active = await getCache(activeEntregaId);
      if (active != null &&
          active.repartidorId == repartidorId &&
          active.puntos.length >= minPoints) {
        return active;
      }
    }

    final all = await getAllCaches();
    final candidates = all
        .where((c) => c.repartidorId == repartidorId && c.puntos.length >= minPoints)
        .toList()
      ..sort((a, b) {
        final byPoints = b.puntos.length.compareTo(a.puntos.length);
        if (byPoints != 0) return byPoints;
        return b.fechaInicio.compareTo(a.fechaInicio);
      });

    if (candidates.isEmpty) return null;
    return candidates.first;
  }

  Future<void> setActiveDeliveryForUser({
    required String userId,
    required String entregaId,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final map = await _readActiveDeliveryMap(prefs);
    map[userId] = entregaId;
    await prefs.setString(_activeDeliveryByUserKey, jsonEncode(map));
  }

  Future<String?> getActiveDeliveryForUser(String userId) async {
    final prefs = await _prefsFresh();
    final map = await _readActiveDeliveryMap(prefs);
    final value = map[userId];
    if (value is String && value.isNotEmpty) {
      return value;
    }
    return null;
  }

  Future<void> clearActiveDeliveryForUser({
    required String userId,
    String? onlyIfEntregaId,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final map = await _readActiveDeliveryMap(prefs);
    final current = map[userId];
    if (current == null) return;
    if (onlyIfEntregaId != null && current != onlyIfEntregaId) return;
    map.remove(userId);
    await prefs.setString(_activeDeliveryByUserKey, jsonEncode(map));
  }

  Future<void> upsertPendingUpload(PendingRecorridoUpload upload) async {
    final prefs = await SharedPreferences.getInstance();
    final map = await _readPendingMap(prefs);

    map[upload.entregaId] = {
      'entrega_id': upload.entregaId,
      'repartidor_id': upload.repartidorId,
      'id_pedido': upload.idPedido,
      'fecha_inicio_ms': upload.fechaInicio.millisecondsSinceEpoch,
      'queued_at_ms': upload.queuedAt.millisecondsSinceEpoch,
      'retry_count': upload.retryCount,
      'last_error': upload.lastError,
      'puntos': upload.puntos.map(_pointToJson).toList(),
    };

    await prefs.setString(_pendingUploadsKey, jsonEncode(map));
  }

  Future<void> removePendingUpload(String entregaId) async {
    final prefs = await SharedPreferences.getInstance();
    final map = await _readPendingMap(prefs);
    if (!map.containsKey(entregaId)) return;
    map.remove(entregaId);
    await prefs.setString(_pendingUploadsKey, jsonEncode(map));
  }

  Future<List<PendingRecorridoUpload>> getPendingUploads({String? repartidorId}) async {
    final prefs = await _prefsFresh();
    final map = await _readPendingMap(prefs);

    final uploads = <PendingRecorridoUpload>[];
    for (final entry in map.entries) {
      try {
        final raw = entry.value as Map<String, dynamic>;
        final rid = raw['repartidor_id'] as String? ?? '';
        if (repartidorId != null && rid != repartidorId) {
          continue;
        }

        final pointsRaw = (raw['puntos'] as List<dynamic>? ?? const []);
        final points = pointsRaw
            .map((item) => _pointFromJson(item as Map<String, dynamic>))
            .toList();

        uploads.add(
          PendingRecorridoUpload(
            entregaId: raw['entrega_id'] as String? ?? entry.key,
            repartidorId: rid,
            idPedido: (raw['id_pedido'] as num?)?.toInt() ?? 0,
            fechaInicio: DateTime.fromMillisecondsSinceEpoch(
              (raw['fecha_inicio_ms'] as num?)?.toInt() ?? DateTime.now().millisecondsSinceEpoch,
            ),
            puntos: points,
            queuedAt: DateTime.fromMillisecondsSinceEpoch(
              (raw['queued_at_ms'] as num?)?.toInt() ?? DateTime.now().millisecondsSinceEpoch,
            ),
            retryCount: (raw['retry_count'] as num?)?.toInt() ?? 0,
            lastError: raw['last_error'] as String?,
          ),
        );
      } catch (e) {
        debugPrint('Error parsing pending recorrido upload ${entry.key}: $e');
      }
    }

    uploads.sort((a, b) => a.queuedAt.compareTo(b.queuedAt));
    return uploads;
  }

  Future<Map<String, dynamic>> _readPendingMap(SharedPreferences prefs) async {
    final raw = prefs.getString(_pendingUploadsKey);
    if (raw == null || raw.isEmpty) {
      return <String, dynamic>{};
    }

    try {
      return jsonDecode(raw) as Map<String, dynamic>;
    } catch (e) {
      debugPrint('Error reading pending recorrido uploads: $e');
      return <String, dynamic>{};
    }
  }

  Future<Map<String, dynamic>> _readActiveDeliveryMap(SharedPreferences prefs) async {
    final raw = prefs.getString(_activeDeliveryByUserKey);
    if (raw == null || raw.isEmpty) {
      return <String, dynamic>{};
    }

    try {
      return jsonDecode(raw) as Map<String, dynamic>;
    } catch (e) {
      debugPrint('Error reading active delivery map: $e');
      return <String, dynamic>{};
    }
  }

  Future<void> _persist(String entregaId, RecorridoCacheData data) async {
    final prefs = await SharedPreferences.getInstance();

    final payload = {
      'entrega_id': data.entregaId,
      'repartidor_id': data.repartidorId,
      'id_pedido': data.idPedido,
      'fecha_inicio_ms': data.fechaInicio.millisecondsSinceEpoch,
      'puntos': data.puntos.map(_pointToJson).toList(),
    };

    await prefs.setString(_key(entregaId), jsonEncode(payload));
  }

  Map<String, dynamic> _pointToJson(RoutePointModel point) {
    return {
      'timestamp_ms': point.timestamp.millisecondsSinceEpoch,
      'lat': point.lat,
      'lng': point.lng,
      'speed': point.speed,
      'calle': point.calle,
      'referencia': point.referencia,
      'distancia_km': point.distanciaKm,
    };
  }

  RoutePointModel _pointFromJson(Map<String, dynamic> map) {
    return RoutePointModel(
      timestamp: DateTime.fromMillisecondsSinceEpoch(
        (map['timestamp_ms'] as num?)?.toInt() ?? DateTime.now().millisecondsSinceEpoch,
      ),
      lat: (map['lat'] as num?)?.toDouble() ?? 0,
      lng: (map['lng'] as num?)?.toDouble() ?? 0,
      speed: (map['speed'] as num?)?.toDouble() ?? 0,
      calle: map['calle'] as String? ?? '',
      referencia: map['referencia'] as String? ?? '',
      distanciaKm: (map['distancia_km'] as num?)?.toDouble(),
    );
  }
}
