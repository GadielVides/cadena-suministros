import '../core/network/api_client.dart';
import '../models/logistica_model.dart';

class LogisticaService {
  LogisticaService._();

  static final LogisticaService instance = LogisticaService._();

  final ApiClient _api = ApiClient.instance;

  Future<List<LogisticaModel>> getActiveByRepartidor(int userId) async {
    final response = await _api.client.get<Map<String, dynamic>>(
      '/logistica/repartidor/$userId',
    );
    final data = (response.data ?? <String, dynamic>{})['data'] as List<dynamic>? ?? const [];
    return data
        .map((item) => LogisticaModel.fromJson(item as Map<String, dynamic>))
        .toList();
  }
}
