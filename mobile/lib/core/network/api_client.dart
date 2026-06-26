import 'package:dio/dio.dart';

import '../config/app_config.dart';
import '../storage/session_store.dart';

class ApiClient {
  ApiClient._() {
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) async {
          await SessionStore.instance.reload();
          final token = SessionStore.instance.token;
          if (token != null && token.isNotEmpty) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
        onError: (error, handler) async {
          final request = error.requestOptions;
          final shouldSkipRefresh =
              request.extra['skipAuthRefresh'] == true ||
              request.path.contains('/auth/login') ||
              request.path.contains('/auth/refresh');

          if (error.response?.statusCode != 401 ||
              shouldSkipRefresh ||
              request.extra['retried'] == true) {
            handler.next(error);
            return;
          }

          await SessionStore.instance.reload();
          final refreshToken = SessionStore.instance.refreshToken;
          if (refreshToken == null || refreshToken.isEmpty) {
            handler.next(error);
            return;
          }

          try {
            final refreshed = await _refreshClient.post<Map<String, dynamic>>(
              '/auth/refresh',
              data: {'refresh_token': refreshToken},
              options: Options(extra: {'skipAuthRefresh': true}),
            );

            final data = refreshed.data ?? <String, dynamic>{};
            final nextToken = (data['data'] as Map<String, dynamic>?)?['token'] as String?;

            if (nextToken == null || nextToken.isEmpty) {
              handler.next(error);
              return;
            }

            await SessionStore.instance.updateAccessToken(nextToken);
            final retryOptions = request.copyWith(
              headers: <String, dynamic>{
                ...request.headers,
                'Authorization': 'Bearer $nextToken',
              },
              extra: <String, dynamic>{
                ...request.extra,
                'retried': true,
              },
            );

            final response = await _dio.fetch(retryOptions);
            handler.resolve(response);
          } catch (_) {
            await SessionStore.instance.clear();
            handler.next(error);
          }
        },
      ),
    );
  }

  static final ApiClient instance = ApiClient._();

  final Dio _dio = Dio(
    BaseOptions(
      baseUrl: AppConfig.apiUrl,
      contentType: 'application/json',
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 15),
    ),
  );

  final Dio _refreshClient = Dio(
    BaseOptions(
      baseUrl: AppConfig.apiUrl,
      contentType: 'application/json',
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 15),
    ),
  );

  Dio get client => _dio;
  Dio get publicClient => _refreshClient;
}
