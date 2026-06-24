import 'package:flutter/foundation.dart';
import 'package:geolocator/geolocator.dart';
import 'package:supabase_flutter/supabase_flutter.dart';

import '../core/config/supabase_config.dart';
import '../models/route_point_model.dart';
import 'recorrido_cache_service.dart';

class RecorridosService {
  RecorridosService._internal();

  factory RecorridosService() => _instance;

  static final RecorridosService _instance = RecorridosService._internal();
  static final RecorridosService instance = _instance;

  final SupabaseClient _supabase = SupabaseConfig.client;
  final RecorridoCacheService _cache = RecorridoCacheService.instance;

  final Map<String, List<_ActiveDeliveryTarget>> _activeDeliveriesByUser = {};
  final Map<String, DateTime> _activeDeliveriesFetchedAt = {};
  static const Duration _activeDeliveriesCacheTtl = Duration(seconds: 45);
  static const Duration _activeDeliveriesEmptyCacheTtl = Duration(seconds: 2);

  Future<int> capturePointForActiveDeliveries(
    String userId,
    Position position,
  ) async {
    try {
      final pinnedDeliveryId = await _cache.getActiveDeliveryForUser(userId);
      var targets = await _getActiveDeliveryTargetsSafe(userId);

      if ((pinnedDeliveryId == null || pinnedDeliveryId.isEmpty) && targets.isEmpty) {
        targets = await _getActiveDeliveryTargetsSafe(userId, forceRefresh: true);
      }

      if (pinnedDeliveryId != null && pinnedDeliveryId.isNotEmpty) {
        final hasPinned = targets.any((item) => item.entregaId == pinnedDeliveryId);
        if (!hasPinned) {
          final cache = await _cache.getCache(pinnedDeliveryId);
          if (cache != null && cache.idPedido > 0) {
            targets = [
              ...targets,
              _ActiveDeliveryTarget(
                entregaId: pinnedDeliveryId,
                idPedido: cache.idPedido,
              ),
            ];
          }
        }
      } else if (targets.isNotEmpty) {
        await _cache.setActiveDeliveryForUser(
          userId: userId,
          entregaId: targets.first.entregaId,
        );
      }

      if (targets.isEmpty) {
        return 0;
      }

      int captured = 0;
      for (final target in targets) {
        await _cache.appendPoint(
          entregaId: target.entregaId,
          repartidorId: userId,
          idPedido: target.idPedido,
          position: position,
        );
        captured++;
      }

      return captured;
    } catch (e) {
      debugPrint('Error capturando punto de recorrido: $e');
      return 0;
    }
  }

  Future<bool> persistRecorridoForDelivery({
    required String entregaId,
    required String repartidorId,
  }) async {
    try {
      final resolved = await _resolvePointsForPersistence(
        entregaId,
        repartidorId: repartidorId,
      );

      if (resolved.points.isEmpty) {
        debugPrint('Sin puntos para persistir recorrido $entregaId');
        return false;
      }

      await _persistResolvedRecorrido(
        entregaId: entregaId,
        repartidorId: repartidorId,
        idPedido: resolved.idPedido,
        puntos: resolved.points,
        fechaInicio: resolved.fechaInicio,
      );

      await _cache.clearCache(entregaId);
      await _cache.removePendingUpload(entregaId);
      await _cache.clearActiveDeliveryForUser(
        userId: repartidorId,
        onlyIfEntregaId: entregaId,
      );
      return true;
    } catch (e) {
      debugPrint('Error al persistir recorrido $entregaId: $e');
      await _queuePendingUpload(
        entregaId: entregaId,
        repartidorId: repartidorId,
        error: e.toString(),
      );
      return false;
    }
  }

  Future<void> bindActiveDelivery({
    required String userId,
    required String entregaId,
  }) async {
    await _cache.setActiveDeliveryForUser(userId: userId, entregaId: entregaId);
  }

  Future<void> unbindActiveDelivery({
    required String userId,
    required String entregaId,
  }) async {
    await _cache.clearActiveDeliveryForUser(
      userId: userId,
      onlyIfEntregaId: entregaId,
    );
  }

