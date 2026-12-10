import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MaxLength(60)
  displayName?: string;

  @IsOptional()
  @IsString()
  avatarUrl?: string;
}

export class RegisterDeviceDto {
  @IsString()
  platform!: string;

  @IsOptional()
  @IsString()
  pushToken?: string;
}
