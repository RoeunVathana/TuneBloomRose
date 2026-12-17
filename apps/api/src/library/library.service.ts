import { ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { CatalogService } from '../catalog/catalog.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePlaylistDto, UpdatePlaylistDto } from './dto/playlist.dto';

const songInclude = {
  artist: { select: { id: true, name: true, slug: true } },
  album: { select: { id: true, title: true, slug: true, coverKey: true } },
  genre: { select: { id: true, name: true, nameKm: true, slug: true, accentHex: true } },
};

@Injectable()
export class LibraryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly catalogService: CatalogService,
  ) {}

  async listFavorites(userId: string) {
    const favorites = await this.prisma.favorite.findMany({
      where: { userId, song: { isPublished: true } },
      include: { song: { include: songInclude } },
      orderBy: { createdAt: 'desc' },
    });

    const favSet = new Set(favorites.map((f) => f.songId));
    return Promise.all(favorites.map((f) => this.catalogService.serializeSong(f.song, favSet)));
  }

  async toggleFavorite(userId: string, songId: string) {
    const song = await this.prisma.song.findFirst({
      where: { id: songId, isPublished: true },
      select: { id: true },
    });
    if (!song) {
      throw new NotFoundException('Song not found.');
    }

    const existing = await this.prisma.favorite.findUnique({
      where: { userId_songId: { userId, songId } },
    });

    if (existing) {
      await this.prisma.favorite.delete({
        where: { userId_songId: { userId, songId } },
      });
      return { songId, isFavorite: false };
    }

    await this.prisma.favorite.create({
      data: { userId, songId },
    });
    return { songId, isFavorite: true };
  }

  async listPlaylists(userId: string) {
    const playlists = await this.prisma.playlist.findMany({
      where: { userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { songs: true } },
      },
    });

    return playlists.map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      isPublic: p.isPublic,
      songCount: p._count.songs,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    }));
  }

  async getPlaylist(userId: string, playlistId: string) {
    const playlist = await this.prisma.playlist.findUnique({
      where: { id: playlistId },
      include: {
        songs: {
          orderBy: { position: 'asc' },
          include: { song: { include: songInclude } },
        },
      },
    });

    if (!playlist) {
      throw new NotFoundException('Playlist not found.');
    }
    if (playlist.userId !== userId && !playlist.isPublic) {
      throw new ForbiddenException('You do not have access to this playlist.');
    }

    const favs = await this.prisma.favorite.findMany({
      where: { userId },
      select: { songId: true },
    });
    const favSet = new Set(favs.map((f) => f.songId));

    return {
      id: playlist.id,
      name: playlist.name,
      description: playlist.description,
      isPublic: playlist.isPublic,
      isOwner: playlist.userId === userId,
      createdAt: playlist.createdAt,
      updatedAt: playlist.updatedAt,
      songs: await Promise.all(
        playlist.songs
          .filter((ps) => ps.song.isPublished)
          .map((ps) => this.catalogService.serializeSong(ps.song, favSet)),
      ),
    };
  }

  async createPlaylist(userId: string, dto: CreatePlaylistDto) {
    const playlist = await this.prisma.playlist.create({
      data: {
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        isPublic: dto.isPublic ?? false,
        userId,
      },
    });

    return {
      ...playlist,
      songCount: 0,
    };
  }

  async updatePlaylist(userId: string, playlistId: string, dto: UpdatePlaylistDto) {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } });
    if (!playlist) throw new NotFoundException('Playlist not found.');
    if (playlist.userId !== userId) throw new ForbiddenException('Only the owner can edit this playlist.');

    return this.prisma.playlist.update({
      where: { id: playlistId },
      data: {
        ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() || null } : {}),
        ...(dto.isPublic !== undefined ? { isPublic: dto.isPublic } : {}),
      },
    });
  }

  async deletePlaylist(userId: string, playlistId: string) {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } });
    if (!playlist) throw new NotFoundException('Playlist not found.');
    if (playlist.userId !== userId) throw new ForbiddenException('Only the owner can delete this playlist.');

    await this.prisma.playlist.delete({ where: { id: playlistId } });
    return { deleted: true, id: playlistId };
  }

  async addSongToPlaylist(userId: string, playlistId: string, songId: string) {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } });
    if (!playlist) throw new NotFoundException('Playlist not found.');
    if (playlist.userId !== userId) throw new ForbiddenException('Only the owner can modify this playlist.');

    const song = await this.prisma.song.findFirst({ where: { id: songId, isPublished: true } });
    if (!song) throw new NotFoundException('Song not found.');

    const existing = await this.prisma.playlistSong.findUnique({
      where: { playlistId_songId: { playlistId, songId } },
    });
    if (existing) {
      throw new ConflictException('Song is already in this playlist.');
    }

    const maxPos = await this.prisma.playlistSong.aggregate({
      where: { playlistId },
      _max: { position: true },
    });

    await this.prisma.playlistSong.create({
      data: {
        playlistId,
        songId,
        position: (maxPos._max.position ?? -1) + 1,
      },
    });

    return { added: true, playlistId, songId };
  }

  async removeSongFromPlaylist(userId: string, playlistId: string, songId: string) {
    const playlist = await this.prisma.playlist.findUnique({ where: { id: playlistId } });
    if (!playlist) throw new NotFoundException('Playlist not found.');
    if (playlist.userId !== userId) throw new ForbiddenException('Only the owner can modify this playlist.');

    await this.prisma.playlistSong.deleteMany({
      where: { playlistId, songId },
    });

    return { removed: true, playlistId, songId };
  }

  async getPlayHistory(userId: string) {
    const history = await this.prisma.playHistory.findMany({
      where: { userId, song: { isPublished: true } },
      include: { song: { include: songInclude } },
      orderBy: { playedAt: 'desc' },
      take: 50,
    });

    const favs = await this.prisma.favorite.findMany({
      where: { userId },
      select: { songId: true },
    });
    const favSet = new Set(favs.map((f) => f.songId));

    return Promise.all(
      history.map(async (item) => ({
        id: item.id,
        playedAt: item.playedAt,
        song: await this.catalogService.serializeSong(item.song, favSet),
      })),
    );
  }
}
