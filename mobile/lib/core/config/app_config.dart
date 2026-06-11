class AppConfig {
  static const String apiUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'http://10.0.2.2:3000/api/v1',
  );

  static const String appName = 'Cadena de Suministros';
  static const int repartidorRoleId = 4;
}
