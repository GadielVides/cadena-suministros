import 'dart:async';

import 'package:flutter/material.dart';
import 'package:lottie/lottie.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/widgets/aurora/aurora_components.dart';
import '../../../models/logistica_model.dart';
import '../../../services/tracking_service.dart';
import '../../../services/viajes_service.dart';

class ViajesTab extends StatefulWidget {
  const ViajesTab({
    required this.currentUserId,
    this.refreshNotifier,
    this.onDeliveriesChanged,
    super.key,
  });

  final int currentUserId;
  final ValueNotifier<int>? refreshNotifier;
  final VoidCallback? onDeliveriesChanged;

  @override
  State<ViajesTab> createState() => _ViajesTabState();
}

class _ViajesTabState extends State<ViajesTab>
    with SingleTickerProviderStateMixin, WidgetsBindingObserver {
  static const String _prefGridKey = 'mobile_viajes_view_is_grid';
  static const Duration _pollInterval = Duration(seconds: 5);

  final ScrollController _scrollController = ScrollController();
  final Map<String, GlobalKey> _deliveryKeys = <String, GlobalKey>{};

  late final AnimationController _morphController;
  late Animation<double> _fadeOutAnimation;
  late Animation<double> _fadeInAnimation;
  late Animation<double> _scaleAnimation;
  late Animation<double> _rotationAnimation;
  late Animation<Offset> _slideAnimation;

  Timer? _pollTimer;
  List<LogisticaModel> _deliveries = const [];
  bool _isLoading = true;
  bool _isRefreshing = false;
  bool _isGridView = true;
  bool _previousView = true;
  String? _errorMessage;
  int? _errorCode;
  String? _highlightedDeliveryId;
  String? _pendingFocusDeliveryId;
  int _lastKnownCount = 0;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);

    _morphController = AnimationController(
      duration: const Duration(milliseconds: 700),
      vsync: this,
    )..value = 1.0;

    _fadeOutAnimation = Tween<double>(begin: 1.0, end: 0.0).animate(
      CurvedAnimation(
        parent: _morphController,
        curve: const Interval(0.0, 0.5, curve: Curves.easeInCubic),
      ),
    );
    _fadeInAnimation = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(
        parent: _morphController,
        curve: const Interval(0.5, 1.0, curve: Curves.easeOutCubic),
      ),
    );
    _scaleAnimation = Tween<double>(begin: 1.0, end: 1.0).animate(
      CurvedAnimation(parent: _morphController, curve: Curves.easeInOutBack),
    );
    _rotationAnimation = Tween<double>(begin: 0.0, end: 0.0).animate(
      CurvedAnimation(parent: _morphController, curve: Curves.easeInOutCubic),
    );
    _slideAnimation = Tween<Offset>(begin: Offset.zero, end: Offset.zero).animate(
      CurvedAnimation(parent: _morphController, curve: Curves.easeInOutCubic),
    );

    _loadViewPreference();
    _reloadDeliveries();

    widget.refreshNotifier?.addListener(_onRefreshNotified);

    _pollTimer = Timer.periodic(_pollInterval, (_) {
      _reloadDeliveries(silent: true);
    });
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed) {
      _reloadDeliveries(silent: true);
      TrackingService.instance.syncTracking().catchError((error) {
        debugPrint('syncTracking failed on resume: $error');
      });
    }
  }

  @override
  void dispose() {
    widget.refreshNotifier?.removeListener(_onRefreshNotified);
    WidgetsBinding.instance.removeObserver(this);
    _pollTimer?.cancel();
    _scrollController.dispose();
    _morphController.dispose();
    super.dispose();
  }

  void _onRefreshNotified() {
    _reloadDeliveries(silent: true);
  }

  Future<void> _loadViewPreference() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final stored = prefs.getBool(_prefGridKey);
      if (stored != null && mounted) {
        setState(() {
          _isGridView = stored;
          _previousView = stored;
        });
      }
    } catch (error) {
      debugPrint('No se pudo leer preferencia de vista: $error');
    }
  }

  Future<void> _saveViewPreference(bool value) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setBool(_prefGridKey, value);
    } catch (error) {
      debugPrint('No se pudo guardar preferencia de vista: $error');
    }
  }

  Future<void> _reloadDeliveries({bool silent = false}) async {
    if (_isRefreshing) return;
    _isRefreshing = true;

    if (!silent && mounted) {
      setState(() {
        _isLoading = true;
        _errorMessage = null;
        _errorCode = null;
      });
    }

    try {
      final deliveries = await ViajesService.instance.getEntregasPendientes(
        widget.currentUserId,
      );
      debugPrint('ViajesTab: ${deliveries.length} entregas activas cargadas');

      if (!mounted) return;

      final nextCount = deliveries.length;
      final countChanged = nextCount != _lastKnownCount;

      bool stateChanged = false;
      if (_deliveries.length == deliveries.length) {
        for (int i = 0; i < deliveries.length; i++) {
          if (_deliveries[i].estado != deliveries[i].estado) {
            stateChanged = true;
            break;
          }
        }
      } else {
        stateChanged = true;
      }

      setState(() {
        _deliveries = deliveries;
        _lastKnownCount = nextCount;
        _errorMessage = null;
        _errorCode = null;
        _isLoading = false;
        if (countChanged && deliveries.isNotEmpty) {
          _highlightedDeliveryId = deliveries.first.idLogistica.toString();
          _pendingFocusDeliveryId = _highlightedDeliveryId;
        }
      });

      if (stateChanged) {
        widget.onDeliveriesChanged?.call();
      }

      if (countChanged && deliveries.isNotEmpty) {
        _autoClearHighlight(deliveries.first.idLogistica.toString());
        _resolvePendingFocus(deliveries.first.idLogistica.toString());
      }
    } catch (error) {
      if (!mounted) return;

      final viajesError = ViajesServiceException.from(error);
      debugPrint(
        'ViajesTab error: status=${viajesError.statusCode} message=${viajesError.message}',
      );
      setState(() {
        _errorMessage = viajesError.message;
        _errorCode = viajesError.statusCode;
        _isLoading = false;
      });
    } finally {
      _isRefreshing = false;
    }
  }

  void _autoClearHighlight(String deliveryId) {
    Future<void>.delayed(const Duration(seconds: 8), () {
      if (!mounted || _highlightedDeliveryId != deliveryId) return;
      setState(() {
        _highlightedDeliveryId = null;
        if (_pendingFocusDeliveryId == deliveryId) {
          _pendingFocusDeliveryId = null;
        }
      });
    });
  }

  void _resolvePendingFocus(String deliveryId) {
    if (_isGridView || _pendingFocusDeliveryId != deliveryId) {
      return;
    }

    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;

      final targetKey = _deliveryKeys[deliveryId];
      final targetContext = targetKey?.currentContext;
      if (targetContext != null) {
        Scrollable.ensureVisible(
          targetContext,
          duration: const Duration(milliseconds: 520),
          curve: Curves.easeInOutCubic,
          alignment: 0.18,
        );
      } else if (_scrollController.hasClients) {
        _scrollController.animateTo(
          0.0,
          duration: const Duration(milliseconds: 420),
          curve: Curves.easeInOutCubic,
        );
      }

      setState(() {
        if (_pendingFocusDeliveryId == deliveryId) {
          _pendingFocusDeliveryId = null;
        }
      });
    });
  }

  void _setGridView(bool value) {
    if (_isGridView == value) return;

    HapticFeedback.mediumImpact();
    _previousView = _isGridView;
    final toGrid = value;

    _scaleAnimation = TweenSequence<double>([
      TweenSequenceItem(
        tween: Tween<double>(begin: 1.0, end: 0.85)
            .chain(CurveTween(curve: Curves.easeInCubic)),
        weight: 50,
      ),
      TweenSequenceItem(
        tween: Tween<double>(begin: 0.85, end: 1.0)
            .chain(CurveTween(curve: Curves.easeOutBack)),
        weight: 50,
      ),
    ]).animate(_morphController);

    _rotationAnimation = TweenSequence<double>([
      TweenSequenceItem(
        tween: Tween<double>(begin: 0.0, end: toGrid ? 0.05 : -0.05)
            .chain(CurveTween(curve: Curves.easeInCubic)),
        weight: 50,
      ),
      TweenSequenceItem(
        tween: Tween<double>(begin: toGrid ? 0.05 : -0.05, end: 0.0)
            .chain(CurveTween(curve: Curves.easeOutCubic)),
        weight: 50,
      ),
    ]).animate(_morphController);

    _slideAnimation = TweenSequence<Offset>([
      TweenSequenceItem(
        tween: Tween<Offset>(
          begin: Offset.zero,
          end: Offset(toGrid ? -0.1 : 0.1, 0.0),
        ).chain(CurveTween(curve: Curves.easeInCubic)),
        weight: 50,
      ),
      TweenSequenceItem(
        tween: Tween<Offset>(
          begin: Offset(toGrid ? 0.1 : -0.1, 0.0),
          end: Offset.zero,
        ).chain(CurveTween(curve: Curves.easeOutCubic)),
        weight: 50,
      ),
    ]).animate(_morphController);

    setState(() {
      _isGridView = value;
    });

    _morphController.forward(from: 0.0);
    _saveViewPreference(value);
  }

  Future<void> _startRoute(LogisticaModel delivery) async {
    final started = await ViajesService.instance.iniciarRuta(
      context: context,
      entrega: delivery,
      userId: widget.currentUserId,
    );

    if (started && mounted) {
      await _reloadDeliveries();
      widget.onDeliveriesChanged?.call();
    }
  }

  GlobalKey _keyForDelivery(String deliveryId) {
    return _deliveryKeys.putIfAbsent(deliveryId, () => GlobalKey());
  }

  String _statusLabel(LogisticaModel delivery) {
    final status = delivery.estado.toLowerCase();
    if (status == 'en_camino') return 'En ruta';
    if (status == 'asignado') return 'Pendiente';
    return delivery.estado;
  }

  Color _statusColor(LogisticaModel delivery) {
    final status = delivery.estado.toLowerCase();
    if (status == 'en_camino') return AuroraPalette.accentEnd;
    if (status == 'asignado') return AuroraPalette.accentStart;
    return AuroraPalette.lavender;
  }

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;
    final enRuta = _deliveries.where((e) => e.estado.toLowerCase() == 'en_camino').length;
    final pendientes = _deliveries.where((e) => e.estado.toLowerCase() == 'asignado').length;
    final total = _deliveries.length;

    return RefreshIndicator(
      onRefresh: _reloadDeliveries,
      color: AuroraPalette.accentEnd,
      child: SingleChildScrollView(
        controller: _scrollController,
        physics: const AlwaysScrollableScrollPhysics(),
        padding: const EdgeInsets.fromLTRB(16, 6, 16, 20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            AuroraSectionTitle(
              title: 'Viajes',
              subtitle: 'Aquí verás todas las entregas activas asignadas a ti.',
              trailing: AuroraButton(
                label: 'Actualizar',
                icon: Icons.refresh_rounded,
                onPressed: _reloadDeliveries,
              ),
            ),
            const SizedBox(height: 16),
            if (_isLoading && _deliveries.isEmpty)
              const Padding(
                padding: EdgeInsets.symmetric(vertical: 56),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (_deliveries.isEmpty)
              _ViajesEmptyState(
                message: _errorMessage,
                isServerError: _errorCode == 500,
              )
            else ...[
              _CompactMetricsGrid(
                isLight: isLight,
                total: total,
                enRuta: enRuta,
                pendientes: pendientes,
                hasError: _errorMessage != null,
              ),
              const SizedBox(height: 16),
              Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Text(
                    'Entregas',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      color: isLight ? AuroraPalette.darkBase : Colors.white,
                    ),
                  ),
                  _ViajesViewToggle(
                    isGridView: _isGridView,
                    onToggle: _setGridView,
                  ),
                ],
              ),
              const SizedBox(height: 12),
              if (_errorMessage != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: _ErrorBanner(
                    message: _errorMessage!,
                    isServerError: _errorCode == 500,
                    onRetry: _reloadDeliveries,
                  ),
                ),
              AnimatedBuilder(
                animation: _morphController,
                builder: (context, child) {
                  final progress = _morphController.value;
                  double opacity = 1.0;
                  Widget currentView;

                  if (progress >= 1.0) {
                    currentView = _isGridView ? _buildGridView() : _buildListView();
                  } else if (progress < 0.5) {
                    opacity = _fadeOutAnimation.value;
                    currentView = _previousView ? _buildGridView() : _buildListView();
                  } else {
                    opacity = _fadeInAnimation.value;
                    currentView = _isGridView ? _buildGridView() : _buildListView();
                  }

                  return SlideTransition(
                    position: _slideAnimation,
                    child: Transform(
                      alignment: Alignment.center,
                      transform: Matrix4.identity()
                        ..setEntry(3, 2, 0.001)
                        ..rotateY(_rotationAnimation.value),
                      child: ScaleTransition(
                        scale: _scaleAnimation,
                        child: Opacity(opacity: opacity, child: currentView),
                      ),
                    ),
                  );
                },
              ),
            ],
          ],
        ),
      ),
    );
  }

  Widget _buildListView() {
    final hayEntregaEnRuta = _deliveries.any((e) => e.estado.toLowerCase() == 'en_camino');
    return Column(
      children: _deliveries
          .map(
            (delivery) => Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: _ViajesDeliveryCard(
                key: _keyForDelivery(delivery.idLogistica.toString()),
                delivery: delivery,
                isHighlighted: _highlightedDeliveryId == delivery.idLogistica.toString(),
                statusLabel: _statusLabel(delivery),
                statusColor: _statusColor(delivery),
                onStartRoute: () => _startRoute(delivery),
                hayEntregaEnRuta: hayEntregaEnRuta,
              ),
            ),
          )
          .toList(),
    );
  }

  Widget _buildGridView() {
    final hayEntregaEnRuta = _deliveries.any((e) => e.estado.toLowerCase() == 'en_camino');
    return GridView.builder(
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
        crossAxisCount: 2,
        childAspectRatio: 0.9,
        crossAxisSpacing: 12,
        mainAxisSpacing: 12,
      ),
      itemCount: _deliveries.length,
      itemBuilder: (context, index) {
        final delivery = _deliveries[index];
        return _ViajesDeliveryGridCard(
          key: _keyForDelivery(delivery.idLogistica.toString()),
          delivery: delivery,
          isHighlighted: _highlightedDeliveryId == delivery.idLogistica.toString(),
          statusLabel: _statusLabel(delivery),
          statusColor: _statusColor(delivery),
          onStartRoute: () => _startRoute(delivery),
          hayEntregaEnRuta: hayEntregaEnRuta,
        );
      },
    );
  }
}

