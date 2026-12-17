import type { Metadata } from 'next';
import type { ReactNode } from 'react';

const description = 'Meet the artists behind BloomRose songs and explore their albums and published tracks.';

export const metadata: Metadata = {
  title: 'Artists',
  description,
  alternates: { canonical: '/artists' },
  openGraph: { type: 'website', url: '/artists', title: 'Artists', description },
};

export default function ArtistsLayout({ children }: { children: ReactNode }) {
  return children;
}
