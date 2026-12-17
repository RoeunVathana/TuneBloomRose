import AlbumsClient from './AlbumsClient';
import { fetchPublicJson } from '@/lib/seo';
import type { AlbumSummary } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function AlbumsPage() {
  const initialAlbums = await fetchPublicJson<AlbumSummary[]>('/albums');
  return <AlbumsClient initialAlbums={initialAlbums} />;
}
