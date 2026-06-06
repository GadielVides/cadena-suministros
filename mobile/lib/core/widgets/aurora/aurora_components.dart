import 'dart:math' as math;

import 'package:flutter/material.dart';

class AuroraPalette {
  AuroraPalette._();

  static const Color darkBase = Color(0xFF0F0C29);
  static const Color darkSurface = Color(0xFF141136);
  static const Color lightBase = Color(0xFFEFEFFF);
  static const Color lightSurface = Color(0xFFE6E6FA);
  static const Color accentStart = Color(0xFF6A11CB);
  static const Color accentEnd = Color(0xFF2575FC);
  static const Color lavender = Color(0xFFA29BFE);
  static const Color aurora1 = Color(0xFF4A00E0);
  static const Color aurora2 = Color(0xFF8E2DE2);
  static const Color aurora3 = Color(0xFF12C2E9);
  static const Color shadowLightDark = Color(0x08FFFFFF);
  static const Color shadowDarkDark = Color(0xA6000000);
  static const Color shadowLightLight = Color(0xFFFFFFFF);
  static const Color shadowDarkLight = Color(0x8DA3B1C6);
}

class AuroraBackground extends StatefulWidget {
  const AuroraBackground({
    super.key,
    required this.child,
    this.light = false,
  });

  final Widget child;
  final bool light;

  @override
  State<AuroraBackground> createState() => _AuroraBackgroundState();
}

class _AuroraBackgroundState extends State<AuroraBackground>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 16),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final baseColor = widget.light ? AuroraPalette.lightBase : AuroraPalette.darkBase;

    return AnimatedBuilder(
      animation: _controller,
      builder: (context, _) {
        final t = _controller.value * math.pi * 2;
        return Container(
          decoration: BoxDecoration(
            color: baseColor,
            gradient: LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: widget.light
                  ? const [AuroraPalette.lightBase, AuroraPalette.lightSurface, AuroraPalette.lightBase]
                  : const [AuroraPalette.darkBase, AuroraPalette.darkSurface, AuroraPalette.darkBase],
            ),
          ),
          child: Stack(
            children: [
              _AuroraBlob(
                color: AuroraPalette.aurora1,
                size: 380,
                top: -60 + math.sin(t) * 18,
                left: -110 + math.cos(t) * 22,
                opacity: widget.light ? 0.12 : 0.28,
              ),
              _AuroraBlob(
                color: AuroraPalette.aurora2,
                size: 460,
                bottom: -140 + math.sin(t * 0.8) * 16,
                right: -80 + math.cos(t * 0.9) * 18,
                opacity: widget.light ? 0.1 : 0.25,
              ),
              _AuroraBlob(
                color: AuroraPalette.aurora3,
                size: 320,
                top: MediaQuery.of(context).size.height * 0.34,
                left: -150 + math.sin(t * 1.2) * 24,
                opacity: widget.light ? 0.08 : 0.22,
              ),
              Positioned.fill(child: widget.child),
            ],
          ),
        );
      },
    );
  }
}

class _AuroraBlob extends StatelessWidget {
  const _AuroraBlob({
    required this.color,
    required this.size,
    required this.opacity,
    this.top,
    this.right,
    this.bottom,
    this.left,
  });

  final Color color;
  final double size;
  final double opacity;
  final double? top;
  final double? right;
  final double? bottom;
  final double? left;

  @override
  Widget build(BuildContext context) {
    return Positioned(
      top: top,
      right: right,
      bottom: bottom,
      left: left,
      child: IgnorePointer(
        child: Container(
          width: size,
          height: size,
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            gradient: RadialGradient(
              colors: [color.withValues(alpha: opacity), color.withValues(alpha: 0.0)],
              stops: const [0.0, 1.0],
            ),
          ),
        ),
      ),
    );
  }
}

class GlassCard extends StatelessWidget {
  const GlassCard({
    super.key,
    required this.child,
    this.inset = false,
    this.padding = const EdgeInsets.all(20),
    this.margin,
    this.radius = 28,
  });

