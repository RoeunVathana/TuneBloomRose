'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { api } from '@/lib/api';
import type { ArtistSummary } from '@/lib/types';

export default function ArtistsPage() {
  const [artists, setArtists] = useState<ArtistSummary[]>([]);
  const [loading, setLoading] = useState(true);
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
    void load();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Artists</h1>
        <p className="text-sm text-rose-100/60">Creators behind the sounds of TuneBloomRose.</p>
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      {loading ? (
        <LoadingGrid count={6} />
      ) : artists.length === 0 ? (
        <EmptyState title="No artists yet" description="Artists will appear here once added." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {artists.map((artist) => (
            <Link
              key={artist.id}
              href={`/artists/${artist.slug}`}
              className="rounded-2xl border border-white/10 bg-[#17111a] p-5 transition hover:border-rose-400/35 hover:bg-[#1e1522]"
            >
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-rose-500/40 to-pink-500/20 text-lg font-bold text-rose-200 ring-1 ring-white/10">
                  {artist.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={artist.imageUrl} alt={artist.name} className="h-full w-full object-cover" />
                  ) : (
                    artist.name.slice(0, 1).toUpperCase()
                  )}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-semibold text-white">{artist.name}</h2>
                  <p className="text-xs text-rose-100/55">
                    {artist.songCount ?? 0} songs • {artist.albumCount ?? 0} albums
                  </p>
                </div>
              </div>
              {artist.bio ? (
                <p className="mt-3 line-clamp-2 text-xs text-rose-100/65">{artist.bio}</p>
              ) : null}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
