import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fetchPublicJson, noIndexRobots, toSeoDescription } from '@/lib/seo';
import type { SeoArtistDetail } from '@/lib/seo';

type Props = { children: ReactNode; params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const artist = await fetchPublicJson<SeoArtistDetail>(`/artists/${encodeURIComponent(id)}`);
  const title = artist?.name || 'Artist';
  const description = toSeoDescription(
    artist?.bio,
    `Discover songs and albums by ${title} on BloomRose.`,
  );
  const path = `/artists/${encodeURIComponent(id)}`;

  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', url: path, title, description },
    ...(artist ? {} : { robots: noIndexRobots }),
  };
}

export default function ArtistDetailLayout({ children }: Props) {
  return children;
}
