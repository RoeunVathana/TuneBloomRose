import AlbumDetailClient from './AlbumDetailClient';
import { fetchPublicJson } from '@/lib/seo';
import type { AlbumSummary, Song } from '@/lib/types';

type AlbumDetail = AlbumSummary & { songs: Song[] };

export const dynamic = 'force-dynamic';

export default async function AlbumPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const initialAlbum = await fetchPublicJson<AlbumDetail>(`/albums/${encodeURIComponent(id)}`);
  return <AlbumDetailClient initialAlbum={initialAlbum} />;
}
