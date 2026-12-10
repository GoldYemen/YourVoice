import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'app.dart';
import 'core/api_client.dart';
import 'core/auth_store.dart';
import 'core/socket_service.dart';
import 'features/call/call_service.dart';
import 'state/app_state.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();

  final auth = AuthStore();
  final api = ApiClient(auth);
  final socket = SocketService();
  final call = CallService(socket, api);
  final appState = AppState(auth, api, socket, call);
  appState.bootstrap();

  runApp(
    MultiProvider(
      providers: [
        ChangeNotifierProvider.value(value: appState),
        ChangeNotifierProvider.value(value: call),
      ],
      child: const YourVoiceApp(),
    ),
  );
}
