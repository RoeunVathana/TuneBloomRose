import type { Metadata } from 'next';
import type { ReactNode } from 'react';

const description = 'Browse BloomRose albums, explore their artists, and listen to published tracks.';

export const metadata: Metadata = {
  title: 'Albums',
  description,
  alternates: { canonical: '/albums' },
  openGraph: { type: 'website', url: '/albums', title: 'Albums', description },
};

export default function AlbumsLayout({ children }: { children: ReactNode }) {
  return children;
}
