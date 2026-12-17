import { ForbiddenException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import * as fs from 'node:fs/promises';
import * as os from 'node:os';
import * as path from 'node:path';
import { StorageService } from './storage.service';

describe('StorageService (local signed URLs)', () => {
  let tmpDir: string;
  let service: StorageService;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tbr-storage-'));
    const config = {
      get: (key: string) => {
        const map: Record<string, string> = {
          STORAGE_DRIVER: 'local',
          LOCAL_STORAGE_DIR: tmpDir,
          STORAGE_SIGNING_SECRET: 'test-secret-key-123456',
          API_PUBLIC_URL: 'http://localhost:4000',
          SIGNED_URL_TTL_SECONDS: '300',
        };
        return map[key];
      },
    } as unknown as ConfigService;

    service = new StorageService(config);
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('uploads a buffer and verifies its signed URL', async () => {
    const key = await service.uploadBuffer('audio/test-song.wav', Buffer.from('RIFFtest'), 'audio/wav');
    expect(key).toBe('audio/test-song.wav');

    const signed = await service.getSignedUrl(key, 120);
    const parsed = new URL(signed.url);
    const expires = Number(parsed.searchParams.get('expires'));
    const sig = parsed.searchParams.get('sig') || '';

    const resolvedPath = service.verifyLocalSignature(key, expires, sig);
    expect(resolvedPath).toContain('test-song.wav');
  });

  it('rejects tampered signatures and path traversal', async () => {
    await service.uploadBuffer('audio/test.wav', Buffer.from('data'), 'audio/wav');
    const signed = await service.getSignedUrl('audio/test.wav', 120);
    const parsed = new URL(signed.url);
    const expires = Number(parsed.searchParams.get('expires'));

    expect(() => service.verifyLocalSignature('audio/test.wav', expires, 'deadbeef')).toThrow(
      ForbiddenException,
    );
    expect(() => service.sanitizeKey('../secret.txt')).toThrow(ForbiddenException);
  });

  it('initializes Cloudflare R2 driver and generates signed R2 URLs for MP3/MP4', async () => {
    const r2Config = {
      get: (key: string) => {
        const map: Record<string, string> = {
          STORAGE_DRIVER: 'r2',
          R2_ACCOUNT_ID: 'acc123456789',
          R2_BUCKET: 'tunebloomrose-media',
          R2_ACCESS_KEY_ID: 'r2-access-key',
          R2_SECRET_ACCESS_KEY: 'r2-secret-key',
          SIGNED_URL_TTL_SECONDS: '300',
        };
        return map[key];
      },
    } as unknown as ConfigService;

    const r2Service = new StorageService(r2Config);
    expect(r2Service.getDriver()).toBe('r2');

    const signed = await r2Service.getSignedUrl('videos/demo-track.mp4', 180);
    expect(signed.url).toContain('acc123456789.r2.cloudflarestorage.com');
    expect(signed.url).toContain('videos/demo-track.mp4');
    expect(signed.url).toContain('X-Amz-Signature=');
  });
});
