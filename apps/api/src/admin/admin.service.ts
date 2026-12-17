import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { SongSourceType } from '@prisma/client';
import * as path from 'node:path';
import { AudioProcessingService } from '../audio/audio-processing.service';
import { CatalogService } from '../catalog/catalog.service';
import { parseExternalMediaUrl } from '../common/utils/media-links.util';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';
import { TranslationService } from '../translation/translation.service';
import {
  CreateAlbumDto,
  CreateArtistDto,
  CreateGenreDto,
  UpdateGenreDto,
} from './dto/admin-metadata.dto';
import { CreateSongDto, UpdateSongDto } from './dto/admin-song.dto';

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

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly audioProcessing: AudioProcessingService,
    private readonly catalogService: CatalogService,
    @Optional() private readonly translationService?: TranslationService,
  ) {}

  async getDashboardStats() {
    const [totalSongs, totalArtists, totalAlbums, totalUsers, playSum] = await Promise.all([
      this.prisma.song.count(),
      this.prisma.artist.count(),
      this.prisma.album.count(),
      this.prisma.user.count(),
      this.prisma.song.aggregate({ _sum: { playCount: true } }),
    ]);

    return {
      totalSongs,
      totalArtists,
      totalAlbums,
      totalUsers,
      totalPlays: playSum._sum.playCount ?? 0,
      storageDriver: this.storage.getDriver(),
    };
  }

  async listAllSongs() {
    const songs = await this.prisma.song.findMany({
      include: {
        artist: { select: { id: true, name: true, slug: true } },
        album: { select: { id: true, title: true, slug: true, coverKey: true } },
        genre: { select: { id: true, name: true, nameKm: true, slug: true, accentHex: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    return Promise.all(
      songs.map(async (song) => ({
        ...(await this.catalogService.serializeSong(song)),
        isPublished: song.isPublished,
      })),
    );
  }

  async uploadSong(
    dto: CreateSongDto,
    audioFile?: Express.Multer.File,
    coverFile?: Express.Multer.File,
  ) {
    const trimmedExternalUrl = dto.externalUrl?.trim();

    if (!audioFile && !trimmedExternalUrl) {
      throw new BadRequestException(
        'Provide either an MP3/MP4/audio/video file or a YouTube/TikTok link.',
      );
    }

    if (audioFile) {
      if (!ALLOWED_TRACK_MIMES.has(audioFile.mimetype)) {
        throw new BadRequestException(
          `Unsupported track MIME type: ${audioFile.mimetype}. Allowed: MP3, WAV, FLAC, OGG, M4A, MP4, WebM, MOV.`,
        );
      }
      if (audioFile.size > MAX_TRACK_BYTES) {
        throw new BadRequestException('Track file exceeds 100 MB limit.');
      }
    }

    if (coverFile) {
      if (!ALLOWED_COVER_MIMES.has(coverFile.mimetype)) {
        throw new BadRequestException(
          `Unsupported cover media MIME type: ${coverFile.mimetype}. Allowed: JPG, PNG, WEBP, GIF, MP4, WEBM, MOV.`,
        );
      }
      if (coverFile.size > MAX_COVER_BYTES) {
        throw new BadRequestException('Cover media exceeds 100 MB limit.');
      }
    }

    const parsedExternal = trimmedExternalUrl ? parseExternalMediaUrl(trimmedExternalUrl) : null;

    const artist = await this.prisma.artist.findUnique({ where: { id: dto.artistId } });
    if (!artist) {
      throw new NotFoundException('Selected artist not found.');
    }

    if (dto.albumId) {
      const album = await this.prisma.album.findUnique({ where: { id: dto.albumId } });
      if (!album) throw new NotFoundException('Selected album not found.');
    }

    if (dto.genreId) {
      const genre = await this.prisma.genre.findUnique({ where: { id: dto.genreId } });
      if (!genre) throw new NotFoundException('Selected genre not found.');
    }

    const uniqueSuffix = Date.now().toString(36);
    const baseSlug = `${slugify(dto.title)}-${uniqueSuffix}`;

    let audioKey: string | null = null;
    let durationSeconds = dto.durationSeconds || 180;
    const sourceType: SongSourceType = parsedExternal
      ? parsedExternal.sourceType
      : SongSourceType.UPLOAD;

    if (audioFile && !parsedExternal) {
      const isVideoTrack =
        VIDEO_TRACK_MIMES.has(audioFile.mimetype) ||
        /\.(mp4|webm|mov)$/i.test(audioFile.originalname);
      const trackExt =
        path.extname(audioFile.originalname).toLowerCase() || (isVideoTrack ? '.mp4' : '.mp3');
      audioKey = `${isVideoTrack ? 'videos' : 'audio'}/${baseSlug}${trackExt}`;
      const audioInfo = await this.audioProcessing.extractAudioMetadata(
        audioFile.buffer,
        audioFile.originalname,
        dto.durationSeconds || 180,
      );
      durationSeconds = dto.durationSeconds || audioInfo.durationSeconds;
      await this.storage.uploadBuffer(audioKey, audioFile.buffer, audioFile.mimetype);
    }

    let coverKey: string | null = null;
    if (coverFile) {
      const coverExt =
        path.extname(coverFile.originalname).toLowerCase() ||
        (coverFile.mimetype === 'video/mp4'
          ? '.mp4'
          : coverFile.mimetype === 'video/webm'
            ? '.webm'
            : coverFile.mimetype === 'video/quicktime'
              ? '.mov'
              : coverFile.mimetype === 'image/gif'
                ? '.gif'
                : '.jpg');
      coverKey = `covers/${baseSlug}${coverExt}`;
      await this.storage.uploadBuffer(coverKey, coverFile.buffer, coverFile.mimetype);
    }

    const song = await this.prisma.song.create({
      data: {
        title: dto.title.trim(),
        slug: baseSlug,
        durationSeconds,
        sourceType,
        audioKey,
        externalUrl: parsedExternal?.canonicalUrl ?? null,
        externalId: parsedExternal?.externalId ?? null,
        externalCoverUrl: parsedExternal?.thumbnailUrl ?? null,
        coverKey,
        trackNumber: dto.trackNumber ?? null,
        isPublished: dto.isPublished ?? true,
        licenseInfo:
          dto.licenseInfo?.trim() ||
          (parsedExternal
            ? `${parsedExternal.sourceType === SongSourceType.YOUTUBE ? 'YouTube' : 'TikTok'} Official Embed`
            : 'Public Domain / Licensed'),
        artistId: dto.artistId,
        albumId: dto.albumId || null,
        genreId: dto.genreId || null,
      },
      include: {
        artist: { select: { id: true, name: true, slug: true } },
        album: { select: { id: true, title: true, slug: true, coverKey: true } },
        genre: { select: { id: true, name: true, nameKm: true, slug: true, accentHex: true } },
      },
    });

    return {
      ...(await this.catalogService.serializeSong(song)),
      isPublished: song.isPublished,
    };
  }

  async updateSong(id: string, dto: UpdateSongDto) {
    const existing = await this.prisma.song.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Song not found.');
    }

    const parsedExternal = dto.externalUrl?.trim()
      ? parseExternalMediaUrl(dto.externalUrl.trim())
      : null;

    const updated = await this.prisma.song.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.artistId !== undefined ? { artistId: dto.artistId } : {}),
        ...(dto.albumId !== undefined ? { albumId: dto.albumId || null } : {}),
        ...(dto.genreId !== undefined ? { genreId: dto.genreId || null } : {}),
        ...(dto.trackNumber !== undefined ? { trackNumber: dto.trackNumber } : {}),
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
      include: {
        artist: { select: { id: true, name: true, slug: true } },
        album: { select: { id: true, title: true, slug: true, coverKey: true } },
        genre: { select: { id: true, name: true, nameKm: true, slug: true, accentHex: true } },
      },
    });

    return {
      ...(await this.catalogService.serializeSong(updated)),
      isPublished: updated.isPublished,
    };
  }

  async deleteSong(id: string) {
    const existing = await this.prisma.song.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Song not found.');
    }

    await this.prisma.song.delete({ where: { id } });
    if (existing.audioKey) {
      await this.storage.deleteObject(existing.audioKey);
    }
    if (existing.coverKey) {
      await this.storage.deleteObject(existing.coverKey);
    }

    return { deleted: true, id };
  }

  async createArtist(dto: CreateArtistDto) {
    const slug = `${slugify(dto.name)}-${Date.now().toString(36).slice(-4)}`;
    return this.prisma.artist.create({
      data: {
        name: dto.name.trim(),
        slug,
        bio: dto.bio?.trim() || null,
      },
    });
  }

  async createAlbum(dto: CreateAlbumDto) {
    const artist = await this.prisma.artist.findUnique({ where: { id: dto.artistId } });
    if (!artist) throw new NotFoundException('Artist not found.');

    const slug = `${slugify(dto.title)}-${Date.now().toString(36).slice(-4)}`;
    return this.prisma.album.create({
      data: {
        title: dto.title.trim(),
        slug,
        artistId: dto.artistId,
        releaseYear: dto.releaseYear ?? null,
      },
    });
  }

  async createGenre(dto: CreateGenreDto) {
    const cleanName = dto.name.trim();
    const existingByName = await this.prisma.genre.findUnique({ where: { name: cleanName } });
    if (existingByName) {
      throw new BadRequestException('A song type with this name already exists.');
    }

    const baseSlug = slugify(cleanName);
    const existingBySlug = await this.prisma.genre.findUnique({ where: { slug: baseSlug } });
    const slug = existingBySlug ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;

    let resolvedNameKm = dto.nameKm?.trim() || null;
    if (!resolvedNameKm && this.translationService) {
      const auto = await this.translationService.translateText(cleanName, 'km');
      if (auto && auto !== cleanName) {
        resolvedNameKm = auto;
      }
    }

    return this.prisma.genre.create({
      data: {
        name: cleanName,
        nameKm: resolvedNameKm,
        slug,
        accentHex: dto.accentHex || '#f43f5e',
      },
    });
  }

  async updateGenre(id: string, dto: UpdateGenreDto) {
    const existing = await this.prisma.genre.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Song type not found.');
    }

    let nextName: string | undefined;
    let nextSlug: string | undefined;
    if (dto.name !== undefined) {
      const trimmed = dto.name.trim();
      if (!trimmed) {
        throw new BadRequestException('Song type name cannot be empty.');
      }
      const conflict = await this.prisma.genre.findFirst({
        where: { name: trimmed, id: { not: id } },
      });
      if (conflict) {
        throw new BadRequestException('Another song type already uses this name.');
      }
      nextName = trimmed;
      if (trimmed !== existing.name) {
        const candidateSlug = slugify(trimmed);
        const slugConflict = await this.prisma.genre.findFirst({
          where: { slug: candidateSlug, id: { not: id } },
        });
        nextSlug = slugConflict
          ? `${candidateSlug}-${Date.now().toString(36).slice(-4)}`
          : candidateSlug;
      }
    }

    return this.prisma.genre.update({
      where: { id },
      data: {
        ...(nextName !== undefined ? { name: nextName } : {}),
        ...(nextSlug !== undefined ? { slug: nextSlug } : {}),
        ...(dto.nameKm !== undefined ? { nameKm: dto.nameKm.trim() || null } : {}),
        ...(dto.accentHex !== undefined ? { accentHex: dto.accentHex } : {}),
      },
    });
  }

  async deleteGenre(id: string) {
    const existing = await this.prisma.genre.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Song type not found.');
    }

    await this.prisma.genre.delete({ where: { id } });
    return { deleted: true, id };
  }
}
