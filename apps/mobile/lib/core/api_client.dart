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

  // ---- Auth ----
  Future<Map<String, dynamic>> requestOtp(String phone) async {
    final res = await _dio.post('/auth/otp/request', data: {'phone': phone});
    return (res.data as Map).cast<String, dynamic>();
  }

  Future<Map<String, dynamic>> verifyOtp(String phone, String code, {String? displayName}) async {
    final res = await _dio.post('/auth/otp/verify', data: {
      'phone': phone,
      'code': code,
      if (displayName != null) 'displayName': displayName,
    });
    return (res.data as Map).cast<String, dynamic>();
  }

  // ---- Users ----
  Future<Map<String, dynamic>> me() async {
    final res = await _dio.get('/users/me');
    return (res.data as Map).cast<String, dynamic>();
  }

  Future<Map<String, dynamic>?> searchByPhone(String phone) async {
    final res = await _dio.get('/users/search', queryParameters: {'phone': phone});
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
    final uploadUrl = signed['uploadUrl'] as String;
    await Dio().put(
      uploadUrl,
      data: Stream.fromIterable([bytes]),
      options: Options(headers: {'Content-Type': contentType}),
    );
    return signed['publicUrl'] as String;
  }
}
