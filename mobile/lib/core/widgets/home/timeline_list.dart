import 'package:flutter/material.dart';

import '../../../models/logistica_model.dart';
import '../aurora/aurora_components.dart';
import 'timeline_item.dart';

class TimelineList extends StatelessWidget {
  const TimelineList({
    required this.entregas,
    required this.isLoading,
    this.hasMore = false,
    this.onLoadMore,
    super.key,
  });

  final List<LogisticaModel> entregas;
  final bool isLoading;
  final bool hasMore;
  final VoidCallback? onLoadMore;

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;

    if (entregas.isEmpty && !isLoading) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(40),
          child: Column(
            children: [
              Icon(
                Icons.inbox_outlined,
                size: 64,
                color: isDark ? Colors.grey[600] : Colors.grey[400],
              ),
              const SizedBox(height: 16),
              Text(
                'No tienes entregas activas',
                style: TextStyle(
                  fontSize: 16,
                  color: isDark ? Colors.grey[400] : Colors.grey[600],
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Column(
      children: [
        ListView.builder(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          padding: const EdgeInsets.symmetric(horizontal: 16),
          itemCount: entregas.length,
          itemBuilder: (context, index) {
            final entrega = entregas[index];
            return TimelineItem(
              entrega: entrega,
              isLast: index == entregas.length - 1 && !hasMore,
            );
          },
        ),
        if (isLoading)
          const Padding(
            padding: EdgeInsets.symmetric(vertical: 16),
            child: Center(
              child: CircularProgressIndicator(color: Color(0xFF4A9EFF)),
            ),
          ),
        if (hasMore && !isLoading)
          Padding(
            padding: const EdgeInsets.symmetric(vertical: 16),
            child: Center(
              child: AuroraButton(
                label: 'Cargar más',
                icon: Icons.expand_more_rounded,
                onPressed: onLoadMore,
              ),
            ),
          ),
      ],
    );
  }
}
