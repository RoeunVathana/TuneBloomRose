import SongsClient from './SongsClient';
import { fetchPublicJson } from '@/lib/seo';
import type { Genre, Song } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function SongsPage() {
  const [initialSongs, initialGenres] = await Promise.all([
    fetchPublicJson<Song[]>('/songs'),
    fetchPublicJson<Genre[]>('/genres'),
  ]);

  return <SongsClient initialSongs={initialSongs} initialGenres={initialGenres} />;
}
