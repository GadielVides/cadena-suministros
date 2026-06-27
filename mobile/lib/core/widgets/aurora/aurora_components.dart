import 'dart:math' as math;

import 'package:flutter/material.dart';

class AuroraPalette {
  AuroraPalette._();

  static const Color darkBase = Color(0xFF0F0C29);
  static const Color darkSurface = Color(0xFF141136);

  // ── Modo claro ───────────────────────────────────────────────────────────────
  // Base y superficie con tono azul-gris más saturado; suficiente distancia
  // entre ambos para que las sombras neumórficas sean perceptibles.
  static const Color lightBase    = Color(0xFFE2E2F0); // antes 0xFFEFEFFF (demasiado blanco)
  static const Color lightSurface = Color(0xFFD8D8EE); // antes 0xFFE6E6FA (muy próximo al base)

  static const Color accentStart = Color(0xFF6A11CB);
  static const Color accentEnd   = Color(0xFF2575FC);
  static const Color lavender    = Color(0xFFA29BFE);
  static const Color aurora1     = Color(0xFF4A00E0);
  static const Color aurora2     = Color(0xFF8E2DE2);
  static const Color aurora3     = Color(0xFF12C2E9);

  // Sombras modo oscuro — sin blanco.
  // El highlight usa una variación más clara del propio base (indigo),
  // y la sombra usa negro-violeta puro. El relieve se lee como variación
  // tonal coherente con el universo de color, no como halo blanco.
  static const Color shadowLightDark = Color(0xFF1E1A45); // indigo más claro que el base
  static const Color shadowDarkDark  = Color(0xFF060417); // negro-violeta profundo

  // Sombras modo claro corregidas:
  // · shadowLightLight: highlight superior-izquierdo — blanco puro pero con
  //   opacidad real para que no se "evapore" sobre el fondo.
  // · shadowDarkLight: sombra inferior-derecha — azul-gris con opacidad firme
  //   para que el relieve se lea con claridad.
  static const Color shadowLightLight = Color(0xCCFFFFFF);   // antes 0xFFFFFFFF (alpha 100% → invisible sobre blanco)
  static const Color shadowDarkLight  = Color(0xFF9BA7BE);   // antes 0x8DA3B1C6 (muy desaturado y tenue)
}

// ─────────────────────────────────────────────────────────────────────────────
// AuroraBackground
// ─────────────────────────────────────────────────────────────────────────────

class AuroraBackground extends StatefulWidget {
  const AuroraBackground({
    super.key,
    required this.child,
    // `light` ahora es opcional. Si se omite (null), AuroraBackground
    // detecta el brillo del tema automáticamente desde el contexto.
    // Mantener el parámetro evita breaking changes en pantallas que ya lo pasan.
    this.light,
  });

  final Widget child;
  final bool? light;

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
    // Auto-detecta el tema si no se pasó el parámetro explícitamente.
    final isLight = widget.light ?? (Theme.of(context).brightness == Brightness.light);

