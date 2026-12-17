'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import { getGenreLabel } from '@/lib/i18n';
import type { Genre } from '@/lib/types';

export default function GenresPage({ initialGenres }: { initialGenres: Genre[] | null }) {
  const { locale, t } = usePreferences();
  const [genres, setGenres] = useState<Genre[]>(initialGenres ?? []);
  const [loading, setLoading] = useState(initialGenres === null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialGenres !== null) {
      setGenres(initialGenres);
      setLoading(false);
      return;
    }
    api
      .getGenres()
      .then(setGenres)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load genres.'))
      .finally(() => setLoading(false));
  }, [initialGenres]);

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-white">{t('navGenres')}</h1>
        <p className="mt-1 text-sm text-rose-100/60">{t('songTypesSubtitle')}</p>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-rose-100/55">
          Browse BloomRose songs by genre and discover music for different moods.
        </p>
      </div>

      {error ? <ErrorBanner message={error} /> : null}

      {loading ? (
        <LoadingGrid count={5} />
      ) : genres.length === 0 ? (
        <EmptyState title="No genres yet" description="Genres will appear here once created." />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {genres.map((genre) => (
            <Link
              key={genre.id}
              href={`/genres/${genre.slug}`}
              className="glass-panel group rounded-3xl p-6 transition duration-300 hover:-translate-y-1 hover:border-rose-300/35"
            >
              <span
                className="inline-block h-2.5 w-12 rounded-full shadow-sm"
                style={{ backgroundColor: genre.accentHex }}
              />
              <h2 className="mt-4 text-lg font-semibold text-white transition group-hover:text-rose-200">
                {getGenreLabel(genre, locale)}
              </h2>
              <p className="mt-1 text-xs text-rose-100/55">
                {genre.songCount ?? 0} {t('songsCount')}
              </p>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
