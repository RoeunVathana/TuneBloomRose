import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, SongSourceType } from '@prisma/client';
import { buildEmbedUrl } from '../common/utils/media-links.util';
import { PrismaService } from '../prisma/prisma.service';
import { StorageService } from '../storage/storage.service';

export interface SerializedSong {
  id: string;
  title: string;
  slug: string;
  durationSeconds: number;
  sourceType: SongSourceType;
  mediaType: 'audio' | 'video';
  externalUrl: string | null;
  externalId: string | null;
  embedUrl: string | null;
  trackNumber: number | null;
  playCount: number;
  licenseInfo: string;
  coverUrl: string | null;
  coverMediaType: 'image' | 'video';
  createdAt: Date;
  artist: {
    id: string;
    name: string;
    slug: string;
  };
  album: {
    id: string;
    title: string;
    slug: string;
    coverUrl: string | null;
  } | null;
  genre: {
    id: string;
    name: string;
    nameKm: string | null;
    slug: string;
    accentHex: string;
  } | null;
  isFavorite?: boolean;
}

const songInclude = {
  artist: { select: { id: true, name: true, slug: true } },
  album: { select: { id: true, title: true, slug: true, coverKey: true } },
  genre: { select: { id: true, name: true, nameKm: true, slug: true, accentHex: true } },
} satisfies Prisma.SongInclude;

type SongWithRelations = Prisma.SongGetPayload<{ include: typeof songInclude }>;

