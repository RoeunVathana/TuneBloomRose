import type {
  AdminStats,
  AdminPlaylist,
  AdminUser,
  AlbumSummary,
  ArtistSummary,
  Genre,
  HomeFeed,
  PlayHistoryItem,
  PlaylistDetail,
  PlaylistSummary,
  SearchResults,
  Song,
  User,
  UserProfileDetail,
} from './types';

const CONFIGURED_API_BASE = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api'
).replace(/\/+$/, '');

function getApiBase(): string {
  if (typeof window !== 'undefined') {
    const host = window.location.hostname;
    if (
      host &&
      host !== 'localhost' &&
      host !== '127.0.0.1' &&
      CONFIGURED_API_BASE.includes('localhost')
    ) {
      return CONFIGURED_API_BASE.replace('localhost', host);
    }
  }
  return CONFIGURED_API_BASE;
}
const TOKEN_KEY = 'tbr_access_token';

export function getGoogleAuthStartUrl(): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const qs = origin ? `?origin=${encodeURIComponent(origin)}` : '';
  return `${getApiBase()}/auth/google${qs}`;
}

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

const GET_CACHE_TTL_MS = 25_000;
const getResponseCache = new Map<string, { data: unknown; expiresAt: number }>();
const inFlightGetRequests = new Map<string, Promise<unknown>>();

export function invalidateApiCache() {
  getResponseCache.clear();
}

export function setStoredToken(token: string | null): void {
  if (typeof window === 'undefined') return;
  invalidateApiCache();
  if (token) {
    window.localStorage.setItem(TOKEN_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_KEY);
  }
}

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

