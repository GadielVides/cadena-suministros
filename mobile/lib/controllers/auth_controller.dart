import 'package:flutter/foundation.dart';
import 'package:dio/dio.dart';

import '../models/login_session.dart';
import '../services/auth_service.dart';

class AuthController extends ChangeNotifier {
  AuthController(this._authService);

  final AuthService _authService;

  bool _bootstrapping = true;
  bool _loading = false;
  String? _error;
  LoginSession? _session;

  bool get isBootstrapping => _bootstrapping;
  bool get isLoading => _loading;
  String? get error => _error;
  LoginSession? get session => _session;
  bool get isAuthenticated => _session != null;

  Future<void> bootstrap() async {
    _session = await _authService.restoreSession();
    _bootstrapping = false;
    notifyListeners();
  }

  Future<void> login({
    required String email,
    required String password,
  }) async {
    _loading = true;
    _error = null;
    notifyListeners();

    try {
      _session = await _authService.login(email: email, password: password);
    } catch (error) {
      _error = _messageFromError(error);
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    _loading = true;
    notifyListeners();
    try {
      await _authService.logout();
      _session = null;
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  String _messageFromError(Object error) {
    if (error is DioException) {
      final statusCode = error.response?.statusCode;
      final responseMessage = error.response?.data is Map<String, dynamic>
          ? (error.response?.data as Map<String, dynamic>)['mensaje']?.toString()
          : null;

      if (statusCode == 401 || statusCode == 403) {
        return responseMessage ?? 'Credenciales invalidas';
      }

      if (statusCode != null) {
        return responseMessage ?? 'Error HTTP $statusCode al iniciar sesion';
      }

      return error.message ?? 'No se pudo iniciar sesion';
    }

    final text = error.toString();
    if (text.contains('401')) {
      return 'Credenciales invalidas';
    }
    return text.isNotEmpty ? text : 'No se pudo iniciar sesion';
  }
}
