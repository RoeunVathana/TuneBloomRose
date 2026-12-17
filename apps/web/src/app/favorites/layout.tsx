import type { Metadata } from 'next';
import { NoIndexLayout } from '@/components/NoIndexLayout';
import { noIndexRobots } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Favorites',
  robots: noIndexRobots,
  alternates: { canonical: '/favorites' },
};

export default NoIndexLayout;
