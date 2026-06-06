import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_background_service/flutter_background_service.dart';
import 'package:geolocator/geolocator.dart';

import 'auth_service.dart';
import 'tracking_gps_service.dart';
import 'recorridos_service.dart';
import 'logistica_service.dart';

Future<void> initializeBackgroundTrackingService() async {
  if (kIsWeb || !Platform.isAndroid) {
    return;
  }

  try {
    final service = FlutterBackgroundService();
    await service.configure(
      androidConfiguration: AndroidConfiguration(
        onStart: backgroundTrackingOnStart,
        autoStart: false,
        autoStartOnBoot: false,
        isForegroundMode: true,
        notificationChannelId: 'cs_tracking_channel',
        initialNotificationTitle: 'Cadena de Suministros',
        initialNotificationContent: 'Tracking activo',
        foregroundServiceNotificationId: 9001,
        foregroundServiceTypes: [AndroidForegroundType.location],
      ),
      iosConfiguration: IosConfiguration(autoStart: false),
    );
  } catch (error) {
    debugPrint('Unable to configure background tracking service: $error');
  }
}

Future<void> startBackgroundTracking(String userId) async {
  if (kIsWeb || !Platform.isAndroid) {
    return;
  }

  final service = FlutterBackgroundService();
  if (!await service.isRunning()) {
    await service.startService();
    await Future.delayed(const Duration(milliseconds: 500));
  }

  service.invoke('start_tracking', <String, dynamic>{'userId': userId});
}

Future<void> stopBackgroundTracking() async {
  if (kIsWeb || !Platform.isAndroid) {
    return;
  }

  FlutterBackgroundService().invoke('stop_tracking');
}

@pragma('vm:entry-point')
void backgroundTrackingOnStart(ServiceInstance service) async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    await AuthService.instance.initialize();
  } catch (error) {
    debugPrint('Background isolate auth init failed: $error');
  }

  Timer? timer;
  String? currentUserId;

  Future<void> stopTimer() async {
    timer?.cancel();
    timer = null;
    currentUserId = null;
  }

  Future<void> pushLocation(String userId) async {
    try {
      final permission = await Geolocator.checkPermission();
      if (permission == LocationPermission.denied ||
          permission == LocationPermission.deniedForever) {
        return;
      }

      final position = await Geolocator.getCurrentPosition();

      final deliveries = await LogisticaService.instance.getActiveByRepartidor(
        int.parse(userId),
      );
      final logisticaId = deliveries.isNotEmpty ? deliveries.first.idLogistica : null;

      await TrackingGpsService.instance.upsertLocation(
        latitud: position.latitude,
        longitud: position.longitude,
        velocidad: position.speed >= 0 ? position.speed * 3.6 : 0.0,
        bateria: null,
        idLogistica: logisticaId,
      );

      await RecorridosService.instance.capturePointForActiveDeliveries(
        userId,
        position,
      );
    } catch (error) {
      debugPrint('Background pushLocation failed: $error');
    }
  }

  service.on('start_tracking').listen((event) async {
    final userId = event?['userId']?.toString();
    if (userId == null || userId.isEmpty) {
      return;
    }

    currentUserId = userId;
    await pushLocation(userId);

      timer?.cancel();
      timer = Timer.periodic(const Duration(seconds: 5), (_) async {
        final id = currentUserId;
        if (id == null) {
          return;
        }
        await pushLocation(id);
      });
    });

  service.on('stop_tracking').listen((_) async {
    await stopTimer();
  });
}
