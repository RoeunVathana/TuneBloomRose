import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Role, SongSourceType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as path from 'node:path';
import { AudioProcessingService } from '../audio/audio-processing.service';
import { CatalogService } from '../catalog/catalog.service';
import { parseExternalMediaUrl } from '../common/utils/media-links.util';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { CreateUserSongDto, UpdateProfileDto, UpdateUserSongDto } from './dto/profile.dto';

const ALLOWED_AVATAR_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif']);
const MAX_AVATAR_BYTES = 10 * 1024 * 1024;

const ALLOWED_TRACK_MIMES = new Set([
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/wave',
  'audio/flac',
  'audio/ogg',
  'audio/mp4',
  'audio/x-m4a',
  'audio/aac',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);
const VIDEO_TRACK_MIMES = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
const ALLOWED_COVER_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'video/mp4',
  'video/webm',
  'video/quicktime',
]);
const MAX_TRACK_BYTES = 100 * 1024 * 1024;
const MAX_COVER_BYTES = 100 * 1024 * 1024;

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'item'
  );
}

const songInclude = {
  artist: { select: { id: true, name: true, slug: true } },
  album: { select: { id: true, title: true, slug: true, coverKey: true } },
  genre: { select: { id: true, name: true, nameKm: true, slug: true, accentHex: true } },
};

