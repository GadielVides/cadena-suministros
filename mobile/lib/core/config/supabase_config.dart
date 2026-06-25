import 'package:supabase_flutter/supabase_flutter.dart';

class SupabaseConfig {
  static const String url = String.fromEnvironment(
    'SUPABASE_URL',
    defaultValue: '',
  );

  static const String anonKey = String.fromEnvironment(
    'SUPABASE_ANON_KEY',
    defaultValue: '',
  );

  static SupabaseClient? _client;

  static SupabaseClient get client {
    final existing = _client;
    if (existing != null) {
      return existing;
    }

    if (url.isEmpty || anonKey.isEmpty) {
      throw StateError(
        'SUPABASE_URL y SUPABASE_ANON_KEY requeridos para tracking',
      );
    }

    _client = SupabaseClient(url, anonKey);
    return _client!;
  }
}
