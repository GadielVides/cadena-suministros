import 'dart:async';

import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'app.dart';
import 'controllers/auth_controller.dart';
import 'controllers/theme_controller.dart';
import 'services/background_tracking_service.dart';
import 'services/auth_service.dart';

Future<void> main() async {
  runZonedGuarded(() async {
    WidgetsFlutterBinding.ensureInitialized();

    await AuthService.instance.initialize();
    await ThemeController.instance.initialize();

    unawaited(
      initializeBackgroundTrackingService().catchError((error, stackTrace) {
        debugPrint('Background service init failed: $error');
        debugPrintStack(stackTrace: stackTrace);
      }),
    );

    runApp(
      MultiProvider(
        providers: [
          ChangeNotifierProvider(
            create: (_) => AuthController(AuthService.instance)..bootstrap(),
          ),
          ChangeNotifierProvider.value(value: ThemeController.instance),
        ],
        child: const CadenaSuministrosApp(),
      ),
    );
  }, (error, stackTrace) {
    debugPrint('Uncaught startup error: $error');
    debugPrintStack(stackTrace: stackTrace);
  });
}
