import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AccessToken } from 'livekit-server-sdk';

@Injectable()
export class LivekitService {
  constructor(private readonly config: ConfigService) {}

  get url(): string {
    return this.config.get<string>('livekit.url') ?? '';
  }

  /**
   * Mint a LiveKit access token so a client can join a group room.
   * A room is created automatically by LiveKit on the first join.
   */
  async createToken(
    roomName: string,
    identity: string,
    name: string,
    canPublish = true,
  ): Promise<string> {
    const at = new AccessToken(
      this.config.get<string>('livekit.apiKey'),
      this.config.get<string>('livekit.apiSecret'),
      { identity, name, ttl: '2h' },
    );
    at.addGrant({
      room: roomName,
      roomJoin: true,
      canPublish,
      canSubscribe: true,
    });
    return at.toJwt();
  }
}
