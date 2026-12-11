import 'package:flutter/foundation.dart';
import '../core/api_client.dart';
import '../core/auth_store.dart';
import '../core/protocol.dart';
import '../core/socket_service.dart';
import '../features/call/call_service.dart';

enum AuthStatus { unknown, loggedOut, loggedIn }

/// Central application state: auth, realtime connection, chats and presence.
class AppState extends ChangeNotifier {
  final AuthStore auth;
  final ApiClient api;
  final SocketService socket;
  final CallService call;

  AppState(this.auth, this.api, this.socket, this.call);

  AuthStatus status = AuthStatus.unknown;
  Map<String, dynamic>? profile;
  List<dynamic> conversations = [];
  final Map<String, List<dynamic>> messagesByConv = {};
  final Map<String, bool> presence = {};
  final Map<String, bool> typing = {};

  String? get userId => auth.userId;

  Future<void> bootstrap() async {
    await auth.load();
    if (auth.isLoggedIn) {
      await _afterLogin();
    } else {
      status = AuthStatus.loggedOut;
      notifyListeners();
    }
  }

  /// Sign in with an email address and a password.
  Future<void> loginWithEmail({
    required String email,
    required String password,
  }) async {
    final res = await api.login(email: email, password: password);
    await _persistSession(res);
  }

  /// Create a new account, then sign in straight away.
  Future<void> registerWithEmail({
    required String email,
    required String password,
    String? displayName,
  }) async {
    final res = await api.register(
      email: email,
      password: password,
      displayName: displayName,
    );
    await _persistSession(res);
  }

  Future<void> _persistSession(Map<String, dynamic> res) async {
    final tokens = (res['tokens'] as Map).cast<String, dynamic>();
    await auth.save(
      access: tokens['accessToken'] as String,
      refresh: tokens['refreshToken'] as String,
      uid: res['userId'] as String,
    );
    await _afterLogin();
  }

  Future<void> logout() async {
    await auth.clear();
    status = AuthStatus.loggedOut;
    profile = null;
    conversations = [];
    messagesByConv.clear();
    notifyListeners();
  }

  Future<void> _afterLogin() async {
    status = AuthStatus.loggedIn;
    notifyListeners();
    socket.connect(auth.accessToken!);
    socket.events.listen(_onSocket);
    call.init();
    try {
      profile = await api.me();
      await refreshConversations();
    } catch (e) {
      debugPrint('post-login load failed: $e');
    }
    notifyListeners();
  }

  void _onSocket(SocketEvent e) {
    switch (e.name) {
      case ServerEvents.presenceUpdate:
        final d = Map<String, dynamic>.from(e.data as Map);
        presence[d['userId'] as String] = d['online'] == true;
        notifyListeners();
        break;
      case ServerEvents.chatNew:
        final msg = Map<String, dynamic>.from(e.data as Map);
        final cid = msg['conversationId'] as String;
        messagesByConv.putIfAbsent(cid, () => []).insert(0, msg);
        _bumpConversation(cid);
        notifyListeners();
        break;
      case ServerEvents.typing:
        final d = Map<String, dynamic>.from(e.data as Map);
        typing[d['userId'] as String] = d['isTyping'] == true;
        notifyListeners();
        break;
      case ServerEvents.callIncoming:
        // handled by CallService; nothing to do here.
        break;
    }
  }

  void _bumpConversation(String conversationId) {
    final idx = conversations.indexWhere((c) => c['id'] == conversationId);
    if (idx > 0) {
      final item = conversations.removeAt(idx);
      conversations.insert(0, item);
    }
  }

  Future<void> refreshConversations() async {
    conversations = await api.conversations();
    notifyListeners();
  }

  Future<void> openConversation(String conversationId) async {
    messagesByConv[conversationId] = await api.messages(conversationId);
    notifyListeners();
  }

  void sendMessage(String conversationId, String text) {
    socket.emit(ClientEvents.chatSend, {
      'conversationId': conversationId,
      'type': 'TEXT',
      'text': text,
    });
  }

  void setTyping(String conversationId, bool isTyping) {
    socket.emit(ClientEvents.typing, {
      'conversationId': conversationId,
      'isTyping': isTyping,
    });
  }

  Future<String?> startDirectWith(String otherUserId) async {
    final conv = await api.startDirect(otherUserId);
    await refreshConversations();
    return conv['id'] as String?;
  }
}
