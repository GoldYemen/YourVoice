import 'dart:async';
import 'package:flutter/foundation.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';
import '../../core/api_client.dart';
import '../../core/config.dart';
import '../../core/protocol.dart';
import '../../core/socket_service.dart';

enum CallState { idle, outgoing, incoming, connecting, connected, ended }

/// Owns the 1:1 WebRTC session and the call signaling state machine.
///
/// Signaling:   call:invite -> call:incoming -> call:accept -> call:accepted
/// Negotiation: webrtc:offer -> webrtc:answer -> webrtc:ice (both ways)
class CallService extends ChangeNotifier {
  final SocketService socket;
  final ApiClient api;

  CallState state = CallState.idle;
  String? callId;
  String? peerId;
  String? peerName;
  bool isVideo = false;
  bool micMuted = false;
  bool camOff = false;

  RTCPeerConnection? _pc;
  MediaStream? localStream;
  MediaStream? remoteStream;
  StreamSubscription<SocketEvent>? _sub;
  final List<RTCIceCandidate> _pendingCandidates = [];

  CallService(this.socket, this.api);

  /// ICE servers for 1:1 WebRTC calls.
  ///
  /// STUN always included; TURN is added when the build was configured with
  /// TURN_URL / TURN_USERNAME / TURN_CREDENTIAL (strongly recommended for
  /// real-world calls, since many mobile networks require a relay).
  Map<String, dynamic> get _iceServers {
    final servers = <Map<String, dynamic>>[
      {'urls': 'stun:stun.l.google.com:19302'},
      {'urls': 'stun:stun1.l.google.com:19302'},
    ];
    if (AppConfig.turnUrl.isNotEmpty) {
      servers.add({
        'urls': AppConfig.turnUrl,
        'username': AppConfig.turnUsername,
        'credential': AppConfig.turnCredential,
      });
    }
    return {'iceServers': servers, 'sdpSemantics': 'unified-plan'};
  }

  void init() {
    _sub = socket.events.listen(_onEvent);
  }

  // ------------------------------- OUTGOING -------------------------------

  Future<void> startCall(String peerId, String peerName, {bool video = false}) async {
    this.peerId = peerId;
    this.peerName = peerName;
    this.isVideo = video;
    final ack = await socket.emitWithAck(ClientEvents.callInvite, {
      'calleeId': peerId,
      'type': video ? 'VIDEO' : 'AUDIO',
    });
    if (ack is Map && ack['ok'] == true) {
      callId = ack['callId'] as String;
      state = CallState.outgoing;
      notifyListeners();
    }
  }

  // ------------------------------- INCOMING -------------------------------

  Future<void> acceptCall() async {
    if (callId == null) return;
    await socket.emitWithAck(ClientEvents.callAccept, {'callId': callId});
    state = CallState.connecting;
    notifyListeners();
    await _prepareMedia();
    await _createPeerConnection();
  }

  void rejectCall() {
    if (callId != null) socket.emit(ClientEvents.callReject, {'callId': callId});
    _teardown();
  }

  Future<void> endCall() async {
    if (callId != null) {
      final event = state == CallState.outgoing
          ? ClientEvents.callCancel
          : ClientEvents.callEnd;
      socket.emit(event, {'callId': callId});
    }
    _teardown();
  }

  // -------------------------- MEDIA / CONTROLS ----------------------------

  Future<void> _prepareMedia() async {
    final constraints = {
      'audio': true,
      'video': isVideo
          ? {'facingMode': 'user', 'width': 1280, 'height': 720}
          : false,
    };
    localStream = await navigator.mediaDevices.getUserMedia(constraints);
  }

  Future<void> _createPeerConnection() async {
    _pc = await createPeerConnection(_iceServers);
    _pc!.onIceCandidate = (candidate) {
      if (candidate.candidate != null) {
        socket.emit(ClientEvents.webrtcIce, {
          'callId': callId,
          'toUserId': peerId,
          'candidate': {
            'candidate': candidate.candidate,
            'sdpMid': candidate.sdpMid,
            'sdpMLineIndex': candidate.sdpMLineIndex,
          },
        });
      }
    };
    _pc!.onTrack = (event) {
      if (event.streams.isNotEmpty) {
        remoteStream = event.streams[0];
        notifyListeners();
      }
    };
    _pc!.onConnectionState = (s) {
      if (s == RTCPeerConnectionState.RTCPeerConnectionStateConnected) {
        state = CallState.connected;
        notifyListeners();
      }
    };
    for (final track in localStream!.getTracks()) {
      await _pc!.addTrack(track, localStream!);
    }
    notifyListeners();
  }

