import ArtistsClient from './ArtistsClient';
import { fetchPublicJson } from '@/lib/seo';
import type { ArtistSummary } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function ArtistsPage() {
  const initialArtists = await fetchPublicJson<ArtistSummary[]>('/artists');
  return <ArtistsClient initialArtists={initialArtists} />;
}
