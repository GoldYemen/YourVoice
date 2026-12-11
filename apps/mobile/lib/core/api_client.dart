import 'package:dio/dio.dart';
import 'auth_store.dart';
import 'config.dart';

/// Thin REST client for the YourVoice gateway.
class ApiClient {
  final AuthStore auth;
  late final Dio _dio;

  ApiClient(this.auth) {
    _dio = Dio(
      BaseOptions(
        baseUrl: AppConfig.apiUrl,
        connectTimeout: const Duration(seconds: 15),
        receiveTimeout: const Duration(seconds: 30),
        headers: {'Content-Type': 'application/json'},
      ),
    );
    _dio.interceptors.add(
      InterceptorsWrapper(
        onRequest: (options, handler) {
          final token = auth.accessToken;
          if (token != null) {
            options.headers['Authorization'] = 'Bearer $token';
          }
          handler.next(options);
        },
      ),
    );
  }

  // ---- Auth (email + password) ----

  Future<Map<String, dynamic>> register({
    required String email,
    required String password,
    String? displayName,
  }) async {
    final res = await _dio.post('/auth/register', data: {
      'email': email,
      'password': password,
      if (displayName != null && displayName.trim().isNotEmpty)
        'displayName': displayName.trim(),
    });
    return (res.data as Map).cast<String, dynamic>();
  }

  Future<Map<String, dynamic>> login({
    required String email,
    required String password,
  }) async {
    final res = await _dio.post('/auth/login', data: {
      'email': email,
      'password': password,
    });
    return (res.data as Map).cast<String, dynamic>();
  }

  // ---- Users ----

  Future<Map<String, dynamic>> me() async {
    final res = await _dio.get('/users/me');
    return (res.data as Map).cast<String, dynamic>();
  }

  /// Find a contact by email address, @username, or phone number.
  Future<Map<String, dynamic>?> search(String query) async {
    final res = await _dio.get('/users/search', queryParameters: {'q': query});
    if (res.data == null) return null;
    return (res.data as Map).cast<String, dynamic>();
  }

  // ---- Conversations ----

  Future<List<dynamic>> conversations() async {
    final res = await _dio.get('/conversations');
    return res.data as List<dynamic>;
  }

  Future<Map<String, dynamic>> startDirect(String userId) async {
    final res = await _dio.post('/conversations/direct', data: {'userId': userId});
    return (res.data as Map).cast<String, dynamic>();
  }

  Future<List<dynamic>> messages(String conversationId) async {
    final res = await _dio.get('/conversations/$conversationId/messages');
    return res.data as List<dynamic>;
  }

  // ---- Calls history ----

  Future<List<dynamic>> callHistory() async {
    final res = await _dio.get('/calls');
    return res.data as List<dynamic>;
  }

  // ---- Group rooms (LiveKit) ----

  Future<Map<String, dynamic>> livekitToken(String roomName) async {
    final res = await _dio.post('/livekit/token', data: {'roomName': roomName});
    return (res.data as Map).cast<String, dynamic>();
  }

  // ---- Media ----

  Future<Map<String, dynamic>> uploadUrl(String filename, String contentType) async {
    final res = await _dio.post('/media/upload-url', data: {
      'filename': filename,
      'contentType': contentType,
    });
    return (res.data as Map).cast<String, dynamic>();
  }

  /// Uploads bytes straight to object storage using the pre-signed URL.
  Future<String> uploadBytes(String filename, String contentType, List<int> bytes) async {
    final signed = await uploadUrl(filename, contentType);
    final putUrl = signed['uploadUrl'] as String;
    await Dio().put(
      putUrl,
      data: Stream.fromIterable([bytes]),
      options: Options(headers: {'Content-Type': contentType}),
    );
    return signed['publicUrl'] as String;
  }

  /// Turns a network / server error into a short message the user can act on.
  static String errorMessage(Object error) {
    if (error is DioException) {
      final data = error.response?.data;
      if (data is Map && data['message'] != null) {
        final message = data['message'];
        if (message is List) return message.join(', ');
        return message.toString();
      }
      if (error.response?.statusCode == 401) return 'Wrong email or password.';
      if (error.response?.statusCode == 409) {
        return 'This email is already registered.';
      }
      switch (error.type) {
        case DioExceptionType.connectionTimeout:
        case DioExceptionType.connectionError:
        case DioExceptionType.receiveTimeout:
        case DioExceptionType.sendTimeout:
          return 'Cannot reach the server. Check your internet connection.';
        default:
          break;
      }
    }
    return 'Something went wrong. Please try again.';
  }
}
