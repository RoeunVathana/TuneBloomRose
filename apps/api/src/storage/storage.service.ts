import { GetObjectCommand, PutObjectCommand, DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as fsp from 'node:fs/promises';
import * as path from 'node:path';

export interface SignedUrlResult {
  url: string;
  expiresAt: string;
}

@Injectable()
export class StorageService {
  private readonly driver: 'local' | 's3';
  private readonly localDir: string;
  private readonly signingSecret: string;
  private readonly apiPublicUrl: string;
  private readonly defaultTtlSeconds: number;
  private readonly bucket: string;
  private readonly s3Client?: S3Client;

  constructor(private readonly config: ConfigService) {
    const rawDriver = (this.config.get<string>('STORAGE_DRIVER') || 'local').toLowerCase();
    this.driver = rawDriver === 's3' ? 's3' : 'local';
    this.localDir = path.resolve(this.config.get<string>('LOCAL_STORAGE_DIR') || './uploads');
    this.signingSecret =
      this.config.get<string>('STORAGE_SIGNING_SECRET') || 'dev-insecure-storage-signing-secret';
    this.apiPublicUrl = (this.config.get<string>('API_PUBLIC_URL') || 'http://localhost:4000').replace(
      /\/+$/,
      '',
    );
    this.defaultTtlSeconds = Number(this.config.get<string>('SIGNED_URL_TTL_SECONDS') || 300);
    this.bucket = this.config.get<string>('S3_BUCKET') || 'tunebloomrose-media';

    if (this.driver === 's3') {
      const endpoint = this.config.get<string>('S3_ENDPOINT') || undefined;
      this.s3Client = new S3Client({
        region: this.config.get<string>('S3_REGION') || 'auto',
        endpoint: endpoint || undefined,
        credentials: {
          accessKeyId: this.config.get<string>('S3_ACCESS_KEY_ID') || '',
          secretAccessKey: this.config.get<string>('S3_SECRET_ACCESS_KEY') || '',
        },
      });
    }
  }

  getDriver(): 'local' | 's3' {
    return this.driver;
  }

  sanitizeKey(key: string): string {
    const normalized = key.replace(/\\/g, '/').replace(/^\/+/, '');
    if (normalized.includes('..') || normalized.length === 0) {
      throw new ForbiddenException('Invalid storage object key.');
    }
    return normalized;
  }

  async uploadBuffer(key: string, buffer: Buffer, contentType: string): Promise<string> {
    const safeKey = this.sanitizeKey(key);

    if (this.driver === 's3' && this.s3Client) {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: safeKey,
          Body: buffer,
          ContentType: contentType,
        }),
      );
      return safeKey;
    }

    const targetPath = this.resolveLocalPath(safeKey);
    await fsp.mkdir(path.dirname(targetPath), { recursive: true });
    await fsp.writeFile(targetPath, buffer);
    return safeKey;
  }

  async deleteObject(key: string): Promise<void> {
    const safeKey = this.sanitizeKey(key);
    if (this.driver === 's3' && this.s3Client) {
      await this.s3Client.send(
        new DeleteObjectCommand({
          Bucket: this.bucket,
          Key: safeKey,
        }),
      );
      return;
    }

    const targetPath = this.resolveLocalPath(safeKey);
    try {
      await fsp.unlink(targetPath);
    } catch {
      // Ignore missing files on cleanup
    }
  }

  async getSignedUrl(key: string, ttlSeconds = this.defaultTtlSeconds): Promise<SignedUrlResult> {
    const safeKey = this.sanitizeKey(key);
    const expiresEpoch = Math.floor(Date.now() / 1000) + ttlSeconds;
    const expiresAt = new Date(expiresEpoch * 1000).toISOString();

    if (this.driver === 's3' && this.s3Client) {
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: safeKey,
      });
      const url = await getSignedUrl(this.s3Client, command, { expiresIn: ttlSeconds });
      return { url, expiresAt };
    }

    const sig = this.signLocalParams(safeKey, expiresEpoch);
    const params = new URLSearchParams({
      key: safeKey,
      expires: String(expiresEpoch),
      sig,
    });

    return {
      url: `${this.apiPublicUrl}/api/storage/signed?${params.toString()}`,
      expiresAt,
    };
  }

  verifyLocalSignature(key: string, expires: number, sig: string): string {
    const safeKey = this.sanitizeKey(key);
    const now = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(expires) || expires < now) {
      throw new ForbiddenException('Signed media URL has expired.');
    }

    const expected = this.signLocalParams(safeKey, expires);
    const expectedBuf = Buffer.from(expected, 'hex');
    const actualBuf = Buffer.from(sig || '', 'hex');

    if (
      expectedBuf.length !== actualBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, actualBuf)
    ) {
      throw new ForbiddenException('Invalid media URL signature.');
    }

    const filePath = this.resolveLocalPath(safeKey);
    if (!fs.existsSync(filePath)) {
      throw new NotFoundException('Media object not found.');
    }

    return filePath;
  }

  private signLocalParams(key: string, expires: number): string {
    return crypto
      .createHmac('sha256', this.signingSecret)
      .update(`${key}:${expires}`)
      .digest('hex');
  }

  private resolveLocalPath(safeKey: string): string {
    const resolved = path.resolve(this.localDir, safeKey);
    if (!resolved.startsWith(this.localDir + path.sep) && resolved !== this.localDir) {
      throw new ForbiddenException('Access outside storage root is forbidden.');
    }
    return resolved;
  }
}
