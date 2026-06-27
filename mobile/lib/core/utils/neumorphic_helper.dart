import 'package:flutter/material.dart';

import '../widgets/aurora/aurora_components.dart';

class NeumorphicHelper {
  NeumorphicHelper._();

  static const Color baseDark        = AuroraPalette.darkBase;
  // Modo oscuro: highlight = indigo más claro que el base (no blanco)
  static const Color lightShadowDark  = AuroraPalette.shadowLightDark; // Color(0xFF1E1A45)
  static const Color darkShadowDark   = AuroraPalette.shadowDarkDark;  // Color(0xFF060417)

  static const Color baseLight       = AuroraPalette.lightBase;     // Color(0xFFE2E2F0)
  static const Color lightShadowLight = AuroraPalette.shadowLightLight; // Color(0xCCFFFFFF)
  static const Color darkShadowLight  = AuroraPalette.shadowDarkLight;  // Color(0xFF9BA7BE)

  static bool isDarkMode(BuildContext context) =>
      Theme.of(context).brightness == Brightness.dark;

  // ───────────────────────────────────────────────────────────────────────────
  // elevatedDecoration — superficie que "sale hacia el usuario"
  // ───────────────────────────────────────────────────────────────────────────
  static BoxDecoration elevatedDecoration({
    Color? color,
    double radius = 16.0,
    double intensity = 1.0,
    bool isDark = true,
  }) {
    final baseColor = color ?? (isDark ? baseDark : baseLight);

    if (isDark) {
      return BoxDecoration(
        color: baseColor,
        borderRadius: BorderRadius.circular(radius),
        boxShadow: [
          BoxShadow(
            color: darkShadowDark,                    // negro-violeta, sin alpha extra
            offset: Offset(5 * intensity, 5 * intensity),
            blurRadius: 10 * intensity,
            spreadRadius: 0,
          ),
          BoxShadow(
            color: lightShadowDark,                   // indigo claro
            offset: Offset(-5 * intensity, -5 * intensity),
            blurRadius: 10 * intensity,
            spreadRadius: 0,
          ),
        ],
      );
    }

    // Modo claro: offsets y blur más generosos para que el relieve sea
    // visible sobre el fondo azul-gris (lightBase).
    return BoxDecoration(
      color: baseColor,
      borderRadius: BorderRadius.circular(radius),
      boxShadow: [
        // highlight superior-izquierdo
        BoxShadow(
          color: lightShadowLight,                             // 0xCCFFFFFF
          offset: Offset(-6 * intensity, -6 * intensity),
          blurRadius: 14 * intensity,
          spreadRadius: 0,
        ),
        // sombra inferior-derecha
        BoxShadow(
          color: darkShadowLight.withValues(alpha: 0.50 * intensity),
          offset: Offset(6 * intensity, 6 * intensity),
          blurRadius: 14 * intensity,
          spreadRadius: 0,
        ),
      ],
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // pressedDecoration — superficie "presionada" / hundida
  // ───────────────────────────────────────────────────────────────────────────
  static BoxDecoration pressedDecoration({
    Color? color,
    double radius = 16.0,
    double intensity = 1.0,
    bool isDark = true,
  }) {
    final baseColor = color ?? (isDark ? baseDark : baseLight);

    if (isDark) {
      return BoxDecoration(
        color: baseColor,
        borderRadius: BorderRadius.circular(radius),
        boxShadow: [
          BoxShadow(
            color: lightShadowDark,
            offset: Offset(2 * intensity, 2 * intensity),
            blurRadius: 5 * intensity,
            spreadRadius: 0,
          ),
          BoxShadow(
            color: darkShadowDark,
            offset: Offset(-2 * intensity, -2 * intensity),
            blurRadius: 5 * intensity,
            spreadRadius: 0,
          ),
        ],
      );
    }

    // Modo claro presionado: sombras invertidas respecto al elevado.
    return BoxDecoration(
      color: baseColor,
      borderRadius: BorderRadius.circular(radius),
      boxShadow: [
        BoxShadow(
          color: darkShadowLight.withValues(alpha: 0.45 * intensity),
          offset: Offset(3 * intensity, 3 * intensity),
          blurRadius: 8 * intensity,
          spreadRadius: 0,
        ),
        BoxShadow(
          color: lightShadowLight,
          offset: Offset(-3 * intensity, -3 * intensity),
          blurRadius: 8 * intensity,
          spreadRadius: 0,
        ),
      ],
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // flatDecoration — superficie plana, relieve mínimo
  // ───────────────────────────────────────────────────────────────────────────
  static BoxDecoration flatDecoration({
    Color? color,
    double radius = 16.0,
    bool isDark = true,
  }) {
    final baseColor = color ?? (isDark ? baseDark : baseLight);

    if (isDark) {
      return BoxDecoration(
        color: baseColor,
        borderRadius: BorderRadius.circular(radius),
        boxShadow: [
          const BoxShadow(
            color: darkShadowDark,
            offset: Offset(2, 2),
            blurRadius: 5,
          ),
          const BoxShadow(
            color: lightShadowDark,
            offset: Offset(-2, -2),
            blurRadius: 5,
          ),
        ],
      );
    }

    return BoxDecoration(
      color: baseColor,
      borderRadius: BorderRadius.circular(radius),
      boxShadow: [
        BoxShadow(
          color: darkShadowLight.withValues(alpha: 0.40),
          offset: const Offset(3, 3),
          blurRadius: 7,
          spreadRadius: 0,
        ),
        const BoxShadow(
          color: lightShadowLight,
          offset: Offset(-3, -3),
          blurRadius: 7,
          spreadRadius: 0,
        ),
      ],
    );
  }

  // ───────────────────────────────────────────────────────────────────────────
  // Helpers de conveniencia (widgets)
  // ───────────────────────────────────────────────────────────────────────────

  static Widget elevatedContainer({
    required Widget child,
    Color? color,
    double radius = 16.0,
    double intensity = 1.0,
    EdgeInsets? padding,
    EdgeInsets? margin,
    bool? isDark,
  }) {
    return Builder(
      builder: (context) {
        final dark = isDark ?? isDarkMode(context);
        return Container(
          margin: margin,
          padding: padding,
          decoration: elevatedDecoration(
            color: color,
            radius: radius,
            intensity: intensity,
            isDark: dark,
          ),
          child: child,
        );
      },
    );
  }

  static Widget pressedContainer({
    required Widget child,
    Color? color,
    double radius = 16.0,
    double intensity = 1.0,
    EdgeInsets? padding,
    EdgeInsets? margin,
    bool? isDark,
  }) {
    return Builder(
      builder: (context) {
        final dark = isDark ?? isDarkMode(context);
        return Container(
          margin: margin,
          padding: padding,
          decoration: pressedDecoration(
            color: color,
            radius: radius,
            intensity: intensity,
            isDark: dark,
          ),
          child: child,
        );
      },
    );
  }

  static Widget flatContainer({
    required Widget child,
    Color? color,
    double radius = 16.0,
    EdgeInsets? padding,
    EdgeInsets? margin,
    bool? isDark,
  }) {
    return Builder(
      builder: (context) {
        final dark = isDark ?? isDarkMode(context);
        return Container(
          margin: margin,
          padding: padding,
          decoration: flatDecoration(
            color: color,
            radius: radius,
            isDark: dark,
          ),
          child: child,
        );
      },
    );
  }
}