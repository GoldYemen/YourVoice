import {
  Controller,
  Delete,
  Get,
  Param,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AdminKeyGuard } from './admin-key.guard';
import { AdminService } from './admin.service';

/**
 * Operator endpoints. Reachable from anywhere with the admin key, so the
 * server can be inspected and managed without SSH access.
 *
 * Example:
 *   curl -H "x-admin-key: <key>" https://api.example.com/api/admin/stats
 */
@UseGuards(AdminKeyGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('health')
  health() {
    return { ok: true, service: 'yourvoice-gateway', at: new Date().toISOString() };
  }

  @Get('stats')
  stats() {
    return this.admin.stats();
  }

  @Get('users')
  users(@Query('q') q?: string, @Query('limit') limit?: string) {
    return this.admin.listUsers(q, limit ? parseInt(limit, 10) : 50);
  }

  @Get('users/:id')
  user(@Param('id') id: string) {
    return this.admin.getUser(id);
  }

  @Delete('users/:id')
  remove(@Param('id') id: string) {
    return this.admin.deleteUser(id);
  }
}
