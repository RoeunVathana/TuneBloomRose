'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { SongRow } from '@/components/SongRow';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import { getGenreLabel } from '@/lib/i18n';
import type { Genre, Song } from '@/lib/types';

type GenreDetail = Genre & { songs: Song[] };

export default function GenreDetailPage({ initialGenre }: { initialGenre: GenreDetail | null }) {
  const params = useParams<{ slug: string }>();
  const { locale, t } = usePreferences();
  const [genre, setGenre] = useState<GenreDetail | null>(initialGenre);
  const [loading, setLoading] = useState(initialGenre === null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialGenre) {
      setGenre(initialGenre);
      setError(null);
      setLoading(false);
      // Refresh after hydration so signed-in listeners get their favorite state.
      api.getGenre(params.slug).then(setGenre).catch(() => undefined);
      return;
    }
    if (!params?.slug) return;
    setLoading(true);
    api
      .getGenre(params.slug)
      .then(setGenre)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load genre.'))
      .finally(() => setLoading(false));
  }, [params?.slug, initialGenre]);

  if (loading) return <LoadingGrid count={4} />;
  if (error) return <ErrorBanner message={error} />;
  if (!genre) return <EmptyState title="Genre not found" description="This genre does not exist." />;

  return (
    <div className="space-y-6">
      <Link href="/genres" className="inline-flex items-center gap-1.5 text-xs text-rose-300 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> {t('backToGenres')}
      </Link>

      <div className="glass-panel rounded-3xl p-6 sm:p-8">
        <span
          className="inline-block h-2.5 w-14 rounded-full"
          style={{ backgroundColor: genre.accentHex }}
        />
        <h1 className="font-editorial mt-4 text-3xl font-medium text-white sm:text-4xl">
          {getGenreLabel(genre, locale)}
        </h1>
        <p className="mt-1.5 text-xs text-rose-100/60">
          {genre.songs.length} {t('tracks')}
        </p>
      </div>

      {genre.songs.length === 0 ? (
        <EmptyState title="No songs in this genre" description="Check back soon for new tracks." />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {genre.songs.map((song) => (
            <SongRow key={song.id} song={song} queue={genre.songs} />
          ))}
        </div>
      )}
    </div>
  );
}
