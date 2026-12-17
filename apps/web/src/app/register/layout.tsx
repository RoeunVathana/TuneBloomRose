import type { Metadata } from 'next';
import { NoIndexLayout } from '@/components/NoIndexLayout';
import { noIndexRobots } from '@/lib/seo';

export const metadata: Metadata = {
  title: 'Create an account',
  robots: noIndexRobots,
  alternates: { canonical: '/register' },
};

export default NoIndexLayout;