class _ViajesViewToggle extends StatelessWidget {
  const _ViajesViewToggle({
    required this.isGridView,
    required this.onToggle,
  });

  final bool isGridView;
  final ValueChanged<bool> onToggle;

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;

    return GlassCard(
      inset: true,
      padding: const EdgeInsets.all(4),
      radius: 14,
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          _ToggleButton(
            icon: Icons.view_list_rounded,
            selected: !isGridView,
            onTap: () => onToggle(false),
            isLight: isLight,
          ),
          const SizedBox(width: 4),
          _ToggleButton(
            icon: Icons.grid_view_rounded,
            selected: isGridView,
            onTap: () => onToggle(true),
            isLight: isLight,
          ),
        ],
      ),
    );
  }
}

class _ToggleButton extends StatelessWidget {
  const _ToggleButton({
    required this.icon,
    required this.selected,
    required this.onTap,
    required this.isLight,
  });

  final IconData icon;
  final bool selected;
  final VoidCallback onTap;
  final bool isLight;

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: onTap,
      child: Container(
        padding: const EdgeInsets.all(8),
        decoration: selected
            ? BoxDecoration(
                borderRadius: BorderRadius.circular(10),
                gradient: const LinearGradient(
                  colors: [AuroraPalette.accentStart, AuroraPalette.accentEnd],
                ),
                boxShadow: [
                  BoxShadow(
                    color: AuroraPalette.accentStart.withValues(alpha: 0.28),
                    offset: const Offset(-4, -4),
                    blurRadius: 10,
                  ),
                  BoxShadow(
                    color: AuroraPalette.accentEnd.withValues(alpha: 0.32),
                    offset: const Offset(4, 4),
                    blurRadius: 10,
                  ),
                ],
              )
            : null,
        child: Icon(
          icon,
          size: 20,
          color: selected
              ? Colors.white
              : (isLight
                  ? AuroraPalette.darkBase.withValues(alpha: 0.5)
                  : Colors.white.withValues(alpha: 0.45)),
        ),
      ),
    );
  }
}