    final baseColor = isLight ? AuroraPalette.lightBase : AuroraPalette.darkBase;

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
              colors: isLight
                  ? const [
                      AuroraPalette.lightBase,
                      AuroraPalette.lightSurface,
                      AuroraPalette.lightBase,
                    ]
                  : const [
                      AuroraPalette.darkBase,
                      AuroraPalette.darkSurface,
                      AuroraPalette.darkBase,
                    ],
            ),
          ),
          child: Stack(
            children: [
              _AuroraBlob(
                color: AuroraPalette.aurora1,
                size: 380,
                top: -60 + math.sin(t) * 18,
                left: -110 + math.cos(t) * 22,
                opacity: isLight ? 0.15 : 0.28,
              ),
              _AuroraBlob(
                color: AuroraPalette.aurora2,
                size: 460,
                bottom: -140 + math.sin(t * 0.8) * 16,
                right: -80 + math.cos(t * 0.9) * 18,
                opacity: isLight ? 0.12 : 0.25,
              ),
              _AuroraBlob(
                color: AuroraPalette.aurora3,
                size: 320,
                top: MediaQuery.of(context).size.height * 0.34,
                left: -150 + math.sin(t * 1.2) * 24,
                opacity: isLight ? 0.10 : 0.22,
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
              colors: [
                color.withValues(alpha: opacity),
                color.withValues(alpha: 0.0),
              ],
              stops: const [0.0, 1.0],
            ),
          ),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// GlassCard
// ─────────────────────────────────────────────────────────────────────────────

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

    // Modo claro: fondo sólido (no semitransparente) para que las sombras
    // neumórficas tengan una superficie definida sobre la que contrastar.
    // Un fondo con alpha bajo hace que la sombra se "confunda" con el fondo
    // del AuroraBackground y desaparezca visualmente.
    final background = isLight
        ? (inset
            ? AuroraPalette.lightSurface                        // hundido: ligeramente más oscuro
            : AuroraPalette.lightBase)                          // elevado: color base limpio
        : (inset
            ? AuroraPalette.darkBase.withValues(alpha: 0.66)
            : AuroraPalette.darkSurface.withValues(alpha: 0.45));

    // Sombras neumórficas para modo claro calibradas:
    // · offset mayor (8 px) para un relieve más pronunciado y legible
    // · highlight blanco a 80 % de opacidad (no 100 %, que lo hace invisible)
    // · sombra oscura con color definido y opacidad media
    final List<BoxShadow> lightElevatedShadows = [
      const BoxShadow(
        color: AuroraPalette.shadowLightLight,   // blanco con alpha 0.80
        offset: Offset(-7, -7),
        blurRadius: 16,
        spreadRadius: 0,
      ),
      BoxShadow(
        color: AuroraPalette.shadowDarkLight.withValues(alpha: 0.55),
        offset: const Offset(7, 7),
        blurRadius: 18,
        spreadRadius: 0,
      ),
    ];

    // Inset (hundido): las sombras van en dirección contraria y se añade
    // un borde interior sutil para reforzar la sensación de cavidad.
    final List<BoxShadow> lightInsetShadows = [
      BoxShadow(
        color: AuroraPalette.shadowDarkLight.withValues(alpha: 0.45),
        offset: const Offset(4, 4),
        blurRadius: 10,
        spreadRadius: 0,
      ),
      const BoxShadow(
        color: AuroraPalette.shadowLightLight,
        offset: Offset(-4, -4),
        blurRadius: 10,
        spreadRadius: 0,
      ),
    ];

    final List<BoxShadow> darkElevatedShadows = [
      // highlight: indigo claro, sin blanco
      const BoxShadow(
        color: AuroraPalette.shadowLightDark,
        offset: Offset(-5, -5),
        blurRadius: 12,
        spreadRadius: 0,
      ),
      // sombra: negro-violeta profundo
      const BoxShadow(
        color: AuroraPalette.shadowDarkDark,
        offset: Offset(5, 5),
        blurRadius: 14,
        spreadRadius: 0,
      ),
    ];

    final List<BoxShadow> darkInsetShadows = [
      const BoxShadow(
        color: Color.fromRGBO(0, 0, 0, 0.70),
        offset: Offset(3, 3),
        blurRadius: 10,
      ),
      const BoxShadow(
        color: Color.fromRGBO(255, 255, 255, 0.04),
        offset: Offset(-3, -3),
        blurRadius: 10,
      ),
    ];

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
                ? (inset
                    ? AuroraPalette.shadowDarkLight.withValues(alpha: 0.18)
                    : AuroraPalette.accentStart.withValues(alpha: 0.06))
                : Colors.white.withValues(alpha: 0.05),
            width: 1,
          ),
          boxShadow: isLight
              ? (inset ? lightInsetShadows : lightElevatedShadows)
              : (inset ? darkInsetShadows : darkElevatedShadows),
        ),
        child: child,
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// AuroraButton
// ─────────────────────────────────────────────────────────────────────────────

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
                : (isLight ? AuroraPalette.lightBase : AuroraPalette.darkSurface),
            boxShadow: [
              BoxShadow(
                color: primary
                    ? AuroraPalette.accentStart.withValues(alpha: 0.28)
                    : (isLight
                        ? AuroraPalette.shadowLightLight
                        : AuroraPalette.shadowLightDark),
                offset: const Offset(-4, -4),
                blurRadius: 10,
              ),
              BoxShadow(
                color: primary
                    ? AuroraPalette.accentEnd.withValues(alpha: 0.35)
                    : (isLight
                        ? AuroraPalette.shadowDarkLight.withValues(alpha: 0.5)
                        : AuroraPalette.shadowDarkDark),
                offset: const Offset(4, 4),
                blurRadius: 10,
              ),
            ],
          ),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              if (loading)
                const SizedBox(
                  height: 18,
                  width: 18,
                  child: CircularProgressIndicator(
                      strokeWidth: 2.2, color: Colors.white),
                )
              else if (icon != null) ...[
                Icon(
                  icon,
                  size: 18,
                  color: primary
                      ? Colors.white
                      : (isLight ? AuroraPalette.darkBase : Colors.white),
                ),
                const SizedBox(width: 8),
              ],
              Text(
                label,
                style: TextStyle(
                  color: primary
                      ? Colors.white
                      : (isLight ? AuroraPalette.darkBase : Colors.white),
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

// ─────────────────────────────────────────────────────────────────────────────
// AuroraInsetIcon
// ─────────────────────────────────────────────────────────────────────────────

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

    // En modo claro, el icono tiene efecto elevado (sobresale) no hundido.
    // Usamos el mismo patrón que GlassCard elevada para coherencia visual.
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: isLight ? AuroraPalette.lightBase : AuroraPalette.darkSurface,
        boxShadow: isLight
            ? [
                const BoxShadow(
                  color: AuroraPalette.shadowLightLight,
                  offset: Offset(-4, -4),
                  blurRadius: 8,
                  spreadRadius: 0,
                ),
                BoxShadow(
                  color: AuroraPalette.shadowDarkLight.withValues(alpha: 0.50),
                  offset: const Offset(4, 4),
                  blurRadius: 8,
                  spreadRadius: 0,
                ),
              ]
            : [
                const BoxShadow(
                  color: AuroraPalette.shadowDarkDark,  // negro-violeta
                  offset: Offset(4, 4),
                  blurRadius: 8,
                ),
                const BoxShadow(
                  color: AuroraPalette.shadowLightDark, // indigo claro
                  offset: Offset(-4, -4),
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

// ─────────────────────────────────────────────────────────────────────────────
// AuroraLogo
// ─────────────────────────────────────────────────────────────────────────────

class AuroraLogo extends StatelessWidget {
  const AuroraLogo({
    super.key,
    this.size = 56,
  });

  final double size;

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;
    return Container(
      width: size,
      height: size,
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        color: isLight ? AuroraPalette.lightBase : AuroraPalette.darkSurface,
        boxShadow: isLight
            ? [
                const BoxShadow(
                  color: AuroraPalette.shadowLightLight,
                  offset: Offset(-4, -4),
                  blurRadius: 8,
                ),
                BoxShadow(
                  color: AuroraPalette.shadowDarkLight.withValues(alpha: 0.50),
                  offset: const Offset(4, 4),
                  blurRadius: 8,
                ),
              ]
            : [
                const BoxShadow(
                  color: AuroraPalette.shadowDarkDark,
                  offset: Offset(4, 4),
                  blurRadius: 8,
                ),
                const BoxShadow(
                  color: AuroraPalette.shadowLightDark,
                  offset: Offset(-4, -4),
                  blurRadius: 8,
                ),
              ],
      ),
      padding: EdgeInsets.all(size * 0.2),
      child: Image.asset(
        'assets/logo.png',
        fit: BoxFit.contain,
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// AuroraSectionTitle
// ─────────────────────────────────────────────────────────────────────────────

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
                  color:
                      isLight ? AuroraPalette.darkBase : Colors.white,
                ),
              ),
              if (subtitle != null) ...[
                const SizedBox(height: 4),
                Text(
                  subtitle!,
                  style: TextStyle(
                    fontSize: 12,
                    color: isLight
                        ? AuroraPalette.darkBase.withValues(alpha: 0.55)
                        : Colors.white.withValues(alpha: 0.35),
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

// ─────────────────────────────────────────────────────────────────────────────
// AuroraStatCard
// ─────────────────────────────────────────────────────────────────────────────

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
    final isLight = Theme.of(context).brightness == Brightness.light;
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
              color: isLight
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
              style: TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w700,
                color: isLight ? AuroraPalette.darkBase : Colors.white,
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
                color: isLight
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

// ─────────────────────────────────────────────────────────────────────────────
// AuroraStatusPill
// ─────────────────────────────────────────────────────────────────────────────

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
    final isLight = Theme.of(context).brightness == Brightness.light;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(999),
        gradient: active
            ? const LinearGradient(
                colors: [AuroraPalette.accentStart, AuroraPalette.accentEnd],
              )
            : null,
        color: active
            ? null
            : (isLight
                ? AuroraPalette.lightBase
                : Colors.white.withValues(alpha: 0.04)),
        border: Border.all(
          color: active
              ? Colors.transparent
              : (isLight
                  ? AuroraPalette.shadowDarkLight.withValues(alpha: 0.30)
                  : Colors.white.withValues(alpha: 0.08)),
          width: 1,
        ),
        // Pills inactivas también llevan mini-sombra en modo claro
        boxShadow: (!active && isLight)
            ? [
                const BoxShadow(
                  color: AuroraPalette.shadowLightLight,
                  offset: Offset(-2, -2),
                  blurRadius: 5,
                ),
                BoxShadow(
                  color: AuroraPalette.shadowDarkLight.withValues(alpha: 0.35),
                  offset: const Offset(2, 2),
                  blurRadius: 5,
                ),
              ]
            : null,
      ),
      child: Text(
        label,
        style: TextStyle(
          fontSize: 11,
          fontWeight: FontWeight.w600,
          color: active
              ? Colors.white
              : (isLight ? AuroraPalette.darkBase : Colors.white),
        ),
      ),
    );
  }
}