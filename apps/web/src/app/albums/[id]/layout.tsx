import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fetchPublicJson, noIndexRobots, toSeoDescription } from '@/lib/seo';
import type { SeoAlbumDetail } from '@/lib/seo';

type Props = { children: ReactNode; params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const album = await fetchPublicJson<SeoAlbumDetail>(`/albums/${encodeURIComponent(id)}`);
  const title = album?.title || 'Album';
  const artistName = album?.artist?.name;
  const fallback = artistName
    ? `Listen to ${title} by ${artistName} on BloomRose.`
    : `Explore ${title} and its published tracks on BloomRose.`;
  const description = toSeoDescription(fallback, fallback);
  const path = `/albums/${encodeURIComponent(id)}`;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', url: path, title, description },
    ...(album ? {} : { robots: noIndexRobots }),
  };
}

export default function AlbumDetailLayout({ children }: Props) {
  return children;
}
