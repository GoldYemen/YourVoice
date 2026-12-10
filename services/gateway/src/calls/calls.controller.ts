import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { CallsService } from './calls.service';

@UseGuards(JwtAuthGuard)
@Controller('calls')
export class CallsController {
  constructor(private readonly calls: CallsService) {}

  @Get()
  history(@CurrentUser() user: AuthenticatedUser, @Query('limit') limit?: string) {
    return this.calls.history(user.userId, limit ? parseInt(limit, 10) : 50);
  }
}