@Injectable()
export class ProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audioProcessing: AudioProcessingService,
    private readonly catalogService: CatalogService,
  ) {}

  private async resolveAvatarUrl(raw: string | null): Promise<string | null> {
    if (!raw) return null;
    if (raw.startsWith('avatars/')) {
      return (await this.storage.getSignedUrl(raw, 3600)).url;
    }
    return raw;
  }

  async getProfile(userId: string) {
    const [user, uploadedSongsCount, favoritesCount, playlistsCount, playsAgg] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: userId },
        select: {
          id: true,
          email: true,
          username: true,
          displayName: true,
          bio: true,
          avatarUrl: true,
          role: true,
          passwordHash: true,
          createdAt: true,
        },
      }),
      this.prisma.song.count({ where: { uploadedById: userId } }),
      this.prisma.favorite.count({ where: { userId } }),
      this.prisma.playlist.count({ where: { userId } }),
      this.prisma.song.aggregate({
        where: { uploadedById: userId },
        _sum: { playCount: true },
      }),
    ]);

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    return {
      id: user.id,
      email: user.email,
      username: user.username,
      displayName: user.displayName,
      bio: user.bio,
      avatarUrl: await this.resolveAvatarUrl(user.avatarUrl),
      role: user.role,
      hasPassword: Boolean(user.passwordHash),
      createdAt: user.createdAt,
      stats: {
        uploadedSongsCount,
        favoritesCount,
        playlistsCount,
        totalPlays: playsAgg._sum.playCount ?? 0,
      },
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const existing = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!existing) {
      throw new NotFoundException('User not found.');
    }

    let nextUsername: string | undefined;
    if (dto.username !== undefined) {
      const normalized = dto.username.trim().toLowerCase();
      if (normalized !== existing.username) {
        const conflict = await this.prisma.user.findFirst({
          where: { username: normalized, id: { not: userId } },
        });
        if (conflict) {
          throw new ConflictException('That username is already taken.');
        }
        nextUsername = normalized;
      }
    }

    let nextPasswordHash: string | undefined;
    if (dto.newPassword) {
      if (existing.passwordHash) {
        if (!dto.currentPassword) {
          throw new BadRequestException('Please enter your current password to set a new one.');
        }
        const matches = await bcrypt.compare(dto.currentPassword, existing.passwordHash);
        if (!matches) {
          throw new UnauthorizedException('Current password is incorrect.');
        }
      }
      nextPasswordHash = await bcrypt.hash(dto.newPassword, 10);
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(dto.displayName !== undefined ? { displayName: dto.displayName.trim() } : {}),
        ...(nextUsername !== undefined ? { username: nextUsername } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio.trim() || null } : {}),
        ...(nextPasswordHash !== undefined ? { passwordHash: nextPasswordHash } : {}),
      },
    });

    return this.getProfile(userId);
  }

  async uploadAvatar(userId: string, file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('Please choose an image file to upload.');
    }
    if (!ALLOWED_AVATAR_MIMES.has(file.mimetype)) {
      throw new BadRequestException('Unsupported avatar format. Use JPG, PNG, WebP, or GIF.');
    }
    if (file.size > MAX_AVATAR_BYTES) {
      throw new BadRequestException('Avatar image must be under 10 MB.');
    }

    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, avatarUrl: true },
    });
    if (!existing) {
      throw new NotFoundException('User not found.');
    }

    const ext = path.extname(file.originalname) || '.jpg';
    const key = `avatars/${userId}-${Date.now()}${ext.toLowerCase()}`;
    await this.storage.uploadBuffer(key, file.buffer, file.mimetype);

    if (existing.avatarUrl && existing.avatarUrl.startsWith('avatars/')) {
      await this.storage.deleteObject(existing.avatarUrl);
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: { avatarUrl: key },
    });

    return this.getProfile(userId);
  }

  async listMySongs(userId: string) {
    const songs = await this.prisma.song.findMany({
      where: { uploadedById: userId },
      include: songInclude,
      orderBy: { createdAt: 'desc' },
    });

    return Promise.all(
      songs.map(async (song) => ({
        ...(await this.catalogService.serializeSong(song)),
        isPublished: song.isPublished,
      })),
    );
  }

  private async resolveOrCreateArtist(preferredName: string) {
    const clean = preferredName.trim();
    const existing = await this.prisma.artist.findFirst({
      where: { name: { equals: clean, mode: 'insensitive' } },
    });
    if (existing) return existing;

    const slug = `${slugify(clean)}-${Date.now().toString(36).slice(-4)}`;
    return this.prisma.artist.create({
      data: { name: clean, slug },
    });
  }

  async createMySong(
    userId: string,
    dto: CreateUserSongDto,
    audioFile?: Express.Multer.File,
    coverFile?: Express.Multer.File,
  ) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, displayName: true },
    });
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const hasExternalUrl = Boolean(dto.externalUrl && dto.externalUrl.trim().length > 0);
    if (!audioFile && !hasExternalUrl) {
      throw new BadRequestException(
        'Provide either an audio/MP4 file upload or a YouTube/TikTok link.',
      );
    }

    let parsedExternal: ReturnType<typeof parseExternalMediaUrl> | null = null;
    if (hasExternalUrl) {
      try {
        parsedExternal = parseExternalMediaUrl(dto.externalUrl!);
      } catch (err) {
        throw new BadRequestException(
          err instanceof Error ? err.message : 'Invalid YouTube or TikTok link.',
        );
      }
    }

    if (audioFile) {
      if (!ALLOWED_TRACK_MIMES.has(audioFile.mimetype)) {
        throw new BadRequestException(
          'Unsupported track format. Allowed: MP3, WAV, FLAC, OGG, M4A, AAC, MP4, WebM, MOV.',
        );
      }
      if (audioFile.size > MAX_TRACK_BYTES) {
        throw new BadRequestException('Track file exceeds 100 MB limit.');
      }
    }

    if (coverFile) {
      if (!ALLOWED_COVER_MIMES.has(coverFile.mimetype)) {
        throw new BadRequestException(
          'Unsupported cover format. Allowed: JPG, PNG, WebP, GIF, MP4, WebM, MOV.',
        );
      }
      if (coverFile.size > MAX_COVER_BYTES) {
        throw new BadRequestException('Cover media exceeds 100 MB limit.');
      }
    }

    const artist = await this.resolveOrCreateArtist(dto.artistName?.trim() || user.displayName);

    const uniqueSuffix = Date.now().toString(36);
    const slug = `${slugify(dto.title)}-${uniqueSuffix}`;

    let audioKey: string | null = null;
    let durationSeconds = dto.durationSeconds ?? 0;

    if (audioFile) {
      const isVideoTrack = VIDEO_TRACK_MIMES.has(audioFile.mimetype);
      const trackExt = path.extname(audioFile.originalname) || (isVideoTrack ? '.mp4' : '.mp3');
      audioKey = `${isVideoTrack ? 'videos' : 'audio'}/${slug}${trackExt.toLowerCase()}`;
      if (!durationSeconds) {
        const meta = await this.audioProcessing.extractAudioMetadata(
          audioFile.buffer,
          audioFile.originalname,
          180,
        );
        durationSeconds = meta.durationSeconds || 180;
      }
      await this.storage.uploadBuffer(audioKey, audioFile.buffer, audioFile.mimetype);
    }

    let coverKey: string | null = null;
    if (coverFile) {
      const coverExt = path.extname(coverFile.originalname) || '.jpg';
      coverKey = `covers/${slug}${coverExt.toLowerCase()}`;
      await this.storage.uploadBuffer(coverKey, coverFile.buffer, coverFile.mimetype);
    }

    const song = await this.prisma.song.create({
      data: {
        title: dto.title.trim(),
        slug,
        durationSeconds,
        sourceType: parsedExternal ? parsedExternal.sourceType : SongSourceType.UPLOAD,
        audioKey,
        externalUrl: parsedExternal?.canonicalUrl ?? null,
        externalId: parsedExternal?.externalId ?? null,
        externalCoverUrl: parsedExternal?.thumbnailUrl ?? null,
        coverKey,
        isPublished: dto.isPublished ?? true,
        licenseInfo:
          dto.licenseInfo?.trim() ||
          (parsedExternal
            ? `${parsedExternal.sourceType === SongSourceType.YOUTUBE ? 'YouTube' : 'TikTok'} Official Embed`
            : 'Original / User Owned'),
        artistId: artist.id,
        genreId: dto.genreId || null,
        uploadedById: userId,
      },
      include: songInclude,
    });

    return {
      ...(await this.catalogService.serializeSong(song)),
      isPublished: song.isPublished,
    };
  }

  async updateMySong(userId: string, role: Role, songId: string, dto: UpdateUserSongDto) {
    const existing = await this.prisma.song.findUnique({ where: { id: songId } });
    if (!existing) {
      throw new NotFoundException('Song not found.');
    }
    if (existing.uploadedById !== userId && role !== Role.ADMIN) {
      throw new ForbiddenException('You can only edit songs that you uploaded.');
    }

    const parsedExternal = dto.externalUrl?.trim()
      ? parseExternalMediaUrl(dto.externalUrl.trim())
      : null;

    const updated = await this.prisma.song.update({
      where: { id: songId },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.genreId !== undefined ? { genreId: dto.genreId || null } : {}),
        ...(dto.licenseInfo !== undefined ? { licenseInfo: dto.licenseInfo.trim() } : {}),
        ...(dto.isPublished !== undefined ? { isPublished: dto.isPublished } : {}),
        ...(parsedExternal
          ? {
              sourceType: parsedExternal.sourceType,
              externalUrl: parsedExternal.canonicalUrl,
              externalId: parsedExternal.externalId,
              externalCoverUrl: parsedExternal.thumbnailUrl,
            }
          : {}),
      },
      include: songInclude,
    });

    return {
      ...(await this.catalogService.serializeSong(updated)),
      isPublished: updated.isPublished,
    };
  }

  async deleteMySong(userId: string, role: Role, songId: string) {
    const existing = await this.prisma.song.findUnique({ where: { id: songId } });
    if (!existing) {
      throw new NotFoundException('Song not found.');
    }
    if (existing.uploadedById !== userId && role !== Role.ADMIN) {
      throw new ForbiddenException('You can only delete songs that you uploaded.');
    }

    await this.prisma.song.delete({ where: { id: songId } });
    if (existing.audioKey) {
      await this.storage.deleteObject(existing.audioKey);
    }
    if (existing.coverKey) {
      await this.storage.deleteObject(existing.coverKey);
    }

    return { deleted: true, id: songId };
  }
}
