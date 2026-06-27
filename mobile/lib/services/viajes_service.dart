import 'package:flutter/material.dart';
import 'package:dio/dio.dart';

import '../core/widgets/entregado/entrega_completada_splash.dart';
import '../core/widgets/viajes/ruta_iniciada_splash.dart';
import '../core/network/api_client.dart';
import '../core/storage/session_store.dart';
import '../models/logistica_model.dart';
import 'logistica_service.dart';
import 'recorrido_cache_service.dart';
import 'tracking_service.dart';

class ViajesService {
  ViajesService._();

  static final ViajesService instance = ViajesService._();

  final ApiClient _api = ApiClient.instance;
  final LogisticaService _logisticaService = LogisticaService.instance;
  final RecorridoCacheService _cache = RecorridoCacheService.instance;
  final TrackingService _trackingService = TrackingService.instance;

  Future<List<LogisticaModel>> getEntregasPendientes(int userId) async {
    try {
      final deliveries = await _logisticaService.getActiveByRepartidor(userId);
      final filtered = deliveries
          .where((delivery) {
            final estado = delivery.estado.toLowerCase();
            return estado == 'asignado' || estado == 'en_camino';
          })
        .toList()
      ..sort((a, b) {
          final aEnRuta = a.estado.toLowerCase() == 'en_camino';
          final bEnRuta = b.estado.toLowerCase() == 'en_camino';
          if (aEnRuta && !bEnRuta) return -1;
          if (!aEnRuta && bEnRuta) return 1;
          return b.idLogistica.compareTo(a.idLogistica);
        });

      return filtered;
    } catch (error) {
      throw ViajesServiceException.from(error);
    }
  }

  Future<bool> iniciarRuta({
    required BuildContext context,
    required LogisticaModel entrega,
    required int userId,
  }) async {
    final entregasActivas = await getEntregasPendientes(userId);
    final enRuta = entregasActivas.where((e) => e.estado.toLowerCase() == 'en_camino').toList();

    if (!context.mounted) {
      return false;
    }

    if (enRuta.isNotEmpty && enRuta.first.idLogistica != entrega.idLogistica) {
      await _showRouteInProgressDialog(context, enRuta.first);
      return false;
    }

    final confirmar = await _showStartDialog(context, entrega);
    if (confirmar != true || !context.mounted) {
      return false;
    }

    final navigator = Navigator.of(context);
    final scaffoldMessenger = ScaffoldMessenger.of(context);
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => const Center(child: CircularProgressIndicator()),
    );
    var progressVisible = true;

