import 'package:equatable/equatable.dart';

/// Punto de ruta puro, sin dependencias Firebase.
class RoutePointModel extends Equatable {
  final DateTime timestamp;
  final double lat;
  final double lng;
  final double speed;
  final String calle;
  final String referencia;
  final double? distanciaKm;

  const RoutePointModel({
    required this.timestamp,
    required this.lat,
    required this.lng,
    this.speed = 0.0,
    this.calle = '',
    this.referencia = '',
    this.distanciaKm,
  });

  factory RoutePointModel.fromMap(Map<String, dynamic> map) {
    final rawTimestamp = map['timestamp'];
    final timestamp = rawTimestamp is String
        ? DateTime.tryParse(rawTimestamp) ?? DateTime.now()
        : rawTimestamp is DateTime
            ? rawTimestamp
            : DateTime.fromMillisecondsSinceEpoch(
                (map['timestamp_ms'] as num?)?.toInt() ?? DateTime.now().millisecondsSinceEpoch,
              );

    return RoutePointModel(
      timestamp: timestamp,
      lat: (map['lat'] as num).toDouble(),
      lng: (map['lng'] as num).toDouble(),
      speed: (map['speed'] as num?)?.toDouble() ?? 0.0,
      calle: map['calle'] as String? ?? '',
      referencia: map['referencia'] as String? ?? '',
      distanciaKm: (map['distanciaKm'] as num?)?.toDouble() ??
          (map['distancia_km'] as num?)?.toDouble(),
    );
  }

  Map<String, dynamic> toMap() {
    return <String, dynamic>{
      'timestamp': timestamp.toIso8601String(),
      'timestamp_ms': timestamp.millisecondsSinceEpoch,
      'lat': lat,
      'lng': lng,
      'speed': speed,
      'calle': calle,
      'referencia': referencia,
      if (distanciaKm != null) 'distanciaKm': distanciaKm,
    };
  }

  RoutePointModel copyWith({
    DateTime? timestamp,
    double? lat,
    double? lng,
    double? speed,
    String? calle,
    String? referencia,
    double? distanciaKm,
  }) {
    return RoutePointModel(
      timestamp: timestamp ?? this.timestamp,
      lat: lat ?? this.lat,
      lng: lng ?? this.lng,
      speed: speed ?? this.speed,
      calle: calle ?? this.calle,
      referencia: referencia ?? this.referencia,
      distanciaKm: distanciaKm ?? this.distanciaKm,
    );
  }

  @override
  List<Object?> get props => [
        timestamp,
        lat,
        lng,
        speed,
        calle,
        referencia,
        distanciaKm,
      ];

  @override
  String toString() {
    return 'RoutePointModel(timestamp: $timestamp, lat: $lat, lng: $lng, speed: $speed, calle: $calle, referencia: $referencia, distanciaKm: $distanciaKm)';
  }
}
