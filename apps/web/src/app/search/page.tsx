'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Search as SearchIcon } from 'lucide-react';
import { SongRow } from '@/components/SongRow';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { api } from '@/lib/api';
import type { SearchResults } from '@/lib/types';

function SearchInner() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResults | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults(null);
      return;
    }

    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      api
        .search(trimmed)
        .then(setResults)
        .catch((err) => setError(err instanceof Error ? err.message : 'Search failed.'))
        .finally(() => setLoading(false));
    }, 250);

    return () => clearTimeout(timer);
  }, [query]);

  const hasAny =
    results &&
    (results.songs.length > 0 ||
      results.artists.length > 0 ||
      results.albums.length > 0 ||
      results.genres.length > 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-white">Search</h1>
        <p className="mt-1 text-sm text-rose-100/60">Find songs, artists, albums, and genres.</p>
      </div>

      <div className="relative max-w-xl">
        <SearchIcon className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-rose-300/60" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type a song title, artist, album, or genre..."
          className="glass-panel w-full rounded-2xl py-3.5 pl-11 pr-4 text-sm text-white placeholder:text-rose-100/40 focus:border-rose-300/50 focus:outline-none"
        />
      </div>

      {error ? <ErrorBanner message={error} /> : null}

      {loading ? (
        <LoadingGrid count={4} />
      ) : !query.trim() ? (
        <EmptyState
          title="Start searching"
          description="Enter a keyword above to discover tracks, artists, albums, and genres."
        />
      ) : !hasAny ? (
        <EmptyState
          title="No matches found"
          description={`We couldn't find anything matching "${query.trim()}".`}
        />
      ) : results ? (
        <div className="space-y-8">
          {results.songs.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-white">Songs</h2>
              <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
                {results.songs.map((song) => (
                  <SongRow key={song.id} song={song} queue={results.songs} />
                ))}
              </div>
            </section>
          ) : null}

          {results.artists.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-white">Artists</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {results.artists.map((artist) => (
                  <Link
                    key={artist.id}
                    href={`/artists/${artist.slug}`}
                    className="glass-panel rounded-3xl p-5 transition hover:-translate-y-0.5 hover:border-rose-300/35"
                  >
                    <p className="font-semibold text-white">{artist.name}</p>
                    <p className="mt-1 text-xs text-rose-100/55">{artist.songCount ?? 0} songs</p>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {results.albums.length > 0 ? (
            <section className="space-y-3">
              <h2 className="text-lg font-bold text-white">Albums</h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {results.albums.map((album) => (
                  <Link
                    key={album.id}
                    href={`/albums/${album.slug}`}
                    className="glass-panel rounded-3xl p-5 transition hover:-translate-y-0.5 hover:border-rose-300/35"
                  >
                    <p className="font-semibold text-white">{album.title}</p>
                    <p className="mt-1 text-xs text-rose-100/55">{album.artist?.name}</p>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<LoadingGrid count={4} />}>
      <SearchInner />
    </Suspense>
  );
}