@Injectable()
export class CatalogService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
  ) {}

  async serializeSong(song: SongWithRelations, favoriteIds?: Set<string>): Promise<SerializedSong> {
    const coverKey = song.coverKey || song.album?.coverKey || null;
    const coverUrl = coverKey
      ? (await this.storage.getSignedUrl(coverKey, 900)).url
      : song.externalCoverUrl || null;
    const coverMediaType: 'image' | 'video' =
      coverKey && /\.(mp4|webm|mov)$/i.test(coverKey) ? 'video' : 'image';
    const mediaType: 'audio' | 'video' =
      song.audioKey && /\.(mp4|webm|mov)$/i.test(song.audioKey) ? 'video' : 'audio';
    const albumCoverUrl = song.album?.coverKey
      ? (await this.storage.getSignedUrl(song.album.coverKey, 900)).url
      : null;

    return {
      id: song.id,
      title: song.title,
      slug: song.slug,
      durationSeconds: song.durationSeconds,
      sourceType: song.sourceType,
      mediaType,
      externalUrl: song.externalUrl,
      externalId: song.externalId,
      embedUrl: buildEmbedUrl(song.sourceType, song.externalId),
      trackNumber: song.trackNumber,
      playCount: song.playCount,
      licenseInfo: song.licenseInfo,
      coverUrl,
      coverMediaType,
      createdAt: song.createdAt,
      artist: song.artist,
      album: song.album
        ? {
            id: song.album.id,
            title: song.album.title,
            slug: song.album.slug,
            coverUrl: albumCoverUrl,
          }
        : null,
      genre: song.genre,
      ...(favoriteIds ? { isFavorite: favoriteIds.has(song.id) } : {}),
    };
  }

  private async getFavoriteIdSet(userId?: string): Promise<Set<string> | undefined> {
    if (!userId) return undefined;
    const favs = await this.prisma.favorite.findMany({
      where: { userId },
      select: { songId: true },
    });
    return new Set(favs.map((f) => f.songId));
  }

  async getHomeFeed(userId?: string) {
    const favSet = await this.getFavoriteIdSet(userId);

    const [trendingRaw, recentRaw, artistsRaw, genres] = await Promise.all([
      this.prisma.song.findMany({
        where: { isPublished: true },
        include: songInclude,
        orderBy: { playCount: 'desc' },
        take: 6,
      }),
      this.prisma.song.findMany({
        where: { isPublished: true },
        include: songInclude,
        orderBy: { createdAt: 'desc' },
        take: 6,
      }),
      this.prisma.artist.findMany({
        orderBy: { createdAt: 'desc' },
        take: 6,
        include: {
          _count: { select: { songs: true, albums: true } },
        },
      }),
      this.prisma.genre.findMany({
        orderBy: { name: 'asc' },
        include: { _count: { select: { songs: true } } },
      }),
    ]);

    const [trendingSongs, newReleases, featuredArtists] = await Promise.all([
      Promise.all(trendingRaw.map((s) => this.serializeSong(s, favSet))),
      Promise.all(recentRaw.map((s) => this.serializeSong(s, favSet))),
      Promise.all(
        artistsRaw.map(async (a) => ({
          id: a.id,
          name: a.name,
          slug: a.slug,
          bio: a.bio,
          imageUrl: a.imageKey ? (await this.storage.getSignedUrl(a.imageKey, 900)).url : null,
          songCount: a._count.songs,
          albumCount: a._count.albums,
        })),
      ),
    ]);

    return {
      trendingSongs,
      newReleases,
      featuredArtists,
      genres: genres.map((g) => ({
        id: g.id,
        name: g.name,
        nameKm: g.nameKm,
        slug: g.slug,
        accentHex: g.accentHex,
        songCount: g._count.songs,
      })),
    };
  }

  async listSongs(
    params: { genre?: string; artistId?: string; albumId?: string; limit?: number; offset?: number },
    userId?: string,
  ) {
    const favSet = await this.getFavoriteIdSet(userId);
    const requestedLimit = Number(params.limit);
    const requestedOffset = Number(params.offset);
    const take = Number.isFinite(requestedLimit) && requestedLimit > 0
      ? Math.min(Math.floor(requestedLimit), 100)
      : 50;
    const skip = Number.isFinite(requestedOffset) && requestedOffset > 0
      ? Math.min(Math.floor(requestedOffset), 100_000)
      : 0;
    const songs = await this.prisma.song.findMany({
      where: {
        isPublished: true,
        ...(params.genre ? { genre: { slug: params.genre } } : {}),
        ...(params.artistId ? { artistId: params.artistId } : {}),
        ...(params.albumId ? { albumId: params.albumId } : {}),
      },
      include: songInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
    });

    return Promise.all(songs.map((s) => this.serializeSong(s, favSet)));
  }

  async getSongById(id: string, userId?: string) {
    const favSet = await this.getFavoriteIdSet(userId);
    const song = await this.prisma.song.findFirst({
      where: { id, isPublished: true },
      include: songInclude,
    });

    if (!song) {
      throw new NotFoundException('Song not found.');
    }

    return this.serializeSong(song, favSet);
  }

  async getSignedStreamUrl(id: string, userId?: string) {
    const song = await this.prisma.song.findFirst({
      where: { id, isPublished: true },
      select: {
        id: true,
        sourceType: true,
        audioKey: true,
        externalUrl: true,
        externalId: true,
      },
    });

    if (!song) {
      throw new NotFoundException('Song not found.');
    }

    await this.prisma.song.update({
      where: { id: song.id },
      data: { playCount: { increment: 1 } },
    });

    if (userId) {
      await this.prisma.playHistory.create({
        data: { userId, songId: song.id },
      });
    }

    if (song.sourceType !== SongSourceType.UPLOAD || !song.audioKey) {
      return {
        songId: song.id,
        sourceType: song.sourceType,
        mediaType: 'video' as const,
        streamUrl: null,
        externalUrl: song.externalUrl,
        embedUrl: buildEmbedUrl(song.sourceType, song.externalId),
        expiresAt: null,
      };
    }

    const signed = await this.storage.getSignedUrl(song.audioKey);
    const mediaType: 'audio' | 'video' = /\.(mp4|webm|mov)$/i.test(song.audioKey)
      ? 'video'
      : 'audio';

    return {
      songId: song.id,
      sourceType: SongSourceType.UPLOAD,
      mediaType,
      streamUrl: signed.url,
      externalUrl: null,
      embedUrl: null,
      expiresAt: signed.expiresAt,
    };
  }

  async listArtists() {
    const artists = await this.prisma.artist.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { songs: true, albums: true } } },
    });

    return Promise.all(
      artists.map(async (a) => ({
        id: a.id,
        name: a.name,
        slug: a.slug,
        bio: a.bio,
        imageUrl: a.imageKey ? (await this.storage.getSignedUrl(a.imageKey, 900)).url : null,
        songCount: a._count.songs,
        albumCount: a._count.albums,
      })),
    );
  }

  async getArtistById(idOrSlug: string, userId?: string) {
    const favSet = await this.getFavoriteIdSet(userId);
    const artist = await this.prisma.artist.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
      include: {
        albums: { orderBy: { releaseYear: 'desc' } },
        songs: {
          where: { isPublished: true },
          include: songInclude,
          orderBy: { playCount: 'desc' },
        },
      },
    });

    if (!artist) {
      throw new NotFoundException('Artist not found.');
    }

    const [imageUrl, albums, songs] = await Promise.all([
      artist.imageKey ? this.storage.getSignedUrl(artist.imageKey, 900).then((r) => r.url) : null,
      Promise.all(
        artist.albums.map(async (al) => ({
          id: al.id,
          title: al.title,
          slug: al.slug,
          releaseYear: al.releaseYear,
          coverUrl: al.coverKey ? (await this.storage.getSignedUrl(al.coverKey, 900)).url : null,
        })),
      ),
      Promise.all(artist.songs.map((s) => this.serializeSong(s, favSet))),
    ]);

    return {
      id: artist.id,
      name: artist.name,
      slug: artist.slug,
      bio: artist.bio,
      imageUrl,
      albums,
      songs,
    };
  }

  async listAlbums() {
    const albums = await this.prisma.album.findMany({
      orderBy: [{ releaseYear: 'desc' }, { title: 'asc' }],
      include: {
        artist: { select: { id: true, name: true, slug: true } },
        _count: { select: { songs: true } },
      },
    });

    return Promise.all(
      albums.map(async (al) => ({
        id: al.id,
        title: al.title,
        slug: al.slug,
        releaseYear: al.releaseYear,
        coverUrl: al.coverKey ? (await this.storage.getSignedUrl(al.coverKey, 900)).url : null,
        artist: al.artist,
        songCount: al._count.songs,
      })),
    );
  }

  async getAlbumById(idOrSlug: string, userId?: string) {
    const favSet = await this.getFavoriteIdSet(userId);
    const album = await this.prisma.album.findFirst({
      where: { OR: [{ id: idOrSlug }, { slug: idOrSlug }] },
      include: {
        artist: { select: { id: true, name: true, slug: true } },
        songs: {
          where: { isPublished: true },
          include: songInclude,
          orderBy: [{ trackNumber: 'asc' }, { title: 'asc' }],
        },
      },
    });

    if (!album) {
      throw new NotFoundException('Album not found.');
    }

    const [coverUrl, songs] = await Promise.all([
      album.coverKey ? this.storage.getSignedUrl(album.coverKey, 900).then((r) => r.url) : null,
      Promise.all(album.songs.map((s) => this.serializeSong(s, favSet))),
    ]);

    return {
      id: album.id,
      title: album.title,
      slug: album.slug,
      releaseYear: album.releaseYear,
      coverUrl,
      artist: album.artist,
      songs,
    };
  }

  async listGenres() {
    const genres = await this.prisma.genre.findMany({
      orderBy: { name: 'asc' },
      include: { _count: { select: { songs: true } } },
    });

    return genres.map((g) => ({
      id: g.id,
      name: g.name,
      nameKm: g.nameKm,
      slug: g.slug,
      accentHex: g.accentHex,
      songCount: g._count.songs,
    }));
  }

  async getGenreBySlug(slug: string, userId?: string) {
    const favSet = await this.getFavoriteIdSet(userId);
    const genre = await this.prisma.genre.findUnique({
      where: { slug },
      include: {
        songs: {
          where: { isPublished: true },
          include: songInclude,
          orderBy: { playCount: 'desc' },
        },
      },
    });

    if (!genre) {
      throw new NotFoundException('Genre not found.');
    }

    return {
      id: genre.id,
      name: genre.name,
      nameKm: genre.nameKm,
      slug: genre.slug,
      accentHex: genre.accentHex,
      songs: await Promise.all(genre.songs.map((s) => this.serializeSong(s, favSet))),
    };
  }

  async search(query: string, userId?: string) {
    const q = query.trim();
    if (!q) {
      return { songs: [], artists: [], albums: [], genres: [] };
    }

    const favSet = await this.getFavoriteIdSet(userId);

    const [songsRaw, artistsRaw, albumsRaw, genres] = await Promise.all([
      this.prisma.song.findMany({
        where: {
          isPublished: true,
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { artist: { name: { contains: q, mode: 'insensitive' } } },
            { album: { title: { contains: q, mode: 'insensitive' } } },
            { genre: { name: { contains: q, mode: 'insensitive' } } },
            { genre: { nameKm: { contains: q, mode: 'insensitive' } } },
          ],
        },
        include: songInclude,
        take: 20,
      }),
      this.prisma.artist.findMany({
        where: { name: { contains: q, mode: 'insensitive' } },
        include: { _count: { select: { songs: true, albums: true } } },
        take: 10,
      }),
      this.prisma.album.findMany({
        where: {
          OR: [
            { title: { contains: q, mode: 'insensitive' } },
            { artist: { name: { contains: q, mode: 'insensitive' } } },
          ],
        },
        include: {
          artist: { select: { id: true, name: true, slug: true } },
          _count: { select: { songs: true } },
        },
        take: 10,
      }),
      this.prisma.genre.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: 'insensitive' } },
            { nameKm: { contains: q, mode: 'insensitive' } },
          ],
        },
        include: { _count: { select: { songs: true } } },
        take: 10,
      }),
    ]);

    const [songs, artists, albums] = await Promise.all([
      Promise.all(songsRaw.map((s) => this.serializeSong(s, favSet))),
      Promise.all(
        artistsRaw.map(async (a) => ({
          id: a.id,
          name: a.name,
          slug: a.slug,
          bio: a.bio,
          imageUrl: a.imageKey ? (await this.storage.getSignedUrl(a.imageKey, 900)).url : null,
          songCount: a._count.songs,
          albumCount: a._count.albums,
        })),
      ),
      Promise.all(
        albumsRaw.map(async (al) => ({
          id: al.id,
          title: al.title,
          slug: al.slug,
          releaseYear: al.releaseYear,
          coverUrl: al.coverKey ? (await this.storage.getSignedUrl(al.coverKey, 900)).url : null,
          artist: al.artist,
          songCount: al._count.songs,
        })),
      ),
    ]);

    return {
      songs,
      artists,
      albums,
      genres: genres.map((g) => ({
        id: g.id,
        name: g.name,
        nameKm: g.nameKm,
        slug: g.slug,
        accentHex: g.accentHex,
        songCount: g._count.songs,
      })),
    };
  }
}