class _CompactMetricsGrid extends StatelessWidget {
  const _CompactMetricsGrid({
    required this.isLight,
    required this.total,
    required this.enRuta,
    required this.pendientes,
    required this.hasError,
  });

  final bool isLight;
  final int total;
  final int enRuta;
  final int pendientes;
  final bool hasError;

  @override
  Widget build(BuildContext context) {
    return GridView.count(
      crossAxisCount: 2,
      crossAxisSpacing: 10,
      mainAxisSpacing: 10,
      childAspectRatio: 2.85,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      children: [
        _CompactMetricCard(
          icon: Icons.local_shipping_rounded,
          label: 'Entregas activas',
          value: '$total',
          accent: AuroraPalette.accentEnd,
          isLight: isLight,
        ),
        _CompactMetricCard(
          icon: Icons.route_rounded,
          label: 'En ruta',
          value: '$enRuta',
          accent: AuroraPalette.accentStart,
          isLight: isLight,
        ),
        _CompactMetricCard(
          icon: Icons.pending_actions_rounded,
          label: 'Pendientes',
          value: '$pendientes',
          accent: AuroraPalette.lavender,
          isLight: isLight,
        ),
        _CompactMetricCard(
          icon: Icons.sync_rounded,
          label: 'Estado',
          value: hasError ? 'Error' : 'OK',
          accent: hasError ? Colors.redAccent : AuroraPalette.accentEnd,
          isLight: isLight,
        ),
      ],
    );
  }
}

