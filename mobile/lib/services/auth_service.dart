import 'dart:convert';

import 'package:dio/dio.dart';
import 'package:flutter/foundation.dart';

import '../core/network/api_client.dart';
import '../core/storage/session_store.dart';
import '../models/login_session.dart';
import '../models/session_user.dart';

class AuthService {
  AuthService._();

  static final AuthService instance = AuthService._();

  final ApiClient _api = ApiClient.instance;
  final SessionStore _store = SessionStore.instance;

  Future<void> initialize() => _store.initialize();

  LoginSession? get currentSession => _store.session;
  SessionUser? get currentUser => _store.session?.usuario;
  bool get hasSession => _store.hasSession;

  Future<LoginSession?> restoreSession() async {
    await _store.initialize();
    final session = _store.session;
    if (session == null) {
      return null;
    }

    try {
      final response = await _api.client.get<Map<String, dynamic>>('/auth/me');
      final userJson = ((response.data ?? <String, dynamic>{})['data'] as Map<String, dynamic>?)?['usuario']
          as Map<String, dynamic>?;
      final user = userJson == null ? session.usuario : SessionUser.fromJson(userJson);
      final refreshed = session.copyWith(usuario: user);
      await _store.save(refreshed);
      return refreshed;
    } catch (_) {
      await _store.clear();
      return null;
    }
  }

  Future<LoginSession> login({
    required String email,
    required String password,
  }) async {
    try {
      final response = await _api.publicClient.post<Map<String, dynamic>>(
        '/auth/login',
        data: <String, dynamic>{'email': email, 'password': password},
        options: Options(extra: <String, dynamic>{'skipAuthRefresh': true}),
      );

      final payload = response.data ?? <String, dynamic>{};
      final session = LoginSession.fromJson(payload);
      await _store.save(session);
      return session;
    } on DioException catch (error) {
      final statusCode = error.response?.statusCode;
      final responseData = error.response?.data;
      debugPrint('Login failed: status=$statusCode data=$responseData error=${error.message}');
      rethrow;
    }
  }

  Future<void> logout() async {
    final refreshToken = _store.refreshToken;
    if (refreshToken != null && refreshToken.isNotEmpty) {
      try {
        await _api.client.post(
          '/auth/logout',
          data: <String, dynamic>{'refresh_token': refreshToken},
        );
      } catch (_) {
        // Ignore logout failures and clear local session.
      }
    }

    await _store.clear();
  }

  Future<SessionUser?> me() async {
    final response = await _api.client.get<Map<String, dynamic>>('/auth/me');
    final userJson = ((response.data ?? <String, dynamic>{})['data'] as Map<String, dynamic>?)?['usuario']
        as Map<String, dynamic>?;
    if (userJson == null) {
      return null;
    }
    return SessionUser.fromJson(userJson);
  }

  String? get rawSessionJson {
    final session = _store.session;
    if (session == null) {
      return null;
    }
    return jsonEncode(session.toJson());
  }
}
