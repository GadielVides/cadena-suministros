import 'package:flutter/material.dart';
import 'package:lottie/lottie.dart';
import '../../utils/neumorphic_helper.dart';

class EntregaCompletadaSplash extends StatefulWidget {
  final String nombreCliente;
  final String? nombreReceptor;
  final bool fueraDeTiempo;

  const EntregaCompletadaSplash({
    required this.nombreCliente,
    this.nombreReceptor,
    this.fueraDeTiempo = false,
    super.key,
  });

  @override
  State<EntregaCompletadaSplash> createState() => _EntregaCompletadaSplashState();
}

class _EntregaCompletadaSplashState extends State<EntregaCompletadaSplash>
    with SingleTickerProviderStateMixin {
  late AnimationController _fadeController;
  late Animation<double> _fadeAnimation;

  @override
  void initState() {
    super.initState();
    
    _fadeController = AnimationController(
      duration: const Duration(milliseconds: 500),
      vsync: this,
    );
    
    _fadeAnimation = Tween<double>(begin: 0.0, end: 1.0).animate(
      CurvedAnimation(parent: _fadeController, curve: Curves.easeIn),
    );
    
    _fadeController.forward();
    
    // Auto-cerrar después de 3 segundos
    Future.delayed(const Duration(seconds: 3), () {
      if (mounted) {
        Navigator.of(context).pop();
      }
    });
  }

  @override
  void dispose() {
    _fadeController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    
    return Scaffold(
      resizeToAvoidBottomInset: false,
      backgroundColor: isDark 
          ? NeumorphicHelper.baseDark 
          : NeumorphicHelper.baseLight,
      body: FadeTransition(
        opacity: _fadeAnimation,
        child: Center(
          child: SingleChildScrollView(
            physics: const BouncingScrollPhysics(),
            child: Padding(
              padding: const EdgeInsets.all(40),
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                children: [
                // Animación Lottie de entrega completada
                Lottie.asset(
                  'assets/animations/entregado.json',
                  width: MediaQuery.of(context).size.width * 0.7,
                  height: MediaQuery.of(context).size.width * 0.7,
                  fit: BoxFit.contain,
                  repeat: false,
                ),
                const SizedBox(height: 32),
                
                // Ícono de éxito
                Container(
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: const Color(0xFF2E7D32).withValues(alpha: 0.15),
                    shape: BoxShape.circle,
                  ),
                  child: const Icon(
                    Icons.check_circle,
                    color: Color(0xFF66BB6A),
                    size: 48,
                  ),
                ),
                
                const SizedBox(height: 24),
                
                // Título
                Text(
                  '¡Entrega Completada!',
                  style: TextStyle(
                    fontSize: 28,
                    fontWeight: FontWeight.bold,
                    color: isDark ? Colors.white : Colors.black87,
                  ),
                  textAlign: TextAlign.center,
                ),
                
                const SizedBox(height: 16),
                
                // Información del cliente
                Text(
                  widget.nombreCliente,
                  style: TextStyle(
                    fontSize: 18,
                    fontWeight: FontWeight.w600,
                    color: isDark ? Colors.grey[300] : Colors.grey[700],
                  ),
                  textAlign: TextAlign.center,
                ),
                
                // Receptor si existe
                if (widget.nombreReceptor != null) ...[
                  const SizedBox(height: 8),
                  Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      Icon(
                        Icons.person_outline,
                        size: 16,
                        color: isDark ? Colors.grey[500] : Colors.grey[600],
                      ),
                      const SizedBox(width: 6),
                      Text(
                        'Recibido por: ${widget.nombreReceptor}',
                        style: TextStyle(
                          fontSize: 14,
                          color: isDark ? Colors.grey[400] : Colors.grey[600],
                        ),
                      ),
                    ],
                  ),
                ],
                
                const SizedBox(height: 24),
                
                // Mensaje de estado
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 24,
                    vertical: 16,
                  ),
                  decoration: BoxDecoration(
                    color: widget.fueraDeTiempo
                        ? const Color(0xFFFF9800).withValues(alpha: 0.1)
                        : const Color(0xFF2E7D32).withValues(alpha: 0.1),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: widget.fueraDeTiempo
                          ? const Color(0xFFFFB74D)
                          : const Color(0xFF66BB6A),
                      width: 1,
                    ),
                  ),
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Icon(
                        widget.fueraDeTiempo 
                            ? Icons.schedule 
                            : Icons.check_circle_outline,
                        color: widget.fueraDeTiempo
                            ? const Color(0xFFFFB74D)
                            : const Color(0xFF66BB6A),
                        size: 20,
                      ),
                      const SizedBox(width: 12),
                      Flexible(
                        child: Text(
                          widget.fueraDeTiempo
                              ? 'Entregado fuera de tiempo'
                              : 'Entregado a tiempo',
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w500,
                            color: isDark ? Colors.grey[300] : Colors.grey[700],
                          ),
                          textAlign: TextAlign.center,
                        ),
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
  }
}