import type { MetadataRoute } from 'next';
import { fetchPublicJson, SITE_URL } from '@/lib/seo';
import type { SeoAlbum, SeoArtist, SeoGenre } from '@/lib/seo';

export const dynamic = 'force-dynamic';

function pageUrl(path: string): MetadataRoute.Sitemap[number] {
  return { url: `${SITE_URL}${path}` };
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [artists, albums, genres] = await Promise.all([
    fetchPublicJson<SeoArtist[]>('/artists'),
    fetchPublicJson<SeoAlbum[]>('/albums'),
    fetchPublicJson<SeoGenre[]>('/genres'),
  ]);

  const urls = [
    pageUrl('/'),
    pageUrl('/songs'),
    pageUrl('/artists'),
    pageUrl('/albums'),
    pageUrl('/genres'),
    ...(artists || [])
      .filter((artist) => (artist.songCount || 0) > 0 || (artist.albumCount || 0) > 0)
      .map((artist) => pageUrl(`/artists/${encodeURIComponent(artist.slug)}`)),
    ...(albums || [])
      .filter((album) => (album.songCount || 0) > 0)
      .map((album) => pageUrl(`/albums/${encodeURIComponent(album.slug)}`)),
    ...(genres || [])
      .filter((genre) => (genre.songCount || 0) > 0)
      .map((genre) => pageUrl(`/genres/${encodeURIComponent(genre.slug)}`)),
  ];

  return [...new Map(urls.map((entry) => [entry.url, entry])).values()];
}