function isCacheableGet(path: string, method: string): boolean {
  if (method !== 'GET') return false;
  if (path.includes('/stream') || path.includes('/auth/')) return false;
  return true;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const method = (init.method || 'GET').toUpperCase();
  const token = getStoredToken();
  const cacheKey = `${token ? 'u' : 'g'}:${path}`;

  if (isCacheableGet(path, method)) {
    const cached = getResponseCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data as T;
    }
    const inFlight = inFlightGetRequests.get(cacheKey);
    if (inFlight) {
      return inFlight as Promise<T>;
    }
  } else if (method !== 'GET' && path !== '/translate') {
    // Any mutation invalidates cached GET responses so updates appear immediately
    invalidateApiCache();
  }

  const headers = new Headers(init.headers);

  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  if (!(init.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const exec = (async (): Promise<T> => {
    const res = await fetch(`${getApiBase()}${path}`, {
      ...init,
      headers,
      cache: 'no-store',
    });

    if (!res.ok) {
      let message = `Request failed (${res.status})`;
      try {
        const data = await res.json();
        if (Array.isArray(data?.message)) {
          message = data.message.join(', ');
        } else if (typeof data?.message === 'string') {
          message = data.message;
        }
      } catch {
        // ignore non-JSON error
      }
      throw new ApiError(message, res.status);
    }

    if (res.status === 204) {
      return undefined as T;
    }

    const parsed = (await res.json()) as T;
    if (isCacheableGet(path, method)) {
      if (getResponseCache.size >= 80) {
        const oldest = getResponseCache.keys().next().value;
        if (oldest) getResponseCache.delete(oldest);
      }
      getResponseCache.set(cacheKey, {
        data: parsed,
        expiresAt: Date.now() + GET_CACHE_TTL_MS,
      });
    }
    return parsed;
  })();

  if (isCacheableGet(path, method)) {
    inFlightGetRequests.set(cacheKey, exec);
    try {
      return await exec;
    } finally {
      inFlightGetRequests.delete(cacheKey);
    }
  }

  return exec;
}

export const api = {
  // Auth
  register: (body: { email: string; username: string; displayName: string; password: string }) =>
    request<{ accessToken: string; user: User }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (body: { email: string; password: string }) =>
    request<{ accessToken: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  requestPasswordReset: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  resetPassword: (body: { email: string; code: string; newPassword: string }) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  me: () => request<User>('/auth/me'),
  getAuthProviders: () => request<{ google: boolean; passwordResetEmail: boolean }>('/auth/providers'),

  // Catalog
  getHome: () => request<HomeFeed>('/home'),

  getSongs: (params?: { genre?: string; artistId?: string; albumId?: string; limit?: number; offset?: number }) => {
    const qs = new URLSearchParams();
    if (params?.genre) qs.set('genre', params.genre);
    if (params?.artistId) qs.set('artistId', params.artistId);
    if (params?.albumId) qs.set('albumId', params.albumId);
    if (params?.limit !== undefined) qs.set('limit', String(params.limit));
    if (params?.offset !== undefined) qs.set('offset', String(params.offset));
    const query = qs.toString();
    return request<Song[]>(`/songs${query ? `?${query}` : ''}`);
  },

  getSongStream: (songId: string) =>
    request<{
      songId: string;
      sourceType: 'UPLOAD' | 'YOUTUBE' | 'TIKTOK';
      mediaType?: 'audio' | 'video';
      streamUrl: string | null;
      externalUrl: string | null;
      embedUrl: string | null;
      expiresAt: string | null;
    }>(`/songs/${songId}/stream`),

  getArtists: () => request<ArtistSummary[]>('/artists'),
  getArtist: (idOrSlug: string) =>
    request<ArtistSummary & { albums: AlbumSummary[]; songs: Song[] }>(`/artists/${idOrSlug}`),

  getAlbums: () => request<AlbumSummary[]>('/albums'),
  getAlbum: (idOrSlug: string) =>
    request<AlbumSummary & { songs: Song[] }>(`/albums/${idOrSlug}`),

  getGenres: () => request<Genre[]>('/genres'),
  getGenre: (slug: string) => request<Genre & { songs: Song[] }>(`/genres/${slug}`),

  search: (q: string) => request<SearchResults>(`/search?q=${encodeURIComponent(q)}`),

  // Library
  getFavorites: () => request<Song[]>('/library/favorites'),
  toggleFavorite: (songId: string) =>
    request<{ songId: string; isFavorite: boolean }>(`/library/favorites/${songId}/toggle`, {
      method: 'POST',
    }),

  getPlaylists: () => request<PlaylistSummary[]>('/library/playlists'),
  getPlaylist: (id: string) => request<PlaylistDetail>(`/library/playlists/${id}`),
  createPlaylist: (body: { name: string; description?: string; isPublic?: boolean }) =>
    request<PlaylistSummary>('/library/playlists', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deletePlaylist: (id: string) =>
    request<{ deleted: boolean }>(`/library/playlists/${id}`, { method: 'DELETE' }),
  addSongToPlaylist: (playlistId: string, songId: string) =>
    request<{ added: boolean }>(`/library/playlists/${playlistId}/songs`, {
      method: 'POST',
      body: JSON.stringify({ songId }),
    }),
  removeSongFromPlaylist: (playlistId: string, songId: string) =>
    request<{ removed: boolean }>(`/library/playlists/${playlistId}/songs/${songId}`, {
      method: 'DELETE',
    }),

  getHistory: () => request<PlayHistoryItem[]>('/library/history'),

  // User Profile & Own Songs
  getProfile: () => request<UserProfileDetail>('/profile'),
  updateProfile: (body: {
    displayName?: string;
    username?: string;
    bio?: string;
    currentPassword?: string;
    newPassword?: string;
  }) =>
    request<UserProfileDetail>('/profile', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  uploadAvatar: (formData: FormData) =>
    request<UserProfileDetail>('/profile/avatar', {
      method: 'POST',
      body: formData,
    }),
  getMySongs: () => request<Song[]>('/profile/songs'),
  uploadMySong: (formData: FormData) =>
    request<Song>('/profile/songs', {
      method: 'POST',
      body: formData,
    }),
  updateMySong: (id: string, body: Record<string, unknown>) =>
    request<Song>(`/profile/songs/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteMySong: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/profile/songs/${id}`, {
      method: 'DELETE',
    }),

  // Admin
  getAdminStats: () => request<AdminStats>('/admin/stats'),
  getAdminSongs: () => request<Song[]>('/admin/songs'),
  getAdminUsers: () => request<AdminUser[]>('/admin/users'),
  createAdminUser: (body: {
    email: string;
    username: string;
    displayName: string;
    password: string;
    bio?: string;
    avatarUrl?: string;
    role?: 'USER' | 'ADMIN';
  }) => request<AdminUser>('/admin/users', { method: 'POST', body: JSON.stringify(body) }),
  updateAdminUser: (id: string, body: Partial<Pick<AdminUser, 'email' | 'username' | 'displayName' | 'bio' | 'avatarUrl' | 'role'>>) =>
    request<AdminUser>(`/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteAdminUser: (id: string) => request<{ deleted: boolean; id: string }>(`/admin/users/${id}`, { method: 'DELETE' }),
  sendAdminPasswordReset: (id: string) =>
    request<{ message: string }>(`/admin/users/${id}/password-reset`, { method: 'POST', body: JSON.stringify({}) }),
  getAdminPlaylists: () => request<AdminPlaylist[]>('/admin/playlists'),
  createAdminPlaylist: (body: {
    name: string;
    userId: string;
    description?: string;
    isPublic?: boolean;
    songIds?: string[];
  }) => request<AdminPlaylist>('/admin/playlists', { method: 'POST', body: JSON.stringify(body) }),
  updateAdminPlaylist: (
    id: string,
    body: { name?: string; description?: string | null; isPublic?: boolean; songIds?: string[] },
  ) => request<AdminPlaylist>(`/admin/playlists/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  deleteAdminPlaylist: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/admin/playlists/${id}`, { method: 'DELETE' }),
  uploadSong: (formData: FormData) =>
    request<Song>('/admin/songs', {
      method: 'POST',
      body: formData,
    }),
  updateSong: (id: string, body: Record<string, unknown> | FormData) =>
    request<Song>(`/admin/songs/${id}`, {
      method: 'PATCH',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  deleteSong: (id: string) =>
    request<{ deleted: boolean }>(`/admin/songs/${id}`, { method: 'DELETE' }),
  createArtist: (body: { name: string; bio?: string } | FormData) =>
    request<ArtistSummary>('/admin/artists', {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  updateArtist: (id: string, body: { name?: string; bio?: string | null } | FormData) =>
    request<ArtistSummary>(`/admin/artists/${id}`, { method: 'PATCH', body: body instanceof FormData ? body : JSON.stringify(body) }),
  deleteArtist: (id: string) => request<{ deleted: boolean; id: string }>(`/admin/artists/${id}`, { method: 'DELETE' }),
  createAlbum: (body: { title: string; artistId: string; releaseYear?: number } | FormData) =>
    request<AlbumSummary>('/admin/albums', {
      method: 'POST',
      body: body instanceof FormData ? body : JSON.stringify(body),
    }),
  updateAlbum: (id: string, body: { title?: string; artistId?: string; releaseYear?: number | null } | FormData) =>
    request<AlbumSummary>(`/admin/albums/${id}`, { method: 'PATCH', body: body instanceof FormData ? body : JSON.stringify(body) }),
  deleteAlbum: (id: string) => request<{ deleted: boolean; id: string }>(`/admin/albums/${id}`, { method: 'DELETE' }),
  createGenre: (body: { name: string; nameKm?: string; accentHex?: string }) =>
    request<Genre>('/admin/genres', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateGenre: (id: string, body: { name?: string; nameKm?: string; accentHex?: string }) =>
    request<Genre>(`/admin/genres/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteGenre: (id: string) =>
    request<{ deleted: boolean; id: string }>(`/admin/genres/${id}`, {
      method: 'DELETE',
    }),

  // Real-time Backend Translation (Khmer <-> English, cached in PostgreSQL)
  translateBatch: (texts: string[], target: 'km' | 'en') =>
    request<{ target: 'km' | 'en'; translations: Record<string, string> }>('/translate', {
      method: 'POST',
      body: JSON.stringify({ texts, target }),
    }),
};
