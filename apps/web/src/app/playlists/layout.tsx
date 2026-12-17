import type { Metadata } from 'next';
import { NoIndexLayout } from '@/components/NoIndexLayout';
import { noIndexRobots } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Playlists',
  robots: noIndexRobots,
  alternates: { canonical: '/playlists' },
};

export default NoIndexLayout;