class _CompactMetricCard extends StatelessWidget {
  const _CompactMetricCard({
    required this.icon,
    required this.label,
    required this.value,
    required this.accent,
    required this.isLight,
  });

  final IconData icon;
  final String label;
  final String value;
  final Color accent;
  final bool isLight;

  @override
  Widget build(BuildContext context) {
    return GlassCard(
      inset: true,
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
      radius: 18,
      child: Row(
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              shape: BoxShape.circle,
              gradient: LinearGradient(
                colors: [accent.withValues(alpha: 0.95), accent.withValues(alpha: 0.55)],
              ),
            ),
            child: Icon(icon, size: 17, color: Colors.white),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w700,
                    color: isLight
                        ? AuroraPalette.darkBase.withValues(alpha: 0.45)
                        : Colors.white.withValues(alpha: 0.34),
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  value,
                  style: TextStyle(
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    color: isLight ? AuroraPalette.darkBase : Colors.white,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _ErrorBanner extends StatelessWidget {
  const _ErrorBanner({
    required this.message,
    required this.isServerError,
    required this.onRetry,
  });

  final String message;
  final bool isServerError;
  final Future<void> Function() onRetry;

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;

    return GlassCard(
      inset: true,
      padding: const EdgeInsets.all(14),
      radius: 20,
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            isServerError ? Icons.cloud_off_rounded : Icons.error_outline_rounded,
            color: Colors.redAccent,
            size: 20,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  isServerError ? 'Error del servidor' : 'No se pudo actualizar',
                  style: TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    color: isLight ? AuroraPalette.darkBase : Colors.white,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  _errorText(message, isServerError),
                  style: TextStyle(
                    fontSize: 12,
                    height: 1.35,
                    color: isLight
                        ? AuroraPalette.darkBase.withValues(alpha: 0.55)
                        : Colors.white.withValues(alpha: 0.38),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          AuroraButton(
            label: 'Reintentar',
            icon: Icons.refresh_rounded,
            onPressed: () => onRetry(),
          ),
        ],
      ),
    );
  }

  String _errorText(String message, bool isServerError) {
    if (isServerError) {
      return 'Error en el servidor. El backend respondió 500 y no se pudo cargar la información.';
    }
    return message;
  }
}

class _ViajesEmptyState extends StatelessWidget {
  const _ViajesEmptyState({
    this.message,
    this.isServerError = false,
  });

  final String? message;
  final bool isServerError;

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;
    final hasError = message != null && message!.trim().isNotEmpty;

    return SizedBox(
      height: MediaQuery.of(context).size.height * 0.62,
      child: Center(
        child: GlassCard(
          inset: true,
          padding: const EdgeInsets.all(24),
          radius: 26,
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              if (hasError)
                const AuroraInsetIcon(
                  icon: Icons.cloud_off_rounded,
                  size: 62,
                  color: Colors.redAccent,
                )
              else
                Lottie.asset(
                  'assets/animations/sin_entregas.json',
                  width: 160,
                  height: 160,
                  fit: BoxFit.contain,
                ),
              const SizedBox(height: 14),
              Text(
                hasError
                    ? (isServerError
                        ? 'Error en el servidor'
                        : 'No se pudo actualizar')
                    : 'No tienes entregas activas',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                  color: isLight ? AuroraPalette.darkBase : Colors.white,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                hasError
                    ? (isServerError
                        ? 'El servidor devolvió un error 500. Reintenta cuando esté disponible.'
                        : message!)
                    : 'Cuando se te asigne una nueva entrega aparecerá aquí automáticamente sin cerrar la app.',
                textAlign: TextAlign.center,
                style: TextStyle(
                  fontSize: 12,
                  height: 1.45,
                  color: isLight
                      ? AuroraPalette.darkBase.withValues(alpha: 0.55)
                      : Colors.white.withValues(alpha: 0.36),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _ViajesDeliveryCard extends StatefulWidget {
  const _ViajesDeliveryCard({
    required this.delivery,
    required this.isHighlighted,
    required this.statusLabel,
    required this.statusColor,
    required this.onStartRoute,
    required this.hayEntregaEnRuta,
    super.key,
  });

  final LogisticaModel delivery;
  final bool isHighlighted;
  final String statusLabel;
  final Color statusColor;
  final VoidCallback onStartRoute;
  final bool hayEntregaEnRuta;

  @override
  State<_ViajesDeliveryCard> createState() => _ViajesDeliveryCardState();
}

class _ViajesDeliveryCardState extends State<_ViajesDeliveryCard> {
  bool _expanded = false;

  @override
  void initState() {
    super.initState();
    _expanded = widget.delivery.estado.toLowerCase() == 'en_camino';
  }

  @override
  void didUpdateWidget(covariant _ViajesDeliveryCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.isHighlighted && !oldWidget.isHighlighted) {
      _expanded = true;
    }
    if (widget.delivery.estado.toLowerCase() == 'en_camino' &&
        oldWidget.delivery.estado.toLowerCase() != 'en_camino') {
      _expanded = true;
    }
  }

  void _toggleExpanded() {
    setState(() => _expanded = !_expanded);
  }

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;

    return GlassCard(
      margin: const EdgeInsets.only(bottom: 2),
      padding: const EdgeInsets.all(18),
      radius: 28,
      child: GestureDetector(
        onTap: _toggleExpanded,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                AuroraInsetIcon(
                  icon: Icons.local_shipping_rounded,
                  color: widget.statusColor,
                  size: 48,
                ),
                const SizedBox(width: 14),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              widget.delivery.codigoViaje ?? 'Sin código viaje',
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                                color: isLight ? AuroraPalette.darkBase : Colors.white,
                              ),
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
                            decoration: BoxDecoration(
                              borderRadius: BorderRadius.circular(999),
                              gradient: LinearGradient(
                                colors: [
                                  widget.statusColor.withValues(alpha: 0.95),
                                  widget.statusColor.withValues(alpha: 0.6),
                                ],
                              ),
                            ),
                            child: Text(
                              widget.statusLabel,
                              style: const TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.w700,
                                color: Colors.white,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      Text(
                        widget.delivery.pedidoCodigo != null && widget.delivery.pedidoCodigo!.isNotEmpty
                            ? 'Pedido ${widget.delivery.pedidoCodigo}'
                            : 'Pedido #${widget.delivery.idPedido}',
                        style: TextStyle(
                          fontSize: 13,
                          fontWeight: FontWeight.w600,
                          color: isLight ? AuroraPalette.darkBase : Colors.white,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        'Logística #${widget.delivery.idLogistica}',
                        style: TextStyle(
                          fontSize: 11,
                          color: isLight
                              ? AuroraPalette.darkBase.withValues(alpha: 0.45)
                              : Colors.white.withValues(alpha: 0.3),
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            AnimatedSize(
              duration: const Duration(milliseconds: 300),
              curve: Curves.easeInOutCubic,
              child: _expanded
                  ? Padding(
                      padding: const EdgeInsets.only(top: 12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _InfoRow(
                            icon: Icons.location_on_outlined,
                            label: widget.delivery.pedidoDireccion ?? 'Sin dirección registrada',
                          ),
                          const SizedBox(height: 8),
                          _InfoRow(
                            icon: Icons.person_outline_rounded,
                            label: 'Cliente: ${widget.delivery.clienteNombre != null ? "${widget.delivery.clienteNombre} ${widget.delivery.clienteApellido ?? ''}" : 'Sin cliente registrado'}',
                          ),
                          const SizedBox(height: 12),
                          if (widget.delivery.estado.toLowerCase() == 'en_camino')
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                              decoration: BoxDecoration(
                                color: AuroraPalette.accentEnd.withValues(alpha: isLight ? 0.15 : 0.22),
                                borderRadius: BorderRadius.circular(18),
                                border: Border.all(
                                  color: AuroraPalette.accentEnd.withValues(alpha: 0.35),
                                  width: 1,
                                ),
                              ),
                              child: Row(
                                children: [
                                  Container(
                                    padding: const EdgeInsets.all(6),
                                    decoration: BoxDecoration(
                                      color: AuroraPalette.accentEnd.withValues(alpha: 0.25),
                                      shape: BoxShape.circle,
                                    ),
                                    child: const Icon(
                                      Icons.navigation_rounded,
                                      size: 14,
                                      color: Colors.white,
                                    ),
                                  ),
                                  const SizedBox(width: 12),
                                  Expanded(
                                    child: Text(
                                      'En ruta',
                                      style: TextStyle(
                                        fontSize: 13,
                                        color: isLight ? AuroraPalette.darkBase : Colors.white,
                                        fontWeight: FontWeight.w700,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            )
                          else if (widget.hayEntregaEnRuta)
                            Container(
                              width: double.infinity,
                              padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
                              decoration: BoxDecoration(
                                color: isLight
                                    ? Colors.black.withValues(alpha: 0.05)
                                    : Colors.white.withValues(alpha: 0.04),
                                borderRadius: BorderRadius.circular(18),
                                border: Border.all(
                                  color: isLight
                                      ? Colors.black.withValues(alpha: 0.1)
                                      : Colors.white.withValues(alpha: 0.08),
                                  width: 1,
                                ),
                              ),
                              child: Row(
                                children: [
                                  Icon(
                                    Icons.lock_outline_rounded,
                                    size: 16,
                                    color: isLight
                                        ? AuroraPalette.darkBase.withValues(alpha: 0.45)
                                        : Colors.white.withValues(alpha: 0.35),
                                  ),
                                  const SizedBox(width: 10),
                                  Expanded(
                                    child: Text(
                                      'Completa la entrega en curso primero',
                                      style: TextStyle(
                                        fontSize: 12,
                                        color: isLight
                                            ? AuroraPalette.darkBase.withValues(alpha: 0.55)
                                            : Colors.white.withValues(alpha: 0.45),
                                        fontWeight: FontWeight.w600,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                            )
                          else
                            AuroraButton(
                              primary: true,
                              label: 'Iniciar ruta',
                              icon: Icons.play_arrow_rounded,
                              onPressed: widget.onStartRoute,
                            ),
                        ],
                      ),
                    )
                  : const SizedBox.shrink(),
            ),
            const SizedBox(height: 10),
            Row(
              children: [
                Text(
                  'Toca para ver más detalles',
                  style: TextStyle(
                    fontSize: 11,
                    color: isLight
                        ? AuroraPalette.darkBase.withValues(alpha: 0.45)
                        : Colors.white.withValues(alpha: 0.32),
                  ),
                ),
                const Spacer(),
                Icon(
                  _expanded ? Icons.keyboard_arrow_up_rounded : Icons.keyboard_arrow_down_rounded,
                  color: widget.statusColor,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _ViajesDeliveryGridCard extends StatefulWidget {
  const _ViajesDeliveryGridCard({
    required this.delivery,
    required this.isHighlighted,
    required this.statusLabel,
    required this.statusColor,
    required this.onStartRoute,
    required this.hayEntregaEnRuta,
    super.key,
  });

  final LogisticaModel delivery;
  final bool isHighlighted;
  final String statusLabel;
  final Color statusColor;
  final VoidCallback onStartRoute;
  final bool hayEntregaEnRuta;

  @override
  State<_ViajesDeliveryGridCard> createState() => _ViajesDeliveryGridCardState();
}

class _ViajesDeliveryGridCardState extends State<_ViajesDeliveryGridCard> {
  Widget _buildGridAction(bool isLight) {
    if (widget.delivery.estado.toLowerCase() == 'en_camino') {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
        decoration: BoxDecoration(
          color: AuroraPalette.accentEnd.withValues(alpha: isLight ? 0.15 : 0.22),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: AuroraPalette.accentEnd.withValues(alpha: 0.35),
            width: 1,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(
              Icons.navigation_rounded,
              size: 13,
              color: AuroraPalette.accentEnd,
            ),
            const SizedBox(width: 6),
            Text(
              'En ruta',
              style: TextStyle(
                fontSize: 11,
                color: isLight ? AuroraPalette.darkBase : Colors.white,
                fontWeight: FontWeight.w700,
              ),
            ),
          ],
        ),
      );
    } else if (widget.hayEntregaEnRuta) {
      return Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
        decoration: BoxDecoration(
          color: isLight
              ? Colors.black.withValues(alpha: 0.05)
              : Colors.white.withValues(alpha: 0.04),
          borderRadius: BorderRadius.circular(14),
          border: Border.all(
            color: isLight
                ? Colors.black.withValues(alpha: 0.1)
                : Colors.white.withValues(alpha: 0.08),
            width: 1,
          ),
        ),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(
              Icons.lock_outline_rounded,
              size: 13,
              color: isLight
                  ? AuroraPalette.darkBase.withValues(alpha: 0.45)
                  : Colors.white.withValues(alpha: 0.35),
            ),
            const SizedBox(width: 6),
            Text(
              'Bloqueado',
              style: TextStyle(
                fontSize: 11,
                color: isLight
                    ? AuroraPalette.darkBase.withValues(alpha: 0.45)
                    : Colors.white.withValues(alpha: 0.35),
                fontWeight: FontWeight.w600,
              ),
            ),
          ],
        ),
      );
    } else {
      return AuroraButton(
        primary: true,
        label: 'Iniciar',
        icon: Icons.play_arrow_rounded,
        onPressed: widget.onStartRoute,
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;

    return GlassCard(
      padding: const EdgeInsets.all(14),
      radius: 18,
      child: _buildFrontCard(isLight),
    );
  }

  Widget _buildFrontCard(bool isLight) {
    final tripCode = widget.delivery.codigoViaje ?? 'Sin código viaje';
    final clientName = widget.delivery.clienteNombre != null
        ? '${widget.delivery.clienteNombre} ${widget.delivery.clienteApellido ?? ""}'
        : 'Sin cliente';
    final orderCode = widget.delivery.pedidoCodigo != null && widget.delivery.pedidoCodigo!.isNotEmpty
        ? 'Pedido ${widget.delivery.pedidoCodigo}'
        : 'Pedido #${widget.delivery.idPedido}';

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          tripCode,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontSize: 13,
            fontWeight: FontWeight.w800,
            color: isLight ? AuroraPalette.darkBase : Colors.white,
          ),
        ),
        const SizedBox(height: 4),
        Text(
          clientName,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontSize: 11,
            fontWeight: FontWeight.w600,
            color: isLight 
                ? AuroraPalette.darkBase.withValues(alpha: 0.8) 
                : Colors.white.withValues(alpha: 0.8),
          ),
        ),
        const SizedBox(height: 2),
        Text(
          orderCode,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
          style: TextStyle(
            fontSize: 10,
            color: isLight
                ? AuroraPalette.darkBase.withValues(alpha: 0.56)
                : Colors.white.withValues(alpha: 0.36),
          ),
        ),
        const Spacer(),
        _buildGridAction(isLight),
      ],
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.icon,
    required this.label,
  });

  final IconData icon;
  final String label;

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;
    return Row(
      children: [
        Icon(icon, size: 15, color: AuroraPalette.lavender),
        const SizedBox(width: 8),
        Expanded(
          child: Text(
            label,
            style: TextStyle(
              fontSize: 12,
              color: isLight
                  ? AuroraPalette.darkBase.withValues(alpha: 0.56)
                  : Colors.white.withValues(alpha: 0.38),
            ),
          ),
        ),
      ],
    );
  }
}