  void toggleMic() {
    micMuted = !micMuted;
    for (final t in localStream?.getAudioTracks() ?? []) {
      t.enabled = !micMuted;
    }
    notifyListeners();
  }

  void toggleCamera() {
    camOff = !camOff;
    for (final t in localStream?.getVideoTracks() ?? []) {
      t.enabled = !camOff;
    }
    notifyListeners();
  }

  // ------------------------------ SIGNALING -------------------------------

  Future<void> _onEvent(SocketEvent event) async {
    switch (event.name) {
      case ServerEvents.callIncoming:
        final d = Map<String, dynamic>.from(event.data as Map);
        callId = d['callId'] as String;
        peerId = d['from'] as String;
        peerName = (d['fromName'] ?? 'Unknown') as String;
        isVideo = d['type'] == 'VIDEO';
        state = CallState.incoming;
        notifyListeners();
        break;
      case ServerEvents.callAccepted:
        state = CallState.connecting;
        notifyListeners();
        await _prepareMedia();
        await _createPeerConnection();
        await _sendOffer();
        break;
      case ServerEvents.callRejected:
      case ServerEvents.callCancelled:
      case ServerEvents.callEnded:
        _teardown();
        break;
      case ServerEvents.webrtcOffer:
        await _handleOffer(Map<String, dynamic>.from(event.data as Map));
        break;
      case ServerEvents.webrtcAnswer:
        await _handleAnswer(Map<String, dynamic>.from(event.data as Map));
        break;
      case ServerEvents.webrtcIce:
        await _handleIce(Map<String, dynamic>.from(event.data as Map));
        break;
    }
  }

  Future<void> _sendOffer() async {
    final offer = await _pc!.createOffer();
    await _pc!.setLocalDescription(offer);
    socket.emit(ClientEvents.webrtcOffer, {
      'callId': callId,
      'toUserId': peerId,
      'sdp': offer.toMap(),
    });
  }

  Future<void> _handleOffer(Map<String, dynamic> data) async {
    if (_pc == null) {
      peerId = data['from'] as String;
      await _prepareMedia();
      await _createPeerConnection();
    }
    final sdp = Map<String, dynamic>.from(data['sdp'] as Map);
    await _pc!.setRemoteDescription(
      RTCSessionDescription(sdp['sdp'] as String, sdp['type'] as String),
    );
    for (final c in _pendingCandidates) {
      await _pc!.addCandidate(c);
    }
    _pendingCandidates.clear();
    final answer = await _pc!.createAnswer();
    await _pc!.setLocalDescription(answer);
    socket.emit(ClientEvents.webrtcAnswer, {
      'callId': callId,
      'toUserId': peerId,
      'sdp': answer.toMap(),
    });
  }

  Future<void> _handleAnswer(Map<String, dynamic> data) async {
    final sdp = Map<String, dynamic>.from(data['sdp'] as Map);
    await _pc?.setRemoteDescription(
      RTCSessionDescription(sdp['sdp'] as String, sdp['type'] as String),
    );
  }

  Future<void> _handleIce(Map<String, dynamic> data) async {
    final c = Map<String, dynamic>.from(data['candidate'] as Map);
    final candidate = RTCIceCandidate(
      c['candidate'] as String?,
      c['sdpMid'] as String?,
      c['sdpMLineIndex'] as int?,
    );
    if (_pc == null) {
      _pendingCandidates.add(candidate);
    } else {
      await _pc!.addCandidate(candidate);
    }
  }

  void _teardown() {
    _pc?.close();
    _pc = null;
    localStream?.getTracks().forEach((t) => t.stop());
    localStream = null;
    remoteStream = null;
    _pendingCandidates.clear();
    state = CallState.idle;
    callId = null;
    peerId = null;
    peerName = null;
    micMuted = false;
    camOff = false;
    notifyListeners();
  }

  @override
  void dispose() {
    _sub?.cancel();
    _teardown();
    super.dispose();
  }
}