  Future<String?> getCurrentActiveDeliveryId(String userId) async {
    final pinned = await _cache.getActiveDeliveryForUser(userId);
    final activeTargets = await _getActiveDeliveryTargetsSafe(userId);

    if (activeTargets.isEmpty) {
      return pinned;
    }

    if (pinned != null &&
        pinned.isNotEmpty &&
        activeTargets.any((target) => target.entregaId == pinned)) {
      return pinned;
    }

    return activeTargets.first.entregaId;
  }

  Future<int> flushPendingUploads({
    String? repartidorId,
    int limit = 20,
  }) async {
    final pendings = await _cache.getPendingUploads(repartidorId: repartidorId);
    if (pendings.isEmpty) {
      return 0;
    }

    int uploaded = 0;
    for (final pending in pendings.take(limit)) {
      if (pending.puntos.isEmpty) {
        await _cache.removePendingUpload(pending.entregaId);
        continue;
      }

      try {
        await _persistResolvedRecorrido(
          entregaId: pending.entregaId,
          repartidorId: pending.repartidorId,
          idPedido: pending.idPedido,
          puntos: pending.puntos,
          fechaInicio: pending.fechaInicio,
        );
        await _cache.removePendingUpload(pending.entregaId);
        uploaded++;
      } catch (e) {
        await _cache.upsertPendingUpload(
          pending.copyWith(
            retryCount: pending.retryCount + 1,
            lastError: e.toString(),
          ),
        );
      }
    }

    if (uploaded > 0) {
      debugPrint('Recorridos pendientes subidos: $uploaded');
    }
    return uploaded;
  }

  Future<List<RoutePointModel>> getRoutePointsForDelivery(String entregaId) async {
    try {
      final parsedEntregaId = int.tryParse(entregaId);
      if (parsedEntregaId == null) {
        return await _getLocalPointsFallback(entregaId);
      }

      final rows = await _supabase
          .from('entrega_coordenadas')
          .select('id_entrega,id_pedido,latitud,longitud,lugar_legible,orden,created_at')
          .eq('id_entrega', parsedEntregaId)
          .order('orden', ascending: true);

      final points = (rows as List<dynamic>)
          .map((item) => _routePointFromSupabase(item as Map<String, dynamic>))
          .toList();

      if (points.isNotEmpty) {
        return points;
      }

      return await _getLocalPointsFallback(entregaId);
    } catch (e) {
      debugPrint('Error leyendo puntos de recorrido $entregaId: $e');
      return await _getLocalPointsFallback(entregaId);
    }
  }

  Future<List<RoutePointModel>> getEnrichedRoutePointsForDelivery(
    String entregaId,
  ) async {
    return getRoutePointsForDelivery(entregaId);
  }

  Future<bool> saveEnrichedPoints({
    required String entregaId,
    required List<RoutePointModel> points,
  }) async {
    try {
      if (points.isEmpty) {
        return false;
      }

      final resolved = await _resolvePedidoForDelivery(entregaId);
      if (resolved == null || resolved <= 0) {
        debugPrint('No se pudo resolver id_pedido para $entregaId');
        return false;
      }

      await _persistPointsToSupabase(
        entregaId: entregaId,
        idPedido: resolved,
        points: points,
      );
      return true;
    } catch (e) {
      debugPrint('Error guardando puntos enriquecidos $entregaId: $e');
      return false;
    }
  }

  Future<int> backfillRecorridosFromCronologia({
    int limit = 100,
  }) async {
    return 0;
  }

  Future<void> _persistResolvedRecorrido({
    required String entregaId,
    required String repartidorId,
    required int idPedido,
    required List<RoutePointModel> puntos,
    required DateTime fechaInicio,
  }) async {
    await _persistPointsToSupabase(
      entregaId: entregaId,
      idPedido: idPedido,
      points: puntos,
    );
  }

