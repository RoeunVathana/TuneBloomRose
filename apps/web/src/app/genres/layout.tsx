import type { Metadata } from 'next';
import type { ReactNode } from 'react';

const description = 'Explore the BloomRose music catalog by genre and find songs that fit your mood.';

export const metadata: Metadata = {
  title: 'Genres',
  description,
  alternates: { canonical: '/genres' },
  openGraph: { type: 'website', url: '/genres', title: 'Genres', description },
};

export default function GenresLayout({ children }: { children: ReactNode }) {
  return children;
}
