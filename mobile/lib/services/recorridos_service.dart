import 'package:geolocator/geolocator.dart';

import '../core/network/api_client.dart';
import '../models/logistica_model.dart';
import '../models/route_point_model.dart';
import 'logistica_service.dart';
import 'recorrido_cache_service.dart';

class RecorridosService {
  RecorridosService._();

  static final RecorridosService instance = RecorridosService._();

  final ApiClient _api = ApiClient.instance;
  final LogisticaService _logisticaService = LogisticaService.instance;
  final RecorridoCacheService _cache = RecorridoCacheService.instance;

  Future<int> capturePointForActiveDeliveries(
    String userId,
    Position position,
  ) async {
    final deliveries = await _logisticaService.getActiveByRepartidor(
      int.parse(userId),
    );

    final active = deliveries
        .where((delivery) => delivery.idEntrega != null && delivery.idEntrega! > 0)
        .toList();

    if (active.isEmpty) {
      return 0;
    }

    int captured = 0;
    for (final delivery in active) {
      final entregaId = delivery.idEntrega!.toString();
      final pointCount = await _cache.appendPoint(
        entregaId: entregaId,
        repartidorId: userId,
        idPedido: delivery.idPedido,
        position: position,
      );

      try {
        await _api.client.post(
          '/entregas/$entregaId/coordenadas',
          data: <String, dynamic>{
            'id_pedido': delivery.idPedido,
            'latitud': position.latitude,
            'longitud': position.longitude,
            'lugar_legible': null,
            'orden': pointCount,
          },
        );
      } catch (_) {
        await _cache.upsertPendingUpload(
          PendingRecorridoUpload(
            entregaId: entregaId,
            repartidorId: userId,
            idPedido: delivery.idPedido,
            fechaInicio: DateTime.now(),
            puntos: [
              RoutePointModel(
                timestamp: position.timestamp,
                lat: position.latitude,
                lng: position.longitude,
                speed: position.speed >= 0 ? position.speed * 3.6 : 0.0,
              ),
            ],
            queuedAt: DateTime.now(),
            lastError: 'post_failed',
          ),
        );
      }

      captured++;
    }

    return captured;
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
        for (final point in pending.puntos) {
          final order = pending.puntos.indexOf(point) + 1;
          await _api.client.post(
            '/entregas/${pending.entregaId}/coordenadas',
            data: <String, dynamic>{
              'id_pedido': pending.idPedido,
              'latitud': point.lat,
              'longitud': point.lng,
              'lugar_legible': point.calle.isEmpty ? null : point.calle,
              'orden': order,
            },
          );
        }
        await _cache.removePendingUpload(pending.entregaId);
        uploaded++;
      } catch (_) {
        await _cache.upsertPendingUpload(
          pending.copyWith(
            retryCount: pending.retryCount + 1,
            lastError: 'flush_failed',
          ),
        );
      }
    }

    return uploaded;
  }

  Future<List<RoutePointModel>> getRoutePointsForDelivery(String entregaId) async {
    final cache = await _cache.getCache(entregaId);
    return cache?.puntos ?? const [];
  }

  Future<String?> getCurrentActiveDeliveryId(String userId) async {
    final active = await _cache.getActiveDeliveryForUser(userId);
    if (active != null && active.isNotEmpty) {
      return active;
    }

    final deliveries = await _logisticaService.getActiveByRepartidor(int.parse(userId));
    final first = deliveries.firstWhere(
      (delivery) => delivery.idEntrega != null,
      orElse: () => const LogisticaModel(idLogistica: 0, idPedido: 0, idRepartidor: 0, estado: ''),
    );

    if (first.idEntrega == null || first.idEntrega == 0) {
      return null;
    }

    final idEntrega = first.idEntrega!.toString();
    await _cache.setActiveDeliveryForUser(userId: userId, entregaId: idEntrega);
    return idEntrega;
  }
}
