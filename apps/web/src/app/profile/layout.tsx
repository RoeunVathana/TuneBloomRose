import type { Metadata } from 'next';
import { NoIndexLayout } from '@/components/NoIndexLayout';
import { noIndexRobots } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Profile',
  robots: noIndexRobots,
  alternates: { canonical: '/profile' },
};

export default NoIndexLayout;
