import { BadRequestException } from '@nestjs/common';
import type { AudioProcessingService } from '../audio/audio-processing.service';
import type { CatalogService } from '../catalog/catalog.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { StorageService } from '../storage/storage.service';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  let service: AdminService;
  let prisma: {
    artist: { findUnique: jest.Mock };
    song: { create: jest.Mock };
  };
  let storage: { uploadBuffer: jest.Mock; getDriver: jest.Mock };
  let audioProcessing: { extractAudioMetadata: jest.Mock };
  let catalogService: { serializeSong: jest.Mock };

  beforeEach(() => {
    prisma = {
      artist: { findUnique: jest.fn() },
      song: { create: jest.fn() },
    };
    storage = {
      uploadBuffer: jest.fn().mockResolvedValue('audio/song.mp3'),
      getDriver: jest.fn().mockReturnValue('local'),
    };
    audioProcessing = {
      extractAudioMetadata: jest.fn().mockResolvedValue({ durationSeconds: 120, usedFfmpeg: false }),
    };
    catalogService = {
      serializeSong: jest.fn().mockResolvedValue({ id: 'song-1', title: 'Rose Song' }),
    };

    service = new AdminService(
      prisma as unknown as PrismaService,
      storage as unknown as StorageService,
      audioProcessing as unknown as AudioProcessingService,
      catalogService as unknown as CatalogService,
    );
  });

  it('rejects unsupported audio MIME types', async () => {
    const badFile = {
      mimetype: 'application/x-msdownload',
      size: 100,
      originalname: 'bad.exe',
      buffer: Buffer.from('nope'),
    } as Express.Multer.File;

    await expect(
      service.uploadSong({ title: 'Test', artistId: 'artist-1' }, badFile),
    ).rejects.toThrow(BadRequestException);
  });

  it('uploads valid audio and creates song record', async () => {
    prisma.artist.findUnique.mockResolvedValue({ id: 'artist-1', name: 'Clara Velvet' });
    prisma.song.create.mockResolvedValue({ id: 'song-1', title: 'Rose Song', isPublished: true });

    const audioFile = {
      mimetype: 'audio/mpeg',
      size: 1024,
      originalname: 'rose.mp3',
      buffer: Buffer.from('ID3'),
    } as Express.Multer.File;

    const result = await service.uploadSong(
      { title: 'Rose Song', artistId: 'artist-1' },
      audioFile,
    );

    expect(storage.uploadBuffer).toHaveBeenCalled();
    expect(result.title).toBe('Rose Song');
  });

  it('creates a YouTube song from externalUrl without requiring an audio file', async () => {
    prisma.artist.findUnique.mockResolvedValue({ id: 'artist-1', name: 'Clara Velvet' });
    prisma.song.create.mockResolvedValue({ id: 'song-yt', title: 'YT Rose', isPublished: true });
    catalogService.serializeSong.mockResolvedValue({
      id: 'song-yt',
      title: 'YT Rose',
      sourceType: 'YOUTUBE',
    });

    const result = await service.uploadSong({
      title: 'YT Rose',
      artistId: 'artist-1',
      externalUrl: 'https://youtu.be/dQw4w9WgXcQ',
    });

    expect(storage.uploadBuffer).not.toHaveBeenCalled();
    expect(prisma.song.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          sourceType: 'YOUTUBE',
          externalId: 'dQw4w9WgXcQ',
          audioKey: null,
        }),
      }),
    );
    expect(result.title).toBe('YT Rose');
  });
});
