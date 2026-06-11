import '../core/network/api_client.dart';

class TrackingGpsService {
  TrackingGpsService._();

  static final TrackingGpsService instance = TrackingGpsService._();

  final ApiClient _api = ApiClient.instance;

  Future<void> upsertLocation({
    required double latitud,
    required double longitud,
    double? velocidad,
    double? bateria,
    int? idLogistica,
  }) async {
    await _api.client.put(
      '/tracking-gps',
      data: <String, dynamic>{
        'latitud': latitud,
        'longitud': longitud,
        'velocidad': velocidad,
        'bateria': bateria,
        'id_logistica': idLogistica,
      },
    );
  }
}
