import type { Metadata } from 'next';
import { NoIndexLayout } from '@/components/NoIndexLayout';
import { noIndexRobots } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Sign in',
  robots: noIndexRobots,
  alternates: { canonical: '/login' },
};

export default NoIndexLayout;
