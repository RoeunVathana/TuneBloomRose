import GenresClient from './GenresClient';
import { fetchPublicJson } from '@/lib/seo';
import type { Genre } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function GenresPage() {
  const initialGenres = await fetchPublicJson<Genre[]>('/genres');
  return <GenresClient initialGenres={initialGenres} />;
}
