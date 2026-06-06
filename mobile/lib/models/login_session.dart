import 'session_user.dart';

class LoginSession {
  final String token;
  final String refreshToken;
  final SessionUser usuario;

  const LoginSession({
    required this.token,
    required this.refreshToken,
    required this.usuario,
  });

  factory LoginSession.fromJson(Map<String, dynamic> json) {
    final data = (json['data'] as Map<String, dynamic>?) ?? json;
    final userJson = (data['usuario'] as Map<String, dynamic>?) ?? <String, dynamic>{};

    return LoginSession(
      token: data['token'] as String? ?? '',
      refreshToken: data['refresh_token'] as String? ?? '',
      usuario: SessionUser.fromJson(userJson),
    );
  }

  Map<String, dynamic> toJson() {
    return <String, dynamic>{
      'token': token,
      'refresh_token': refreshToken,
      'usuario': usuario.toJson(),
    };
  }

  LoginSession copyWith({
    String? token,
    String? refreshToken,
    SessionUser? usuario,
  }) {
    return LoginSession(
      token: token ?? this.token,
      refreshToken: refreshToken ?? this.refreshToken,
      usuario: usuario ?? this.usuario,
    );
  }
}