  Future<void> _persistPointsToSupabase({
    required String entregaId,
    required int idPedido,
    required List<RoutePointModel> points,
  }) async {
    final parsedEntregaId = int.tryParse(entregaId);
    if (parsedEntregaId == null) {
      throw StateError('Entrega invalida: $entregaId');
    }

    final payload = points.asMap().entries.map((entry) {
      final point = entry.value;
      return <String, dynamic>{
        'id_entrega': parsedEntregaId,
        'id_pedido': idPedido,
        'latitud': point.lat,
        'longitud': point.lng,
        'lugar_legible': point.calle.isNotEmpty
            ? point.calle
            : (point.referencia.isNotEmpty ? point.referencia : null),
        'orden': entry.key + 1,
        'created_at': point.timestamp.toIso8601String(),
      };
    }).toList();

    await _supabase.from('entrega_coordenadas').insert(payload);
  }

  Future<void> _queuePendingUpload({
    required String entregaId,
    required String repartidorId,
    required String error,
  }) async {
    final resolved = await _resolvePointsForPersistence(
      entregaId,
      repartidorId: repartidorId,
    );
    if (resolved.points.isEmpty) {
      return;
    }

    await _cache.upsertPendingUpload(
      PendingRecorridoUpload(
        entregaId: entregaId,
        repartidorId: repartidorId,
        idPedido: resolved.idPedido,
        fechaInicio: resolved.fechaInicio,
        puntos: resolved.points,
        queuedAt: DateTime.now(),
        retryCount: 0,
        lastError: error,
      ),
    );
    debugPrint('Recorrido enviado a cola pendiente: $entregaId');
  }

  Future<_ResolvedRecorrido> _resolvePointsForPersistence(
    String entregaId, {
    String? repartidorId,
  }) async {
    if (repartidorId != null && repartidorId.isNotEmpty) {
      await _cache.purgeStaleCaches(
        repartidorId: repartidorId,
        maxAge: const Duration(hours: 24),
      );
    }

    final cacheData = await _cache.getCache(entregaId);
    if (cacheData != null && cacheData.puntos.isNotEmpty) {
      return _ResolvedRecorrido(
        points: cacheData.puntos,
        fechaInicio: cacheData.fechaInicio,
        idPedido: cacheData.idPedido,
      );
    }

    final pendingUploads = await _cache.getPendingUploads();
    for (final pending in pendingUploads) {
      if (pending.entregaId == entregaId && pending.puntos.isNotEmpty) {
        return _ResolvedRecorrido(
          points: pending.puntos,
          fechaInicio: pending.fechaInicio,
          idPedido: pending.idPedido,
        );
      }
    }

    final parsedEntregaId = int.tryParse(entregaId);
    if (parsedEntregaId == null) {
      return _ResolvedRecorrido.empty();
    }

    final row = await _supabase
        .from('entrega_coordenadas')
        .select('id_entrega,id_pedido,latitud,longitud,lugar_legible,orden,created_at')
        .eq('id_entrega', parsedEntregaId)
        .order('orden', ascending: true);

    final points = (row as List<dynamic>)
        .map((item) => _routePointFromSupabase(item as Map<String, dynamic>))
        .toList();
    if (points.isNotEmpty) {
      final idPedido = await _resolvePedidoForDelivery(entregaId) ?? 0;
      return _ResolvedRecorrido(
        points: points,
        fechaInicio: points.first.timestamp,
        idPedido: idPedido,
      );
    }

    return _ResolvedRecorrido.empty();
  }

  Future<List<_ActiveDeliveryTarget>> _getActiveDeliveryTargetsSafe(
    String userId, {
    bool forceRefresh = false,
  }) async {
    try {
      return await _getActiveDeliveryTargets(
        userId,
        forceRefresh: forceRefresh,
      );
    } catch (_) {
      return _activeDeliveriesByUser[userId] ?? const <_ActiveDeliveryTarget>[];
    }
  }

