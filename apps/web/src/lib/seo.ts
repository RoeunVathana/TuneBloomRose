export const SITE_URL = 'https://bloomroes.online';

const API_BASE_URL = (
  process.env.INTERNAL_API_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://api:4000/api'
).replace(/\/+$/, '');

export async function fetchPublicJson<T>(path: string): Promise<T | null> {
  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      headers: { Accept: 'application/json' },
      // Catalog responses can contain short-lived signed media URLs. Refresh them
      // before those URLs expire while still caching the public catalog briefly.
      next: { revalidate: 300 },
    });

    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export function toSeoDescription(value: string | null | undefined, fallback: string): string {
  const text = (value || fallback).replace(/\s+/g, ' ').trim();
  if (text.length <= 155) return text;

  const boundary = text.lastIndexOf(' ', 152);
  return `${text.slice(0, boundary > 90 ? boundary : 152).trimEnd()}…`;
}

export const noIndexRobots = { index: false, follow: false } as const;

export interface SeoArtist {
  name: string;
  slug: string;
  bio?: string | null;
  songCount?: number;
  albumCount?: number;
}

export interface SeoAlbum {
  title: string;
  slug: string;
  releaseYear?: number | null;
  artist?: { name: string; slug: string };
  songCount?: number;
}

export interface SeoGenre {
  name: string;
  nameKm?: string | null;
  slug: string;
  songCount?: number;
}

export interface SeoArtistDetail extends SeoArtist {
  songs: unknown[];
  albums: unknown[];
}

export interface SeoAlbumDetail extends SeoAlbum {
  songs: unknown[];
}

export interface SeoGenreDetail extends SeoGenre {
  songs: unknown[];
}
