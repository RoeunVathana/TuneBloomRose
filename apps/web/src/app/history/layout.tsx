import type { Metadata } from 'next';
import { NoIndexLayout } from '@/components/NoIndexLayout';
import { noIndexRobots } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Listening history',
  robots: noIndexRobots,
  alternates: { canonical: '/history' },
};

export default NoIndexLayout;
