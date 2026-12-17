'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { SongRow } from '@/components/SongRow';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import type { PlayHistoryItem } from '@/lib/types';
import { formatRelativeDate } from '@/lib/utils';

export default function HistoryPage() {
  const { user, loading: authLoading } = useAuth();
  const { t } = usePreferences();
  const [items, setItems] = useState<PlayHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Deduplicate repeated plays of the same song, keeping the most recent timestamp + play count
  const uniqueHistory = useMemo(() => {
    const map = new Map<string, { entry: PlayHistoryItem; count: number }>();
    for (const entry of items) {
      const existing = map.get(entry.song.id);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(entry.song.id, { entry, count: 1 });
      }
    }
    return Array.from(map.values());
  }, [items]);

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
        <h1 className="font-editorial text-3xl font-medium text-white">{t('navHistory')}</h1>
        <p className="mt-1 text-sm text-rose-100/60">{t('recentlyPlayed')}</p>
      </div>

      {error ? <ErrorBanner message={error} /> : null}

      {loading ? (
        <LoadingGrid count={4} />
      ) : uniqueHistory.length === 0 ? (
        <EmptyState
          title="No listening history yet"
          description="Play any song to start building your listening timeline."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {uniqueHistory.map(({ entry, count }) => (
            <SongRow
              key={entry.song.id}
              song={entry.song}
              queue={uniqueHistory.map((h) => h.entry.song)}
              rightAction={
                <span className="hidden items-center gap-1.5 text-[11px] text-rose-100/45 sm:inline-flex">
                  {count > 1 ? (
                    <span className="rounded-full bg-rose-400/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-200">
                      ×{count}
                    </span>
                  ) : null}
                  <span>{formatRelativeDate(entry.playedAt)}</span>
                </span>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
