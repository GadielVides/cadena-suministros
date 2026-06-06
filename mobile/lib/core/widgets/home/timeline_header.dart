import 'package:flutter/material.dart';

import '../../utils/neumorphic_helper.dart';

class TimelineHeader extends StatelessWidget {
  const TimelineHeader({
    super.key,
    required this.title,
    required this.countLabel,
  });

  final String title;
  final String countLabel;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(
            title,
            style: TextStyle(
              fontSize: 20,
              fontWeight: FontWeight.bold,
              color: isDark ? Colors.white : Colors.black87,
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: NeumorphicHelper.elevatedDecoration(
              color: isDark ? const Color(0xFF1D1A4A) : const Color(0xFFE4E7FF),
              radius: 16,
              intensity: 0.6,
              isDark: isDark,
            ),
            child: Text(
              countLabel,
              style: TextStyle(
                color: isDark ? const Color(0xFFA29BFE) : const Color(0xFF5B6CFF),
                fontWeight: FontWeight.bold,
                fontSize: 13,
              ),
            ),
          ),
        ],
      ),
    );
  }
}
