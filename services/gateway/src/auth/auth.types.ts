export interface JwtPayload {
  sub: string;
  phone?: string;
  email?: string;
  type: 'access' | 'refresh';
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface PublicUser {
  id: string;
  email: string | null;
  username: string | null;
  phone: string | null;
  displayName: string;
  avatarUrl: string | null;
}

export interface AuthResult {
  userId: string;
  user: PublicUser;
  tokens: AuthTokens;
}
