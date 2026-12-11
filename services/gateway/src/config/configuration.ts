export interface AppConfig {
  nodeEnv: string;
  port: number;
  corsOrigins: string[] | string;
  databaseUrl: string;
  redisUrl: string;
  adminApiKey: string;
  jwt: {
    accessSecret: string;
    refreshSecret: string;
    accessTtl: string;
    refreshTtl: string;
  };
  authOtpDevEcho: boolean;
  s3: {
    endpoint: string;
    region: string;
    accessKey: string;
    secretKey: string;
    bucket: string;
    forcePathStyle: boolean;
    publicBaseUrl: string;
  };
  livekit: {
    url: string;
    apiKey: string;
    apiSecret: string;
  };
  turn: {
    url: string;
    username: string;
    credential: string;
  };
  fcmServiceAccountFile: string;
}

export default (): AppConfig => ({
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: parseInt(process.env.PORT ?? '3000', 10),
  corsOrigins:
    process.env.CORS_ORIGINS && process.env.CORS_ORIGINS !== '*'
      ? process.env.CORS_ORIGINS.split(',').map((s) => s.trim())
      : '*',
  databaseUrl: process.env.DATABASE_URL ?? '',
  redisUrl: process.env.REDIS_URL ?? 'redis://localhost:6379',
  adminApiKey: process.env.ADMIN_API_KEY ?? '',
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'change-me-access',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'change-me-refresh',
    accessTtl: process.env.JWT_ACCESS_TTL ?? '900s',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '30d',
  },
  authOtpDevEcho: (process.env.AUTH_OTP_DEV_ECHO ?? 'false') === 'true',
  s3: {
    endpoint: process.env.S3_ENDPOINT ?? '',
    region: process.env.S3_REGION ?? 'us-east-1',
    accessKey: process.env.S3_ACCESS_KEY ?? '',
    secretKey: process.env.S3_SECRET_KEY ?? '',
    bucket: process.env.S3_BUCKET ?? 'yourvoice-media',
    forcePathStyle: (process.env.S3_FORCE_PATH_STYLE ?? 'true') === 'true',
    publicBaseUrl: process.env.S3_PUBLIC_BASE_URL ?? '',
  },
  livekit: {
    url: process.env.LIVEKIT_URL ?? 'ws://localhost:7880',
    apiKey: process.env.LIVEKIT_API_KEY ?? 'devkey',
    apiSecret: process.env.LIVEKIT_API_SECRET ?? '',
  },
  turn: {
    url: process.env.TURN_URL ?? 'turn:localhost:3478',
    username: process.env.TURN_USERNAME ?? 'yourvoice',
    credential: process.env.TURN_CREDENTIAL ?? 'yourvoiceturn',
  },
  fcmServiceAccountFile: process.env.FCM_SERVICE_ACCOUNT_FILE ?? '',
});
