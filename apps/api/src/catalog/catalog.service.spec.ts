import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { StorageService } from '../storage/storage.service';
import { CatalogService } from './catalog.service';

describe('CatalogService', () => {
  let service: CatalogService;
  let prisma: {
    song: { findFirst: jest.Mock; update: jest.Mock };
    playHistory: { create: jest.Mock };
    favorite: { findMany: jest.Mock };
  };
  let storage: { getSignedUrl: jest.Mock };

  beforeEach(() => {
    prisma = {
      song: {
        findFirst: jest.fn(),
        update: jest.fn(),
      },
      playHistory: {
        create: jest.fn(),
      },
      favorite: {
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    storage = {
      getSignedUrl: jest.fn().mockResolvedValue({
        url: 'http://localhost:4000/api/storage/signed?key=audio/song.wav',
        expiresAt: '2026-12-17T21:00:00.000Z',
      }),
    };

    service = new CatalogService(
      prisma as unknown as PrismaService,
      storage as unknown as StorageService,
    );
  });

  it('returns signed stream URL, increments playCount, and logs playHistory for user', async () => {
    prisma.song.findFirst.mockResolvedValue({
      id: 'song-1',
      sourceType: 'UPLOAD',
      audioKey: 'audio/song.wav',
      externalUrl: null,
      externalId: null,
    });
    prisma.song.update.mockResolvedValue({});
    prisma.playHistory.create.mockResolvedValue({});

    const res = await service.getSignedStreamUrl('song-1', 'user-1');

    expect(res.streamUrl).toContain('/api/storage/signed');
    expect(prisma.song.update).toHaveBeenCalledWith({
      where: { id: 'song-1' },
      data: { playCount: { increment: 1 } },
    });
    expect(prisma.playHistory.create).toHaveBeenCalledWith({
      data: { userId: 'user-1', songId: 'song-1' },
    });
  });

  it('throws NotFoundException when song does not exist', async () => {
    prisma.song.findFirst.mockResolvedValue(null);
    await expect(service.getSongById('missing')).rejects.toThrow(NotFoundException);
  });
});
