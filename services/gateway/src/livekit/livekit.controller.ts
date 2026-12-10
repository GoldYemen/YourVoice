import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { IsString } from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { LivekitService } from './livekit.service';
import { PrismaService } from '../prisma/prisma.service';

class CreateRoomTokenDto {
  @IsString() roomName!: string;
}

@UseGuards(JwtAuthGuard)
@Controller('livekit')
export class LivekitController {
  constructor(
    private readonly livekit: LivekitService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('token')
  async token(@CurrentUser() user: AuthenticatedUser, @Body() dto: CreateRoomTokenDto) {
    const me = await this.prisma.user.findUnique({ where: { id: user.userId } });
    const token = await this.livekit.createToken(
      dto.roomName,
      user.userId,
      me?.displayName ?? 'Guest',
    );
    return { url: this.livekit.url, token };
  }
}
