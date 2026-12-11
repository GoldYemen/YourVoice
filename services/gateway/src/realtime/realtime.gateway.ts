import { Logger } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { Server, Socket } from 'socket.io';
import { CallType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { ChatService } from '../chat/chat.service';
import { CallsService } from '../calls/calls.service';
import { PushService } from '../push/push.service';
import { RealtimeService } from './realtime.service';
import { JwtPayload } from '../auth/auth.types';

/**
 * Realtime endpoint (socket.io namespace /rt).
 * Carries three families of events:
 *   - presence            (who is online)
 *   - chat events         (text / media messages, read receipts, typing)
 *   - call and webrtc     (1:1 call signaling and WebRTC negotiation)
 *
 * Group rooms use LiveKit and only need the token REST endpoint.
 */
@WebSocketGateway({
  namespace: '/rt',
  cors: { origin: true, credentials: true },
})
export class RealtimeGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer() server!: Server;
  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly chat: ChatService,
    private readonly calls: CallsService,
    private readonly push: PushService,
    private readonly realtime: RealtimeService,
  ) {}

  afterInit(server: Server): void {
    this.realtime.setServer(server);
    this.logger.log('Realtime gateway ready');
  }

  async handleConnection(client: Socket): Promise<void> {
    try {
      const token =
        (client.handshake.auth?.token as string | undefined) ??
        client.handshake.headers?.authorization?.replace('Bearer ', '');
      if (!token) throw new Error('missing token');

      const payload = await this.jwt.verifyAsync<JwtPayload>(token, {
        secret: this.config.get<string>('jwt.accessSecret'),
      });
      if (payload.type !== 'access') throw new Error('not an access token');

      const userId = payload.sub;
      client.data.userId = userId;
      await client.join(`user:${userId}`);
      await this.redis.addPresence(userId, client.id);
      // NOTE: for production, scope presence updates to the user's contacts.
      this.server.emit('presence:update', { userId, online: true });
      this.logger.log(`connected: ${userId}`);
    } catch (err) {
      this.logger.warn(`auth failed: ${(err as Error).message}`);
      client.disconnect(true);
    }
  }

  async handleDisconnect(client: Socket): Promise<void> {
    const userId = client.data?.userId as string | undefined;
    if (!userId) return;
    await this.redis.removePresence(userId, client.id);
    this.server.emit('presence:update', { userId, online: false });
  }

  private memberIds(conversationId: string): Promise<string[]> {
    return this.prisma.conversationMember
      .findMany({ where: { conversationId }, select: { userId: true } })
      .then((rows) => rows.map((r) => r.userId));
  }

  // ------------------------------ CHAT ------------------------------

  @SubscribeMessage('chat:send')
  async onChatSend(@ConnectedSocket() client: Socket, @MessageBody() body: any) {
    const userId = client.data.userId as string;
    const { conversationId, clientId, type, text, mediaUrl, mediaMeta } = body ?? {};
    try {
      const { message, memberIds } = await this.chat.createMessage(
        conversationId,
        userId,
        { conversationId, type, text, mediaUrl, mediaMeta },
      );
      this.realtime.emitToUsers(memberIds, 'chat:new', { ...message, clientId });
      return { ok: true, clientId, messageId: message.id };
    } catch (err) {
      return { ok: false, clientId, error: (err as Error).message };
    }
  }

  @SubscribeMessage('chat:read')
  async onChatRead(@ConnectedSocket() client: Socket, @MessageBody() body: any) {
    const userId = client.data.userId as string;
    const { conversationId, messageId } = body ?? {};
    await this.chat.markRead(conversationId, userId, messageId);
    const members = await this.memberIds(conversationId);
    this.realtime.emitToUsers(
      members.filter((m) => m !== userId),
      'chat:read',
      { conversationId, userId, messageId },
    );
    return { ok: true };
  }

  @SubscribeMessage('typing')
  async onTyping(@ConnectedSocket() client: Socket, @MessageBody() body: any) {
    const userId = client.data.userId as string;
    const { conversationId, isTyping } = body ?? {};
    const members = await this.memberIds(conversationId);
    this.realtime.emitToUsers(
      members.filter((m) => m !== userId),
      'typing',
      { conversationId, userId, isTyping: Boolean(isTyping) },
    );
    return { ok: true };
  }

  // ---------------------- CALL SIGNALING (1:1) ----------------------

  @SubscribeMessage('call:invite')
  async onCallInvite(@ConnectedSocket() client: Socket, @MessageBody() body: any) {
    const userId = client.data.userId as string;
    const { calleeId, type } = body ?? {};
    const call = await this.calls.create(
      userId,
      calleeId,
      (type as CallType) ?? CallType.AUDIO,
    );
    const caller = await this.prisma.user.findUnique({ where: { id: userId } });
    const online = await this.redis.isOnline(calleeId);

    if (online) {
      this.realtime.emitToUser(calleeId, 'call:incoming', {
        callId: call.id,
        from: userId,
        fromName: caller?.displayName,
        type: call.type,
      });
    } else {
      await this.push.sendIncomingCall(
        calleeId,
        caller?.displayName ?? 'Someone',
        call.id,
        call.type,
      );
    }
    return { ok: true, callId: call.id };
  }

  @SubscribeMessage('call:accept')
  async onCallAccept(@ConnectedSocket() client: Socket, @MessageBody() body: any) {
    const userId = client.data.userId as string;
    const call = await this.calls.accept(body.callId);
    this.realtime.emitToUser(call.callerId, 'call:accepted', {
      callId: call.id,
      byUserId: userId,
    });
    return { ok: true };
  }

  @SubscribeMessage('call:reject')
  async onCallReject(@ConnectedSocket() client: Socket, @MessageBody() body: any) {
    const call = await this.calls.reject(body.callId);
    this.realtime.emitToUser(call.callerId, 'call:rejected', { callId: call.id });
    return { ok: true };
  }

  @SubscribeMessage('call:cancel')
  async onCallCancel(@ConnectedSocket() client: Socket, @MessageBody() body: any) {
    const call = await this.calls.end(body.callId);
    this.realtime.emitToUser(call.calleeId, 'call:cancelled', { callId: call.id });
    return { ok: true };
  }

  @SubscribeMessage('call:end')
  async onCallEnd(@ConnectedSocket() client: Socket, @MessageBody() body: any) {
    const userId = client.data.userId as string;
    const call = await this.calls.end(body.callId);
    const other = userId === call.callerId ? call.calleeId : call.callerId;
    this.realtime.emitToUser(other, 'call:ended', { callId: call.id });
    return { ok: true };
  }

  // ---------------------- WEBRTC NEGOTIATION ------------------------

  @SubscribeMessage('webrtc:offer')
  onOffer(@ConnectedSocket() client: Socket, @MessageBody() body: any) {
    this.realtime.emitToUser(body.toUserId, 'webrtc:offer', {
      callId: body.callId,
      from: client.data.userId,
      sdp: body.sdp,
    });
    return { ok: true };
  }

  @SubscribeMessage('webrtc:answer')
  onAnswer(@ConnectedSocket() client: Socket, @MessageBody() body: any) {
    this.realtime.emitToUser(body.toUserId, 'webrtc:answer', {
      callId: body.callId,
      from: client.data.userId,
      sdp: body.sdp,
    });
    return { ok: true };
  }

  @SubscribeMessage('webrtc:ice')
  onIce(@ConnectedSocket() client: Socket, @MessageBody() body: any) {
    this.realtime.emitToUser(body.toUserId, 'webrtc:ice', {
      callId: body.callId,
      from: client.data.userId,
      candidate: body.candidate,
    });
    return { ok: true };
  }
}
