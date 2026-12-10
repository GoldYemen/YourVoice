import { Injectable, NotFoundException } from '@nestjs/common';
import { CallStatus, CallType } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class CallsService {
  constructor(private readonly prisma: PrismaService) {}

  create(callerId: string, calleeId: string, type: CallType) {
    return this.prisma.callLog.create({
      data: { callerId, calleeId, type, status: CallStatus.RINGING },
    });
  }

  async get(callId: string) {
    const call = await this.prisma.callLog.findUnique({ where: { id: callId } });
    if (!call) throw new NotFoundException('Call not found');
    return call;
  }

  async accept(callId: string) {
    return this.prisma.callLog.update({
      where: { id: callId },
      data: { status: CallStatus.ACCEPTED, acceptedAt: new Date() },
    });
  }

  async reject(callId: string) {
    return this.prisma.callLog.update({
      where: { id: callId },
      data: { status: CallStatus.DECLINED, endedAt: new Date() },
    });
  }

  async end(callId: string) {
    const call = await this.get(callId);
    const endedAt = new Date();
    const durationSec = call.acceptedAt
      ? Math.round((endedAt.getTime() - call.acceptedAt.getTime()) / 1000)
      : 0;
    return this.prisma.callLog.update({
      where: { id: callId },
      data: { status: CallStatus.ENDED, endedAt, durationSec },
    });
  }

  history(userId: string, limit = 50) {
    return this.prisma.callLog.findMany({
      where: { OR: [{ callerId: userId }, { calleeId: userId }] },
      orderBy: { startedAt: 'desc' },
      take: Math.min(limit, 200),
    });
  }
}