    try {
      if (entrega.idEntrega == null || entrega.idEntrega == 0) {
        throw Exception('La entrega no tiene id asociado');
      }

      await _api.client.put(
        '/entregas/${entrega.idEntrega}/iniciar',
      );
      await _api.client.put(
        '/logistica/${entrega.idLogistica}/estado',
        data: <String, dynamic>{'estado': 'en_camino'},
      );
      await _api.client.post(
        '/tracking',
        data: <String, dynamic>{
          'id_pedido': entrega.idPedido,
          'estado': 'BOOKING_CONFIRMED',
          'descripcion': 'Reserva confirmada por el transportista (ruta iniciada)'
        },
      );

      await _cache.setActiveDeliveryForUser(
        userId: userId.toString(),
        entregaId: entrega.idEntrega.toString(),
      );

      await _trackingService.syncTracking();

      if (progressVisible && navigator.canPop()) {
        navigator.pop();
        progressVisible = false;
      }

      if (context.mounted) {
        final clientName = entrega.clienteNombre != null
            ? '${entrega.clienteNombre} ${entrega.clienteApellido ?? ""}'
            : 'Pedido #${entrega.idPedido}';

        await Navigator.of(context).push(
          PageRouteBuilder(
            pageBuilder: (context, animation, secondaryAnimation) => RutaIniciadaSplash(
              nombreCliente: clientName,
              gpsActivado: true,
            ),
            transitionsBuilder: (context, animation, secondaryAnimation, child) {
              return FadeTransition(opacity: animation, child: child);
            },
            transitionDuration: const Duration(milliseconds: 300),
            opaque: false,
          ),
        );
      }

      return true;
    } catch (error) {
      if (progressVisible && navigator.canPop()) {
        navigator.pop();
        progressVisible = false;
      }

      scaffoldMessenger.showSnackBar(
        SnackBar(
          content: Text('Error al iniciar ruta: $error'),
          backgroundColor: Colors.redAccent,
          behavior: SnackBarBehavior.floating,
        ),
      );

      return false;
    }
  }

  Future<void> _showRouteInProgressDialog(
    BuildContext context,
    LogisticaModel entregaEnRuta,
  ) {
    return showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Entrega en progreso'),
        content: Text(
          'Ya tienes una entrega en ruta:\n\n'
          'Logistica #${entregaEnRuta.idLogistica}\n'
          'Pedido #${entregaEnRuta.idPedido}',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(),
            child: const Text('Entendido'),
          ),
        ],
      ),
    );
  }

  Future<bool?> _showStartDialog(
    BuildContext context,
    LogisticaModel entrega,
  ) {
    return showDialog<bool>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Iniciar ruta'),
        content: Text(
          '¿Deseas iniciar la ruta para la logística #${entrega.idLogistica}?\n\n'
          'Pedido #${entrega.idPedido}\n'
          '${entrega.pedidoDireccion ?? 'Sin dirección registrada'}',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(context).pop(false),
            child: const Text('Cancelar'),
          ),
          ElevatedButton(
            onPressed: () => Navigator.of(context).pop(true),
            child: const Text('Iniciar'),
          ),
        ],
      ),
    );
  }

  Future<bool> completarEntrega({
    required BuildContext context,
    required int entregaId,
    required int idPedido,
    required String nombreReceptor,
    required String nombreCliente,
    String? observaciones,
  }) async {
    final navigator = Navigator.of(context);
    final scaffoldMessenger = ScaffoldMessenger.of(context);
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (_) => const Center(child: CircularProgressIndicator()),
    );
    var progressVisible = true;

    try {
      final data = <String, dynamic>{
        'nombre_receptor': nombreReceptor,
      };
      if (observaciones != null && observaciones.trim().isNotEmpty) {
        data['observaciones'] = observaciones;
      }

      await _api.client.put(
        '/entregas/$entregaId/completar',
        data: data,
      );

      await _api.client.post(
        '/tracking',
        data: <String, dynamic>{
          'id_pedido': idPedido,
          'estado': 'OK',
          'descripcion': 'Entregado a receptor: $nombreReceptor. Observaciones: ${observaciones ?? "Ninguna"}'
        },
      );

      if (progressVisible && navigator.canPop()) {
        navigator.pop();
        progressVisible = false;
      }

      if (context.mounted) {
        await Navigator.of(context).push(
          PageRouteBuilder(
            pageBuilder: (context, animation, secondaryAnimation) => EntregaCompletadaSplash(
              nombreCliente: nombreCliente,
              nombreReceptor: nombreReceptor,
              fueraDeTiempo: false,
            ),
            transitionsBuilder: (context, animation, secondaryAnimation, child) {
              return FadeTransition(opacity: animation, child: child);
            },
            transitionDuration: const Duration(milliseconds: 300),
            opaque: false,
          ),
        );
      }

      return true;
    } catch (error) {
      if (progressVisible && navigator.canPop()) {
        navigator.pop();
        progressVisible = false;
      }

      if (context.mounted) {
        final serviceException = ViajesServiceException.from(error);
        scaffoldMessenger.showSnackBar(
          SnackBar(
            content: Text('Error al completar entrega: ${serviceException.message}'),
            backgroundColor: Colors.redAccent,
            behavior: SnackBarBehavior.floating,
          ),
        );
      }

      return false;
    }
  }

  String? get currentUserId {
    final session = SessionStore.instance.session;
    return session?.usuario.idUsuario.toString();
  }
}

class ViajesServiceException implements Exception {
  ViajesServiceException({
    required this.message,
    this.statusCode,
  });

  final String message;
  final int? statusCode;

  factory ViajesServiceException.from(Object error) {
    if (error is ViajesServiceException) {
      return error;
    }

    if (error is DioException) {
      final status = error.response?.statusCode;
      return ViajesServiceException(
        message: error.response?.data is Map<String, dynamic>
            ? ((error.response?.data as Map<String, dynamic>)['mensaje']?.toString() ?? error.message ?? error.toString())
            : error.message ?? error.toString(),
        statusCode: status,
      );
    }

    return ViajesServiceException(message: error.toString());
  }

  bool get isServerError => statusCode == 500;

  @override
  String toString() => message;
}
