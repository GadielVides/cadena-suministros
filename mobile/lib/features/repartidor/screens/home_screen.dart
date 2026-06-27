import 'dart:ui';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:provider/provider.dart';

import '../../../controllers/auth_controller.dart';
import '../../../controllers/theme_controller.dart';
import '../../../core/utils/neumorphic_helper.dart';
import '../../../core/widgets/aurora/aurora_components.dart';
import '../../../core/widgets/home/timeline_header.dart';
import '../../../core/widgets/home/timeline_list.dart';
import '../../../models/logistica_model.dart';
import '../../../services/logistica_service.dart';
import '../../../services/tracking_service.dart';
import 'tracking_screen.dart';
import 'viajes_tab.dart';
import 'completar_entrega_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> with SingleTickerProviderStateMixin {
  static int _persistentSelectedIndex = 0;

  int _selectedIndex = 0;
  late final PageController _pageController;
  late final AnimationController _notchController;
  late final Animation<double> _fabScaleAnimation;
  late final Animation<double> _notchAnimation;

  final TrackingService _trackingService = TrackingService.instance;
  final LogisticaService _logisticaService = LogisticaService.instance;

  List<LogisticaModel> _activeDeliveries = const [];
  late Future<List<LogisticaModel>> _deliveriesFuture;
  bool _loadingDeliveries = false;
  bool _trackingInitialized = false;
  final ValueNotifier<int> _refreshNotifier = ValueNotifier<int>(0);
  int _timelineLimit = 3;

  LogisticaModel? get _entregaEnCamino {
    for (final d in _activeDeliveries) {
      if (d.estado.toLowerCase() == 'en_camino') return d;
    }
    return null;
  }

  int _navToPage(int navIndex) {
    if (navIndex <= 1) return navIndex;
    if (navIndex == 3) return 2;
    return 3;
  }

  int _pageToNav(int pageIndex) {
    if (pageIndex <= 1) return pageIndex;
    if (pageIndex == 2) return 3;
    return 4;
  }

  @override
  void initState() {
    super.initState();
    _selectedIndex = _persistentSelectedIndex;
    _pageController = PageController(initialPage: _navToPage(_selectedIndex));
    _notchController = AnimationController(
      vsync: this,
      duration: const Duration(milliseconds: 420),
    );
    _fabScaleAnimation = CurvedAnimation(
      parent: _notchController,
      curve: Curves.easeOutBack,
    );
    _notchAnimation = CurvedAnimation(
      parent: _notchController,
      curve: Curves.easeInOut,
    );
    _deliveriesFuture = _loadActiveDeliveries();

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!_trackingInitialized) {
        _trackingInitialized = true;
        _trackingService.syncTracking().catchError((error) {
          debugPrint('syncTracking failed: $error');
        });
      }
    });
  }

  @override
  void dispose() {
    _refreshNotifier.dispose();
    _pageController.dispose();
    _notchController.dispose();
    super.dispose();
  }

  Future<List<LogisticaModel>> _loadActiveDeliveries() async {
    final user = context.read<AuthController>().session?.usuario;
    if (user == null) {
      return const [];
    }

    setState(() {
      _loadingDeliveries = true;
    });

    try {
      final deliveries = await _logisticaService.getActiveByRepartidor(user.idUsuario);
      if (!mounted) return deliveries;

      final filtered = deliveries.where((d) {
        final est = d.estado.toLowerCase();
        return est == 'completado' || est == 'cancelado' || est == 'en_camino';
      }).toList();

      filtered.sort((a, b) {
        final aEnRuta = a.estado.toLowerCase() == 'en_camino';
        final bEnRuta = b.estado.toLowerCase() == 'en_camino';
        if (aEnRuta && !bEnRuta) return -1;
        if (!aEnRuta && bEnRuta) return 1;
        return b.idLogistica.compareTo(a.idLogistica);
      });

      setState(() {
        _activeDeliveries = filtered;
      });
      return filtered;
    } finally {
      if (mounted) {
        setState(() {
          _loadingDeliveries = false;
        });
      }
    }
  }

  void _refreshDeliveries() {
    setState(() {
      _deliveriesFuture = _loadActiveDeliveries();
      _timelineLimit = 3;
    });
    _refreshNotifier.value++;
  }

  void _onItemTapped(int index) {
    setState(() {
      _selectedIndex = index;
      _persistentSelectedIndex = index;
    });
    _pageController.animateToPage(
      _navToPage(index),
      duration: const Duration(milliseconds: 320),
      curve: Curves.easeInOut,
    );
  }


  void _onPageChanged(int pageIndex) {
    final navIndex = _pageToNav(pageIndex);
    setState(() {
      _selectedIndex = navIndex;
      _persistentSelectedIndex = navIndex;
    });
  }

  Future<void> _onWillPop() async {
    final hasActive = _activeDeliveries.any((d) => d.estado.toLowerCase() == 'en_camino');
    if (hasActive) {
      if (!mounted) return;

      await showDialog<void>(
        context: context,
        barrierDismissible: false,
        builder: (dialogContext) => AlertDialog(
          title: const Text('No puedes salir ahora'),
          content: const Text(
            'Tienes entregas en ruta. Completa o actualiza tus entregas antes de salir de la aplicación.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(dialogContext, rootNavigator: true).pop(),
              child: const Text('Entendido'),
            ),
          ],
        ),
      );
      return;
    }

    if (!mounted) return;

    final shouldExit = await _showExitDialog();
    if (shouldExit != true) {
      return;
    }

    try {
      await _trackingService.stopTracking();
    } catch (error) {
      debugPrint('Error stopping tracking on exit: $error');
    }

    if (!mounted) return;
    await SystemNavigator.pop();
  }

  Future<bool?> _showExitDialog() {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final baseColor = isDark ? NeumorphicHelper.baseDark : NeumorphicHelper.baseLight;

    return showGeneralDialog<bool>(
      context: context,
      barrierDismissible: true,
      barrierLabel: 'Salir',
      barrierColor: Colors.black.withValues(alpha: isDark ? 0.35 : 0.18),
      transitionDuration: const Duration(milliseconds: 220),
      pageBuilder: (dialogContext, animation, secondaryAnimation) {
        return SafeArea(
          child: ClipRect(
            child: BackdropFilter(
              filter: ImageFilter.blur(sigmaX: 10, sigmaY: 10),
              child: Material(
                color: Colors.transparent,
                child: Container(
                  width: double.infinity,
                  height: double.infinity,
                  color: Colors.transparent,
                  alignment: Alignment.center,
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 24),
                    child: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 360),
                      child: Container(
                        padding: const EdgeInsets.all(20),
                        decoration: NeumorphicHelper.elevatedDecoration(
                          color: baseColor,
                          radius: 20,
                          intensity: 0.9,
                          isDark: isDark,
                        ),
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Container(
                                  padding: const EdgeInsets.all(10),
                                  decoration: NeumorphicHelper.flatDecoration(
                                    color: const Color(0xFFE53935).withValues(alpha: 0.15),
                                    radius: 12,
                                    isDark: isDark,
                                  ),
                                  child: const Icon(
                                    Icons.exit_to_app_rounded,
                                    color: Color(0xFFE53935),
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Text(
                                    'Salir de la aplicación',
                                    style: TextStyle(
                                      fontSize: 18,
                                      fontWeight: FontWeight.w800,
                                      color: isDark ? Colors.white : Colors.black87,
                                    ),
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 14),
                            Text(
                              'Se detendrá el tracking antes de salir.',
                              style: TextStyle(
                                fontSize: 13,
                                color: isDark ? Colors.grey[300] : Colors.grey[700],
                              ),
                            ),
                            const SizedBox(height: 20),
                            Row(
                              children: [
                                Expanded(
                                  child: AuroraButton(
                                    label: 'Cancelar',
                                    onPressed: () => Navigator.of(dialogContext, rootNavigator: true).pop(false),
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: AuroraButton(
                                    primary: true,
                                    label: 'Salir',
                                    icon: Icons.logout_rounded,
                                    onPressed: () => Navigator.of(dialogContext, rootNavigator: true).pop(true),
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  String _fullName(String? firstName, String? lastName) {
    final parts = <String>[
      if (firstName != null && firstName.trim().isNotEmpty) firstName.trim(),
      if (lastName != null && lastName.trim().isNotEmpty) lastName.trim(),
    ];
    if (parts.isEmpty) {
      return 'Repartidor';
    }
    return parts.join(' ');
  }

  String _branchLabel(int? idSucursal) {
    if (idSucursal == null) {
      return 'Sucursal no asignada';
    }
    return 'Sucursal #$idSucursal';
  }

  String _timeStamp() {
    final now = DateTime.now();
    final h = now.hour.toString().padLeft(2, '0');
    final m = now.minute.toString().padLeft(2, '0');
    return '$h:$m';
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    final themeController = context.watch<ThemeController>();
    final user = auth.session?.usuario;
    final displayName = _fullName(user?.nombre, user?.apellido);
    final branchName = user?.sucursalNombre?.trim();
    final branchLabel = branchName != null && branchName.isNotEmpty
        ? branchName
        : _branchLabel(user?.idSucursal);
    final hasEntregaEnRuta = _entregaEnCamino != null;
    final isLight = Theme.of(context).brightness == Brightness.light;

    if (hasEntregaEnRuta) {
      if (_notchController.status != AnimationStatus.completed) {
        _notchController.forward();
      }
    } else {
      if (_notchController.status != AnimationStatus.dismissed) {
        _notchController.reverse();
      }
    }

    return AuroraBackground(
      child: Scaffold(
        backgroundColor: Colors.transparent,
        body: PopScope(
          canPop: false,
          onPopInvokedWithResult: (didPop, result) async {
            if (didPop) return;
            await _onWillPop();
          },
          child: SafeArea(
            child: PageView.builder(
              controller: _pageController,
              onPageChanged: _onPageChanged,
              itemCount: 4,
              itemBuilder: (context, index) {
                final currentUserId = user?.idUsuario ?? 0;
                final pages = [
                  _DashboardTab(
                    userName: displayName,
                    branchLabel: branchLabel,
                    deliveriesFuture: _deliveriesFuture,
                    loadingDeliveries: _loadingDeliveries,
                    onRefresh: _refreshDeliveries,
                    buildStamp: _timeStamp(),
                    timelineLimit: _timelineLimit,
                    onLoadMore: () {
                      setState(() {
                        _timelineLimit += 3;
                      });
                    },
                  ),
                  ViajesTab(
                    currentUserId: currentUserId,
                    refreshNotifier: _refreshNotifier,
                    onDeliveriesChanged: _refreshDeliveries,
                  ),
                  const TrackingScreen(),
                  _ProfileTab(
                    userName: displayName,
                    lastName: user?.apellido ?? '',
                    email: user?.email ?? '',
                    branchLabel: branchLabel,
                    themeMode: themeController.themeMode,
                    onThemeModeChanged: (mode) => themeController.setThemeMode(mode),
                    onLogout: () => context.read<AuthController>().logout(),
                  ),
                ];

                return AnimatedBuilder(
                  animation: _pageController,
                  builder: (context, child) {
                    double pageOffset = 0;
                    if (_pageController.hasClients && _pageController.page != null) {
                      pageOffset = (_pageController.page! - index).abs();
                    }

                    final delta = pageOffset.clamp(0.0, 1.0);
                    final scaleX = 1.0 - (delta * 0.07);
                    final scaleY = 1.0 - (delta * 0.03);
                    final opacity = (1.0 - delta * 0.16).clamp(0.0, 1.0);

                    return Opacity(
                      opacity: opacity,
                      child: Transform.scale(
                        scaleX: scaleX,
                        scaleY: scaleY,
                        child: child,
                      ),
                    );
                  },
                  child: pages[index],
                );
              },
            ),
          ),
        ),
        bottomNavigationBar: _buildBottomNavigationBar(isLight, hasEntregaEnRuta),
        floatingActionButton: hasEntregaEnRuta
            ? ScaleTransition(
                scale: _fabScaleAnimation,
                child: _buildCenterFab(isLight, hasEntregaEnRuta),
              )
            : null,
        floatingActionButtonLocation: FloatingActionButtonLocation.centerDocked,
      ),
    );
  }

  Widget _buildCenterFab(bool isLight, bool hasEntregaEnRuta) {
    return GestureDetector(
      onTap: () async {
        final camino = _entregaEnCamino;
        if (camino == null) return;

        if (camino.idEntrega != null && camino.idEntrega != 0) {
          final result = await Navigator.push<bool>(
            context,
            MaterialPageRoute(
              builder: (context) => CompletarEntregaScreen(entrega: camino),
            ),
          );
          if (result == true) {
            _refreshDeliveries();
          }
        } else {
          if (context.mounted) {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(
                content: Text('Entrega en curso, esperando sincronización'),
                backgroundColor: Colors.orangeAccent,
                behavior: SnackBarBehavior.floating,
              ),
            );
          }
        }
      },
      child: Container(
        width: 58,
        height: 58,
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          color: isLight ? AuroraPalette.lightSurface : AuroraPalette.darkSurface,
          boxShadow: [
            BoxShadow(
              color: isLight ? Colors.white : Colors.white.withValues(alpha: 0.03),
              offset: const Offset(-4, -4),
              blurRadius: 10,
            ),
            BoxShadow(
              color: isLight ? NeumorphicHelper.darkShadowLight : Colors.black.withValues(alpha: 0.7),
              offset: const Offset(4, 4),
              blurRadius: 12,
            ),
          ],
        ),
        child: Container(
          decoration: const BoxDecoration(
            shape: BoxShape.circle,
            gradient: LinearGradient(
              colors: [AuroraPalette.accentStart, AuroraPalette.accentEnd],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
          ),
          child: const Icon(Icons.add_rounded, size: 28, color: Colors.white),
        ),
      ),
    );
  }

  Widget _buildBottomNavigationBar(bool isLight, bool hasEntregaEnRuta) {
    return Container(
      decoration: BoxDecoration(
        color: isLight ? NeumorphicHelper.baseLight : NeumorphicHelper.baseDark,
        boxShadow: [
          BoxShadow(
            color: isLight
                ? NeumorphicHelper.darkShadowLight.withValues(alpha: 0.2)
                : Colors.black.withValues(alpha: 0.3),
            offset: const Offset(0, -2),
            blurRadius: 8,
            spreadRadius: 0,
          ),
        ],
      ),
      child: AnimatedBuilder(
        animation: _notchAnimation,
        builder: (context, child) {
          return BottomAppBar(
            color: isLight ? NeumorphicHelper.baseLight : NeumorphicHelper.baseDark,
            elevation: 0,
            shape: hasEntregaEnRuta ? const CircularNotchedRectangle() : null,
            notchMargin: 4,
            child: SizedBox(height: 65, child: _buildNavItemsExact(hasEntregaEnRuta)),
          );
        },
      ),
    );
  }

  Widget _buildNavItemsExact(bool hasEntregaEnRuta) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final double totalWidth = constraints.maxWidth;
        final double centralSpace = hasEntregaEnRuta ? 72.0 : 0.0;
        final double availableWidth = totalWidth - centralSpace;
        final double itemWidth = availableWidth / 4;

        final List<double> pagePositions = [
          0 * itemWidth,
          1 * itemWidth,
          2 * itemWidth + centralSpace,
          3 * itemWidth + centralSpace,
        ];

        return AnimatedBuilder(
          animation: _pageController,
          builder: (context, child) {
            final double page = _pageController.hasClients
                ? (_pageController.page ?? _navToPage(_selectedIndex).toDouble())
                : _navToPage(_selectedIndex).toDouble();

            final int lower = page.floor().clamp(0, 3);
            final int upper = page.ceil().clamp(0, 3);
            final double t = page - lower;
            final double currentX = lower == upper
                ? pagePositions[lower]
                : pagePositions[lower] + (pagePositions[upper] - pagePositions[lower]) * t;
            final double stretch = math.sin(math.pi * t) * 28;
            final bool movingRight = upper > lower;

            return Stack(
              clipBehavior: Clip.none,
              children: [
                Positioned(
                  left: movingRight ? currentX : currentX - stretch,
                  top: 8,
                  bottom: 8,
                  child: Container(
                    width: itemWidth + stretch,
                    padding: const EdgeInsets.symmetric(horizontal: 8),
                    child: Container(
                      decoration: NeumorphicHelper.elevatedDecoration(
                        radius: 16,
                        intensity: 0.7,
                        isDark: Theme.of(context).brightness == Brightness.dark,
                      ),
                    ),
                  ),
                ),
                Row(
                  children: [
                    _buildNavItemExact(Icons.home, 'Inicio', 0),
                    _buildNavItemExact(Icons.local_shipping, 'Viajes', 1),
                    AnimatedContainer(
                      duration: const Duration(milliseconds: 400),
                      width: centralSpace,
                      child: const SizedBox.shrink(),
                    ),
                    _buildNavItemExact(Icons.location_on, 'Ubicaciones', 3),
                    _buildNavItemExact(Icons.person, 'Usuario', 4),
                  ],
                ),
              ],
            );
          },
        );
      },
    );
  }

  Widget _buildNavItemExact(IconData icon, String label, int index) {
    final isSelected = _selectedIndex == index;
    const accentColor = AuroraPalette.accentEnd;
    final unselectedColor = Theme.of(context).brightness == Brightness.dark
        ? Colors.white.withValues(alpha: 0.45)
        : AuroraPalette.darkBase.withValues(alpha: 0.45);
    const baseLabelStyle = TextStyle(fontSize: 11);

    return Expanded(
      child: GestureDetector(
        behavior: HitTestBehavior.translucent,
        onTap: () {
          final target = index == 4 ? 4 : index;
          _onItemTapped(target);
        },
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 6),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                color: isSelected ? accentColor : unselectedColor,
                size: 24,
              ),
              const SizedBox(height: 2),
              Text(
                label,
                style: baseLabelStyle.copyWith(
                  color: isSelected ? accentColor : unselectedColor,
                  fontWeight: isSelected ? FontWeight.w700 : FontWeight.w500,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _DashboardTab extends StatelessWidget {
  const _DashboardTab({
    required this.userName,
    required this.branchLabel,
    required this.deliveriesFuture,
    required this.loadingDeliveries,
    required this.onRefresh,
    required this.buildStamp,
    required this.timelineLimit,
    required this.onLoadMore,
  });

  final String userName;
  final String branchLabel;
  final Future<List<LogisticaModel>> deliveriesFuture;
  final bool loadingDeliveries;
  final VoidCallback onRefresh;
  final String buildStamp;
  final int timelineLimit;
  final VoidCallback onLoadMore;

  @override
  Widget build(BuildContext context) {
    return RefreshIndicator(
      onRefresh: () async => onRefresh(),
      color: AuroraPalette.accentEnd,
      child: SingleChildScrollView(
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 6, 16, 20),
        child: FutureBuilder<List<LogisticaModel>>(
          future: deliveriesFuture,
          builder: (context, snapshot) {
            final deliveries = snapshot.data ?? const <LogisticaModel>[];
            final loaded = snapshot.connectionState == ConnectionState.done;

            return Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                GlassCard(
                  padding: const EdgeInsets.all(18),
                  radius: 30,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Hola, $userName',
                        style: TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w800,
                          color: Theme.of(context).brightness == Brightness.light
                              ? const Color(0xFF0F0C29)
                              : Colors.white,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Text(
                        branchLabel,
                        style: TextStyle(
                          fontSize: 13,
                          height: 1.35,
                          color: Theme.of(context).brightness == Brightness.light
                              ? const Color(0xFF0F0C29).withValues(alpha: 0.55)
                              : Colors.white.withValues(alpha: 0.36),
                        ),
                      ),
                      const SizedBox(height: 12),
                      Transform.scale(
                        scale: 0.88,
                        alignment: Alignment.centerLeft,
                        child: AuroraStatusPill(label: 'Actualizado $buildStamp', active: true),
                      ),
                    ],
                  ),
                ),
                TimelineHeader(
                  title: 'Entregas recientes',
                  countLabel: 'Activas: ${loaded ? deliveries.where((d) => d.estado.toLowerCase() == 'en_camino').length : 0}',
                ),
                TimelineList(
                  entregas: deliveries.take(timelineLimit).toList(),
                  isLoading: loadingDeliveries && !loaded,
                  hasMore: deliveries.length > timelineLimit,
                  onLoadMore: onLoadMore,
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _ProfileTab extends StatelessWidget {
  const _ProfileTab({
    required this.userName,
    required this.lastName,
    required this.email,
    required this.branchLabel,
    required this.themeMode,
    required this.onThemeModeChanged,
    required this.onLogout,
  });

  final String userName;
  final String lastName;
  final String email;
  final String branchLabel;
  final ThemeMode themeMode;
  final ValueChanged<ThemeMode> onThemeModeChanged;
  final VoidCallback onLogout;

  String _themeLabel(ThemeMode mode) {
    switch (mode) {
      case ThemeMode.light:
        return 'Claro';
      case ThemeMode.dark:
        return 'Oscuro';
      case ThemeMode.system:
        return 'Sistema';
    }
  }

  Future<void> _openThemeSheet(BuildContext context) async {
    final isLight = Theme.of(context).brightness == Brightness.light;
    final selected = await showModalBottomSheet<ThemeMode>(
      context: context,
      backgroundColor: Colors.transparent,
      builder: (sheetContext) {
        return Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 20),
          child: GlassCard(
            padding: const EdgeInsets.all(18),
            radius: 28,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Apariencia',
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w800,
                    color: isLight ? const Color(0xFF0F0C29) : Colors.white,
                  ),
                ),
                const SizedBox(height: 6),
                Text(
                  'Elige c?mo se ve el m?dulo.',
                  style: TextStyle(
                    fontSize: 12,
                    color: isLight
                        ? const Color(0xFF0F0C29).withValues(alpha: 0.55)
                        : Colors.white.withValues(alpha: 0.38),
                  ),
                ),
                const SizedBox(height: 14),
                _ThemeChoiceTile(
                  label: 'Sistema',
                  subtitle: 'Sigue el modo del dispositivo',
                  icon: Icons.phone_android_rounded,
                  selected: themeMode == ThemeMode.system,
                  onTap: () => Navigator.pop(sheetContext, ThemeMode.system),
                ),
                const SizedBox(height: 10),
                _ThemeChoiceTile(
                  label: 'Claro',
                  subtitle: 'Luz y contraste suave',
                  icon: Icons.light_mode_rounded,
                  selected: themeMode == ThemeMode.light,
                  onTap: () => Navigator.pop(sheetContext, ThemeMode.light),
                ),
                const SizedBox(height: 10),
                _ThemeChoiceTile(
                  label: 'Oscuro',
                  subtitle: 'Aurora Neumorphic Glass',
                  icon: Icons.dark_mode_rounded,
                  selected: themeMode == ThemeMode.dark,
                  onTap: () => Navigator.pop(sheetContext, ThemeMode.dark),
                ),
              ],
            ),
          ),
        );
      },
    );

    if (selected != null) {
      onThemeModeChanged(selected);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;

    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(16, 6, 16, 20),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          GlassCard(
            padding: const EdgeInsets.all(20),
            radius: 30,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    const AuroraInsetIcon(icon: Icons.person_rounded, size: 58),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            userName,
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                            style: TextStyle(
                              fontSize: 24,
                              height: 1.05,
                              fontWeight: FontWeight.w900,
                              color: isLight ? const Color(0xFF0F0C29) : Colors.white,
                            ),
                          ),
                          const SizedBox(height: 10),
                          const AuroraStatusPill(label: 'Online', active: true),
                        ],
                      ),
                    ),
                  ],
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          const AuroraSectionTitle(
            title: 'Información',
            subtitle: 'Datos del usuario y cuenta',
          ),
          const SizedBox(height: 12),
          GlassCard(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            radius: 24,
            child: Column(
              children: [
                _ProfileMenuTile(
                  icon: Icons.badge_rounded,
                  title: 'Rol',
                  subtitle: 'Repartidor',
                  trailingValue: 'Operativo',
                  onTap: () {},
                ),
                Divider(
                  height: 1,
                  thickness: 1,
                  color: isLight
                      ? const Color(0xFF0F0C29).withValues(alpha: 0.08)
                      : Colors.white.withValues(alpha: 0.06),
                ),
                _ProfileMenuTile(
                  icon: Icons.person_rounded,
                  title: 'Nombre',
                  subtitle: userName,
                  trailingValue: '',
                  onTap: () {},
                ),
                Divider(
                  height: 1,
                  thickness: 1,
                  color: isLight
                      ? const Color(0xFF0F0C29).withValues(alpha: 0.08)
                      : Colors.white.withValues(alpha: 0.06),
                ),
                _ProfileMenuTile(
                  icon: Icons.person_outline_rounded,
                  title: 'Apellido',
                  subtitle: lastName.isNotEmpty ? lastName : '-',
                  trailingValue: '',
                  onTap: () {},
                ),
                Divider(
                  height: 1,
                  thickness: 1,
                  color: isLight
                      ? const Color(0xFF0F0C29).withValues(alpha: 0.08)
                      : Colors.white.withValues(alpha: 0.06),
                ),
                _ProfileMenuTile(
                  icon: Icons.mail_outline_rounded,
                  title: 'Correo',
                  subtitle: email,
                  trailingValue: '',
                  onTap: () {},
                ),
                Divider(
                  height: 1,
                  thickness: 1,
                  color: isLight
                      ? const Color(0xFF0F0C29).withValues(alpha: 0.08)
                      : Colors.white.withValues(alpha: 0.06),
                ),
                _ProfileMenuTile(
                  icon: Icons.storefront_rounded,
                  title: 'Sucursal',
                  subtitle: branchLabel,
                  trailingValue: '',
                  onTap: () {},
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          const AuroraSectionTitle(
            title: 'Configuración',
            subtitle: 'Apariencia y sesión',
          ),
          const SizedBox(height: 12),
          GlassCard(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 6),
            radius: 24,
            child: Column(
              children: [
                _ProfileMenuTile(
                  icon: Icons.palette_outlined,
                  title: 'Tema',
                  subtitle: 'Actual: ${_themeLabel(themeMode)}',
                  trailingValue: '',
                  onTap: () => _openThemeSheet(context),
                ),
                Divider(
                  height: 1,
                  thickness: 1,
                  color: isLight
                      ? const Color(0xFF0F0C29).withValues(alpha: 0.08)
                      : Colors.white.withValues(alpha: 0.06),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          AuroraButton(
            primary: true,
            label: 'Cerrar sesión',
            icon: Icons.logout_rounded,
            onPressed: onLogout,
          ),
        ],
      ),
    );
  }
}

class _ProfileMenuTile extends StatelessWidget {
  const _ProfileMenuTile({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.trailingValue,
    required this.onTap,
  });

  final IconData icon;
  final String title;
  final String subtitle;
  final String trailingValue;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 4, vertical: 12),
          child: Row(
            children: [
              AuroraInsetIcon(icon: icon, size: 42),
              const SizedBox(width: 14),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      title,
                      style: TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w700,
                        color: isLight ? const Color(0xFF0F0C29) : Colors.white,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      subtitle,
                      style: TextStyle(
                        fontSize: 12,
                        color: isLight
                            ? const Color(0xFF0F0C29).withValues(alpha: 0.55)
                            : Colors.white.withValues(alpha: 0.36),
                      ),
                    ),
                  ],
                ),
              ),
              if (trailingValue.isNotEmpty) ...[
                const SizedBox(width: 10),
                Text(
                  trailingValue,
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                    color: isLight
                        ? const Color(0xFF0F0C29).withValues(alpha: 0.42)
                        : Colors.white.withValues(alpha: 0.3),
                  ),
                ),
              ] else
                Icon(
                  Icons.chevron_right_rounded,
                  color: isLight
                      ? const Color(0xFF0F0C29).withValues(alpha: 0.35)
                      : Colors.white.withValues(alpha: 0.28),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ThemeChoiceTile extends StatelessWidget {
  const _ThemeChoiceTile({
    required this.label,
    required this.subtitle,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final String subtitle;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;

    return InkWell(
      borderRadius: BorderRadius.circular(20),
      onTap: onTap,
      child: AnimatedContainer(
        duration: const Duration(milliseconds: 180),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
        decoration: BoxDecoration(
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: selected
                ? AuroraPalette.accentEnd.withValues(alpha: 0.6)
                : isLight
                    ? const Color(0xFF0F0C29).withValues(alpha: 0.08)
                    : Colors.white.withValues(alpha: 0.06),
          ),
          gradient: selected
              ? LinearGradient(
                  colors: [
                    AuroraPalette.accentStart.withValues(alpha: 0.18),
                    AuroraPalette.accentEnd.withValues(alpha: 0.08),
                  ],
                )
              : null,
        ),
        child: Row(
          children: [
            AuroraInsetIcon(icon: icon, size: 42),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label,
                    style: TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w700,
                      color: isLight ? const Color(0xFF0F0C29) : Colors.white,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    subtitle,
                    style: TextStyle(
                      fontSize: 12,
                      color: isLight
                          ? const Color(0xFF0F0C29).withValues(alpha: 0.55)
                          : Colors.white.withValues(alpha: 0.36),
                    ),
                  ),
                ],
              ),
            ),
            Icon(
              selected ? Icons.radio_button_checked_rounded : Icons.radio_button_off_rounded,
              color: selected ? AuroraPalette.accentEnd : (isLight ? const Color(0xFF0F0C29).withValues(alpha: 0.3) : Colors.white.withValues(alpha: 0.28)),
            ),
          ],
        ),
      ),
    );
  }
}
