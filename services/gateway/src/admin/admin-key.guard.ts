import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Protects the /api/admin/* endpoints with a single shared key.
 *
 * The operator sends it in the `x-admin-key` header. If no key is configured
 * on the server, the whole admin API stays disabled.
 */
@Injectable()
export class AdminKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService) {}

  canActivate(context: ExecutionContext): boolean {
    const configured = (this.config.get<string>('adminApiKey') ?? '').trim();
    if (configured.length < 8) {
      throw new UnauthorizedException('Admin API is disabled on this server');
    }

    const request = context.switchToHttp().getRequest();
    const provided = (request.headers?.['x-admin-key'] as string | undefined) ?? '';
    if (provided !== configured) {
      throw new UnauthorizedException('Invalid admin key');
    }
    return true;
  }
}
