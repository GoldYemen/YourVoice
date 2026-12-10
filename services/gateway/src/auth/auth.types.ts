export interface JwtPayload {
  sub: string;
  phone?: string;
  type: 'access' | 'refresh';
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}
