import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { Role, SongSourceType } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import * as path from 'node:path';
import { AuthService } from '../auth/auth.service';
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
  UpdateAlbumDto,
  UpdateArtistDto,
  UpdateGenreDto,
} from './dto/admin-metadata.dto';
import { CreateSongDto, UpdateSongDto } from './dto/admin-song.dto';
import { CreateAdminPlaylistDto, UpdateAdminPlaylistDto } from './dto/admin-playlist.dto';
import { CreateAdminUserDto, UpdateAdminUserDto } from './dto/admin-user.dto';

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
const ALLOWED_ARTIST_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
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
    private readonly authService: AuthService,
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

  async updateSong(
    id: string,
    dto: UpdateSongDto,
    audioFile?: Express.Multer.File,
    coverFile?: Express.Multer.File,
  ) {
    const existing = await this.prisma.song.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Song not found.');
    }

    if (audioFile && dto.externalUrl?.trim()) {
      throw new BadRequestException('Choose either an uploaded track or an external link, not both.');
    }
    if (audioFile && (!ALLOWED_TRACK_MIMES.has(audioFile.mimetype) || audioFile.size > MAX_TRACK_BYTES)) {
      throw new BadRequestException('Track file must be a supported audio/video type under 100 MB.');
    }
    if (coverFile && (!ALLOWED_COVER_MIMES.has(coverFile.mimetype) || coverFile.size > MAX_COVER_BYTES)) {
      throw new BadRequestException('Cover file must be a supported image/video type under 100 MB.');
    }

    if (dto.artistId) {
      const artist = await this.prisma.artist.findUnique({ where: { id: dto.artistId }, select: { id: true } });
      if (!artist) throw new NotFoundException('Selected artist not found.');
    }
    const nextArtistId = dto.artistId ?? existing.artistId;
    const nextAlbumId = dto.albumId === undefined ? existing.albumId : dto.albumId || null;
    if (nextAlbumId) {
      const album = await this.prisma.album.findUnique({ where: { id: nextAlbumId }, select: { artistId: true } });
      if (!album) throw new NotFoundException('Selected album not found.');
      if (album.artistId !== nextArtistId) {
        throw new BadRequestException('The selected album must belong to the selected artist.');
      }
    }
    if (dto.genreId) {
      const genre = await this.prisma.genre.findUnique({ where: { id: dto.genreId }, select: { id: true } });
      if (!genre) throw new NotFoundException('Selected genre not found.');
    }

    const parsedExternal = dto.externalUrl?.trim()
      ? parseExternalMediaUrl(dto.externalUrl.trim())
      : null;
    let newAudioKey: string | undefined;
    let newCoverKey: string | undefined;
    const updated = await (async () => {
      let audioDuration: number | undefined;
      if (audioFile) {
        const isVideoTrack = VIDEO_TRACK_MIMES.has(audioFile.mimetype) || /\.(mp4|webm|mov)$/i.test(audioFile.originalname);
        const extension = path.extname(audioFile.originalname).toLowerCase() || (isVideoTrack ? '.mp4' : '.mp3');
        const baseSlug = `${slugify(dto.title?.trim() || existing.title)}-${Date.now().toString(36)}`;
        newAudioKey = `${isVideoTrack ? 'videos' : 'audio'}/${baseSlug}${extension}`;
        const info = await this.audioProcessing.extractAudioMetadata(
          audioFile.buffer,
          audioFile.originalname,
          dto.durationSeconds || existing.durationSeconds || 180,
        );
        audioDuration = info.durationSeconds;
        await this.storage.uploadBuffer(newAudioKey, audioFile.buffer, audioFile.mimetype);
      }
      if (coverFile) {
        const extension = path.extname(coverFile.originalname).toLowerCase() || '.jpg';
        const baseSlug = `${slugify(dto.title?.trim() || existing.title)}-${Date.now().toString(36)}`;
        newCoverKey = `covers/${baseSlug}${extension}`;
        await this.storage.uploadBuffer(newCoverKey, coverFile.buffer, coverFile.mimetype);
      }

      return this.prisma.song.update({
        where: { id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
          ...(dto.artistId !== undefined ? { artistId: dto.artistId } : {}),
          ...(dto.albumId !== undefined ? { albumId: dto.albumId || null } : {}),
          ...(dto.genreId !== undefined ? { genreId: dto.genreId || null } : {}),
          ...(dto.trackNumber !== undefined ? { trackNumber: dto.trackNumber } : {}),
          ...(dto.durationSeconds !== undefined || audioFile
            ? { durationSeconds: dto.durationSeconds ?? audioDuration ?? existing.durationSeconds }
            : {}),
          ...(dto.licenseInfo !== undefined ? { licenseInfo: dto.licenseInfo.trim() } : {}),
          ...(dto.isPublished !== undefined ? { isPublished: dto.isPublished } : {}),
          ...(audioFile
            ? {
                sourceType: SongSourceType.UPLOAD,
                audioKey: newAudioKey ?? null,
                externalUrl: null,
                externalId: null,
                externalCoverUrl: null,
              }
            : {}),
          ...(newCoverKey ? { coverKey: newCoverKey } : {}),
          ...(parsedExternal
            ? {
                sourceType: parsedExternal.sourceType,
                audioKey: null,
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
    })().catch(async (error: unknown) => {
      await Promise.all(
        [newAudioKey, newCoverKey]
          .filter((key): key is string => Boolean(key))
          .map((key) => this.storage.deleteObject(key).catch(() => undefined)),
      );
      throw error;
    });

    const replacedAudio = Boolean(newAudioKey || parsedExternal);
    if (replacedAudio && existing.audioKey) await this.storage.deleteObject(existing.audioKey).catch(() => undefined);
    if (newCoverKey && existing.coverKey) await this.storage.deleteObject(existing.coverKey).catch(() => undefined);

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

  async createArtist(dto: CreateArtistDto, imageFile?: Express.Multer.File) {
    if (imageFile && (!ALLOWED_ARTIST_IMAGE_MIMES.has(imageFile.mimetype) || imageFile.size > MAX_COVER_BYTES)) {
      throw new BadRequestException('Artist image must be JPEG, PNG, WebP, or GIF under 100 MB.');
    }
    const slug = `${slugify(dto.name)}-${Date.now().toString(36).slice(-4)}`;
    const imageExt = imageFile ? path.extname(imageFile.originalname).toLowerCase() || '.jpg' : '';
    const imageKey = imageFile ? `artists/${slug}${imageExt}` : null;
    if (imageFile && imageKey) await this.storage.uploadBuffer(imageKey, imageFile.buffer, imageFile.mimetype);
    let artist;
    try {
      artist = await this.prisma.artist.create({
        data: {
          name: dto.name.trim(),
          slug,
          bio: dto.bio?.trim() || null,
          imageKey,
        },
      });
    } catch (error) {
      if (imageKey) await this.storage.deleteObject(imageKey).catch(() => undefined);
      throw error;
    }
    return {
      id: artist.id,
      name: artist.name,
      slug: artist.slug,
      bio: artist.bio,
      imageUrl: artist.imageKey ? (await this.storage.getSignedUrl(artist.imageKey, 900)).url : null,
      songCount: 0,
      albumCount: 0,
    };
  }

  async updateArtist(id: string, dto: UpdateArtistDto, imageFile?: Express.Multer.File) {
    const existing = await this.prisma.artist.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Artist not found.');
    if (imageFile && (!ALLOWED_ARTIST_IMAGE_MIMES.has(imageFile.mimetype) || imageFile.size > MAX_COVER_BYTES)) {
      throw new BadRequestException('Artist image must be JPEG, PNG, WebP, or GIF under 100 MB.');
    }

    const cleanName = dto.name?.trim();
    let slug: string | undefined;
    if (cleanName && cleanName !== existing.name) {
      const baseSlug = slugify(cleanName);
      const conflict = await this.prisma.artist.findFirst({
        where: { slug: baseSlug, id: { not: id } },
      });
      slug = conflict ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;
    }

    const imageKey = imageFile
      ? `artists/${slugify(cleanName || existing.name)}-${Date.now().toString(36)}${path.extname(imageFile.originalname).toLowerCase() || '.jpg'}`
      : undefined;
    if (imageFile && imageKey) await this.storage.uploadBuffer(imageKey, imageFile.buffer, imageFile.mimetype);
    let updated;
    try {
      updated = await this.prisma.artist.update({
        where: { id },
        data: {
          ...(cleanName ? { name: cleanName } : {}),
          ...(slug ? { slug } : {}),
          ...(dto.bio !== undefined ? { bio: dto.bio?.trim() || null } : {}),
          ...(imageKey ? { imageKey } : {}),
        },
        include: { _count: { select: { songs: true, albums: true } } },
      });
    } catch (error) {
      if (imageKey) await this.storage.deleteObject(imageKey).catch(() => undefined);
      throw error;
    }
    if (imageKey && existing.imageKey) await this.storage.deleteObject(existing.imageKey).catch(() => undefined);
    return {
      id: updated.id,
      name: updated.name,
      slug: updated.slug,
      bio: updated.bio,
      imageUrl: updated.imageKey ? (await this.storage.getSignedUrl(updated.imageKey, 900)).url : null,
      songCount: updated._count.songs,
      albumCount: updated._count.albums,
    };
  }

  async deleteArtist(id: string) {
    const existing = await this.prisma.artist.findUnique({
      where: { id },
      include: { _count: { select: { songs: true, albums: true } } },
    });
    if (!existing) throw new NotFoundException('Artist not found.');
    if (existing._count.songs > 0 || existing._count.albums > 0) {
      throw new BadRequestException(
        'This artist still has albums or songs. Reassign or delete those items first.',
      );
    }

    await this.prisma.artist.delete({ where: { id } });
    if (existing.imageKey) await this.storage.deleteObject(existing.imageKey).catch(() => undefined);
    return { deleted: true, id };
  }

  async createAlbum(dto: CreateAlbumDto, coverFile?: Express.Multer.File) {
    if (coverFile && (!ALLOWED_COVER_MIMES.has(coverFile.mimetype) || coverFile.size > MAX_COVER_BYTES)) {
      throw new BadRequestException('Album cover must be a supported image/video type under 100 MB.');
    }
    const artist = await this.prisma.artist.findUnique({ where: { id: dto.artistId } });
    if (!artist) throw new NotFoundException('Artist not found.');

    const slug = `${slugify(dto.title)}-${Date.now().toString(36).slice(-4)}`;
    const coverKey = coverFile
      ? `covers/${slug}${path.extname(coverFile.originalname).toLowerCase() || '.jpg'}`
      : null;
    if (coverFile && coverKey) await this.storage.uploadBuffer(coverKey, coverFile.buffer, coverFile.mimetype);
    try {
      return await this.prisma.album.create({
        data: {
          title: dto.title.trim(),
          slug,
          artistId: dto.artistId,
          releaseYear: dto.releaseYear ?? null,
          coverKey,
        },
      });
    } catch (error) {
      if (coverKey) await this.storage.deleteObject(coverKey).catch(() => undefined);
      throw error;
    }
  }

  async updateAlbum(id: string, dto: UpdateAlbumDto, coverFile?: Express.Multer.File) {
    const existing = await this.prisma.album.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Album not found.');
    if (coverFile && (!ALLOWED_COVER_MIMES.has(coverFile.mimetype) || coverFile.size > MAX_COVER_BYTES)) {
      throw new BadRequestException('Album cover must be a supported image/video type under 100 MB.');
    }
    if (dto.artistId) {
      const artist = await this.prisma.artist.findUnique({ where: { id: dto.artistId } });
      if (!artist) throw new NotFoundException('Selected artist not found.');
      if (dto.artistId !== existing.artistId) {
        const attachedSongs = await this.prisma.song.count({
          where: { albumId: id, artistId: { not: dto.artistId } },
        });
        if (attachedSongs > 0) {
          throw new BadRequestException('Reassign this album’s songs before changing its artist.');
        }
      }
    }

    const cleanTitle = dto.title?.trim();
    let slug: string | undefined;
    if (cleanTitle && cleanTitle !== existing.title) {
      const baseSlug = slugify(cleanTitle);
      const conflict = await this.prisma.album.findFirst({
        where: { slug: baseSlug, id: { not: id } },
      });
      slug = conflict ? `${baseSlug}-${Date.now().toString(36).slice(-4)}` : baseSlug;
    }

    const coverKey = coverFile
      ? `covers/${slugify(cleanTitle || existing.title)}-${Date.now().toString(36)}${path.extname(coverFile.originalname).toLowerCase() || '.jpg'}`
      : undefined;
    if (coverFile && coverKey) await this.storage.uploadBuffer(coverKey, coverFile.buffer, coverFile.mimetype);
    let updated;
    try {
      updated = await this.prisma.album.update({
        where: { id },
        data: {
          ...(cleanTitle ? { title: cleanTitle } : {}),
          ...(slug ? { slug } : {}),
          ...(dto.artistId ? { artistId: dto.artistId } : {}),
          ...(dto.releaseYear !== undefined ? { releaseYear: dto.releaseYear } : {}),
          ...(coverKey ? { coverKey } : {}),
        },
        include: {
          artist: { select: { id: true, name: true, slug: true } },
          _count: { select: { songs: true } },
        },
      });
    } catch (error) {
      if (coverKey) await this.storage.deleteObject(coverKey).catch(() => undefined);
      throw error;
    }
    if (coverKey && existing.coverKey) await this.storage.deleteObject(existing.coverKey).catch(() => undefined);
    return {
      id: updated.id,
      title: updated.title,
      slug: updated.slug,
      releaseYear: updated.releaseYear,
      artist: updated.artist,
      songCount: updated._count.songs,
    };
  }

  async deleteAlbum(id: string) {
    const existing = await this.prisma.album.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('Album not found.');
    await this.prisma.album.delete({ where: { id } });
    if (existing.coverKey) await this.storage.deleteObject(existing.coverKey).catch(() => undefined);
    return { deleted: true, id };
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

  async listUsers() {
    return this.prisma.user.findMany({
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        role: true,
        createdAt: true,
        _count: { select: { playlists: true, favorites: true, uploadedSongs: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createUser(dto: CreateAdminUserDto) {
    const email = dto.email.trim().toLowerCase();
    const username = dto.username.trim().toLowerCase();
    const conflict = await this.prisma.user.findFirst({
      where: { OR: [{ email }, { username }] },
      select: { id: true },
    });
    if (conflict) throw new ConflictException('That email or username is already in use.');

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const user = await this.prisma.user.create({
      data: {
        email,
        username,
        displayName: dto.displayName.trim(),
        bio: dto.bio?.trim() || null,
        avatarUrl: dto.avatarUrl?.trim() || null,
        passwordHash,
        role: dto.role ?? Role.USER,
      },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        role: true,
        createdAt: true,
        _count: { select: { playlists: true, favorites: true, uploadedSongs: true } },
      },
    });
    return user;
  }

  async updateUser(id: string, dto: UpdateAdminUserDto, actorId: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found.');
    if (id === actorId && dto.role !== undefined && dto.role !== Role.ADMIN) {
      throw new ForbiddenException('You cannot remove your own administrator access.');
    }
    if (existing.role === Role.ADMIN && dto.role === Role.USER) {
      const adminCount = await this.prisma.user.count({ where: { role: Role.ADMIN } });
      if (adminCount <= 1) throw new BadRequestException('The last administrator cannot be demoted.');
    }

    const email = dto.email?.trim().toLowerCase();
    const username = dto.username?.trim().toLowerCase();
    if (email || username) {
      const conflict = await this.prisma.user.findFirst({
        where: {
          id: { not: id },
          OR: [ ...(email ? [{ email }] : []), ...(username ? [{ username }] : []) ],
        },
        select: { id: true },
      });
      if (conflict) throw new ConflictException('That email or username is already in use.');
    }

    return this.prisma.user.update({
      where: { id },
      data: {
        ...(email ? { email } : {}),
        ...(username ? { username } : {}),
        ...(dto.displayName !== undefined ? { displayName: dto.displayName.trim() } : {}),
        ...(dto.bio !== undefined ? { bio: dto.bio?.trim() || null } : {}),
        ...(dto.avatarUrl !== undefined ? { avatarUrl: dto.avatarUrl?.trim() || null } : {}),
        ...(dto.role !== undefined ? { role: dto.role } : {}),
      },
      select: {
        id: true,
        email: true,
        username: true,
        displayName: true,
        bio: true,
        avatarUrl: true,
        role: true,
        createdAt: true,
        _count: { select: { playlists: true, favorites: true, uploadedSongs: true } },
      },
    });
  }

  async deleteUser(id: string, actorId: string) {
    if (id === actorId) throw new ForbiddenException('You cannot delete your own account here.');
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException('User not found.');
    if (existing.role === Role.ADMIN) {
      const adminCount = await this.prisma.user.count({ where: { role: Role.ADMIN } });
      if (adminCount <= 1) throw new BadRequestException('The last administrator cannot be deleted.');
    }
    await this.prisma.user.delete({ where: { id } });
    return { deleted: true, id };
  }

  async sendPasswordResetCode(id: string) {
    const user = await this.prisma.user.findUnique({ where: { id }, select: { email: true } });
    if (!user) throw new NotFoundException('User not found.');
    return this.authService.requestPasswordReset(user.email);
  }

  async listPlaylists() {
    const playlists = await this.prisma.playlist.findMany({
      include: {
        user: { select: { id: true, email: true, username: true, displayName: true } },
        _count: { select: { songs: true } },
        songs: { select: { songId: true }, orderBy: { position: 'asc' } },
      },
      orderBy: { updatedAt: 'desc' },
    });
    return playlists.map(({ songs, ...playlist }) => ({
      ...playlist,
      songIds: songs.map((item) => item.songId),
    }));
  }

  async createPlaylist(dto: CreateAdminPlaylistDto) {
    const user = await this.prisma.user.findUnique({ where: { id: dto.userId }, select: { id: true } });
    if (!user) throw new NotFoundException('Selected user not found.');
    const songIds = [...new Set(dto.songIds ?? [])];
    if (songIds.length) {
      const count = await this.prisma.song.count({ where: { id: { in: songIds } } });
      if (count !== songIds.length) throw new NotFoundException('One or more selected songs were not found.');
    }

    const created = await this.prisma.playlist.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        isPublic: dto.isPublic ?? false,
        userId: dto.userId,
        songs: {
          create: songIds.map((songId, position) => ({
            position,
            song: { connect: { id: songId } },
          })),
        },
      },
      include: {
        user: { select: { id: true, email: true, username: true, displayName: true } },
        _count: { select: { songs: true } },
        songs: { select: { songId: true }, orderBy: { position: 'asc' } },
      },
    });
    const { songs, ...playlist } = created;
    return { ...playlist, songIds: songs.map((item) => item.songId) };
  }

  async updatePlaylist(id: string, dto: UpdateAdminPlaylistDto) {
    const existing = await this.prisma.playlist.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException('Playlist not found.');
    const songIds = dto.songIds === undefined ? undefined : [...new Set(dto.songIds)];
    if (songIds?.length) {
      const count = await this.prisma.song.count({ where: { id: { in: songIds } } });
      if (count !== songIds.length) throw new NotFoundException('One or more selected songs were not found.');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.playlist.update({
        where: { id },
        data: {
          ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
          ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
          ...(dto.isPublic !== undefined ? { isPublic: dto.isPublic } : {}),
        },
      });
      if (songIds !== undefined) {
        await tx.playlistSong.deleteMany({ where: { playlistId: id } });
        if (songIds.length) {
          await tx.playlistSong.createMany({
            data: songIds.map((songId, position) => ({ playlistId: id, songId, position })),
          });
        }
      }
    });
    const updated = await this.prisma.playlist.findUniqueOrThrow({
      where: { id },
      include: {
        user: { select: { id: true, email: true, username: true, displayName: true } },
        _count: { select: { songs: true } },
        songs: { select: { songId: true }, orderBy: { position: 'asc' } },
      },
    });
    const { songs, ...playlist } = updated;
    return { ...playlist, songIds: songs.map((item) => item.songId) };
  }

  async deletePlaylist(id: string) {
    const existing = await this.prisma.playlist.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException('Playlist not found.');
    await this.prisma.playlist.delete({ where: { id } });
    return { deleted: true, id };
  }
}
