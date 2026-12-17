'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Heart, Music2, Pause, Play, Sparkles } from 'lucide-react';
import { CoverMedia } from '@/components/CoverMedia';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';
import { usePlayer } from '@/context/PlayerContext';
import { api } from '@/lib/api';
import type { HomeFeed, Song } from '@/lib/types';
import { cn, formatDuration } from '@/lib/utils';

const WAVEFORM_BARS = [
  18, 32, 22, 48, 30, 62, 26, 44, 76, 38, 54, 28, 68, 40, 34, 58, 24, 46, 64, 32, 42, 26, 52, 36,
  20, 44, 30, 56, 24, 38, 22, 30,
];

const CURATED_SUBTITLES = [
  'Soft twilight melodies for quiet nights',
  'Warm blush acoustics & gentle blooms',
  'Dreamy nocturnal synth & city lights',
  'Cozy raindrop rhythms to unwind',
  'Timeless folk strings & drifting petals',
];

const easeLuxury: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function HomePage() {
  const { user } = useAuth();
  const { currentSong, isPlaying, playSong, openStage } = usePlayer();
  const [feed, setFeed] = useState<HomeFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [favMap, setFavMap] = useState<Record<string, boolean>>({});

  const loadFeed = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getHome();
      setFeed(data);
      const initialFavs: Record<string, boolean> = {};
      [...data.trendingSongs, ...data.newReleases].forEach((s) => {
        if (s.isFavorite !== undefined) initialFavs[s.id] = s.isFavorite;
      });
      setFavMap(initialFavs);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load TuneBloomRose catalog.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFeed();
  }, []);

  const handleToggleFav = async (songId: string) => {
    if (!user) return;
    try {
      const res = await api.toggleFavorite(songId);
      setFavMap((prev) => ({ ...prev, [songId]: res.isFavorite }));
    } catch {
      // ignore
    }
  };

  const heroSong: Song | null = currentSong || feed?.trendingSongs[0] || null;
  const heroQueue = feed?.trendingSongs || (heroSong ? [heroSong] : []);
  const isHeroPlaying = Boolean(heroSong && currentSong?.id === heroSong.id && isPlaying);

  return (
    <div className="space-y-6 sm:space-y-7">
      {error ? <ErrorBanner message={error} onRetry={() => void loadFeed()} /> : null}

      {/* Top Glass Category Pills (Desktop & iPad — Phone uses Mume underline tabs in header) */}
      {feed && feed.genres.length > 0 ? (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: easeLuxury }}
          className="no-scrollbar hidden items-center gap-2 overflow-x-auto pb-1 md:flex"
        >
          <Link
            href="/songs"
            className="shrink-0 rounded-full bg-white/14 px-4 py-1.5 text-xs font-medium text-white shadow-sm ring-1 ring-white/20 transition hover:bg-white/20"
          >
            All Moods
          </Link>
          {feed.genres.map((g) => (
            <Link
              key={g.id}
              href={`/genres/${g.slug}`}
              className="shrink-0 rounded-full bg-white/[0.04] px-4 py-1.5 text-xs font-medium text-rose-100/70 ring-1 ring-white/[0.08] transition-all duration-200 hover:-translate-y-0.5 hover:bg-rose-400/15 hover:text-rose-100 hover:ring-rose-300/35"
            >
              {g.name}
            </Link>
          ))}
        </motion.div>
      ) : null}

      {loading ? (
        <LoadingGrid count={6} />
      ) : !feed || feed.trendingSongs.length === 0 ? (
        <EmptyState
          title="Your garden is waiting to bloom"
          description="Upload your first track in the Admin Studio to see TuneBloomRose come alive."
        />
      ) : (
        <>
          {/* ==================== PHONE VIEW (<768px): Mume-inspired Suggested Home ==================== */}
          <div className="space-y-6 md:hidden">
            {/* Section 1: Recently Played / New Releases (3-up square cards) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-bold tracking-tight text-white">Recently Played</h2>
                <Link href="/songs" className="text-xs font-semibold text-[#f6a6bc]">
                  See All
                </Link>
              </div>
              <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4">
                {feed.newReleases.slice(0, 6).map((song) => {
                  const active = currentSong?.id === song.id && isPlaying;
                  return (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => void playSong(song, feed.newReleases)}
                      className="w-[122px] shrink-0 snap-start text-left"
                    >
                      <div className="relative aspect-square w-full overflow-hidden rounded-[20px] bg-[#18121c] ring-1 ring-white/10">
                        {song.coverUrl ? (
                          <CoverMedia
                            src={song.coverUrl}
                            mediaType={song.coverMediaType}
                            alt={song.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-500/30 to-pink-600/15">
                            <Music2 className="h-8 w-8 text-rose-300" />
                          </div>
                        )}
                        {active ? (
                          <span className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#f6a6bc] text-[#170c14] shadow-lg">
                            <Pause className="h-3.5 w-3.5 fill-current" />
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-2 line-clamp-2 text-[12px] font-semibold leading-snug text-white">
                        {song.title}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-rose-100/50">
                        {song.artist.name}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Section 2: Circular Artists Row */}
            {feed.featuredArtists.length > 0 ? (
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-[16px] font-bold tracking-tight text-white">Artists</h2>
                  <Link href="/artists" className="text-xs font-semibold text-[#f6a6bc]">
                    See All
                  </Link>
                </div>
                <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4">
                  {feed.featuredArtists.map((artist) => (
                    <Link
                      key={artist.id}
                      href={`/artists/${artist.slug}`}
                      className="flex w-[88px] shrink-0 snap-start flex-col items-center text-center"
                    >
                      <div className="h-[86px] w-[86px] overflow-hidden rounded-full bg-[#1a131f] ring-1 ring-white/12">
                        {artist.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={artist.imageUrl}
                            alt={artist.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-lg font-bold text-rose-200">
                            {artist.name.slice(0, 1).toUpperCase()}
                          </div>
                        )}
                      </div>
                      <p className="mt-2 w-full truncate text-[12px] font-medium text-white">
                        {artist.name}
                      </p>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}

            {/* Section 3: Most Played (Square Cards) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-bold tracking-tight text-white">Most Played</h2>
                <Link href="/songs" className="text-xs font-semibold text-[#f6a6bc]">
                  See All
                </Link>
              </div>
              <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4">
                {feed.trendingSongs.slice(0, 6).map((song) => {
                  const active = currentSong?.id === song.id && isPlaying;
                  return (
                    <button
                      key={song.id}
                      type="button"
                      onClick={() => void playSong(song, feed.trendingSongs)}
                      className="w-[126px] shrink-0 snap-start text-left"
                    >
                      <div className="relative aspect-square w-full overflow-hidden rounded-[20px] bg-[#18121c] ring-1 ring-white/10">
                        {song.coverUrl ? (
                          <CoverMedia
                            src={song.coverUrl}
                            mediaType={song.coverMediaType}
                            alt={song.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-500/30 to-pink-600/15">
                            <Music2 className="h-8 w-8 text-rose-300" />
                          </div>
                        )}
                        <span className="absolute bottom-2 right-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#f6a6bc] text-[#170c14] shadow-lg">
                          {active ? (
                            <Pause className="h-3.5 w-3.5 fill-current" />
                          ) : (
                            <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                          )}
                        </span>
                      </div>
                      <p className="mt-2 truncate text-[12px] font-semibold text-white">
                        {song.title}
                      </p>
                      <p className="truncate text-[11px] text-rose-100/50">
                        {song.artist.name}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Section 4: Top Songs Compact Mume List */}
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-bold tracking-tight text-white">Top Songs</h2>
                <Link href="/songs" className="text-xs font-semibold text-[#f6a6bc]">
                  See All
                </Link>
              </div>
              <div className="space-y-2">
                {feed.trendingSongs.slice(0, 5).map((song) => {
                  const isCurrent = currentSong?.id === song.id;
                  const active = isCurrent && isPlaying;
                  return (
                    <div
                      key={song.id}
                      onClick={() => void playSong(song, feed.trendingSongs)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          void playSong(song, feed.trendingSongs);
                        }
                      }}
                      className={cn(
                        'flex items-center gap-3.5 rounded-2xl px-2 py-2 transition',
                        isCurrent ? 'bg-rose-400/12' : 'active:bg-white/[0.04]',
                      )}
                    >
                      <div className="h-[52px] w-[52px] shrink-0 overflow-hidden rounded-2xl bg-[#1a131f] ring-1 ring-white/10">
                        {song.coverUrl ? (
                          <CoverMedia
                            src={song.coverUrl}
                            mediaType={song.coverMediaType}
                            alt={song.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-rose-300">
                            <Music2 className="h-5 w-5" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            'truncate text-[14px] font-semibold',
                            isCurrent ? 'text-[#f6a6bc]' : 'text-white',
                          )}
                        >
                          {song.title}
                        </p>
                        <p className="mt-0.5 truncate text-[11px] text-rose-100/50">
                          {song.artist.name} &nbsp;|&nbsp; {formatDuration(song.durationSeconds)}
                        </p>
                      </div>
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-[#f48ca8] to-[#fbc2d2] text-[#170c14] shadow-[0_0_16px_rgba(244,114,182,0.35)]">
                        {active ? (
                          <Pause className="h-3.5 w-3.5 fill-current" />
                        ) : (
                          <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>

          {/* ==================== DESKTOP & IPAD VIEW (md+): Midnight Editorial Showcase ==================== */}
          <div className="hidden space-y-7 md:block">
          {/* HERO: Lush Showcase + Vinyl on iPad/Desktop */}
          {heroSong ? (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: easeLuxury }}
              className="glass-panel relative overflow-hidden rounded-[24px] p-4 sm:p-6 md:rounded-[28px] lg:p-7"
            >
              {/* Atmospheric blurred backdrop tint */}
              {heroSong.coverUrl ? (
                <CoverMedia
                  src={heroSong.coverUrl}
                  mediaType={heroSong.coverMediaType}
                  alt=""
                  ariaHidden
                  className="pointer-events-none absolute inset-0 h-full w-full scale-115 object-cover opacity-[0.26] blur-3xl transition-opacity duration-700"
                />
              ) : null}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0e0a11]/88 via-[#140d18]/72 to-[#09060c]/95" />

              {/* Warm radial rose-gold ambient highlight behind Vinyl */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-12 top-1/2 hidden h-80 w-80 -translate-y-1/2 rounded-full bg-rose-400/12 blur-3xl lg:block"
              />

              {/* Decorative Gliding Vinyl Record on Desktop (smoothly blended into card) */}
              <motion.div
                aria-hidden="true"
                animate={{
                  x: isHeroPlaying ? -12 : 12,
                  opacity: isHeroPlaying ? 0.95 : 0.72,
                }}
                transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                className="pointer-events-none absolute -right-28 top-1/2 hidden h-72 w-72 -translate-y-1/2 items-center justify-center rounded-full border border-white/[0.08] bg-[radial-gradient(circle_at_center,#221827_0%,#09070b_30%,#1d1522_33%,#0a080d_54%,#1f1824_56%,#070609_100%)] shadow-[0_0_90px_rgba(0,0,0,0.95)] lg:flex"
              >
                <div
                  className={cn(
                    'flex h-full w-full items-center justify-center rounded-full',
                    isHeroPlaying ? 'animate-vinyl' : 'animate-vinyl-paused',
                  )}
                >
                  <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-rose-300/35 bg-[#1a121e] shadow-inner">
                    {heroSong.coverUrl ? (
                      <CoverMedia
                        src={heroSong.coverUrl}
                        mediaType={heroSong.coverMediaType}
                        alt=""
                        ariaHidden
                        className="h-full w-full object-cover opacity-90"
                      />
                    ) : null}
                  </div>
                  <div className="absolute h-4 w-4 rounded-full bg-[#09070a] ring-2 ring-rose-300/45" />
                </div>
              </motion.div>

              <div className="relative z-10 flex flex-row items-center gap-4 text-left sm:gap-7 md:gap-9 lg:gap-11">
                {/* Square Cover Art with living rose halo */}
                <div className="relative shrink-0">
                  <motion.div
                    aria-hidden="true"
                    animate={{
                      scale: isHeroPlaying ? [1, 1.07, 1] : 1,
                      opacity: isHeroPlaying ? [0.42, 0.72, 0.42] : 0.25,
                    }}
                    transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                    className="pointer-events-none absolute -inset-2 rounded-3xl bg-gradient-to-tr from-rose-500/45 via-pink-400/30 to-rose-200/20 blur-xl sm:-inset-3 sm:blur-2xl"
                  />
                  <motion.button
                    whileHover={{ scale: 1.025, y: -2 }}
                    whileTap={{ scale: 0.96 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                    type="button"
                    onClick={() => void playSong(heroSong, heroQueue)}
                    className="group relative aspect-square w-[112px] overflow-hidden rounded-2xl bg-[#1a131e] shadow-[0_16px_45px_rgba(0,0,0,0.72)] ring-1 ring-white/15 sm:w-44 md:w-56 lg:w-64"
                  >
                    {heroSong.coverUrl ? (
                      <CoverMedia
                        src={heroSong.coverUrl}
                        mediaType={heroSong.coverMediaType}
                        alt={heroSong.title}
                        className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-500/35 to-pink-600/20">
                        <Music2 className="h-10 w-10 text-rose-300 sm:h-14 sm:w-14" />
                      </div>
                    )}
                  </motion.button>
                </div>

                {/* Editorial Copy & Tactile Controls */}
                <div className="min-w-0 flex-1 lg:pr-48">
                  <div className="inline-flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.22em] text-rose-200/80 sm:gap-2 sm:text-[11px]">
                    <span
                      className={cn(
                        'inline-block h-1.5 w-1.5 rounded-full bg-rose-400 shadow-[0_0_8px_#fb7185]',
                        isHeroPlaying && 'animate-pulse',
                      )}
                    />
                    <span>{currentSong ? 'Now Playing' : 'Featured Track'}</span>
                  </div>

                  <motion.h1
                    key={heroSong.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: easeLuxury }}
                    className="font-editorial mt-1 truncate text-xl font-medium tracking-tight text-white sm:mt-2 sm:text-4xl lg:text-5xl"
                  >
                    {heroSong.title}
                  </motion.h1>

                  <Link
                    href={`/artists/${heroSong.artist.slug}`}
                    className="font-script block truncate text-lg text-rose-200/90 transition hover:text-rose-300 sm:mt-1 sm:text-3xl"
                  >
                    {heroSong.artist.name}
                  </Link>

                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-rose-100/55 sm:mt-2 sm:gap-2 sm:text-xs">
                    <span>♥ {heroSong.playCount.toLocaleString()}</span>
                    {heroSong.genre ? (
                      <>
                        <span>•</span>
                        <span className="text-rose-200/85">{heroSong.genre.name}</span>
                      </>
                    ) : null}
                    <span className="hidden sm:inline">•</span>
                    <span className="hidden sm:inline">{formatDuration(heroSong.durationSeconds)}</span>
                  </div>

                  <p className="mt-2.5 hidden max-w-md text-[13px] leading-relaxed text-rose-100/55 md:block">
                    Listen. Discover. Bloom. — Every melody crafted to linger through midnight.
                  </p>

                  {/* Action Row */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 sm:mt-5 sm:gap-3 md:mt-6">
                    <motion.button
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.94 }}
                      type="button"
                      onClick={() => void playSong(heroSong, heroQueue)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] px-4 py-1.5 text-xs font-semibold text-[#170c14] shadow-[0_8px_24px_rgba(244,114,182,0.34)] transition hover:brightness-105 sm:gap-2 sm:px-7 sm:py-2.5 sm:text-sm"
                    >
                      {isHeroPlaying ? (
                        <>
                          <Pause className="h-3.5 w-3.5 fill-current sm:h-4 sm:w-4" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-3.5 w-3.5 fill-current sm:h-4 sm:w-4" />
                          <span>Play</span>
                        </>
                      )}
                    </motion.button>

                    {user ? (
                      <motion.button
                        whileHover={{ scale: 1.08 }}
                        whileTap={{ scale: 0.88 }}
                        type="button"
                        onClick={() => void handleToggleFav(heroSong.id)}
                        aria-label="Favorite featured song"
                        className={cn(
                          'flex h-8 w-8 items-center justify-center rounded-full border transition-colors sm:h-10 sm:w-10',
                          favMap[heroSong.id]
                            ? 'border-rose-400/55 bg-rose-500/20 text-rose-300 shadow-[0_0_20px_rgba(244,63,94,0.25)]'
                            : 'border-white/15 bg-white/[0.04] text-rose-100/75 hover:bg-white/10',
                        )}
                      >
                        <Heart
                          className={cn(
                            'h-3.5 w-3.5 sm:h-4 sm:w-4',
                            favMap[heroSong.id] && 'fill-rose-400 text-rose-400',
                          )}
                        />
                      </motion.button>
                    ) : null}

                    <motion.button
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.95 }}
                      type="button"
                      onClick={() => {
                        if (!currentSong) {
                          void playSong(heroSong, heroQueue).then(() => openStage());
                        } else {
                          openStage();
                        }
                      }}
                      aria-label="Open 3D Stage"
                      className="inline-flex h-8 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-3 text-[11px] font-medium text-rose-100/90 backdrop-blur-md transition hover:border-rose-300/40 hover:bg-rose-400/15 sm:h-10 sm:px-4 sm:text-xs"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-rose-300" />
                      <span className="hidden sm:inline">3D Stage</span>
                    </motion.button>
                  </div>
                </div>
              </div>

              {/* Animated Waveform along bottom right */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute bottom-6 right-8 hidden items-end gap-[3px] lg:flex"
              >
                {WAVEFORM_BARS.map((height, idx) => (
                  <span
                    key={idx}
                    style={{
                      height: `${Math.max(6, Math.round(height * 0.48))}px`,
                      animationDelay: `${(idx % 9) * 0.09}s`,
                    }}
                    className={cn(
                      'w-[2.5px] rounded-full bg-gradient-to-t from-rose-400/35 to-rose-200/90 transition-opacity duration-500',
                      isHeroPlaying ? 'eq-bar-active' : 'opacity-40',
                    )}
                  />
                ))}
              </div>
            </motion.section>
          ) : null}

          {/* MIDDLE ROW: "Made for you" — Horizontal Snap Carousel on Phone/iPad, 5-Col Grid on Desktop */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                Made for you
              </h2>
              <Link href="/songs" className="text-xs font-medium text-rose-200/65 transition hover:text-rose-200">
                See all
              </Link>
            </div>

            <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-2 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:gap-4 lg:overflow-visible lg:px-0 lg:pb-0">
              {feed.trendingSongs.slice(0, 5).map((song, idx) => {
                const active = currentSong?.id === song.id && isPlaying;
                return (
                  <motion.div
                    key={song.id}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: idx * 0.05, ease: easeLuxury }}
                    whileHover={{ y: -6 }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => void playSong(song, feed.trendingSongs)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void playSong(song, feed.trendingSongs);
                      }
                    }}
                    className="group relative h-48 w-[225px] shrink-0 snap-start cursor-pointer overflow-hidden rounded-2xl border border-white/[0.09] bg-[#161019] p-4 shadow-[0_14px_34px_rgba(0,0,0,0.45)] transition-colors duration-300 hover:border-rose-300/35 hover:shadow-[0_20px_48px_rgba(244,114,182,0.18)] sm:h-52 sm:w-[245px] sm:p-5 lg:w-auto"
                  >
                    {song.coverUrl ? (
                      <CoverMedia
                        src={song.coverUrl}
                        mediaType={song.coverMediaType}
                        alt={song.title}
                        className="absolute inset-0 h-full w-full object-cover opacity-82 transition duration-700 ease-out group-hover:scale-110 group-hover:opacity-95"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#08050b]/96 via-[#0a070f]/55 to-transparent" />

                    <div className="relative z-10 flex h-full flex-col justify-end pr-12">
                      <p className="line-clamp-1 text-sm font-semibold text-white">{song.title}</p>
                      <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-rose-100/70">
                        {CURATED_SUBTITLES[idx % CURATED_SUBTITLES.length]}
                      </p>
                    </div>

                    <span
                      aria-label={`Play ${song.title}`}
                      className={cn(
                        'absolute bottom-4 right-4 z-10 flex h-9 w-9 items-center justify-center rounded-full shadow-lg transition-all duration-300 ease-out',
                        active
                          ? 'scale-105 bg-[#f6b8c7] text-[#140b12] shadow-[0_0_20px_rgba(244,114,182,0.55)]'
                          : 'bg-white/95 text-[#140b12] group-hover:scale-110 group-hover:bg-[#f6b8c7]',
                      )}
                    >
                      {active ? (
                        <Pause className="h-3.5 w-3.5 fill-current" />
                      ) : (
                        <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                      )}
                    </span>
                  </motion.div>
                );
              })}
            </div>
          </section>

          {/* CIRCULAR ARTISTS STRIP (Image 1 mobile/iPad signature look!) */}
          {feed.featuredArtists.length > 0 ? (
            <section className="space-y-3.5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                  Artists
                </h2>
                <Link
                  href="/artists"
                  className="text-xs font-medium text-rose-200/65 transition hover:text-rose-200"
                >
                  See all
                </Link>
              </div>

              <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 md:mx-0 md:px-0">
                {feed.featuredArtists.map((artist) => (
                  <Link
                    key={artist.id}
                    href={`/artists/${artist.slug}`}
                    className="group flex w-24 shrink-0 snap-start flex-col items-center text-center sm:w-28"
                  >
                    <div className="relative h-20 w-20 overflow-hidden rounded-full bg-gradient-to-br from-rose-400/35 to-pink-600/20 p-[2px] ring-1 ring-rose-300/30 transition duration-300 group-hover:scale-105 group-hover:ring-rose-300/70 sm:h-24 sm:w-24">
                      <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-[#161019]">
                        {artist.imageUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={artist.imageUrl}
                            alt={artist.name}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                          />
                        ) : (
                          <span className="text-lg font-bold text-rose-200">
                            {artist.name.slice(0, 1).toUpperCase()}
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="mt-2 w-full truncate text-xs font-medium text-white group-hover:text-rose-200">
                      {artist.name}
                    </p>
                    <p className="text-[10px] text-rose-100/45">{artist.songCount ?? 0} songs</p>
                  </Link>
                ))}
              </div>
            </section>
          ) : null}

          {/* BOTTOM 2-COLUMN SPLIT */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left: Recently Released — Horizontal Snap Carousel on Phone/iPad, 5-Col Grid on Desktop */}
            <section className="space-y-3.5 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                  Recently released
                </h2>
                <Link
                  href="/albums"
                  className="text-xs font-medium text-rose-200/65 transition hover:text-rose-200"
                >
                  Browse albums
                </Link>
              </div>

              <div className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:grid lg:grid-cols-5 lg:overflow-visible lg:px-0">
                {feed.newReleases.slice(0, 5).map((song, idx) => {
                  const active = currentSong?.id === song.id && isPlaying;
                  return (
                    <motion.button
                      key={song.id}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: 0.08 + idx * 0.04, ease: easeLuxury }}
                      whileHover={{ y: -4 }}
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      onClick={() => void playSong(song, feed.newReleases)}
                      className="group w-[142px] shrink-0 snap-start text-left sm:w-[162px] lg:w-auto"
                    >
                      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#17111a] shadow-md transition-colors group-hover:border-rose-300/35">
                        {song.coverUrl ? (
                          <CoverMedia
                            src={song.coverUrl}
                            mediaType={song.coverMediaType}
                            alt={song.title}
                            className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-108"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-500/25 to-pink-600/15">
                            <Music2 className="h-8 w-8 text-rose-300" />
                          </div>
                        )}
                        <span
                          className={cn(
                            'absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-[#f6b8c7] text-[#170c14] shadow-lg transition-all duration-300',
                            active
                              ? 'translate-y-0 opacity-100 shadow-[0_0_16px_rgba(244,114,182,0.6)]'
                              : 'translate-y-1 opacity-90 sm:translate-y-2 sm:opacity-0 sm:group-hover:translate-y-0 sm:group-hover:opacity-100',
                          )}
                        >
                          {active ? (
                            <Pause className="h-3.5 w-3.5 fill-current" />
                          ) : (
                            <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                          )}
                        </span>
                      </div>
                      <p className="mt-2 truncate text-xs font-medium text-white transition group-hover:text-rose-200">
                        {song.title}
                      </p>
                      <p className="truncate text-[11px] text-rose-100/50">{song.artist.name}</p>
                    </motion.button>
                  );
                })}
              </div>
            </section>

            {/* Right: Popular Tracks Numbered List */}
            <section className="space-y-3.5 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold tracking-tight text-white sm:text-lg">
                  Popular tracks
                </h2>
                <Link
                  href="/songs"
                  className="text-xs font-medium text-rose-200/65 transition hover:text-rose-200"
                >
                  See all
                </Link>
              </div>

              <div className="glass-panel space-y-1.5 rounded-3xl p-3 sm:p-4">
                {feed.trendingSongs.slice(0, 5).map((song, idx) => {
                  const isCurrent = currentSong?.id === song.id;
                  const isThisPlaying = isCurrent && isPlaying;
                  const isFav = Boolean(favMap[song.id]);
                  return (
                    <motion.div
                      key={song.id}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.35, delay: 0.06 + idx * 0.04, ease: easeLuxury }}
                      whileHover={{ x: 4 }}
                      className={cn(
                        'group flex items-center gap-3.5 rounded-2xl px-3 py-2.5 transition-colors',
                        isCurrent
                          ? 'bg-rose-400/15 ring-1 ring-rose-300/25'
                          : 'hover:bg-white/[0.05]',
                      )}
                    >
                      <div className="flex w-5 items-center justify-center">
                        {isThisPlaying ? (
                          <span className="flex h-3.5 items-end gap-[2px]" aria-label="Playing">
                            <span className="eq-bar-active h-3 w-[2px] rounded-full bg-rose-300" />
                            <span
                              className="eq-bar-active h-3.5 w-[2px] rounded-full bg-rose-400"
                              style={{ animationDelay: '0.18s' }}
                            />
                            <span
                              className="eq-bar-active h-2.5 w-[2px] rounded-full bg-rose-300"
                              style={{ animationDelay: '0.32s' }}
                            />
                          </span>
                        ) : (
                          <span className="text-xs font-medium tabular-nums text-rose-100/40">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => void playSong(song, feed.trendingSongs)}
                        className="relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[#1a131e] ring-1 ring-white/10"
                      >
                        {song.coverUrl ? (
                          <CoverMedia
                            src={song.coverUrl}
                            mediaType={song.coverMediaType}
                            alt={song.title}
                            className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center text-rose-300">
                            <Music2 className="h-4 w-4" />
                          </div>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => void playSong(song, feed.trendingSongs)}
                        className="min-w-0 flex-1 text-left"
                      >
                        <p
                          className={cn(
                            'truncate text-xs font-semibold transition-colors sm:text-[13px]',
                            isCurrent ? 'text-rose-200' : 'text-white group-hover:text-rose-100',
                          )}
                        >
                          {song.title}
                        </p>
                        <p className="truncate text-[11px] text-rose-100/50">{song.artist.name}</p>
                      </button>

                      <span className="text-[11px] tabular-nums text-rose-100/45">
                        {formatDuration(song.durationSeconds)}
                      </span>

                      {user ? (
                        <motion.button
                          whileTap={{ scale: 0.8 }}
                          type="button"
                          onClick={() => void handleToggleFav(song.id)}
                          aria-label={isFav ? 'Remove favorite' : 'Add favorite'}
                          className={cn(
                            'rounded-full p-1.5 transition',
                            isFav ? 'text-rose-400' : 'text-rose-100/35 hover:text-rose-200',
                          )}
                        >
                          <Heart className={cn('h-3.5 w-3.5', isFav && 'fill-rose-400')} />
                        </motion.button>
                      ) : null}
                    </motion.div>
                  );
                })}
              </div>
            </section>
          </div>
          </div>
        </>
      )}
    </div>
  );
}
