'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Disc3 } from 'lucide-react';
import { AutoText } from '@/components/AutoText';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { api } from '@/lib/api';
import type { AlbumSummary } from '@/lib/types';

export default function AlbumsPage({ initialAlbums }: { initialAlbums: AlbumSummary[] | null }) {
  const [albums, setAlbums] = useState<AlbumSummary[]>(initialAlbums ?? []);
  const [loading, setLoading] = useState(initialAlbums === null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setAlbums(await api.getAlbums());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load albums.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialAlbums !== null) {
      setAlbums(initialAlbums);
      setLoading(false);
      return;
    }
    void load();
  }, [initialAlbums]);

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-white">Albums</h1>
        <p className="mt-1 text-sm text-rose-100/60">
          Browse music albums, explore the artists behind each release, and listen to published tracks.
        </p>
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      {loading ? (
        <LoadingGrid count={6} />
      ) : albums.length === 0 ? (
        <EmptyState title="No albums yet" description="Albums will appear here once published." />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((album) => (
            <Link
              key={album.id}
              href={`/albums/${album.slug}`}
              className="glass-panel group rounded-3xl p-5 transition duration-300 hover:-translate-y-1 hover:border-rose-300/35"
            >
              <div className="flex aspect-[16/10] items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-rose-500/25 to-pink-600/20 ring-1 ring-white/10">
                {album.coverUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={album.coverUrl}
                    alt={album.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                ) : (
                  <Disc3 className="h-12 w-12 text-rose-300/70" />
                )}
              </div>
              <h2 className="mt-4 truncate text-base font-semibold text-white transition group-hover:text-rose-200">
                <AutoText text={album.title} />
              </h2>
              <p className="mt-1 text-xs text-rose-100/60">
                {album.artist?.name} {album.releaseYear ? `• ${album.releaseYear}` : ''} •{' '}
                {album.songCount ?? 0} tracks
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