  final Widget child;
  final bool inset;
  final EdgeInsets padding;
  final EdgeInsets? margin;
  final double radius;

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;
    final background = isLight
        ? (inset ? AuroraPalette.lightSurface.withValues(alpha: 0.82) : AuroraPalette.lightBase.withValues(alpha: 0.55))
        : (inset ? AuroraPalette.darkBase.withValues(alpha: 0.66) : AuroraPalette.darkSurface.withValues(alpha: 0.45));

    return Material(
      color: Colors.transparent,
      child: Container(
        margin: margin,
        padding: padding,
        decoration: BoxDecoration(
          color: background,
          borderRadius: BorderRadius.circular(radius),
          border: Border.all(
            color: isLight
                ? AuroraPalette.accentStart.withValues(alpha: 0.08)
                : Colors.white.withValues(alpha: 0.05),
          ),
          boxShadow: inset
              ? [
                  BoxShadow(
                    color: isLight
                        ? const Color.fromRGBO(163, 177, 198, 0.42)
                        : const Color.fromRGBO(0, 0, 0, 0.7),
                    offset: const Offset(3, 3),
                    blurRadius: 10,
                  ),
                  BoxShadow(
                    color: isLight
                        ? const Color.fromRGBO(255, 255, 255, 0.8)
                        : const Color.fromRGBO(255, 255, 255, 0.04),
                    offset: const Offset(-3, -3),
                    blurRadius: 10,
                  ),
                ]
              : [
                  BoxShadow(
                    color: isLight ? AuroraPalette.shadowLightLight : AuroraPalette.shadowLightDark,
                    offset: const Offset(-6, -6),
                    blurRadius: 18,
                  ),
                  BoxShadow(
                    color: isLight ? AuroraPalette.shadowDarkLight : AuroraPalette.shadowDarkDark,
                    offset: const Offset(6, 6),
                    blurRadius: 20,
                  ),
                ],
        ),
        child: child,
      ),
    );
  }
}

class AuroraButton extends StatelessWidget {
  const AuroraButton({
    super.key,
    required this.label,
    this.onPressed,
    this.primary = false,
    this.loading = false,
    this.icon,
  });

  final String label;
  final VoidCallback? onPressed;
  final bool primary;
  final bool loading;
  final IconData? icon;

