import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { fetchPublicJson, noIndexRobots, toSeoDescription } from '@/lib/seo';
import type { SeoGenreDetail } from '@/lib/seo';

type Props = { children: ReactNode; params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const genre = await fetchPublicJson<SeoGenreDetail>(`/genres/${encodeURIComponent(slug)}`);
  const title = genre?.name || 'Genre';
  const alternateName = genre?.nameKm ? ` (${genre.nameKm})` : '';
  const description = toSeoDescription(
    undefined,
    `Explore ${title}${alternateName} songs and discover music by genre on BloomRose.`,
  );
  const path = `/genres/${encodeURIComponent(slug)}`;

  return {
    title: `${title} music`,
    description,
    alternates: { canonical: path },
    openGraph: { type: 'website', url: path, title: `${title} music`, description },
    ...(genre ? {} : { robots: noIndexRobots }),
  };
}

export default function GenreDetailLayout({ children }: Props) {
  return children;
}
