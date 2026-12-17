import type { Metadata } from 'next';
import { NoIndexLayout } from '@/components/NoIndexLayout';
import { noIndexRobots } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Search',
  robots: noIndexRobots,
  alternates: { canonical: '/search' },
};

export default NoIndexLayout;
