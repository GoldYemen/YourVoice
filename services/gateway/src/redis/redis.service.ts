import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Thin wrapper around ioredis used for:
 *  - OTP storage during auth
 *  - presence tracking (online user -> socket ids)
 *  - pub/sub fan-out across gateway instances
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  readonly client: Redis;
  readonly publisher: Redis;
  readonly subscriber: Redis;

  constructor(config: ConfigService) {
    const url = config.get<string>('redisUrl') ?? 'redis://localhost:6379';
    this.client = new Redis(url, { lazyConnect: false });
    this.publisher = new Redis(url);
    this.subscriber = new Redis(url);
  }

  async setEx(key: string, ttlSeconds: number, value: string): Promise<void> {
    await this.client.set(key, value, 'EX', ttlSeconds);
  }

  async get(key: string): Promise<string | null> {
    return this.client.get(key);
  }

  async del(key: string): Promise<void> {
    await this.client.del(key);
  }

  /** Track that a user has an active socket connection. */
  async addPresence(userId: string, socketId: string): Promise<void> {
    await this.client.sadd(`presence:${userId}`, socketId);
    await this.client.set(`user:online:${userId}`, '1');
  }

  async removePresence(userId: string, socketId: string): Promise<void> {
    await this.client.srem(`presence:${userId}`, socketId);
    const remaining = await this.client.scard(`presence:${userId}`);
    if (remaining === 0) {
      await this.client.del(`user:online:${userId}`);
    }
  }

  async isOnline(userId: string): Promise<boolean> {
    return (await this.client.exists(`user:online:${userId}`)) === 1;
  }

  async onModuleDestroy(): Promise<void> {
    this.logger.log('Closing Redis connections');
    await Promise.all([
      this.client.quit(),
      this.publisher.quit(),
      this.subscriber.quit(),
    ]);
  }
}
