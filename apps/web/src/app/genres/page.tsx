'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { api } from '@/lib/api';
import type { Genre } from '@/lib/types';

export default function GenresPage() {
  const [genres, setGenres] = useState<Genre[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getGenres()
      .then(setGenres)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load genres.'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Genres</h1>
        <p className="text-sm text-rose-100/60">Explore moods and sonic palettes.</p>
      </div>

      {error ? <ErrorBanner message={error} /> : null}

      {loading ? (
        <LoadingGrid count={5} />
      ) : genres.length === 0 ? (
        <EmptyState title="No genres yet" description="Genres will appear here once created." />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {genres.map((genre) => (
            <Link
              key={genre.id}
              href={`/genres/${genre.slug}`}
              className="rounded-2xl border border-white/10 bg-[#17111a] p-5 transition hover:border-rose-400/40"
            >
              <span
                className="inline-block h-2.5 w-10 rounded-full"
                style={{ backgroundColor: genre.accentHex }}
              />
              <h2 className="mt-3 text-lg font-semibold text-white">{genre.name}</h2>
              <p className="mt-0.5 text-xs text-rose-100/55">{genre.songCount ?? 0} songs</p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
