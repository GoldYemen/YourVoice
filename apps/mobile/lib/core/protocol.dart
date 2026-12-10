/// Mirror of packages/protocol/src/events.ts — keep both in sync.
class ClientEvents {
  static const chatSend = 'chat:send';
  static const chatRead = 'chat:read';
  static const typing = 'typing';
  static const callInvite = 'call:invite';
  static const callAccept = 'call:accept';
  static const callReject = 'call:reject';
  static const callCancel = 'call:cancel';
  static const callEnd = 'call:end';
  static const webrtcOffer = 'webrtc:offer';
  static const webrtcAnswer = 'webrtc:answer';
  static const webrtcIce = 'webrtc:ice';
}

class ServerEvents {
  static const presenceUpdate = 'presence:update';
  static const chatNew = 'chat:new';
  static const chatRead = 'chat:read';
  static const typing = 'typing';
  static const callIncoming = 'call:incoming';
  static const callAccepted = 'call:accepted';
  static const callRejected = 'call:rejected';
  static const callCancelled = 'call:cancelled';
  static const callEnded = 'call:ended';
  static const webrtcOffer = 'webrtc:offer';
  static const webrtcAnswer = 'webrtc:answer';
  static const webrtcIce = 'webrtc:ice';
}
