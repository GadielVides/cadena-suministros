import 'package:flutter/material.dart';

import '../widgets/aurora/aurora_components.dart';

class NeumorphicHelper {
  NeumorphicHelper._();

  static const Color baseDark = AuroraPalette.darkBase;
  static const Color lightShadowDark = AuroraPalette.shadowLightDark;
  static const Color darkShadowDark = AuroraPalette.shadowDarkDark;

  static const Color baseLight = AuroraPalette.lightBase;
  static const Color lightShadowLight = AuroraPalette.shadowLightLight;
  static const Color darkShadowLight = AuroraPalette.shadowDarkLight;

  static bool isDarkMode(BuildContext context) {
    return Theme.of(context).brightness == Brightness.dark;
  }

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
            color: darkShadowDark.withValues(alpha: intensity),
            offset: const Offset(4, 4),
            blurRadius: 8 * intensity,
            spreadRadius: 0,
          ),
          BoxShadow(
            color: lightShadowDark.withValues(alpha: intensity),
            offset: const Offset(-4, -4),
            blurRadius: 8 * intensity,
            spreadRadius: 0,
          ),
        ],
      );
    }

    return BoxDecoration(
      color: baseColor,
      borderRadius: BorderRadius.circular(radius),
      boxShadow: [
        BoxShadow(
          color: darkShadowLight.withValues(alpha: 0.4 * intensity),
          offset: Offset(5 * intensity, 5 * intensity),
          blurRadius: 12 * intensity,
          spreadRadius: 0,
        ),
        BoxShadow(
          color: lightShadowLight,
          offset: Offset(-5 * intensity, -5 * intensity),
          blurRadius: 12 * intensity,
          spreadRadius: 0,
        ),
      ],
    );
  }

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
            color: lightShadowDark.withValues(alpha: intensity * 0.5),
            offset: const Offset(2, 2),
            blurRadius: 4 * intensity,
            spreadRadius: 0,
          ),
          BoxShadow(
            color: darkShadowDark.withValues(alpha: intensity),
            offset: const Offset(-2, -2),
            blurRadius: 4 * intensity,
            spreadRadius: 0,
          ),
        ],
      );
    }

    return BoxDecoration(
      color: baseColor,
      borderRadius: BorderRadius.circular(radius),
      boxShadow: [
        BoxShadow(
          color: lightShadowLight,
          offset: Offset(2 * intensity, 2 * intensity),
          blurRadius: 6 * intensity,
          spreadRadius: 0,
        ),
        BoxShadow(
          color: darkShadowLight.withValues(alpha: 0.3 * intensity),
          offset: Offset(-2 * intensity, -2 * intensity),
          blurRadius: 6 * intensity,
          spreadRadius: 0,
        ),
      ],
    );
  }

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
          BoxShadow(
            color: darkShadowDark.withValues(alpha: 0.3),
            offset: const Offset(2, 2),
            blurRadius: 4,
          ),
          BoxShadow(
            color: lightShadowDark.withValues(alpha: 0.3),
            offset: const Offset(-2, -2),
            blurRadius: 4,
          ),
        ],
      );
    }

    return BoxDecoration(
      color: baseColor,
      borderRadius: BorderRadius.circular(radius),
      boxShadow: [
        BoxShadow(
          color: darkShadowLight.withValues(alpha: 0.25),
          offset: const Offset(3, 3),
          blurRadius: 6,
        ),
        BoxShadow(
          color: lightShadowLight,
          offset: const Offset(-3, -3),
          blurRadius: 6,
        ),
      ],
    );
  }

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
