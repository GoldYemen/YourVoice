import {
  ConflictException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomInt } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { AuthResult, AuthTokens, JwtPayload, PublicUser } from './auth.types';
import { hashPassword, verifyPassword } from './password.util';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

const OTP_TTL_SECONDS = 300;

interface TokenSubject {
  id: string;
  phone: string | null;
  email: string | null;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  // ------------------------------------------------------------------
  //  Email + password (primary sign-in method)
  // ------------------------------------------------------------------

  /** Create an account with an email address and a password. */
  async register(dto: RegisterDto): Promise<AuthResult> {
    const email = normalizeEmail(dto.email);

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      throw new ConflictException('This email is already registered');
    }

    const passwordHash = hashPassword(dto.password);
    const displayName = dto.displayName?.trim() || email.split('@')[0] || 'User';
    const username = await this.reserveUsername(displayName, email);

    const user = await this.prisma.user.create({
      data: { email, passwordHash, displayName, username },
    });

    this.logger.log(`New account created: ${email}`);
    const tokens = await this.issueTokens(user);
    return { userId: user.id, user: toPublicUser(user), tokens };
  }

  /** Sign in with an email address and a password. */
  async login(dto: LoginDto): Promise<AuthResult> {
    const email = normalizeEmail(dto.email);
    const user = await this.prisma.user.findUnique({ where: { email } });

    // Same message for "no such user" and "wrong password" on purpose,
    // so the endpoint cannot be used to enumerate accounts.
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Wrong email or password');
    }
    if (!verifyPassword(dto.password, user.passwordHash)) {
      throw new UnauthorizedException('Wrong email or password');
    }

    const tokens = await this.issueTokens(user);
    return { userId: user.id, user: toPublicUser(user), tokens };
  }

  // ------------------------------------------------------------------
  //  Phone number + one-time code (kept for backwards compatibility)
  // ------------------------------------------------------------------

  /** Generate a one-time code and (in production) hand it to an SMS gateway. */
  async requestOtp(dto: RequestOtpDto): Promise<{ sent: boolean; devCode?: string }> {
    const code = String(randomInt(100000, 999999));
    await this.redis.setEx(`otp:${dto.phone}`, OTP_TTL_SECONDS, code);

    // TODO: integrate an SMS provider (Twilio / Unifonic / ...) in production.
    this.logger.log(`OTP for ${dto.phone} generated (ttl ${OTP_TTL_SECONDS}s)`);

    const devEcho = this.config.get<boolean>('authOtpDevEcho');
    return { sent: true, devCode: devEcho ? code : undefined };
  }

  /** Validate the code, create the user on first login, and issue tokens. */
  async verifyOtp(dto: VerifyOtpDto): Promise<AuthResult> {
    const stored = await this.redis.get(`otp:${dto.phone}`);
    if (!stored || stored !== dto.code) {
      throw new UnauthorizedException('Invalid or expired code');
    }
    await this.redis.del(`otp:${dto.phone}`);

    let user = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          phone: dto.phone,
          displayName: dto.displayName?.trim() || `User ${dto.phone.slice(-4)}`,
        },
      });
    }

    const tokens = await this.issueTokens(user);
    return { userId: user.id, user: toPublicUser(user), tokens };
  }

  // ------------------------------------------------------------------
  //  Tokens
  // ------------------------------------------------------------------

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

    return this.issueTokens(user);
  }

  private async issueTokens(user: TokenSubject): Promise<AuthTokens> {
    const base: JwtPayload = {
      sub: user.id,
      phone: user.phone ?? undefined,
      email: user.email ?? undefined,
      type: 'access',
    };
    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(base, {
        secret: this.config.get<string>('jwt.accessSecret'),
        expiresIn: this.config.get<string>('jwt.accessTtl'),
      }),
      this.jwt.signAsync(
        { ...base, type: 'refresh' },
        {
          secret: this.config.get<string>('jwt.refreshSecret'),
          expiresIn: this.config.get<string>('jwt.refreshTtl'),
        },
      ),
    ]);
    return { accessToken, refreshToken };
  }

  /**
   * Build a unique @-style handle. Latin letters/digits are kept; when the
   * display name yields nothing usable (e.g. an Arabic name) the e-mail prefix
   * is used instead, so accounts never collapse onto a generic handle.
   */
  private async reserveUsername(displayName: string, email: string): Promise<string> {
    const base =
      sanitizeHandle(displayName) || sanitizeHandle(email.split('@')[0] ?? '') || 'user';

    for (let attempt = 0; attempt < 12; attempt += 1) {
      const candidate = attempt === 0 ? base : `${base}${randomInt(1, 99999)}`;
      const taken = await this.prisma.user.findUnique({ where: { username: candidate } });
      if (!taken) return candidate;
    }
    return `${base}${randomInt(100000, 999999)}`;
  }
}

function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Keep only characters that are safe in a public handle. */
function sanitizeHandle(seed: string): string {
  return (seed ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9_]+/g, '')
    .slice(0, 20);
}

function toPublicUser(user: {
  id: string;
  email: string | null;
  username: string | null;
  phone: string | null;
  displayName: string;
  avatarUrl: string | null;
}): PublicUser {
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    phone: user.phone,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
  };
}