  @override
  Widget build(BuildContext context) {
    final disabled = loading || onPressed == null;
    final isLight = Theme.of(context).brightness == Brightness.light;

    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: disabled ? null : onPressed,
        child: AnimatedContainer(
          duration: const Duration(milliseconds: 180),
          padding: const EdgeInsets.symmetric(horizontal: 18, vertical: 14),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            gradient: primary
                ? const LinearGradient(
                    colors: [AuroraPalette.accentStart, AuroraPalette.accentEnd],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  )
                : null,
            color: primary
                ? null
                : (isLight ? AuroraPalette.lightSurface : AuroraPalette.darkSurface),
            boxShadow: [
              BoxShadow(
                color: primary
                    ? AuroraPalette.accentStart.withValues(alpha: 0.28)
                    : (isLight ? AuroraPalette.shadowLightLight : AuroraPalette.shadowLightDark),
                offset: const Offset(-4, -4),
                blurRadius: 10,
              ),
              BoxShadow(
                color: primary
                    ? AuroraPalette.accentEnd.withValues(alpha: 0.35)
                    : (isLight
                        ? const Color.fromRGBO(163, 177, 198, 0.5)
                        : const Color.fromRGBO(0, 0, 0, 0.55)),
                offset: const Offset(4, 4),
                blurRadius: 10,
              ),
            ],
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            mainAxisSize: MainAxisSize.min,
            children: [
              if (loading)
                const SizedBox(
                  height: 18,
                  width: 18,
                  child: CircularProgressIndicator(strokeWidth: 2.2, color: Colors.white),
                )
              else if (icon != null) ...[
                Icon(icon, size: 18, color: primary ? Colors.white : (isLight ? AuroraPalette.darkBase : Colors.white)),
                const SizedBox(width: 8),
              ],
              Text(
                label,
                style: TextStyle(
                  color: primary ? Colors.white : (isLight ? AuroraPalette.darkBase : Colors.white),
                  fontWeight: FontWeight.w600,
                  fontSize: 14,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class AuroraInsetIcon extends StatelessWidget {
  const AuroraInsetIcon({
    super.key,
    required this.icon,
    this.size = 48,
    this.color,
  });

  final IconData icon;
  final double size;
  final Color? color;

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: isLight ? AuroraPalette.lightSurface : AuroraPalette.darkSurface,
        boxShadow: [
          BoxShadow(
            color: isLight
                ? const Color.fromRGBO(163, 177, 198, 0.48)
                : const Color.fromRGBO(0, 0, 0, 0.55),
            offset: const Offset(3, 3),
            blurRadius: 8,
          ),
          BoxShadow(
            color: isLight ? AuroraPalette.shadowLightLight : AuroraPalette.shadowLightDark,
            offset: const Offset(-3, -3),
            blurRadius: 8,
          ),
        ],
      ),
      child: Icon(
        icon,
        color: color ?? AuroraPalette.lavender,
        size: size * 0.45,
      ),
    );
  }
}

class AuroraSectionTitle extends StatelessWidget {
  const AuroraSectionTitle({
    super.key,
    required this.title,
    this.subtitle,
    this.trailing,
  });

  final String title;
  final String? subtitle;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: TextStyle(
                  fontSize: 16,
                  fontWeight: FontWeight.w700,
                  color: isLight ? AuroraPalette.darkBase : Colors.white,
                ),
              ),
              if (subtitle != null) ...[
                const SizedBox(height: 4),
                Text(
                  subtitle!,
                  style: TextStyle(
                    fontSize: 12,
                    color: isLight ? AuroraPalette.darkBase.withValues(alpha: 0.55) : Colors.white.withValues(alpha: 0.35),
                  ),
                ),
              ],
            ],
          ),
        ),
        if (trailing != null) trailing!,
      ],
    );
  }
}

class AuroraStatCard extends StatelessWidget {
  const AuroraStatCard({
    super.key,
    required this.icon,
    required this.label,
    required this.value,
    this.emphasis,
  });

  final IconData icon;
  final String label;
  final String value;
  final String? emphasis;

  @override
  Widget build(BuildContext context) {
    return GlassCard(
      padding: const EdgeInsets.all(16),
      radius: 24,
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          AuroraInsetIcon(icon: icon, size: 42),
          const SizedBox(height: 14),
          Text(
            label,
            style: TextStyle(
              fontSize: 11,
              fontWeight: FontWeight.w600,
              letterSpacing: 1.1,
              color: Theme.of(context).brightness == Brightness.light
                  ? AuroraPalette.darkBase.withValues(alpha: 0.45)
                  : Colors.white.withValues(alpha: 0.4),
            ),
          ),
          const SizedBox(height: 6),
          Flexible(
            child: Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w700,
                color: Colors.white,
              ),
            ),
          ),
          if (emphasis != null) ...[
            const SizedBox(height: 4),
            Text(
              emphasis!,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: TextStyle(
                fontSize: 11,
                fontStyle: FontStyle.italic,
                color: Theme.of(context).brightness == Brightness.light
                    ? AuroraPalette.darkBase.withValues(alpha: 0.4)
                    : Colors.white.withValues(alpha: 0.3),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class AuroraStatusPill extends StatelessWidget {
  const AuroraStatusPill({
    super.key,
    required this.label,
    this.active = false,
  });

  final String label;
  final bool active;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        gradient: active
            ? const LinearGradient(
                colors: [AuroraPalette.accentStart, AuroraPalette.accentEnd],
              )
            : null,
        color: active ? null : Colors.white.withValues(alpha: 0.04),
        border: Border.all(
          color: active ? Colors.transparent : Colors.white.withValues(alpha: 0.08),
        ),
      ),
      child: Text(
        label,
        style: const TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: Colors.white),
      ),
    );
  }
}
