'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Heart, Music2, Pause, Play, Sparkles } from 'lucide-react';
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
    <div className="space-y-9">
      {error ? <ErrorBanner message={error} onRetry={() => void loadFeed()} /> : null}

      {/* Top Glass Category Pills */}
      {feed && feed.genres.length > 0 ? (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: easeLuxury }}
          className="flex items-center gap-2 overflow-x-auto pb-1"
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
          {/* HERO: Editorial Showcase with Gliding Spinning Vinyl & Living Waveform */}
          {heroSong ? (
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, ease: easeLuxury }}
              className="glass-panel relative overflow-hidden rounded-[30px] p-5 sm:p-8"
            >
              {/* Atmospheric blurred backdrop tint */}
              {heroSong.coverUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={heroSong.coverUrl}
                  alt=""
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-[0.17] blur-3xl transition-opacity duration-700"
                />
              ) : null}
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0e0a10]/92 via-[#130d17]/75 to-[#0b080e]/95" />

              {/* Decorative Gliding Vinyl Record on the right */}
              <motion.div
                aria-hidden="true"
                animate={{
                  x: isHeroPlaying ? -18 : 10,
                  opacity: isHeroPlaying ? 1 : 0.78,
                }}
                transition={{ type: 'spring', stiffness: 120, damping: 20 }}
                className="pointer-events-none absolute -right-24 top-1/2 hidden h-76 w-76 -translate-y-1/2 items-center justify-center rounded-full border border-white/10 bg-[radial-gradient(circle_at_center,#201725_0%,#09070b_30%,#1c1520_33%,#0a080d_54%,#1e1722_56%,#070609_100%)] shadow-[0_0_80px_rgba(0,0,0,0.9)] lg:flex"
              >
                <div
                  className={cn(
                    'flex h-full w-full items-center justify-center rounded-full',
                    isHeroPlaying ? 'animate-vinyl' : 'animate-vinyl-paused',
                  )}
                >
                  <div className="h-24 w-24 overflow-hidden rounded-full border-2 border-rose-300/35 bg-[#1a121e] shadow-inner">
                    {heroSong.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={heroSong.coverUrl}
                        alt=""
                        className="h-full w-full object-cover opacity-90"
                      />
                    ) : null}
                  </div>
                  <div className="absolute h-4 w-4 rounded-full bg-[#09070a] ring-2 ring-rose-300/45" />
                </div>
              </motion.div>

              <div className="relative z-10 flex flex-col gap-6 md:flex-row md:items-center md:gap-9">
                {/* Square Cover Art with living rose halo */}
                <div className="relative shrink-0">
                  <motion.div
                    aria-hidden="true"
                    animate={{
                      scale: isHeroPlaying ? [1, 1.07, 1] : 1,
                      opacity: isHeroPlaying ? [0.4, 0.7, 0.4] : 0.2,
                    }}
                    transition={{ duration: 3.6, repeat: Infinity, ease: 'easeInOut' }}
                    className="pointer-events-none absolute -inset-3 rounded-3xl bg-gradient-to-tr from-rose-500/45 via-pink-400/30 to-rose-200/20 blur-2xl"
                  />
                  <motion.button
                    whileHover={{ scale: 1.025, y: -2 }}
                    whileTap={{ scale: 0.98 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 24 }}
                    type="button"
                    onClick={() => void playSong(heroSong, heroQueue)}
                    className="group relative aspect-square w-full max-w-[240px] overflow-hidden rounded-2xl bg-[#1a131e] shadow-[0_24px_65px_rgba(0,0,0,0.72)] ring-1 ring-white/15"
                  >
                    {heroSong.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={heroSong.coverUrl}
                        alt={heroSong.title}
                        className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-500/35 to-pink-600/20">
                        <Music2 className="h-14 w-14 text-rose-300" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-black/20 via-transparent to-white/10 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                  </motion.button>
                </div>

                {/* Editorial Copy & Tactile Controls */}
                <div className="min-w-0 flex-1 pr-0 lg:pr-48">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.24em] text-rose-200/75">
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
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.4, ease: easeLuxury }}
                    className="font-editorial mt-2 text-3xl font-medium tracking-tight text-white sm:text-5xl"
                  >
                    {heroSong.title}
                  </motion.h1>

                  <Link
                    href={`/artists/${heroSong.artist.slug}`}
                    className="font-script mt-1 inline-block text-2xl text-rose-200/90 transition hover:text-rose-300 sm:text-3xl"
                  >
                    {heroSong.artist.name}
                  </Link>

                  <div className="mt-2.5 flex flex-wrap items-center gap-2 text-xs text-rose-100/55">
                    <span>♥ {heroSong.playCount.toLocaleString()} plays</span>
                    {heroSong.genre ? (
                      <>
                        <span>•</span>
                        <span className="text-rose-200/85">{heroSong.genre.name}</span>
                      </>
                    ) : null}
                    <span>•</span>
                    <span>{formatDuration(heroSong.durationSeconds)}</span>
                  </div>

                  <p className="mt-2.5 max-w-md text-xs leading-relaxed text-rose-100/55 sm:text-[13px]">
                    Listen. Discover. Bloom. — Every melody crafted to linger through midnight.
                  </p>

                  {/* Action Row */}
                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <motion.button
                      whileHover={{ scale: 1.04 }}
                      whileTap={{ scale: 0.94 }}
                      type="button"
                      onClick={() => void playSong(heroSong, heroQueue)}
                      className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] px-6 py-2.5 text-sm font-semibold text-[#170c14] shadow-[0_10px_32px_rgba(244,114,182,0.34)] transition hover:brightness-105"
                    >
                      {isHeroPlaying ? (
                        <>
                          <Pause className="h-4 w-4 fill-current" />
                          <span>Pause</span>
                        </>
                      ) : (
                        <>
                          <Play className="h-4 w-4 fill-current" />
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
                          'flex h-10 w-10 items-center justify-center rounded-full border transition-colors',
                          favMap[heroSong.id]
                            ? 'border-rose-400/55 bg-rose-500/20 text-rose-300 shadow-[0_0_20px_rgba(244,63,94,0.25)]'
                            : 'border-white/15 bg-white/[0.04] text-rose-100/75 hover:bg-white/10',
                        )}
                      >
                        <Heart
                          className={cn('h-4 w-4', favMap[heroSong.id] && 'fill-rose-400 text-rose-400')}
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
                      className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.05] px-4 text-xs font-medium text-rose-100/90 backdrop-blur-md transition hover:border-rose-300/40 hover:bg-rose-400/15"
                    >
                      <Sparkles className="h-3.5 w-3.5 text-rose-300" />
                      <span>3D Stage</span>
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

          {/* MIDDLE ROW: "Made for you" Visual Editorial Cards */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold tracking-tight text-white">Made for you</h2>
              <Link href="/songs" className="text-xs font-medium text-rose-200/60 transition hover:text-rose-200">
                See all
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {feed.trendingSongs.slice(0, 5).map((song, idx) => {
                const active = currentSong?.id === song.id && isPlaying;
                return (
                  <motion.div
                    key={song.id}
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: idx * 0.06, ease: easeLuxury }}
                    whileHover={{ y: -6 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => void playSong(song, feed.trendingSongs)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void playSong(song, feed.trendingSongs);
                      }
                    }}
                    className="group relative h-48 cursor-pointer overflow-hidden rounded-2xl border border-white/[0.09] bg-[#161019] p-4 shadow-[0_14px_34px_rgba(0,0,0,0.45)] transition-colors duration-300 hover:border-rose-300/35 hover:shadow-[0_20px_48px_rgba(244,114,182,0.18)]"
                  >
                    {song.coverUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={song.coverUrl}
                        alt={song.title}
                        className="absolute inset-0 h-full w-full object-cover opacity-80 transition duration-700 ease-out group-hover:scale-110 group-hover:opacity-95"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#08050b]/95 via-[#0b080e]/45 to-transparent" />

                    <div className="relative z-10 flex h-full flex-col justify-end pr-11">
                      <p className="line-clamp-1 text-sm font-semibold text-white">{song.title}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-rose-100/65">
                        {CURATED_SUBTITLES[idx % CURATED_SUBTITLES.length]}
                      </p>
                    </div>

                    <span
                      aria-label={`Play ${song.title}`}
                      className={cn(
                        'absolute bottom-3.5 right-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full shadow-lg transition-all duration-300 ease-out',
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

          {/* BOTTOM 2-COLUMN SPLIT */}
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
            {/* Left: Square Artwork Grid */}
            <section className="space-y-4 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold tracking-tight text-white">
                  Recently released
                </h2>
                <Link
                  href="/albums"
                  className="text-xs font-medium text-rose-200/60 transition hover:text-rose-200"
                >
                  Browse albums
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 md:grid-cols-5">
                {feed.newReleases.slice(0, 5).map((song, idx) => {
                  const active = currentSong?.id === song.id && isPlaying;
                  return (
                    <motion.button
                      key={song.id}
                      initial={{ opacity: 0, y: 14 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: 0.1 + idx * 0.05, ease: easeLuxury }}
                      whileHover={{ y: -4 }}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={() => void playSong(song, feed.newReleases)}
                      className="group text-left"
                    >
                      <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-white/[0.08] bg-[#17111a] shadow-md transition-colors group-hover:border-rose-300/35">
                        {song.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={song.coverUrl}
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
                              : 'translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100',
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

            {/* Right: Popular Tracks Numbered List with Living Equalizer */}
            <section className="space-y-4 lg:col-span-5">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold tracking-tight text-white">Popular tracks</h2>
                <Link
                  href="/songs"
                  className="text-xs font-medium text-rose-200/60 transition hover:text-rose-200"
                >
                  See all
                </Link>
              </div>

              <div className="space-y-1.5">
                {feed.trendingSongs.slice(0, 5).map((song, idx) => {
                  const isCurrent = currentSong?.id === song.id;
                  const isThisPlaying = isCurrent && isPlaying;
                  const isFav = Boolean(favMap[song.id]);
                  return (
                    <motion.div
                      key={song.id}
                      initial={{ opacity: 0, x: 12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.35, delay: 0.08 + idx * 0.05, ease: easeLuxury }}
                      whileHover={{ x: 4 }}
                      className={cn(
                        'group flex items-center gap-3 rounded-xl px-2.5 py-2 transition-colors',
                        isCurrent
                          ? 'bg-rose-400/14 ring-1 ring-rose-300/25'
                          : 'hover:bg-white/[0.045]',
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
                        className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[#1a131e] ring-1 ring-white/10"
                      >
                        {song.coverUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={song.coverUrl}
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
                            'truncate text-xs font-medium transition-colors',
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
                            'rounded-full p-1 transition',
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
        </>
      )}
    </div>
  );
}
