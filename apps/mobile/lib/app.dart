import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'features/auth/auth_screen.dart';
import 'features/call/call_screens.dart';
import 'features/call/call_service.dart';
import 'features/home/home_screen.dart';
import 'state/app_state.dart';

class YourVoiceApp extends StatelessWidget {
  const YourVoiceApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'YourVoice',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        colorSchemeSeed: const Color(0xFF3D5AFE),
        useMaterial3: true,
      ),
      home: Consumer<AppState>(
        builder: (context, state, _) {
          switch (state.status) {
            case AuthStatus.unknown:
              return const _Splash();
            case AuthStatus.loggedOut:
              return const AuthScreen();
            case AuthStatus.loggedIn:
              return const HomeScreen();
          }
        },
      ),
      // Call UI is layered on top of whatever screen is showing.
      builder: (context, child) {
        return Consumer<CallService>(
          builder: (context, call, __) {
            if (call.state == CallState.incoming) {
              return const IncomingCallScreen();
            }
            if (call.state != CallState.idle) {
              return const CallScreen();
            }
            return child ?? const SizedBox.shrink();
          },
        );
      },
    );
  }
}

class _Splash extends StatelessWidget {
  const _Splash();

  @override
  Widget build(BuildContext context) {
    return const Scaffold(
      body: Center(child: CircularProgressIndicator()),
    );
  }
}
