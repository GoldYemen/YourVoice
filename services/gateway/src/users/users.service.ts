import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RegisterDeviceDto, UpdateProfileDto } from './dto/update-profile.dto';

const PUBLIC_USER = {
  id: true,
  phone: true,
  displayName: true,
  avatarUrl: true,
} as const;

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: PUBLIC_USER,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { displayName: dto.displayName, avatarUrl: dto.avatarUrl },
      select: PUBLIC_USER,
    });
  }

  /** Look up another user by phone number (to start a chat or a call). */
  async searchByPhone(phone: string) {
    return this.prisma.user.findUnique({
      where: { phone },
      select: PUBLIC_USER,
    });
  }

  async registerDevice(userId: string, dto: RegisterDeviceDto) {
    return this.prisma.device.create({
      data: {
        userId,
        platform: dto.platform,
        pushToken: dto.pushToken,
      },
    });
  }
}
