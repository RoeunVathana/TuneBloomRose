import ArtistDetailClient from './ArtistDetailClient';
import { fetchPublicJson } from '@/lib/seo';
import type { AlbumSummary, ArtistSummary, Song } from '@/lib/types';

type ArtistDetail = ArtistSummary & { albums: AlbumSummary[]; songs: Song[] };

export const dynamic = 'force-dynamic';

export default async function ArtistPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const initialArtist = await fetchPublicJson<ArtistDetail>(`/artists/${encodeURIComponent(id)}`);
  return <ArtistDetailClient initialArtist={initialArtist} />;
}
