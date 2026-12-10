import 'package:flutter/material.dart';
import 'package:livekit_client/livekit_client.dart' as lk;
import 'package:provider/provider.dart';
import '../../state/app_state.dart';

/// Group rooms backed by the LiveKit SFU (many participants per room).
class RoomsScreen extends StatefulWidget {
  const RoomsScreen({super.key});

  @override
  State<RoomsScreen> createState() => _RoomsScreenState();
}

class _RoomsScreenState extends State<RoomsScreen> {
  final _roomName = TextEditingController();
  lk.Room? _room;
  bool _video = true;
  bool _joining = false;

  @override
  void dispose() {
    _roomName.dispose();
    _leave();
    super.dispose();
  }

  Future<void> _join() async {
    final name = _roomName.text.trim();
    if (name.isEmpty) return;
    setState(() => _joining = true);
    try {
      final state = context.read<AppState>();
      final res = await state.api.livekitToken(name);
      final room = lk.Room();
      await room.connect(res['url'] as String, res['token'] as String);
      await room.localParticipant?.setMicrophoneEnabled(true);
      await room.localParticipant?.setCameraEnabled(_video);
      room.addListener(_onRoomChanged);
      setState(() => _room = room);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text('Join failed: $e')));
      }
    } finally {
      if (mounted) setState(() => _joining = false);
    }
  }

  void _onRoomChanged() {
    if (mounted) setState(() {});
  }

  Future<void> _leave() async {
    final room = _room;
    _room = null;
    if (room != null) {
      room.removeListener(_onRoomChanged);
      await room.disconnect();
    }
  }

  lk.VideoTrack? _videoTrack(lk.Participant p) {
    for (final pub in p.videoTrackPublications) {
      if (pub.subscribed && pub.track != null) {
        return pub.track as lk.VideoTrack;
      }
    }
    return null;
  }

  @override
  Widget build(BuildContext context) {
    final room = _room;
    if (room == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('Join or create a group room'),
              const SizedBox(height: 16),
              TextField(
                controller: _roomName,
                decoration: const InputDecoration(
                  labelText: 'Room name',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 12),
              SwitchListTile(
                value: _video,
                onChanged: (v) => setState(() => _video = v),
                title: const Text('Camera on'),
              ),
              const SizedBox(height: 12),
              FilledButton.icon(
                onPressed: _joining ? null : _join,
                icon: const Icon(Icons.meeting_room_outlined),
                label: Text(_joining ? 'Joining...' : 'Join room'),
              ),
            ],
          ),
        ),
      );
    }

    final participants = <lk.Participant>[
      if (room.localParticipant != null) room.localParticipant!,
      ...room.remoteParticipants.values,
    ];

    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.all(12),
          child: Row(
            children: [
              Expanded(
                child: Text('${_roomName.text}  -  ${participants.length} people',
                    style: Theme.of(context).textTheme.titleMedium),
              ),
              FilledButton.tonalIcon(
                onPressed: () async {
                  await _leave();
                  if (mounted) setState(() {});
                },
                icon: const Icon(Icons.call_end),
                label: const Text('Leave'),
              ),
            ],
          ),
        ),
        Expanded(
          child: GridView.count(
            crossAxisCount: participants.length > 1 ? 2 : 1,
            padding: const EdgeInsets.all(8),
            mainAxisSpacing: 8,
            crossAxisSpacing: 8,
            children: participants.map((p) {
              final track = _videoTrack(p);
              return Container(
                decoration: BoxDecoration(
                  color: Colors.black26,
                  borderRadius: BorderRadius.circular(12),
                ),
                clipBehavior: Clip.antiAlias,
                child: track != null
                    ? lk.VideoTrackRenderer(track, fit: VideoViewFit.cover)
                    : Center(child: Text(p.identity)),
              );
            }).toList(),
          ),
        ),
      ],
    );
  }
}
