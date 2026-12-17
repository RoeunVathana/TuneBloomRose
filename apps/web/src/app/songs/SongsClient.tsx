'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpDown, Play, Shuffle } from 'lucide-react';
import { SongRow } from '@/components/SongRow';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';
import { usePlayer } from '@/context/PlayerContext';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import { getGenreLabel } from '@/lib/i18n';
import type { Genre, PlaylistSummary, Song } from '@/lib/types';

type SortKey = 'popular' | 'newest' | 'title_asc' | 'title_desc' | 'duration';
const PAGE_SIZE = 50;

export default function SongsPage({
  initialSongs,
  initialGenres,
}: {
  initialSongs: Song[] | null;
  initialGenres: Genre[] | null;
}) {
  const { user } = useAuth();
  const { playSong } = usePlayer();
  const { locale, t } = usePreferences();
  const [songs, setSongs] = useState<Song[]>(initialSongs ?? []);
  const [genres, setGenres] = useState<Genre[]>(initialGenres ?? []);
  const [selectedGenre, setSelectedGenre] = useState<string>('');
  const [sortBy, setSortBy] = useState<SortKey>('popular');
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [loading, setLoading] = useState(initialSongs === null || initialGenres === null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState((initialSongs?.length ?? 0) === PAGE_SIZE);
  const [error, setError] = useState<string | null>(null);
  const skippedInitialLoad = useRef(false);

  const loadSongs = async (genreSlug: string, showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);
    try {
      const [songsRes, genresRes] = await Promise.all([
        api.getSongs({ ...(genreSlug ? { genre: genreSlug } : {}), limit: PAGE_SIZE, offset: 0 }),
        api.getGenres(),
      ]);
      setSongs(songsRes);
      setHasMore(songsRes.length === PAGE_SIZE);
      setGenres(genresRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load songs.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const hasServerCatalog = initialSongs !== null && initialGenres !== null;
    const showLoading = skippedInitialLoad.current || !hasServerCatalog;
    skippedInitialLoad.current = true;
    void loadSongs(selectedGenre, showLoading);
  }, [selectedGenre]);

  useEffect(() => {
    if (user) {
      api.getPlaylists().then(setPlaylists).catch(() => setPlaylists([]));
    }
  }, [user]);

  const handleShowMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    setError(null);
    try {
      const nextSongs = await api.getSongs({
        ...(selectedGenre ? { genre: selectedGenre } : {}),
        limit: PAGE_SIZE,
        offset: songs.length,
      });
      setSongs((current) => {
        const knownIds = new Set(current.map((song) => song.id));
        return [...current, ...nextSongs.filter((song) => !knownIds.has(song.id))];
      });
      setHasMore(nextSongs.length === PAGE_SIZE);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load more songs.');
    } finally {
      setLoadingMore(false);
    }
  };

  const handlePlaylistCreated = (playlist: PlaylistSummary) => {
    setPlaylists((current) => [playlist, ...current.filter((item) => item.id !== playlist.id)]);
  };

  const sortedSongs = useMemo(() => {
    const copy = [...songs];
    switch (sortBy) {
      case 'popular':
        return copy.sort((a, b) => b.playCount - a.playCount);
      case 'title_asc':
        return copy.sort((a, b) => a.title.localeCompare(b.title));
      case 'title_desc':
        return copy.sort((a, b) => b.title.localeCompare(a.title));
      case 'duration':
        return copy.sort((a, b) => b.durationSeconds - a.durationSeconds);
      case 'newest':
      default:
        return copy.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
    }
  }, [songs, sortBy]);

  const handleShufflePlay = () => {
    if (sortedSongs.length === 0) return;
    const shuffled = [...sortedSongs].sort(() => Math.random() - 0.5);
    void playSong(shuffled[0], shuffled);
  };

  return (
    <div className="space-y-6">
      {/* Header with Play & Shuffle pills (Image 1 inspired) */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-white">Songs</h1>
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-rose-100/60">
            Browse published tracks and discover music by artist, album, and genre.
          </p>
          <p className="mt-2 text-xs text-rose-100/55">
            Showing {sortedSongs.length} tracks
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {sortedSongs.length > 0 ? (
            <>
              <button
                type="button"
                onClick={handleShufflePlay}
                className="inline-flex items-center gap-1.5 rounded-full bg-[#f5b4c4] px-4 py-2 text-xs font-semibold text-[#170c14] transition hover:bg-[#fcc7d4]"
              >
                <Shuffle className="h-3.5 w-3.5" />
                <span>Shuffle</span>
              </button>
              <button
                type="button"
                onClick={() => void playSong(sortedSongs[0], sortedSongs)}
                className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.05] px-4 py-2 text-xs font-medium text-white transition hover:bg-white/10"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Play All</span>
              </button>
            </>
          ) : null}

          <select
            aria-label="Filter by genre"
            value={selectedGenre}
            onChange={(e) => setSelectedGenre(e.target.value)}
            className="rounded-full border border-white/12 bg-[#141018] px-3.5 py-2 text-xs text-white focus:border-rose-300/50 focus:outline-none"
          >
            <option value="">{t('allGenres')}</option>
            {genres.map((g) => (
              <option key={g.id} value={g.slug}>
                {getGenreLabel(g, locale)}
              </option>
            ))}
          </select>

          <div className="relative inline-flex items-center">
            <ArrowUpDown className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-rose-300/70" />
            <select
              aria-label="Sort songs"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              className="rounded-full border border-white/12 bg-[#141018] py-2 pl-8 pr-3.5 text-xs text-white focus:border-rose-300/50 focus:outline-none"
            >
              <option value="popular">Most Popular</option>
              <option value="newest">Newest Added</option>
              <option value="title_asc">Title (A–Z)</option>
              <option value="title_desc">Title (Z–A)</option>
              <option value="duration">Duration</option>
            </select>
          </div>
        </div>
      </div>

      {error ? <ErrorBanner message={error} onRetry={() => void loadSongs(selectedGenre)} /> : null}

      {loading ? (
        <LoadingGrid count={6} />
      ) : sortedSongs.length === 0 ? (
        <EmptyState
          title="No songs found"
          description="Try clearing the genre filter or check back later for new releases."
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {sortedSongs.map((song) => (
            <SongRow
              key={song.id}
              song={song}
              queue={sortedSongs}
              playlists={playlists}
              onPlaylistCreated={handlePlaylistCreated}
            />
          ))}
          {hasMore ? (
            <div className="col-span-full flex justify-center pt-3">
              <button
                type="button"
                onClick={() => void handleShowMore()}
                disabled={loadingMore}
                className="rounded-full border border-rose-200/20 bg-rose-300/10 px-6 py-2.5 text-sm font-medium text-rose-100 transition hover:border-rose-200/40 hover:bg-rose-300/20 disabled:opacity-50"
              >
                {loadingMore ? 'Loading…' : 'Show more songs'}
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
