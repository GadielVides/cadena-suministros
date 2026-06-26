import 'dart:convert';

import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import '../../models/login_session.dart';

class SessionStore {
  SessionStore._();

  static final SessionStore instance = SessionStore._();

  static const String _tokenKey = 'cs_mobile_token';
  static const String _refreshTokenKey = 'cs_mobile_refresh_token';
  static const String _userKey = 'cs_mobile_user';

  final FlutterSecureStorage _storage = const FlutterSecureStorage();

  LoginSession? _session;
  bool _initialized = false;

  bool get isInitialized => _initialized;
  LoginSession? get session => _session;
  String? get token => _session?.token;
  String? get refreshToken => _session?.refreshToken;
  bool get hasSession => _session != null;

  Future<void> initialize() async {
    if (_initialized) {
      return;
    }

    final token = await _storage.read(key: _tokenKey);
    final refreshToken = await _storage.read(key: _refreshTokenKey);
    final userRaw = await _storage.read(key: _userKey);

    if (token != null && refreshToken != null && userRaw != null) {
      _session = LoginSession.fromJson(
        <String, dynamic>{
          'token': token,
          'refresh_token': refreshToken,
          'usuario': jsonDecode(userRaw) as Map<String, dynamic>,
        },
      );
    }

    _initialized = true;
  }

  Future<void> reload() async {
    final token = await _storage.read(key: _tokenKey);
    final refreshToken = await _storage.read(key: _refreshTokenKey);
    final userRaw = await _storage.read(key: _userKey);

    if (token != null && refreshToken != null && userRaw != null) {
      _session = LoginSession.fromJson(
        <String, dynamic>{
          'token': token,
          'refresh_token': refreshToken,
          'usuario': jsonDecode(userRaw) as Map<String, dynamic>,
        },
      );
    } else {
      _session = null;
    }
  }

  Future<void> save(LoginSession session) async {
    _session = session;
    await _storage.write(key: _tokenKey, value: session.token);
    await _storage.write(key: _refreshTokenKey, value: session.refreshToken);
    await _storage.write(
      key: _userKey,
      value: jsonEncode(session.usuario.toJson()),
    );
  }

  Future<void> updateAccessToken(String token) async {
    final current = _session;
    if (current == null) {
      return;
    }

    _session = current.copyWith(token: token);
    await _storage.write(key: _tokenKey, value: token);
  }

  Future<void> clear() async {
    _session = null;
    await _storage.delete(key: _tokenKey);
    await _storage.delete(key: _refreshTokenKey);
    await _storage.delete(key: _userKey);
  }
}
