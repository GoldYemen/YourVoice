import { IsString, Matches } from 'class-validator';

export class RequestOtpDto {
  @IsString()
  @Matches(/^\+?[0-9]{6,15}$/, { message: 'phone must be a valid E.164-like number' })
  phone!: string;
}
