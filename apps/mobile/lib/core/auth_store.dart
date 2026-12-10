import 'package:flutter_secure_storage/flutter_secure_storage.dart';

/// Persists the JWT tokens and the current user id between launches.
class AuthStore {
  static const _kAccess = 'access_token';
  static const _kRefresh = 'refresh_token';
  static const _kUserId = 'user_id';

  final FlutterSecureStorage _storage = const FlutterSecureStorage();

  String? accessToken;
  String? refreshToken;
  String? userId;

  Future<void> load() async {
    accessToken = await _storage.read(key: _kAccess);
    refreshToken = await _storage.read(key: _kRefresh);
    userId = await _storage.read(key: _kUserId);
  }

  bool get isLoggedIn => accessToken != null && userId != null;

  Future<void> save({
    required String access,
    required String refresh,
    required String uid,
  }) async {
    accessToken = access;
    refreshToken = refresh;
    userId = uid;
    await _storage.write(key: _kAccess, value: access);
    await _storage.write(key: _kRefresh, value: refresh);
    await _storage.write(key: _kUserId, value: uid);
  }

  Future<void> clear() async {
    accessToken = null;
    refreshToken = null;
    userId = null;
    await _storage.deleteAll();
  }
}
