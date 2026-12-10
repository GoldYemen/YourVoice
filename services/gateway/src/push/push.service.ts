import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFileSync } from 'fs';
import { PrismaService } from '../prisma/prisma.service';

interface PushMessage {
  title: string;
  body: string;
  data?: Record<string, string>;
}

/**
 * Push notifications via Firebase Cloud Messaging.
 * Used to wake devices for incoming calls and new messages.
 * If no service-account file is configured the service degrades to logging.
 */
@Injectable()
export class PushService implements OnModuleInit {
  private readonly logger = new Logger(PushService.name);
  private enabled = false;
  private messaging: any = null;

  constructor(
    private readonly config: ConfigService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit(): void {
    const file = this.config.get<string>('fcmServiceAccountFile');
    if (!file) {
      this.logger.warn('FCM disabled (no FCM_SERVICE_ACCOUNT_FILE configured)');
      return;
    }
    try {
      // Lazy require so the app boots even without the dependency configured.
      const admin = require('firebase-admin');
      const serviceAccount = JSON.parse(readFileSync(file, 'utf8'));
      if (!admin.apps.length) {
        admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
      }
      this.messaging = admin.messaging();
      this.enabled = true;
      this.logger.log('FCM enabled');
    } catch (err) {
      this.logger.error(`Failed to init FCM: ${(err as Error).message}`);
    }
  }

  private async tokensForUser(userId: string): Promise<string[]> {
    const devices = await this.prisma.device.findMany({
      where: { userId, pushToken: { not: null } },
      select: { pushToken: true },
    });
    return devices.map((d) => d.pushToken!).filter(Boolean);
  }

  async sendToUser(userId: string, message: PushMessage): Promise<void> {
    const tokens = await this.tokensForUser(userId);
    if (tokens.length === 0) return;
    if (!this.enabled || !this.messaging) {
      this.logger.log(`[push:dry-run] -> ${userId}: ${message.title}`);
      return;
    }
    await this.messaging.sendEachForMulticast({
      tokens,
      notification: { title: message.title, body: message.body },
      data: message.data ?? {},
      android: { priority: 'high' },
      apns: { payload: { aps: { sound: 'default' } } },
    });
  }

  async sendIncomingCall(userId: string, callerName: string, callId: string, type: string) {
    await this.sendToUser(userId, {
      title: `${callerName} is calling`,
      body: type === 'VIDEO' ? 'Incoming video call' : 'Incoming voice call',
      data: { event: 'call:incoming', callId, type },
    });
  }
}
