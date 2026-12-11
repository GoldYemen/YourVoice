/// Build-time / runtime configuration for the app.
///
/// Override these at build time with, for example:
///   flutter build apk --dart-define=API_BASE_URL=https://api.example.com
///   flutter build apk --dart-define=TURN_URL=turn:turn.example.com:3478 \
///                     --dart-define=TURN_USERNAME=yourvoice \
///                     --dart-define=TURN_CREDENTIAL=secret
class AppConfig {
  static const String apiBaseUrl = String.fromEnvironment(
    'API_BASE_URL',
    defaultValue: 'http://10.0.2.2:3000', // Android emulator -> host loopback
  );

  /// REST prefix (matches the gateway's global prefix).
  static String get apiUrl => '$apiBaseUrl/api';

  /// Socket.io realtime namespace.
  static String get realtimeUrl => '$apiBaseUrl/rt';

  /// LiveKit SFU (group rooms). Empty = fall back to the default in the room code.
  static const String livekitUrl =
      String.fromEnvironment('LIVEKIT_URL', defaultValue: '');

  /// TURN relay (greatly improves call success on strict networks).
  static const String turnUrl =
      String.fromEnvironment('TURN_URL', defaultValue: '');
  static const String turnUsername =
      String.fromEnvironment('TURN_USERNAME', defaultValue: '');
  static const String turnCredential =
      String.fromEnvironment('TURN_CREDENTIAL', defaultValue: '');

  static const String appName = 'YourVoice';
}
