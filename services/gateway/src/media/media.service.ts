import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';
import { extname } from 'path';

@Injectable()
export class MediaService {
  private readonly logger = new Logger(MediaService.name);
  private readonly s3: S3Client;
  private readonly bucket: string;
  private readonly publicBaseUrl: string;

  constructor(private readonly config: ConfigService) {
    this.bucket = config.get<string>('s3.bucket') ?? 'yourvoice-media';
    this.publicBaseUrl = config.get<string>('s3.publicBaseUrl') ?? '';
    this.s3 = new S3Client({
      region: config.get<string>('s3.region'),
      endpoint: config.get<string>('s3.endpoint') || undefined,
      forcePathStyle: config.get<boolean>('s3.forcePathStyle'),
      credentials: {
        accessKeyId: config.get<string>('s3.accessKey') ?? '',
        secretAccessKey: config.get<string>('s3.secretKey') ?? '',
      },
    });
  }

  /**
   * Create a short-lived pre-signed PUT URL so the client can upload directly
   * to object storage without streaming the file through the gateway.
   */
  async createUploadUrl(userId: string, filename: string, contentType: string) {
    const ext = extname(filename) || '';
    const key = `uploads/${userId}/${randomUUID()}${ext}`;
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
    });
    const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn: 900 });
    const publicUrl = this.publicBaseUrl ? `${this.publicBaseUrl}/${key}` : key;
    this.logger.log(`Presigned upload for ${userId}: ${key}`);
    return { key, uploadUrl, publicUrl, expiresIn: 900 };
  }
}
