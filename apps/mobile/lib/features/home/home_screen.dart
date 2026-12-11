import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../state/app_state.dart';
import '../call/call_service.dart';
import '../chat/chat_screen.dart';
import '../rooms/rooms_screen.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  List<dynamic> _callHistory = [];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadCalls());
  }

  Future<void> _loadCalls() async {
    try {
      final history = await context.read<AppState>().api.callHistory();
      if (mounted) setState(() => _callHistory = history);
    } catch (_) {}
  }

  Future<void> _newConversation() async {
    final controller = TextEditingController();
    final query = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Find someone'),
        content: TextField(
          controller: controller,
          keyboardType: TextInputType.emailAddress,
          decoration: const InputDecoration(
            hintText: 'Email or username',
            prefixIcon: Icon(Icons.search),
          ),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancel')),
          FilledButton(
            onPressed: () => Navigator.pop(context, controller.text.trim()),
            child: const Text('Find'),
          ),
        ],
      ),
    );
    if (query == null || query.isEmpty || !mounted) return;

    final state = context.read<AppState>();
    Map<String, dynamic>? user;
    try {
      user = await state.api.search(query);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Search failed: $e')),
        );
      }
      return;
    }
    if (!mounted) return;
    if (user == null) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('No user found with that email or username')),
      );
      return;
    }

    final name = (user['displayName'] ?? 'Contact') as String;
    final handle = (user['username'] != null)
        ? '@${user['username']}'
        : (user['email'] ?? '') as String;
    final userId = user['id'] as String;

    final homeContext = context;
    await showModalBottomSheet(
      context: homeContext,
      builder: (sheetContext) => SafeArea(
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(title: Text(name), subtitle: Text(handle)),
            ListTile(
              leading: const Icon(Icons.chat_bubble_outline),
              title: const Text('Send message'),
              onTap: () async {
                Navigator.pop(sheetContext);
                final cid = await state.startDirectWith(userId);
                if (cid == null || !mounted) return;
                Navigator.push(
                  homeContext,
                  MaterialPageRoute(
                    builder: (_) => ChatScreen(conversationId: cid, title: name),
                  ),
                );
              },
            ),
            ListTile(
              leading: const Icon(Icons.call),
              title: const Text('Voice call'),
              onTap: () {
                Navigator.pop(sheetContext);
                homeContext.read<CallService>().startCall(userId, name);
              },
            ),
            ListTile(
              leading: const Icon(Icons.videocam_outlined),
              title: const Text('Video call'),
              onTap: () {
                Navigator.pop(sheetContext);
                homeContext.read<CallService>().startCall(userId, name, video: true);
              },
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    final myId = state.userId;
    final handle = state.profile?['username'] != null
        ? '@${state.profile!['username']}'
        : (state.profile?['email']?.toString() ?? '');

    return DefaultTabController(
      length: 3,
      child: Scaffold(
        appBar: AppBar(
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(state.profile?['displayName']?.toString() ?? 'YourVoice'),
              if (handle.isNotEmpty)
                Text(handle, style: const TextStyle(fontSize: 12)),
            ],
          ),
          actions: [
            IconButton(onPressed: state.logout, icon: const Icon(Icons.logout)),
          ],
          bottom: const TabBar(
            tabs: [
              Tab(text: 'Chats'),
              Tab(text: 'Calls'),
              Tab(text: 'Rooms'),
            ],
          ),
        ),
        floatingActionButton: FloatingActionButton(
          onPressed: _newConversation,
          child: const Icon(Icons.add_comment_outlined),
        ),
        body: TabBarView(
          children: [
            _ChatsTab(myId: myId),
            _CallsTab(history: _callHistory),
            const RoomsScreen(),
          ],
        ),
      ),
    );
  }
}

class _ChatsTab extends StatelessWidget {
  final String? myId;
  const _ChatsTab({this.myId});

  @override
  Widget build(BuildContext context) {
    final state = context.watch<AppState>();
    if (state.conversations.isEmpty) {
      return const Center(child: Text('No conversations yet'));
    }
    return ListView.separated(
      itemCount: state.conversations.length,
      separatorBuilder: (_, __) => const Divider(height: 1),
      itemBuilder: (context, i) {
        final conv = Map<String, dynamic>.from(state.conversations[i] as Map);
        final members = (conv['members'] as List?) ?? const [];
        String title = (conv['title'] ?? 'Chat') as String;
        for (final m in members) {
          final map = Map<String, dynamic>.from(m as Map);
          if (map['userId'] != myId) {
            title = (Map<String, dynamic>.from(map['user'] as Map)['displayName'] ?? title) as String;
          }
        }
        final online = state.presence[members.firstWhere(
          (m) => (m as Map)['userId'] != myId,
          orElse: () => <String, dynamic>{'userId': ''},
        )['userId']] == true;

        return ListTile(
          leading: CircleAvatar(
            backgroundColor: online ? Colors.green : Colors.grey,
            child: Text((title.isNotEmpty ? title[0] : '?').toUpperCase()),
          ),
          title: Text(title),
          subtitle: Text(online ? 'Online' : 'Offline'),
          onTap: () => Navigator.push(
            context,
            MaterialPageRoute(
              builder: (_) => ChatScreen(conversationId: conv['id'] as String, title: title),
            ),
          ),
        );
      },
    );
  }
}

class _CallsTab extends StatelessWidget {
  final List<dynamic> history;
  const _CallsTab({required this.history});

  @override
  Widget build(BuildContext context) {
    if (history.isEmpty) {
      return const Center(child: Text('No calls yet'));
    }
    return ListView.separated(
      itemCount: history.length,
      separatorBuilder: (_, __) => const Divider(height: 1),
      itemBuilder: (context, i) {
        final c = Map<String, dynamic>.from(history[i] as Map);
        final isVideo = c['type'] == 'VIDEO';
        return ListTile(
          leading: Icon(isVideo ? Icons.videocam_outlined : Icons.call_outlined),
          title: Text(c['status']?.toString() ?? ''),
          subtitle: Text('${c['type']} - ${c['durationSec'] ?? 0}s'),
        );
      },
    );
  }
}
