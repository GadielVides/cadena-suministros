class RoutePointModel {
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

  factory RoutePointModel.fromJson(Map<String, dynamic> json) {
    final timestampValue = json['timestamp'];
    return RoutePointModel(
      timestamp: timestampValue is String
          ? DateTime.parse(timestampValue)
          : DateTime.fromMillisecondsSinceEpoch(
              (json['timestamp_ms'] as num?)?.toInt() ?? DateTime.now().millisecondsSinceEpoch,
            ),
      lat: (json['lat'] as num).toDouble(),
      lng: (json['lng'] as num).toDouble(),
      speed: (json['speed'] as num?)?.toDouble() ?? 0.0,
      calle: json['calle'] as String? ?? '',
      referencia: json['referencia'] as String? ?? '',
      distanciaKm: (json['distancia_km'] as num?)?.toDouble(),
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'timestamp': timestamp.toIso8601String(),
      'timestamp_ms': timestamp.millisecondsSinceEpoch,
      'lat': lat,
      'lng': lng,
      'speed': speed,
      'calle': calle,
      'referencia': referencia,
      if (distanciaKm != null) 'distancia_km': distanciaKm,
    };
  }
}
