class SessionUser {
  final int idUsuario;
  final int idRol;
  final int? idSucursal;
  final String nombre;
  final String? apellido;
  final String email;
  final String? sucursalNombre;

  const SessionUser({
    required this.idUsuario,
    required this.idRol,
    required this.idSucursal,
    required this.nombre,
    required this.email,
    this.apellido,
    this.sucursalNombre,
  });

  factory SessionUser.fromJson(Map<String, dynamic> json) {
    return SessionUser(
      idUsuario: (json['id_usuario'] as num).toInt(),
      idRol: (json['id_rol'] as num).toInt(),
      idSucursal: (json['id_sucursal'] as num?)?.toInt(),
      nombre: json['nombre'] as String? ?? '',
      apellido: json['apellido'] as String?,
      email: json['email'] as String? ?? '',
      sucursalNombre: json['sucursal_nombre'] as String?,
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'id_usuario': idUsuario,
      'id_rol': idRol,
      'id_sucursal': idSucursal,
      'nombre': nombre,
      'apellido': apellido,
      'email': email,
      'sucursal_nombre': sucursalNombre,
    };
  }
}
