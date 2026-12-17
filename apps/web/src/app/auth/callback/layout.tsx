import type { Metadata } from 'next';
import { NoIndexLayout } from '@/components/NoIndexLayout';
import { noIndexRobots } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Sign-in callback',
  robots: noIndexRobots,
  alternates: { canonical: '/auth/callback' },
};

export default NoIndexLayout;
