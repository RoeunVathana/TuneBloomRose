import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as fsp from 'node:fs/promises';
import * as path from 'node:path';

export type StorageDriver = 'local' | 's3' | 'r2';

export interface SignedUrlResult {
  url: string;
  expiresAt: string;
}

@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly driver: StorageDriver;
  private readonly localDir: string;
  private readonly signingSecret: string;
  private readonly apiPublicUrl: string;
  private readonly defaultTtlSeconds: number;
  private readonly bucket: string;
  private readonly r2PublicUrl?: string;
  private readonly s3Client?: S3Client;
  private readonly signedUrlCache = new Map<
    string,
    { result: SignedUrlResult; cacheUntilMs: number }
  >();

  constructor(private readonly config: ConfigService) {
    const rawDriver = (this.config.get<string>('STORAGE_DRIVER') || 'local').trim().toLowerCase();
    this.driver = rawDriver === 'r2' ? 'r2' : rawDriver === 's3' ? 's3' : 'local';
    this.localDir = path.resolve(this.config.get<string>('LOCAL_STORAGE_DIR') || './uploads');
    this.signingSecret =
      this.config.get<string>('STORAGE_SIGNING_SECRET') || 'dev-insecure-storage-signing-secret';
    this.apiPublicUrl = (this.config.get<string>('API_PUBLIC_URL') || 'http://localhost:4000').replace(
      /\/+$/,
      '',
    );
    this.defaultTtlSeconds = Number(this.config.get<string>('SIGNED_URL_TTL_SECONDS') || 300);

    this.bucket =
      this.config.get<string>('R2_BUCKET')?.trim() ||
      this.config.get<string>('S3_BUCKET')?.trim() ||
      'tunebloomrose-media';

    this.r2PublicUrl = this.config.get<string>('R2_PUBLIC_URL')?.trim().replace(/\/+$/, '') || undefined;

    if (this.driver === 'r2' || this.driver === 's3') {
      const accountId = this.config.get<string>('R2_ACCOUNT_ID')?.trim();
      const explicitEndpoint =
        this.config.get<string>('R2_ENDPOINT')?.trim() ||
        this.config.get<string>('S3_ENDPOINT')?.trim();
      const endpoint =
        explicitEndpoint ||
        (accountId ? `https://${accountId}.r2.cloudflarestorage.com` : undefined);

      const accessKeyId =
        this.config.get<string>('R2_ACCESS_KEY_ID')?.trim() ||
        this.config.get<string>('S3_ACCESS_KEY_ID')?.trim() ||
        '';
      const secretAccessKey =
        this.config.get<string>('R2_SECRET_ACCESS_KEY')?.trim() ||
        this.config.get<string>('S3_SECRET_ACCESS_KEY')?.trim() ||
        '';

      const region =
        this.driver === 'r2'
          ? 'auto'
          : this.config.get<string>('S3_REGION')?.trim() || 'auto';

      this.s3Client = new S3Client({
        region,
        endpoint,
        forcePathStyle: true,
        // Required for AWS SDK v3.750+ compatibility with Cloudflare R2
        requestChecksumCalculation: 'WHEN_REQUIRED',
        responseChecksumValidation: 'WHEN_REQUIRED',
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });

      this.logger.log(
        `Storage initialized with driver=${this.driver.toUpperCase()} bucket=${this.bucket} endpoint=${endpoint || 'aws-default'}`,
      );
    }
  }

  getDriver(): StorageDriver {
    return this.driver;
  }

  sanitizeKey(key: string): string {
    const normalized = key.replace(/\\/g, '/').replace(/^\/+/, '');
    if (normalized.includes('..') || normalized.length === 0) {
      throw new ForbiddenException('Invalid storage object key.');
    }
    return normalized;
  }

  private invalidateSignedCache(safeKey: string) {
    for (const cacheKey of this.signedUrlCache.keys()) {
      if (cacheKey.startsWith(`${safeKey}::`)) {
        this.signedUrlCache.delete(cacheKey);
      }
    }
  }

  async uploadBuffer(key: string, buffer: Buffer, contentType: string): Promise<string> {
    const safeKey = this.sanitizeKey(key);
    this.invalidateSignedCache(safeKey);

    if ((this.driver === 'r2' || this.driver === 's3') && this.s3Client) {
      await this.s3Client.send(
        new PutObjectCommand({
          Bucket: this.bucket,
          Key: safeKey,
          Body: buffer,
          ContentType: contentType,
          CacheControl: 'public, max-age=31536000, immutable',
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
    this.invalidateSignedCache(safeKey);
    if ((this.driver === 'r2' || this.driver === 's3') && this.s3Client) {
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
    const cacheKey = `${safeKey}::${ttlSeconds}`;
    const nowMs = Date.now();
    const cached = this.signedUrlCache.get(cacheKey);
    if (cached && cached.cacheUntilMs > nowMs) {
      return cached.result;
    }

    const expiresEpoch = Math.floor(nowMs / 1000) + ttlSeconds;
    const expiresAt = new Date(expiresEpoch * 1000).toISOString();

    let result: SignedUrlResult;
    if ((this.driver === 'r2' || this.driver === 's3') && this.s3Client) {
      // Always use short-lived presigned GET URLs for private audio/video security
      const command = new GetObjectCommand({
        Bucket: this.bucket,
        Key: safeKey,
      });
      const url = await getSignedUrl(this.s3Client, command, { expiresIn: ttlSeconds });
      result = { url, expiresAt };
    } else {
      const sig = this.signLocalParams(safeKey, expiresEpoch);
      const params = new URLSearchParams({
        key: safeKey,
        expires: String(expiresEpoch),
        sig,
      });

      result = {
        url: `${this.apiPublicUrl}/api/storage/signed?${params.toString()}`,
        expiresAt,
      };
    }

    // Reuse identical signed URL for half the TTL so browsers cache covers/avatars in RAM (0ms)
    if (ttlSeconds >= 60) {
      if (this.signedUrlCache.size >= 2000) {
        const oldest = this.signedUrlCache.keys().next().value;
        if (oldest) this.signedUrlCache.delete(oldest);
      }
      this.signedUrlCache.set(cacheKey, {
        result,
        cacheUntilMs: nowMs + Math.floor(ttlSeconds * 500),
      });
    }

    return result;
  }

  getPublicCoverUrlIfConfigured(key: string): string | null {
    if (this.driver === 'r2' && this.r2PublicUrl) {
      return `${this.r2PublicUrl}/${this.sanitizeKey(key)}`;
    }
    return null;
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
