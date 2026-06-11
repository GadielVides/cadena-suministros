import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'controllers/auth_controller.dart';
import 'controllers/theme_controller.dart';
import 'core/widgets/aurora/aurora_components.dart';
import 'features/auth/screens/login_screen.dart';
import 'features/repartidor/screens/home_screen.dart';

class CadenaSuministrosApp extends StatelessWidget {
  const CadenaSuministrosApp({super.key});

  @override
  Widget build(BuildContext context) {
    final themeController = context.watch<ThemeController>();

    return MaterialApp(
      debugShowCheckedModeBanner: false,
      title: 'Cadena de Suministros',
      theme: _buildTheme(Brightness.light),
      darkTheme: _buildTheme(Brightness.dark),
      themeMode: themeController.themeMode,
      home: const _AppGate(),
    );
  }
}

ThemeData _buildTheme(Brightness brightness) {
  final isDark = brightness == Brightness.dark;
  final surface = isDark ? AuroraPalette.darkSurface : AuroraPalette.lightSurface;
  final base = isDark ? AuroraPalette.darkBase : AuroraPalette.lightBase;

  return ThemeData(
    useMaterial3: true,
    brightness: brightness,
    colorScheme: ColorScheme.fromSeed(
      seedColor: AuroraPalette.accentEnd,
      brightness: brightness,
      primary: AuroraPalette.accentEnd,
      secondary: AuroraPalette.lavender,
      surface: surface,
    ),
    scaffoldBackgroundColor: Colors.transparent,
    appBarTheme: AppBarTheme(
      backgroundColor: Colors.transparent,
      elevation: 0,
      centerTitle: false,
      iconTheme: IconThemeData(color: isDark ? Colors.white : base),
      titleTextStyle: TextStyle(
        color: isDark ? Colors.white : base,
        fontSize: 20,
        fontWeight: FontWeight.w700,
      ),
    ),
    textTheme: (isDark ? ThemeData.dark() : ThemeData.light()).textTheme.apply(
      bodyColor: isDark ? Colors.white : base,
      displayColor: isDark ? Colors.white : base,
    ),
  );
}

class _AppGate extends StatelessWidget {
  const _AppGate();

  @override
  Widget build(BuildContext context) {
    return Consumer<AuthController>(
      builder: (context, auth, _) {
        if (auth.isBootstrapping) {
          return const _SplashView();
        }

        if (!auth.isAuthenticated) {
          return const LoginScreen();
        }

        return const HomeScreen();
      },
    );
  }
}

class _SplashView extends StatelessWidget {
  const _SplashView();

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;

    return AuroraBackground(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        body: Center(
          child: GlassCard(
            padding: const EdgeInsets.symmetric(horizontal: 24, vertical: 22),
            radius: 30,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                const AuroraInsetIcon(icon: Icons.delivery_dining_rounded, size: 62),
                const SizedBox(height: 16),
                Text(
                  'Cargando sesión',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: isLight ? const Color(0xFF0F0C29) : Colors.white,
                  ),
                ),
                const SizedBox(height: 10),
                Text(
                  'Preparando el módulo de reparto',
                  style: TextStyle(
                    fontSize: 12,
                    color: isLight
                        ? const Color(0xFF0F0C29).withValues(alpha: 0.55)
                        : Colors.white.withValues(alpha: 0.38),
                  ),
                ),
                const SizedBox(height: 18),
                const CircularProgressIndicator(color: AuroraPalette.accentEnd),
              ],
            ),
          ),
        ),
      ),
    );
  }
}
