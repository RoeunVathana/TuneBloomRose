'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { SongRow } from '@/components/SongRow';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { Song } from '@/lib/types';

export default function FavoritesPage() {
  const { user, loading: authLoading } = useAuth();
  const [songs, setSongs] = useState<Song[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }

    setLoading(true);
    api
      .getFavorites()
      .then(setSongs)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load favorites.'))
      .finally(() => setLoading(false));
  }, [authLoading, user]);

  if (!authLoading && !user) {
    return (
      <EmptyState
        title="Sign in to view your favorites"
        description="Save the songs you love and access them anytime."
        action={
          <Link
            href="/login"
            className="rounded-full bg-gradient-to-r from-rose-500 to-pink-500 px-5 py-2 text-sm font-semibold text-white"
          >
            Sign in
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-white">Liked Songs</h1>
        <p className="mt-1 text-sm text-rose-100/60">Tracks you have hearted.</p>
      </div>

      {error ? <ErrorBanner message={error} /> : null}

      {loading ? (
        <LoadingGrid count={4} />
      ) : songs.length === 0 ? (
        <EmptyState
          title="No favorite songs yet"
          description="Tap the heart icon on any song to save it here."
          action={
            <Link
              href="/songs"
              className="rounded-full border border-rose-400/30 px-4 py-2 text-xs font-semibold text-rose-200"
            >
              Browse songs
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {songs.map((song) => (
            <SongRow
              key={song.id}
              song={song}
              queue={songs}
              onFavoriteChanged={(id, isFav) => {
                if (!isFav) setSongs((prev) => prev.filter((s) => s.id !== id));
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
