import 'package:flutter/material.dart';

import '../../../models/logistica_model.dart';
import '../../utils/neumorphic_helper.dart';
import '../aurora/aurora_components.dart';

class TimelineItem extends StatefulWidget {
  const TimelineItem({
    required this.entrega,
    required this.isLast,
    super.key,
  });

  final LogisticaModel entrega;
  final bool isLast;

  @override
  State<TimelineItem> createState() => _TimelineItemState();
}

class _TimelineItemState extends State<TimelineItem> with SingleTickerProviderStateMixin {
  bool _isExpanded = false;

  late final AnimationController _detailsController;
  late final Animation<Offset> _detailsSlideAnimation;
  late final Animation<double> _detailsFadeAnimation;

  @override
  void initState() {
    super.initState();

    _detailsController = AnimationController(
      duration: const Duration(milliseconds: 400),
      vsync: this,
    );
    _detailsSlideAnimation = Tween<Offset>(
      begin: const Offset(-0.3, 0),
      end: Offset.zero,
    ).animate(
      CurvedAnimation(
        parent: _detailsController,
        curve: Curves.easeOutCubic,
      ),
    );
    _detailsFadeAnimation = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(parent: _detailsController, curve: Curves.easeOut),
    );
  }

  @override
  void dispose() {
    _detailsController.dispose();
    super.dispose();
  }

  void _toggleExpansion() {
    setState(() {
      _isExpanded = !_isExpanded;

      if (_isExpanded) {
        _detailsController.forward();
      } else {
        _detailsController.reverse();
      }
    });
  }

  String _statusLabel() {
    final status = widget.entrega.estado.toLowerCase();
    if (status.contains('ruta')) return 'EN RUTA';
    if (status.contains('asign')) return 'ASIGNADA';
    if (status.contains('pend')) return 'PENDIENTE';
    return widget.entrega.estado.toUpperCase();
  }

  Color _statusColor() {
    final status = widget.entrega.estado.toLowerCase();
    if (status.contains('ruta')) return AuroraPalette.accentEnd;
    if (status.contains('asign')) return AuroraPalette.accentStart;
    if (status.contains('pend')) return AuroraPalette.lavender;
    return AuroraPalette.lavender;
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final isEnRuta = widget.entrega.estado.toLowerCase().contains('ruta');
    final isCancelada = widget.entrega.estado.toLowerCase().contains('cancel');
    final statusColor = _statusColor();

    return Container(
      margin: const EdgeInsets.only(bottom: 16),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Column(
            children: [
              Container(
                width: 48,
                height: 48,
                decoration: NeumorphicHelper.elevatedDecoration(
                  color: isDark ? NeumorphicHelper.baseDark : NeumorphicHelper.baseLight,
                  radius: 24,
                  intensity: 0.8,
                  isDark: isDark,
                ),
                child: Container(
                  margin: const EdgeInsets.all(4),
                  decoration: BoxDecoration(
                    shape: BoxShape.circle,
                    gradient: LinearGradient(
                      colors: isCancelada
                          ? [const Color(0xFFEF5350), const Color(0xFFC62828)]
                          : isEnRuta
                              ? [const Color(0xFF42A5F5), const Color(0xFF1976D2)]
                              : [const Color(0xFF66BB6A), const Color(0xFF2E7D32)],
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                    boxShadow: [
                      BoxShadow(
                        color: (isEnRuta ? const Color(0xFF1976D2) : const Color(0xFF2E7D32))
                            .withValues(alpha: 0.3),
                        blurRadius: 8,
                        offset: const Offset(0, 2),
                      ),
                    ],
                  ),
                  child: Icon(
                    isCancelada
                        ? Icons.cancel
                        : (isEnRuta ? Icons.local_shipping : Icons.check_circle),
                    color: Colors.white,
                    size: 24,
                  ),
                ),
              ),
              if (!widget.isLast)
                Container(
                  width: 3,
                  height: _isExpanded ? (widget.entrega.nombreReceptor != null && widget.entrega.nombreReceptor!.trim().isNotEmpty ? 135 : 100) : 78,
                  margin: const EdgeInsets.symmetric(vertical: 4),
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: isDark
                          ? [Colors.grey[700]!, Colors.grey[800]!]
                          : [Colors.grey[400]!, Colors.grey[500]!],
                      begin: Alignment.topCenter,
                      end: Alignment.bottomCenter,
                    ),
                  ),
                ),
            ],
          ),
          const SizedBox(width: 16),
          Expanded(
            child: GestureDetector(
              onTap: _toggleExpansion,
              child: NeumorphicHelper.elevatedContainer(
                padding: const EdgeInsets.all(16),
                radius: 16,
                intensity: 0.7,
                isDark: isDark,
                child: AnimatedSize(
                  duration: const Duration(milliseconds: 400),
                  curve: Curves.easeInOutCubic,
                  alignment: Alignment.topCenter,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  widget.entrega.pedidoCodigo != null && widget.entrega.pedidoCodigo!.trim().isNotEmpty
                                      ? 'Pedido ${widget.entrega.pedidoCodigo}'
                                      : 'Pedido #${widget.entrega.idPedido}',
                                  style: TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w800,
                                    color: isDark ? Colors.white : Colors.black87,
                                    height: 1.2,
                                  ),
                                  maxLines: 2,
                                  overflow: TextOverflow.ellipsis,
                                ),
                                const SizedBox(height: 4),
                                Row(
                                  children: [
                                    Icon(
                                      Icons.person,
                                      size: 14,
                                      color: isDark ? Colors.grey[400] : Colors.grey[600],
                                    ),
                                    const SizedBox(width: 4),
                                    Expanded(
                                      child: Text(
                                        widget.entrega.clienteNombre != null
                                            ? '${widget.entrega.clienteNombre} ${widget.entrega.clienteApellido ?? ""}'
                                            : 'Sin cliente registrado',
                                        style: TextStyle(
                                          fontSize: 13,
                                          color: isDark ? Colors.grey[400] : Colors.grey[600],
                                        ),
                                        maxLines: 1,
                                        overflow: TextOverflow.ellipsis,
                                      ),
                                    ),
                                  ],
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          Container(
                            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
                            decoration: BoxDecoration(
                              color: statusColor.withValues(alpha: 0.18),
                              borderRadius: BorderRadius.circular(8),
                              boxShadow: [
                                BoxShadow(
                                  color: isDark ? Colors.black.withValues(alpha: 0.3) : Colors.black.withValues(alpha: 0.1),
                                  blurRadius: 4,
                                  offset: const Offset(2, 2),
                                ),
                                BoxShadow(
                                  color: isDark ? Colors.white.withValues(alpha: 0.05) : Colors.white.withValues(alpha: 0.8),
                                  blurRadius: 4,
                                  offset: const Offset(-2, -2),
                                ),
                              ],
                            ),
                            child: Text(
                              _statusLabel(),
                              style: TextStyle(
                                fontSize: 10,
                                fontWeight: FontWeight.bold,
                                color: statusColor,
                              ),
                            ),
                          ),
                        ],
                      ),
                      if (_isExpanded) ...[
                        const SizedBox(height: 12),
                        SlideTransition(
                          position: _detailsSlideAnimation,
                          child: FadeTransition(
                            opacity: _detailsFadeAnimation,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                _InfoRow(
                                  icon: Icons.local_shipping_rounded,
                                  label: 'Vehículo',
                                  value: widget.entrega.vehiculoPlaca ?? 'Sin placa',
                                  isDark: isDark,
                                ),
                                if (widget.entrega.nombreReceptor != null && widget.entrega.nombreReceptor!.trim().isNotEmpty) ...[
                                  const SizedBox(height: 8),
                                  _InfoRow(
                                    icon: Icons.person_pin_rounded,
                                    label: 'Receptor',
                                    value: widget.entrega.nombreReceptor!,
                                    isDark: isDark,
                                  ),
                                ],
                              ],
                            ),
                          ),
                        ),
                      ],
                      if (!_isExpanded)
                        Padding(
                          padding: const EdgeInsets.only(top: 8),
                          child: Center(
                            child: Icon(
                              Icons.keyboard_arrow_down,
                              size: 20,
                              color: isDark ? Colors.grey[600] : Colors.grey[400],
                            ),
                          ),
                        ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _InfoRow extends StatelessWidget {
  const _InfoRow({
    required this.icon,
    required this.label,
    required this.value,
    required this.isDark,
  });

  final IconData icon;
  final String label;
  final String value;
  final bool isDark;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: NeumorphicHelper.flatDecoration(
        color: isDark ? NeumorphicHelper.baseDark : NeumorphicHelper.baseLight,
        radius: 10,
        isDark: isDark,
      ),
      child: Row(
        children: [
          Icon(
            icon,
            size: 16,
            color: isDark ? Colors.grey[400] : Colors.grey[600],
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              '$label: $value',
              style: TextStyle(
                fontSize: 12,
                color: isDark ? Colors.white : Colors.black87,
                fontWeight: FontWeight.w500,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
