import HomeClient from './HomeClient';
import { fetchPublicJson } from '@/lib/seo';
import type { HomeFeed } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const initialFeed = await fetchPublicJson<HomeFeed>('/home');
  return <HomeClient initialFeed={initialFeed} />;
}
