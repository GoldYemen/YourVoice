import 'dart:async';
import 'package:socket_io_client/socket_io_client.dart' as IO;
import 'config.dart';
import 'protocol.dart';

class SocketEvent {
  final String name;
  final dynamic data;
  SocketEvent(this.name, this.data);
}

/// Wraps the socket.io connection and exposes a single event stream.
class SocketService {
  IO.Socket? _socket;
  final _controller = StreamController<SocketEvent>.broadcast();

  Stream<SocketEvent> get events => _controller.stream;
  bool get isConnected => _socket?.connected ?? false;

  static const _inbound = [
    ServerEvents.presenceUpdate,
    ServerEvents.chatNew,
    ServerEvents.chatRead,
    ServerEvents.typing,
    ServerEvents.callIncoming,
    ServerEvents.callAccepted,
    ServerEvents.callRejected,
    ServerEvents.callCancelled,
    ServerEvents.callEnded,
    ServerEvents.webrtcOffer,
    ServerEvents.webrtcAnswer,
    ServerEvents.webrtcIce,
  ];

  void connect(String token) {
    _socket?.dispose();
    _socket = IO.io(
      AppConfig.realtimeUrl,
      IO.OptionBuilder()
          .setTransports(['websocket'])
          .disableAutoConnect()
          .setAuth({'token': token})
          .enableReconnection()
          .build(),
    );
    for (final name in _inbound) {
      _socket!.on(name, (data) => _controller.add(SocketEvent(name, data)));
    }
    _socket!.connect();
  }

  void emit(String event, Map<String, dynamic> data) {
    _socket?.emit(event, data);
  }

  /// Emits an event and waits for the server acknowledgement.
  Future<dynamic> emitWithAck(String event, Map<String, dynamic> data) {
    final completer = Completer<dynamic>();
    _socket?.emitWithAck(event, data, ack: (response) => completer.complete(response));
    return completer.future.timeout(
      const Duration(seconds: 8),
      onTimeout: () => {'ok': false, 'error': 'timeout'},
    );
  }

  void dispose() {
    _socket?.dispose();
    _controller.close();
  }
}
