class LogisticaModel {
  final int idLogistica;
  final int idPedido;
  final int idRepartidor;
  final int? idEntrega;
  final String estado;
  final DateTime? fechaCreacion;
  final String? repartidorNombre;
  final String? repartidorApellido;
  final String? vehiculoPlaca;
  final String? pedidoDireccion;
  final String? pedidoEstado;

  const LogisticaModel({
    required this.idLogistica,
    required this.idPedido,
    required this.idRepartidor,
    required this.estado,
    this.idEntrega,
    this.fechaCreacion,
    this.repartidorNombre,
    this.repartidorApellido,
    this.vehiculoPlaca,
    this.pedidoDireccion,
    this.pedidoEstado,
  });

  factory LogisticaModel.fromJson(Map<String, dynamic> json) {
    return LogisticaModel(
      idLogistica: (json['id_logistica'] as num).toInt(),
      idPedido: (json['id_pedido'] as num).toInt(),
      idRepartidor: (json['id_repartidor'] as num).toInt(),
      idEntrega: (json['id_entrega'] as num?)?.toInt(),
      estado: json['estado'] as String? ?? '',
      fechaCreacion: json['fecha_creacion'] == null
          ? null
          : DateTime.tryParse(json['fecha_creacion'].toString()),
      repartidorNombre: json['repartidor_nombre'] as String?,
      repartidorApellido: json['repartidor_apellido'] as String?,
      vehiculoPlaca: json['vehiculo_placa'] as String?,
      pedidoDireccion: json['pedido_direccion'] as String?,
      pedidoEstado: json['pedido_estado'] as String?,
    );
  }
}