  Future<List<_ActiveDeliveryTarget>> _getActiveDeliveryTargets(
    String userId, {
    bool forceRefresh = false,
  }) async {
    final now = DateTime.now();
    final lastFetch = _activeDeliveriesFetchedAt[userId];
    final cached = _activeDeliveriesByUser[userId] ?? const <_ActiveDeliveryTarget>[];

    if (!forceRefresh &&
        lastFetch != null &&
        _activeDeliveriesByUser.containsKey(userId)) {
      final ttl = cached.isEmpty
          ? _activeDeliveriesEmptyCacheTtl
          : _activeDeliveriesCacheTtl;
      if (now.difference(lastFetch) < ttl) {
        return cached;
      }
    }

    final userIdInt = int.tryParse(userId);
    if (userIdInt == null) {
      return const <_ActiveDeliveryTarget>[];
    }

    final rows = await _supabase
        .from('logistica')
        .select('id_logistica,id_pedido,id_entrega,id_repartidor,estado')
        .eq('id_repartidor', userIdInt)
        .eq('estado', 'en_camino');

    final targets = <_ActiveDeliveryTarget>[];
    for (final item in rows as List<dynamic>) {
      final raw = item as Map<String, dynamic>;
      final idEntrega = (raw['id_entrega'] as num?)?.toInt();
      final idPedido = (raw['id_pedido'] as num?)?.toInt();
      if (idEntrega == null || idPedido == null) {
        continue;
      }
      targets.add(
        _ActiveDeliveryTarget(
          entregaId: idEntrega.toString(),
          idPedido: idPedido,
        ),
      );
    }

    _activeDeliveriesByUser[userId] = targets;
    _activeDeliveriesFetchedAt[userId] = now;
    return targets;
  }

  Future<int?> _resolvePedidoForDelivery(String entregaId) async {
    final cache = await _cache.getCache(entregaId);
    if (cache != null && cache.idPedido > 0) {
      return cache.idPedido;
    }

    final parsedEntregaId = int.tryParse(entregaId);
    if (parsedEntregaId == null) {
      return null;
    }

    final rows = await _supabase
        .from('logistica')
        .select('id_pedido')
        .eq('id_entrega', parsedEntregaId)
        .limit(1);

    if (rows is! List || rows.isEmpty) {
      return null;
    }

    final raw = rows.first as Map<String, dynamic>;
    return (raw['id_pedido'] as num?)?.toInt();
  }

  Future<List<RoutePointModel>> _getLocalPointsFallback(String entregaId) async {
    final cache = await _cache.getCache(entregaId);
    if (cache != null && cache.puntos.isNotEmpty) {
      return cache.puntos;
    }

    final pending = await _cache.getPendingUploads();
    for (final item in pending) {
      if (item.entregaId == entregaId && item.puntos.isNotEmpty) {
        return item.puntos;
      }
    }

    return const [];
  }

  RoutePointModel _routePointFromSupabase(Map<String, dynamic> row) {
    final createdAtRaw = row['created_at'];
    final createdAt = createdAtRaw == null
        ? DateTime.now()
        : DateTime.tryParse(createdAtRaw.toString()) ?? DateTime.now();

    return RoutePointModel(
      timestamp: createdAt,
      lat: (row['latitud'] as num?)?.toDouble() ?? 0.0,
      lng: (row['longitud'] as num?)?.toDouble() ?? 0.0,
      speed: 0.0,
      calle: row['lugar_legible'] as String? ?? '',
      referencia: '',
    );
  }
}

class _ActiveDeliveryTarget {
  final String entregaId;
  final int idPedido;

  const _ActiveDeliveryTarget({
    required this.entregaId,
    required this.idPedido,
  });
}

class _ResolvedRecorrido {
  final List<RoutePointModel> points;
  final DateTime fechaInicio;
  final int idPedido;

  const _ResolvedRecorrido({
    required this.points,
    required this.fechaInicio,
    required this.idPedido,
  });

  factory _ResolvedRecorrido.empty() {
    return _ResolvedRecorrido(
      points: const <RoutePointModel>[],
      fechaInicio: DateTime.now(),
      idPedido: 0,
    );
  }
}
