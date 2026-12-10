/// Build-time / runtime configuration for the app.
///
/// Override these at build time with:
///   flutter run --dart-define=API_BASE_URL=https://api.example.com
class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000', // Android emulator -> host loopback
  );

  /// REST prefix (matches the gateway's global prefix).
  static String get apiUrl => '$apiBaseUrl/api';

  /// Socket.io realtime namespace.
  static String get realtimeUrl => '$apiBaseUrl/rt';

  static const String appName = 'YourVoice';
}
