import {
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { AuthTokens, JwtPayload } from './auth.types';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';

const OTP_TTL_SECONDS = 300;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** Generate a one-time code and (in production) hand it to an SMS gateway. */
  async requestOtp(
    dto: RequestOtpDto,
  ): Promise<{ sent: boolean; devCode?: string }> {
    const code = String(randomInt(100000, 999999));
    await this.redis.setEx(`otp:${dto.phone}`, OTP_TTL_SECONDS, code);

    // TODO: integrate an SMS provider (Twilio / Unifonic / ...) in production.
    this.logger.log(`OTP for ${dto.phone} generated (ttl ${OTP_TTL_SECONDS}s)`);

    const devEcho = this.config.get<boolean>('authOtpDevEcho');
    return { sent: true, devCode: devEcho ? code : undefined };
  }

  /** Validate the code, create the user on first login, and issue tokens. */
  async verifyOtp(
    dto: VerifyOtpDto,
  ): Promise<{ userId: string; isNewUser: boolean; tokens: AuthTokens }> {
    const stored = await this.redis.get(`otp:${dto.phone}`);
    if (!stored || stored !== dto.code) {
      throw new UnauthorizedException('Invalid or expired code');
    }
    await this.redis.del(`otp:${dto.phone}`);

    let user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
    });
    const isNewUser = !user;
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          phone: dto.phone,
          displayName: dto.displayName?.trim() || `User ${dto.phone.slice(-4)}`,
        },
      });
    }

    const tokens = await this.issueTokens(user.id, user.phone ?? undefined);
    return { userId: user.id, isNewUser, tokens };
  }

  async refresh(refreshToken: string): Promise<AuthTokens> {
    let payload: JwtPayload;
    try {
      payload = await this.jwt.verifyAsync<JwtPayload>(refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Invalid refresh token');
    }
    if (payload.type !== 'refresh') {
      throw new UnauthorizedException('Not a refresh token');
    }
    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw new UnauthorizedException('User not found');
    return this.issueTokens(user.id, user.phone ?? undefined);
  }

  private async issueTokens(userId: string, phone?: string): Promise<AuthTokens> {
    const base = { sub: userId, phone };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(
        { ...base, type: 'access' } as JwtPayload,
        {
          secret: this.config.get<string>('jwt.accessSecret'),
          expiresIn: this.config.get<string>('jwt.accessTtl'),
        },
      ),
      this.jwt.signAsync(
        { ...base, type: 'refresh' } as JwtPayload,
        {
          secret: this.config.get<string>('jwt.refreshSecret'),
          expiresIn: this.config.get<string>('jwt.refreshTtl'),
        },
      ),
    ]);
    return { accessToken, refreshToken };
  }
}
