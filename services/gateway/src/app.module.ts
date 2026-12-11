import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';
import { PrismaModule } from './prisma/prisma.module';
import { RedisModule } from './redis/redis.module';
import { AuthModule } from './auth/auth.module';
import { UsersModule } from './users/users.module';
import { ChatModule } from './chat/chat.module';
import { CallsModule } from './calls/calls.module';
import { MediaModule } from './media/media.module';
import { PushModule } from './push/push.module';
import { LivekitModule } from './livekit/livekit.module';
import { RealtimeModule } from './realtime/realtime.module';
import { AdminModule } from './admin/admin.module';
import { HealthModule } from './health/health.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, load: [configuration] }),
    PrismaModule,
    RedisModule,
    AuthModule,
    UsersModule,
    ChatModule,
    CallsModule,
    MediaModule,
    PushModule,
    LivekitModule,
    RealtimeModule,
    AdminModule,
    HealthModule,
  ],
})
export class AppModule {}
