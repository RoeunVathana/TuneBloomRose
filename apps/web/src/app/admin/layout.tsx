import type { Metadata } from 'next';
import { NoIndexLayout } from '@/components/NoIndexLayout';
import { noIndexRobots } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Admin',
  robots: noIndexRobots,
  alternates: { canonical: '/admin' },
};

export default NoIndexLayout;
