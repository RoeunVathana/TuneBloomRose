import HomeClient from './HomeClient';
import { fetchPublicJson } from '@/lib/seo';
import type { HomeFeed } from '@/lib/types';

export default async function HomePage() {
  const initialFeed = await fetchPublicJson<HomeFeed>('/home');
  return <HomeClient initialFeed={initialFeed} />;
}
