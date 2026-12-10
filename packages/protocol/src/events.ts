// -----------------------------------------------------------------------------
// Canonical realtime protocol for YourVoice.
// Keep this in sync with the Dart mirror: apps/mobile/lib/core/protocol.dart
// Socket namespace: /rt
// -----------------------------------------------------------------------------

export type CallType = 'AUDIO' | 'VIDEO';
export type MessageType = 'TEXT' | 'IMAGE' | 'FILE' | 'AUDIO' | 'VIDEO' | 'SYSTEM';

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string | null;
  type: MessageType;
  text?: string | null;
  mediaUrl?: string | null;
  mediaMeta?: Record<string, unknown> | null;
  createdAt: string;
  clientId?: string;
}

export interface CallIncoming {
  callId: string;
  from: string;
  fromName?: string;
  type: CallType;
}

/** Events sent by the client to the server. */
export const ClientEvents = {
  ChatSend: 'chat:send',
  ChatRead: 'chat:read',
  Typing: 'typing',
  CallInvite: 'call:invite',
  CallAccept: 'call:accept',
  CallReject: 'call:reject',
  CallCancel: 'call:cancel',
  CallEnd: 'call:end',
  WebrtcOffer: 'webrtc:offer',
  WebrtcAnswer: 'webrtc:answer',
  WebrtcIce: 'webrtc:ice',
} as const;

/** Events sent by the server to clients. */
export const ServerEvents = {
  PresenceUpdate: 'presence:update',
  ChatNew: 'chat:new',
  ChatRead: 'chat:read',
  Typing: 'typing',
  CallIncoming: 'call:incoming',
  CallAccepted: 'call:accepted',
  CallRejected: 'call:rejected',
  CallCancelled: 'call:cancelled',
  CallEnded: 'call:ended',
  WebrtcOffer: 'webrtc:offer',
  WebrtcAnswer: 'webrtc:answer',
  WebrtcIce: 'webrtc:ice',
} as const;
