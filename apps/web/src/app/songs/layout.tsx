import type { Metadata } from 'next';
import type { ReactNode } from 'react';

const description = 'Browse published songs on BloomRose and discover music by artist, album, and genre.';

export const metadata: Metadata = {
  title: 'Songs',
  description,
  alternates: { canonical: '/songs' },
  openGraph: { type: 'website', url: '/songs', title: 'Songs', description },
};

export default function SongsLayout({ children }: { children: ReactNode }) {
  return children;
}
