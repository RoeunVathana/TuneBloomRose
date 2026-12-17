import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Role } from '@prisma/client';
import type { AudioProcessingService } from '../audio/audio-processing.service';
import type { CatalogService } from '../catalog/catalog.service';
import type { PrismaService } from '../prisma/prisma.service';
import type { StorageService } from '../storage/storage.service';
import { ProfileService } from './profile.service';

describe('ProfileService', () => {
  let service: ProfileService;
  let prisma: {
    user: { findUnique: jest.Mock; findFirst: jest.Mock; update: jest.Mock };
    song: {
      count: jest.Mock;
      aggregate: jest.Mock;
      findMany: jest.Mock;
      findUnique: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
      delete: jest.Mock;
    };
    artist: { findFirst: jest.Mock; create: jest.Mock };
    favorite: { count: jest.Mock };
    playlist: { count: jest.Mock };
  };
  let storage: { uploadBuffer: jest.Mock; deleteObject: jest.Mock; getSignedUrl: jest.Mock };
  let audioProcessing: { extractAudioMetadata: jest.Mock };
  let catalogService: { serializeSong: jest.Mock };

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn(), findFirst: jest.fn(), update: jest.fn() },
      song: {
        count: jest.fn().mockResolvedValue(2),
        aggregate: jest.fn().mockResolvedValue({ _sum: { playCount: 45 } }),
        findMany: jest.fn().mockResolvedValue([]),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        delete: jest.fn(),
      },
      artist: { findFirst: jest.fn(), create: jest.fn() },
      favorite: { count: jest.fn().mockResolvedValue(3) },
      playlist: { count: jest.fn().mockResolvedValue(1) },
    };
    storage = {
      uploadBuffer: jest.fn().mockResolvedValue(undefined),
      deleteObject: jest.fn().mockResolvedValue(undefined),
      getSignedUrl: jest
        .fn()
        .mockResolvedValue({ url: 'https://cdn.example.com/avatars/u1.jpg', expiresAt: '' }),
    };
    audioProcessing = {
      extractAudioMetadata: jest.fn().mockResolvedValue({ durationSeconds: 120 }),
    };
    catalogService = {
      serializeSong: jest.fn().mockImplementation((s) => Promise.resolve(s)),
    };

    service = new ProfileService(
      prisma as unknown as PrismaService,
      storage as unknown as StorageService,
      audioProcessing as unknown as AudioProcessingService,
      catalogService as unknown as CatalogService,
    );
  });

  it('rejects updating to a username already owned by another user', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      username: 'aria',
      passwordHash: null,
    });
    prisma.user.findFirst.mockResolvedValue({ id: 'user-2', username: 'taken_name' });

    await expect(
      service.updateProfile('user-1', { username: 'taken_name' }),
    ).rejects.toThrow(ConflictException);
  });

  it('forbids a regular user from editing another user song', async () => {
    prisma.song.findUnique.mockResolvedValue({
      id: 'song-9',
      uploadedById: 'other-user',
    });

    await expect(
      service.updateMySong('user-1', Role.USER, 'song-9', { title: 'Hacked' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('forbids a regular user from deleting another user song', async () => {
    prisma.song.findUnique.mockResolvedValue({
      id: 'song-9',
      uploadedById: 'other-user',
      audioKey: 'audio/s9.mp3',
      coverKey: null,
    });

    await expect(service.deleteMySong('user-1', Role.USER, 'song-9')).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows owner to delete their own song and cleans up storage keys', async () => {
    prisma.song.findUnique.mockResolvedValue({
      id: 'song-1',
      uploadedById: 'user-1',
      audioKey: 'audio/my-song.mp3',
      coverKey: 'covers/my-song.jpg',
    });
    prisma.song.delete.mockResolvedValue({ id: 'song-1' });

    const res = await service.deleteMySong('user-1', Role.USER, 'song-1');

    expect(res).toEqual({ deleted: true, id: 'song-1' });
    expect(storage.deleteObject).toHaveBeenCalledWith('audio/my-song.mp3');
    expect(storage.deleteObject).toHaveBeenCalledWith('covers/my-song.jpg');
  });
});
