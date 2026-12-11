import { Injectable, OnModuleDestroy, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

interface MemoryEntry {
  value: string;
  expiresAt: number | null;
}

/**
 * Cache / presence / OTP layer.
 *
 * Uses Redis when REDIS_URL points at a real server (recommended once you run
 * more than one instance). When no Redis is configured the service transparently
 * falls back to an in-process store, so a single-container deployment runs with
 * zero extra infrastructure.
 */
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly logger = new Logger(RedisService.name);
  private readonly memory = new Map<string, MemoryEntry>();
  private readonly presence = new Map<string, Set<string>>();
  private readonly clients: Redis[] = [];
  private readonly shared: boolean;

  client: Redis | null = null;
  publisher: Redis | null = null;
  subscriber: Redis | null = null;

  constructor(config: ConfigService) {
    const url = (config.get<string>('redisUrl') ?? '').trim();
    // A localhost default is a placeholder: treat it as "no Redis configured".
    this.shared =
      url.length > 0 && !/localhost|127\.0\.0\.1|\.local(\b|:)/.test(url);

    if (this.shared) {
      this.client = this.connect(url, 'client');
      this.publisher = this.connect(url, 'publisher');
      this.subscriber = this.connect(url, 'subscriber');
      this.logger.log('Redis enabled: shared presence, OTP and cache store');
    } else {
      this.logger.warn(
        'REDIS_URL is not set: using the in-memory store (fine for one instance)',
      );
    }
  }

  private connect(url: string, name: string): Redis {
    const client = new Redis(url, {
      maxRetriesPerRequest: 3,
      retryStrategy: (times: number) => Math.min(times * 200, 5000),
    });
    client.on('error', (err: Error) =>
      this.logger.warn(`Redis (${name}) error: ${err.message}`),
    );
    this.clients.push(client);
    return client;
  }

  async setEx(key: string, ttlSeconds: number, value: string): Promise<void> {
    if (!this.shared || !this.client) {
      this.memory.set(key, {
        value,
        expiresAt: Date.now() + ttlSeconds * 1000,
      });
      return;
    }
    await this.client.set(key, value, 'EX', ttlSeconds);
  }

  async get(key: string): Promise<string | null> {
    if (!this.shared || !this.client) {
      const entry = this.memory.get(key);
      if (!entry) {
        return null;
      }
      if (entry.expiresAt !== null && entry.expiresAt <= Date.now()) {
        this.memory.delete(key);
        return null;
      }
      return entry.value;
    }
    return this.client.get(key);
  }

  async del(key: string): Promise<void> {
    if (!this.shared || !this.client) {
      this.memory.delete(key);
      return;
    }
    await this.client.del(key);
  }

  /** Track that a user has an active socket connection. */
  async addPresence(userId: string, socketId: string): Promise<void> {
    if (!this.shared || !this.client) {
      const sockets = this.presence.get(userId) ?? new Set<string>();
      sockets.add(socketId);
      this.presence.set(userId, sockets);
      return;
    }
    await this.client.sadd(`presence:${userId}`, socketId);
    await this.client.set(`user:online:${userId}`, '1');
  }

  async removePresence(userId: string, socketId: string): Promise<void> {
    if (!this.shared || !this.client) {
      const sockets = this.presence.get(userId);
      if (!sockets) {
        return;
      }
      sockets.delete(socketId);
      if (sockets.size === 0) {
        this.presence.delete(userId);
      }
      return;
    }
    await this.client.srem(`presence:${userId}`, socketId);
    const remaining = await this.client.scard(`presence:${userId}`);
    if (remaining === 0) {
      await this.client.del(`user:online:${userId}`);
    }
  }

  async isOnline(userId: string): Promise<boolean> {
    if (!this.shared || !this.client) {
      return (this.presence.get(userId)?.size ?? 0) > 0;
    }
    return (await this.client.exists(`user:online:${userId}`)) === 1;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.clients.length === 0) {
      return;
    }
    this.logger.log('Closing Redis connections');
    await Promise.all(this.clients.map((c) => c.quit().catch(() => undefined)));
  }
}
