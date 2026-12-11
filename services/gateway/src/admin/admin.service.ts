import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';

const ADMIN_USER_SELECT = {
  id: true,
  email: true,
  username: true,
  phone: true,
  role: true,
  displayName: true,
  avatarUrl: true,
  createdAt: true,
  updatedAt: true,
} as const;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  async stats() {
    const [users, devices, conversations, messages, calls] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.device.count(),
      this.prisma.conversation.count(),
      this.prisma.message.count(),
      this.prisma.callLog.count(),
    ]);
    return {
      users,
      devices,
      conversations,
      messages,
      calls,
      checkedAt: new Date().toISOString(),
    };
  }

  /** Recent accounts, optionally filtered by a fragment of email / username. */
  async listUsers(q?: string, limit = 50) {
    const take = Math.min(Math.max(limit, 1), 200);
    const filter = q?.trim()
      ? {
          OR: [
            { email: { contains: q.trim(), mode: 'insensitive' as const } },
            { username: { contains: q.trim(), mode: 'insensitive' as const } },
            { displayName: { contains: q.trim(), mode: 'insensitive' as const } },
          ],
        }
      : {};

    return this.prisma.user.findMany({
      where: filter,
      orderBy: { createdAt: 'desc' },
      take,
      select: ADMIN_USER_SELECT,
    });
  }

  async getUser(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        ...ADMIN_USER_SELECT,
        _count: { select: { devices: true, messages: true, memberships: true } },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    const online = await this.redis.isOnline(id);
    return { ...user, online };
  }

  /** Permanently remove an account (their chats and call logs cascade). */
  async deleteUser(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException('User not found');
    await this.prisma.user.delete({ where: { id } });
    return { deleted: true, id, email: user.email };
  }
}
