import 'package:flutter/material.dart';

import '../../../core/widgets/aurora/aurora_components.dart';
import '../../../models/logistica_model.dart';
import '../../../services/viajes_service.dart';

class CompletarEntregaScreen extends StatefulWidget {
  const CompletarEntregaScreen({
    required this.entrega,
    super.key,
  });

  final LogisticaModel entrega;

  @override
  State<CompletarEntregaScreen> createState() => _CompletarEntregaScreenState();
}

class _CompletarEntregaScreenState extends State<CompletarEntregaScreen> {
  final _formKey = GlobalKey<FormState>();
  final _nombreController = TextEditingController();
  final _observacionesController = TextEditingController();

  @override
  void dispose() {
    _nombreController.dispose();
    _observacionesController.dispose();
    super.dispose();
  }

  Future<void> _onConfirmar() async {
    if (_formKey.currentState == null || !_formKey.currentState!.validate()) {
      return;
    }

    final entregaId = widget.entrega.idEntrega;
    if (entregaId == null || entregaId == 0) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Error: la entrega no posee ID válido para completar.'),
          backgroundColor: Colors.redAccent,
          behavior: SnackBarBehavior.floating,
        ),
      );
      return;
    }

    final clientName = widget.entrega.clienteNombre != null
        ? '${widget.entrega.clienteNombre} ${widget.entrega.clienteApellido ?? ""}'
        : 'Pedido #${widget.entrega.idPedido}';

    final success = await ViajesService.instance.completarEntrega(
      context: context,
      entregaId: entregaId,
      idPedido: widget.entrega.idPedido,
      nombreReceptor: _nombreController.text.trim(),
      nombreCliente: clientName,
      observaciones: _observacionesController.text.trim().isEmpty
          ? null
          : _observacionesController.text.trim(),
    );

    if (success && mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Entrega completada exitosamente'),
          backgroundColor: Colors.green,
          behavior: SnackBarBehavior.floating,
        ),
      );
      Navigator.pop(context, true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;
    final textColor = isLight ? AuroraPalette.darkBase : Colors.white;

    return AuroraBackground(
      light: isLight,
      child: Scaffold(
        backgroundColor: Colors.transparent,
        appBar: AppBar(
          backgroundColor: Colors.transparent,
          elevation: 0,
          leading: IconButton(
            icon: Icon(Icons.arrow_back_rounded, color: textColor),
            onPressed: () => Navigator.pop(context),
          ),
          title: Text(
            'Completar Entrega',
            style: TextStyle(
              color: textColor,
              fontWeight: FontWeight.w700,
              fontSize: 20,
            ),
          ),
          centerTitle: true,
        ),
        body: SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.symmetric(horizontal: 20, vertical: 16),
            child: Form(
              key: _formKey,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  // Resumen de la entrega
                  GlassCard(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const AuroraInsetIcon(
                              icon: Icons.local_shipping_rounded,
                              size: 40,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Logística #${widget.entrega.idLogistica}',
                                    style: TextStyle(
                                      color: textColor,
                                      fontWeight: FontWeight.bold,
                                      fontSize: 16,
                                    ),
                                  ),
                                  Text(
                                    'Pedido #${widget.entrega.idPedido}',
                                    style: TextStyle(
                                      color: textColor.withValues(alpha: 0.65),
                                      fontSize: 14,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 16),
                        Divider(height: 1, color: isLight ? AuroraPalette.darkBase.withValues(alpha: 0.12) : Colors.white24),
                        const SizedBox(height: 16),
                        Text(
                          'Dirección de entrega',
                          style: TextStyle(
                            color: textColor.withValues(alpha: 0.5),
                            fontWeight: FontWeight.w600,
                            fontSize: 12,
                            letterSpacing: 0.5,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          widget.entrega.pedidoDireccion ?? 'Sin dirección registrada',
                          style: TextStyle(
                            color: textColor,
                            fontSize: 14,
                            fontWeight: FontWeight.w500,
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 24),

                  // Campos de formulario
                  Text(
                    'Datos de Recepción',
                    style: TextStyle(
                      color: textColor,
                      fontWeight: FontWeight.w700,
                      fontSize: 15,
                    ),
                  ),
                  const SizedBox(height: 12),

                  // Nombre Receptor
                  GlassCard(
                    inset: true,
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                    radius: 20,
                    child: TextFormField(
                      controller: _nombreController,
                      style: TextStyle(
                        color: textColor,
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                      ),
                      decoration: InputDecoration(
                        border: InputBorder.none,
                        icon: Icon(
                          Icons.person_rounded,
                          color: textColor.withValues(alpha: 0.55),
                        ),
                        labelText: 'Nombre de quien recibió',
                        labelStyle: TextStyle(
                          color: textColor.withValues(alpha: 0.45),
                        ),
                      ),
                      validator: (value) {
                        if (value == null || value.trim().isEmpty) {
                          return 'El nombre es requerido';
                        }
                        return null;
                      },
                    ),
                  ),
                  const SizedBox(height: 16),

                  // Observaciones
                  GlassCard(
                    inset: true,
                    padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
                    radius: 20,
                    child: TextFormField(
                      controller: _observacionesController,
                      maxLines: 4,
                      keyboardType: TextInputType.multiline,
                      style: TextStyle(
                        color: textColor,
                        fontSize: 14,
                        fontWeight: FontWeight.w500,
                      ),
                      decoration: InputDecoration(
                        border: InputBorder.none,
                        icon: Icon(
                          Icons.comment_rounded,
                          color: textColor.withValues(alpha: 0.55),
                        ),
                        labelText: 'Observaciones (opcional)',
                        labelStyle: TextStyle(
                          color: textColor.withValues(alpha: 0.45),
                        ),
                        alignLabelWithHint: true,
                      ),
                    ),
                  ),
                  const SizedBox(height: 32),

                  // Botón Confirmar
                  AuroraButton(
                    label: 'Confirmar entrega',
                    primary: true,
                    icon: Icons.check_circle_rounded,
                    onPressed: _onConfirmar,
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
