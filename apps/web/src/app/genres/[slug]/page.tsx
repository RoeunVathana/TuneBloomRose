import GenreDetailClient from './GenreDetailClient';
import { fetchPublicJson } from '@/lib/seo';
import type { Genre, Song } from '@/lib/types';

type GenreDetail = Genre & { songs: Song[] };

export const dynamic = 'force-dynamic';

export default async function GenrePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const initialGenre = await fetchPublicJson<GenreDetail>(`/genres/${encodeURIComponent(slug)}`);
  return <GenreDetailClient initialGenre={initialGenre} />;
}
