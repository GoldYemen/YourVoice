import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/current-user.decorator';
import { AuthenticatedUser } from '../auth/jwt.strategy';
import { ChatService } from './chat.service';
import { SendMessageDto, StartDirectDto } from './dto/send-message.dto';
import { RealtimeService } from '../realtime/realtime.service';

@UseGuards(JwtAuthGuard)
@Controller('conversations')
export class ChatController {
  constructor(
    private readonly chat: ChatService,
    private readonly realtime: RealtimeService,
  ) {}

  @Get()
  list(@CurrentUser() user: AuthenticatedUser) {
    return this.chat.listConversations(user.userId);
  }

  @Post('direct')
  startDirect(@CurrentUser() user: AuthenticatedUser, @Body() dto: StartDirectDto) {
    return this.chat.getOrCreateDirect(user.userId, dto.userId);
  }

  @Get(':id/messages')
  messages(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Query('limit') limit?: string,
  ) {
    return this.chat.getMessages(id, user.userId, limit ? parseInt(limit, 10) : 50);
  }

  @Post(':id/messages')
  async send(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id') id: string,
    @Body() dto: SendMessageDto,
  ) {
    const { message, memberIds } = await this.chat.createMessage(id, user.userId, {
      ...dto,
      conversationId: id,
    });
    this.realtime.emitToUsers(memberIds, 'chat:new', message);
    return message;
  }
}
