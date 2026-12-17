'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { SongRow } from '@/components/SongRow';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { PlayHistoryItem } from '@/lib/types';
import { formatRelativeDate } from '@/lib/utils';

export default function HistoryPage() {
  const { user, loading: authLoading } = useAuth();
  const [items, setItems] = useState<PlayHistoryItem[]>([]);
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
      .getHistory()
      .then(setItems)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load play history.'))
      .finally(() => setLoading(false));
  }, [authLoading, user]);

  if (!authLoading && !user) {
    return (
      <EmptyState
        title="Sign in to view play history"
        description="Your recently played tracks are saved automatically when signed in."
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
        <h1 className="font-editorial text-3xl font-medium text-white">Play History</h1>
        <p className="mt-1 text-sm text-rose-100/60">Your recently listened tracks.</p>
      </div>

      {error ? <ErrorBanner message={error} /> : null}

      {loading ? (
        <LoadingGrid count={4} />
      ) : items.length === 0 ? (
        <EmptyState
          title="No listening history yet"
          description="Play any song to start building your listening timeline."
        />
      ) : (
        <div className="space-y-2.5">
          {items.map((entry) => (
            <SongRow
              key={entry.id}
              song={entry.song}
              queue={items.map((i) => i.song)}
              rightAction={
                <span className="hidden text-[11px] text-rose-100/45 sm:inline">
                  {formatRelativeDate(entry.playedAt)}
                </span>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
