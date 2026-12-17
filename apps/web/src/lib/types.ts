export type Role = 'USER' | 'ADMIN';
export type SongSourceType = 'UPLOAD' | 'YOUTUBE' | 'TIKTOK';

export interface User {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio?: string | null;
  avatarUrl?: string | null;
  role: Role;
  createdAt?: string;
}

export interface UserProfileDetail extends User {
  hasPassword: boolean;
  stats: {
    uploadedSongsCount: number;
    favoritesCount: number;
    playlistsCount: number;
    totalPlays: number;
  };
}

export interface ArtistSummary {
  id: string;
  name: string;
  slug: string;
  bio?: string | null;
  imageUrl?: string | null;
  songCount?: number;
  albumCount?: number;
}

export interface AlbumSummary {
  id: string;
  title: string;
  slug: string;
  releaseYear?: number | null;
  coverUrl?: string | null;
  artist?: {
    id: string;
    name: string;
    slug: string;
  };
  songCount?: number;
}

export interface Genre {
  id: string;
  name: string;
  nameKm?: string | null;
  slug: string;
  accentHex: string;
  songCount?: number;
}

export interface Song {
  id: string;
  title: string;
  slug: string;
  durationSeconds: number;
  sourceType?: SongSourceType;
  mediaType?: 'audio' | 'video';
  externalUrl?: string | null;
  externalId?: string | null;
  embedUrl?: string | null;
  trackNumber?: number | null;
  playCount: number;
  licenseInfo: string;
  coverUrl: string | null;
  coverMediaType?: 'image' | 'video';
  createdAt: string;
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
    nameKm?: string | null;
    slug: string;
    accentHex: string;
  } | null;
  isFavorite?: boolean;
  isPublished?: boolean;
}

export interface PlaylistSummary {
  id: string;
  name: string;
  description: string | null;
  isPublic: boolean;
  songCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlaylistDetail extends Omit<PlaylistSummary, 'songCount'> {
  isOwner: boolean;
  songs: Song[];
}

export interface PlayHistoryItem {
  id: string;
  playedAt: string;
  song: Song;
}

export interface HomeFeed {
  trendingSongs: Song[];
  newReleases: Song[];
  featuredArtists: ArtistSummary[];
  genres: Genre[];
}

export interface SearchResults {
  songs: Song[];
  artists: ArtistSummary[];
  albums: AlbumSummary[];
  genres: Genre[];
}

export interface AdminStats {
  totalSongs: number;
  totalArtists: number;
  totalAlbums: number;
  totalUsers: number;
  totalPlays: number;
  storageDriver: 'local' | 's3' | 'r2';
}

export interface AdminUser {
  id: string;
  email: string;
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  role: 'USER' | 'ADMIN';
  createdAt: string;
  _count: { playlists: number; favorites: number; uploadedSongs: number };
}

export interface AdminPlaylist {
  id: string;
  name: string;
  description: string | null;
  isPublic: boolean;
  createdAt: string;
  updatedAt: string;
  user: { id: string; email: string; username: string; displayName: string };
  _count: { songs: number };
  songIds: string[];
}
