'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AutoText } from '@/components/AutoText';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { api } from '@/lib/api';
import type { ArtistSummary } from '@/lib/types';

export default function ArtistsPage({ initialArtists }: { initialArtists: ArtistSummary[] | null }) {
  const [artists, setArtists] = useState<ArtistSummary[]>(initialArtists ?? []);
  const [loading, setLoading] = useState(initialArtists === null);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setArtists(await api.getArtists());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load artists.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialArtists !== null) {
      setArtists(initialArtists);
      setLoading(false);
      return;
    }
    void load();
  }, [initialArtists]);

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-white">Artists</h1>
        <p className="mt-1 text-sm text-rose-100/60">
          Discover the artists behind BloomRose songs and explore their published tracks and albums.
        </p>
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      {loading ? (
        <LoadingGrid count={6} />
      ) : artists.length === 0 ? (
        <EmptyState title="No artists yet" description="Artists will appear here once added." />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {artists.map((artist) => (
            <Link
              key={artist.id}
              href={`/artists/${artist.slug}`}
              className="glass-panel group rounded-3xl p-6 transition duration-300 hover:-translate-y-1 hover:border-rose-300/35"
            >
              <div className="flex items-center gap-4">
                <div className="relative flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-rose-500/40 to-pink-500/20 text-lg font-bold text-rose-200 ring-1 ring-rose-300/25">
                  <span>{artist.name.slice(0, 1).toUpperCase()}</span>
                  {artist.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={artist.imageUrl}
                      alt={artist.name}
                      className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-110"
                      onError={(event) => event.currentTarget.remove()}
                    />
                  ) : null}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-white transition group-hover:text-rose-200">
                    {artist.name}
                  </h2>
                  <p className="mt-1 text-xs text-rose-100/55">
                    {artist.songCount ?? 0} songs • {artist.albumCount ?? 0} albums
                  </p>
                </div>
              </div>
              {artist.bio ? (
                <p className="mt-4 line-clamp-2 text-xs leading-relaxed text-rose-100/65">
                  <AutoText text={artist.bio} />
                </p>
              ) : null}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
