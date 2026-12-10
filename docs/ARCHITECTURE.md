# YourVoice - Architecture & Roadmap

## Overview

YourVoice is now a multi-platform communication platform:

```
Clients (Flutter): Android | iOS | Windows/macOS/Linux | Web
        |                    |                        |
     HTTPS REST        WebSocket (realtime)       Media (WebRTC)
        |                    |                        |
        v                    v                        v
  +----------------- Gateway (NestJS) ---------------+
  |  Auth | Chat | Calls | Presence | Media | Push    |
  +----------------------------------------------------+
        |              |                 |
        v              v                 v
   PostgreSQL       Redis           LiveKit SFU
 (users, msgs,   (presence,      (voice/video group
  call log)       sessions)        rooms)  +  coturn (TURN)
```

## Roadmap

| Phase | Deliverable | Depends on |
|---|---|---|
| 0 Setup | Repo layout, auth, DB, gateway skeleton | — |
| 1 Voice 1:1 | Internet voice call with real ringing | Phase 0 |
| 2 Video | Video track for 1:1 calls | Phase 1 |
| 3 Messaging | Text + media chats, receipts, typing | Phase 0 |
| 4 Group rooms | Many-participant rooms via LiveKit | Phase 1 |
| 5 All platforms | Desktop/web builds + Wi-Fi Direct fallback | Phases 1-4 |

## Realtime protocol

The canonical event names live in `packages/protocol/src/events.ts` and `apps/mobile/lib/core/protocol.dart`.

Client -> Server: `chat:send`, `chat:read`, `typing`, `call:invite`, `call:accept`, `call:reject`, `call:cancel`, `call:end`, `webrtc:offer`, `webrtc:answer`, `webrtc:ice`.

Server -> Client: `presence:update`, `chat:new`, `chat:read`, `typing`, `call:incoming`, `call:accepted`, `call:rejected`, `call:cancelled`, `call:ended`, `webrtc:offer`, `webrtc:answer`, `webrtc:ice`.

## Security notes

- Transport is TLS in production (HTTPS/WSS).
- Media is encrypted with DTLS-SRTP by WebRTC.
- OTPs live in Redis with a 5-minute TTL.
- Access/refresh tokens are JWT; refresh is separate and longer-lived.
- For end-to-end encrypted messaging, add a per-conversation key exchange on top of the message envelope.
