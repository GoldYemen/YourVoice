import 'package:flutter/material.dart';
import 'package:flutter_webrtc/flutter_webrtc.dart';
import 'package:provider/provider.dart';
import 'call_service.dart';

/// Full-screen ringing UI shown when someone calls us.
class IncomingCallScreen extends StatelessWidget {
  const IncomingCallScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final call = context.watch<CallService>();
    return Scaffold(
      backgroundColor: const Color(0xFF10131A),
      body: SafeArea(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.spaceEvenly,
          children: [
            Column(
              children: [
                const CircleAvatar(radius: 56, child: Icon(Icons.person, size: 56)),
                const SizedBox(height: 16),
                Text(call.peerName ?? 'Unknown',
                    style: Theme.of(context).textTheme.headlineSmall),
                const SizedBox(height: 8),
                Text(call.isVideo ? 'Incoming video call' : 'Incoming voice call'),
              ],
            ),
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceEvenly,
              children: [
                _CircleAction(
                  color: Colors.red,
                  icon: Icons.call_end,
                  label: 'Decline',
                  onTap: call.rejectCall,
                ),
                _CircleAction(
                  color: Colors.green,
                  icon: call.isVideo ? Icons.videocam : Icons.call,
                  label: 'Accept',
                  onTap: call.acceptCall,
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

/// Active call UI (outgoing, connecting, or connected).
class CallScreen extends StatefulWidget {
  const CallScreen({super.key});

  @override
  State<CallScreen> createState() => _CallScreenState();
}

class _CallScreenState extends State<CallScreen> {
  final RTCVideoRenderer _local = RTCVideoRenderer();
  final RTCVideoRenderer _remote = RTCVideoRenderer();
  late final CallService _call;
  bool _ready = false;

  @override
  void initState() {
    super.initState();
    _call = context.read<CallService>();
    _call.addListener(_sync);
    _init();
  }

  Future<void> _init() async {
    await _local.initialize();
    await _remote.initialize();
    _ready = true;
    _sync();
  }

  void _sync() {
    if (_ready) {
      if (_call.localStream != null && _local.srcObject != _call.localStream) {
        _local.srcObject = _call.localStream;
      }
      if (_call.remoteStream != null && _remote.srcObject != _call.remoteStream) {
        _remote.srcObject = _call.remoteStream;
      }
    }
    if (mounted) setState(() {});
  }

  @override
  void dispose() {
    _call.removeListener(_sync);
    _local.dispose();
    _remote.dispose();
    super.dispose();
  }

  String get _statusLabel {
    switch (_call.state) {
      case CallState.outgoing:
        return 'Ringing...';
      case CallState.connecting:
        return 'Connecting...';
      case CallState.connected:
        return 'Connected';
      default:
        return '';
    }
  }

  @override
  Widget build(BuildContext context) {
    final hasRemoteVideo = _call.isVideo && _call.remoteStream != null;
    return Scaffold(
      backgroundColor: const Color(0xFF10131A),
      body: SafeArea(
        child: Stack(
          children: [
            Positioned.fill(
              child: hasRemoteVideo
                  ? RTCVideoView(_remote, objectFit: RTCVideoViewObjectFit.RTCVideoViewObjectFitCover)
                  : Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        const CircleAvatar(radius: 64, child: Icon(Icons.person, size: 64)),
                        const SizedBox(height: 20),
                        Text(_call.peerName ?? 'Unknown',
                            style: Theme.of(context).textTheme.headlineSmall),
                      ],
                    ),
            ),
            Positioned(
              top: 12,
              left: 0,
              right: 0,
              child: Center(
                child: Text(_statusLabel, style: const TextStyle(fontSize: 16)),
              ),
            ),
            if (_call.isVideo && _call.localStream != null)
              Positioned(
                top: 12,
                right: 12,
                width: 110,
                height: 160,
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(12),
                  child: RTCVideoView(
                    _local,
                    mirror: true,
                    objectFit: RTCVideoViewObjectFit.RTCVideoViewObjectFitCover,
                  ),
                ),
              ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 32,
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceEvenly,
                children: [
                  _CircleAction(
                    color: _call.micMuted ? Colors.white24 : Colors.white12,
                    icon: _call.micMuted ? Icons.mic_off : Icons.mic,
                    label: 'Mute',
                    onTap: _call.toggleMic,
                  ),
                  _CircleAction(
                    color: Colors.red,
                    icon: Icons.call_end,
                    label: 'End',
                    onTap: _call.endCall,
                  ),
                  if (_call.isVideo)
                    _CircleAction(
                      color: _call.camOff ? Colors.white24 : Colors.white12,
                      icon: _call.camOff ? Icons.videocam_off : Icons.videocam,
                      label: 'Camera',
                      onTap: _call.toggleCamera,
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CircleAction extends StatelessWidget {
  final Color color;
  final IconData icon;
  final String label;
  final VoidCallback onTap;

  const _CircleAction({
    required this.color,
    required this.icon,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(36),
          child: Container(
            width: 72,
            height: 72,
            decoration: BoxDecoration(color: color, shape: BoxShape.circle),
            child: Icon(icon, size: 30, color: Colors.white),
          ),
        ),
        const SizedBox(height: 8),
        Text(label),
      ],
    );
  }
}
