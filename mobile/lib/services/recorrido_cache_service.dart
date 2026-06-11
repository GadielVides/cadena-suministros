import 'dart:convert';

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

class RecorridoCacheService {
  RecorridoCacheService._();

  static final RecorridoCacheService instance = RecorridoCacheService._();

  static const String _prefix = 'recorrido_cache_v1_';
  static const String _pendingKey = 'recorrido_pending_uploads_v1';
  static const String _activeKey = 'recorrido_active_delivery_by_user_v1';

  final Map<String, RecorridoCacheData> _memory = {};

  String _key(String entregaId) => '$_prefix$entregaId';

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
    final nuevoPunto = RoutePointModel(
      timestamp: position.timestamp,
      lat: position.latitude,
      lng: position.longitude,
      speed: position.speed >= 0 ? position.speed * 3.6 : 0.0,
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
    if (_memory.containsKey(entregaId)) {
      return _memory[entregaId];
    }

    final prefs = await _prefsFresh();
    final raw = prefs.getString(_key(entregaId));
    if (raw == null || raw.isEmpty) {
      return null;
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
    } catch (_) {
      return null;
    }
  }

  Future<void> clearCache(String entregaId) async {
    _memory.remove(entregaId);
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_key(entregaId));
  }

  Future<void> setActiveDeliveryForUser({
    required String userId,
    required String entregaId,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final map = await _readMap(prefs, _activeKey);
    map[userId] = entregaId;
    await prefs.setString(_activeKey, jsonEncode(map));
  }

  Future<String?> getActiveDeliveryForUser(String userId) async {
    final prefs = await _prefsFresh();
    final map = await _readMap(prefs, _activeKey);
    final value = map[userId];
    return value is String && value.isNotEmpty ? value : null;
  }

  Future<void> clearActiveDeliveryForUser({
    required String userId,
    String? onlyIfEntregaId,
  }) async {
    final prefs = await SharedPreferences.getInstance();
    final map = await _readMap(prefs, _activeKey);
    final current = map[userId];
    if (current == null) {
      return;
    }
    if (onlyIfEntregaId != null && current != onlyIfEntregaId) {
      return;
    }
    map.remove(userId);
    await prefs.setString(_activeKey, jsonEncode(map));
  }

  Future<void> upsertPendingUpload(PendingRecorridoUpload upload) async {
    final prefs = await SharedPreferences.getInstance();
    final map = await _readMap(prefs, _pendingKey);
    map[upload.entregaId] = <String, dynamic>{
      'entrega_id': upload.entregaId,
      'repartidor_id': upload.repartidorId,
      'id_pedido': upload.idPedido,
      'fecha_inicio_ms': upload.fechaInicio.millisecondsSinceEpoch,
      'queued_at_ms': upload.queuedAt.millisecondsSinceEpoch,
      'retry_count': upload.retryCount,
      'last_error': upload.lastError,
      'puntos': upload.puntos.map((p) => p.toJson()).toList(),
    };
    await prefs.setString(_pendingKey, jsonEncode(map));
  }

  Future<void> removePendingUpload(String entregaId) async {
    final prefs = await SharedPreferences.getInstance();
    final map = await _readMap(prefs, _pendingKey);
    map.remove(entregaId);
    await prefs.setString(_pendingKey, jsonEncode(map));
  }

  Future<List<PendingRecorridoUpload>> getPendingUploads({
    String? repartidorId,
  }) async {
    final prefs = await _prefsFresh();
    final map = await _readMap(prefs, _pendingKey);
    final uploads = <PendingRecorridoUpload>[];

    for (final entry in map.entries) {
      try {
        final raw = entry.value as Map<String, dynamic>;
        final rid = raw['repartidor_id'] as String? ?? '';
        if (repartidorId != null && rid != repartidorId) {
          continue;
        }

        final pointsRaw = raw['puntos'] as List<dynamic>? ?? const [];
        final points = pointsRaw
            .map((item) => RoutePointModel.fromJson(item as Map<String, dynamic>))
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
      } catch (_) {
        continue;
      }
    }

    uploads.sort((a, b) => a.queuedAt.compareTo(b.queuedAt));
    return uploads;
  }

  Future<void> _persist(String entregaId, RecorridoCacheData data) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _key(entregaId),
      jsonEncode(<String, dynamic>{
        'entrega_id': data.entregaId,
        'repartidor_id': data.repartidorId,
        'id_pedido': data.idPedido,
        'fecha_inicio_ms': data.fechaInicio.millisecondsSinceEpoch,
        'puntos': data.puntos.map((p) => p.toJson()).toList(),
      }),
    );
  }

  Future<Map<String, dynamic>> _readMap(SharedPreferences prefs, String key) async {
    final raw = prefs.getString(key);
    if (raw == null || raw.isEmpty) {
      return <String, dynamic>{};
    }
    try {
      return jsonDecode(raw) as Map<String, dynamic>;
    } catch (_) {
      return <String, dynamic>{};
    }
  }

  RoutePointModel _pointFromJson(Map<String, dynamic> json) {
    return RoutePointModel.fromJson(json);
  }
}
