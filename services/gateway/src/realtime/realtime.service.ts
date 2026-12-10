import { Injectable } from '@nestjs/common';
import { Server } from 'socket.io';

/**
 * Lets services outside the socket gateway push realtime events to users.
 * Every connected user joins a personal room named `user:<id>`.
 */
@Injectable()
export class RealtimeService {
  private server?: Server;

  setServer(server: Server): void {
    this.server = server;
  }

  isReady(): boolean {
    return Boolean(this.server);
  }

  emitToUser(userId: string, event: string, payload: unknown): void {
    this.server?.to(`user:${userId}`).emit(event, payload);
  }

  emitToUsers(userIds: string[], event: string, payload: unknown): void {
    for (const userId of userIds) {
      this.emitToUser(userId, event, payload);
    }
  }
}
