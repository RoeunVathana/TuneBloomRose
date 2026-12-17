'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowLeft, ArrowRight, Heart, Music2, Pause, Play, Sparkles } from 'lucide-react';
import { AutoText } from '@/components/AutoText';
import { CoverMedia } from '@/components/CoverMedia';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';
import { usePlayer } from '@/context/PlayerContext';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import { getGenreLabel } from '@/lib/i18n';
import type { HomeFeed, Song } from '@/lib/types';
import { cn, formatDuration } from '@/lib/utils';

const HERO_DESCRIPTIONS = [
  'Warm raindrop harmonies and nostalgic nocturnal melodies crafted to linger through midnight.',
  'Ethereal rosewater resonance and tranquil piano textures designed for deep focus and calm.',
  'Luminous twilight synths blending velvet basslines with soft atmospheric city lights.',
  'Gentle acoustic strings and delicate chamber motifs blooming in warm dusk acoustics.',
  'Timeless classical minimalism recorded for quiet evenings and unhurried listening.',
];

const easeLuxury: [number, number, number, number] = [0.22, 1, 0.36, 1];

export default function HomePage({ initialFeed }: { initialFeed: HomeFeed | null }) {
  const { user } = useAuth();
  const { currentSong, isPlaying, playSong, openStage } = usePlayer();
  const { locale, t } = usePreferences();
  const [feed, setFeed] = useState<HomeFeed | null>(initialFeed);
  const [loading, setLoading] = useState(initialFeed === null);
  const [error, setError] = useState<string | null>(null);
  const [favMap, setFavMap] = useState<Record<string, boolean>>({});
  const [heroIndex, setHeroIndex] = useState(0);

  const loadFeed = async (showLoading = true) => {
    if (showLoading) setLoading(true);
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
      setError(err instanceof Error ? err.message : 'Failed to load BloomRose catalog.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Refresh on the client so signed-in listeners still receive personalized favorites.
    void loadFeed(false);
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

  const heroSongs = feed?.trendingSongs || [];
  const heroSong: Song | null = heroSongs[heroIndex % Math.max(1, heroSongs.length)] || null;
  const isHeroPlaying = Boolean(heroSong && currentSong?.id === heroSong.id && isPlaying);

  const cycleHero = (delta: number) => {
    if (heroSongs.length <= 1) return;
    setHeroIndex((prev) => (prev + delta + heroSongs.length) % heroSongs.length);
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="font-editorial text-2xl font-medium text-white sm:text-3xl">
          Listen. Discover. Bloom.
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-rose-100/65">
          Discover curated songs, explore artists, albums, and genres, then save favorites and build
          playlists on BloomRose.
        </p>
      </header>

      {error ? <ErrorBanner message={error} onRetry={() => void loadFeed()} /> : null}

      {/* Top Spatial Category Pills (Desktop & iPad) */}
      {feed && feed.genres.length > 0 ? (
        <motion.div
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: easeLuxury }}
          className="no-scrollbar hidden items-center gap-2.5 overflow-x-auto pb-0.5 md:flex"
        >
          <Link
            href="/songs"
            className="glass-pill shrink-0 rounded-full px-5 py-2 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            {t('allMoods')}
          </Link>
          {feed.genres.map((g) => (
            <Link
              key={g.id}
              href={`/genres/${g.slug}`}
              className="shrink-0 rounded-full px-4 py-2 text-xs font-medium text-rose-100/65 transition-all duration-200 hover:bg-white/[0.08] hover:text-white"
            >
              {getGenreLabel(g, locale)}
            </Link>
          ))}
        </motion.div>
      ) : null}

      {loading ? (
        <LoadingGrid count={6} />
      ) : !feed || feed.trendingSongs.length === 0 ? (
        <EmptyState
          title="Your garden is waiting to bloom"
          description="Upload your first track in the Admin Studio to see BloomRose come alive."
        />
      ) : (
        <>
          {/* ==================== PHONE VIEW (<768px): Mume-inspired Suggested Home ==================== */}
          <div className="space-y-6 md:hidden">
            {/* Quick 3D Stage Banner Pill on Phone */}
            {heroSong ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-300/20 bg-gradient-to-r from-rose-500/15 via-pink-500/10 to-transparent px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-rose-300">
                    {t('stage3d')}
                  </p>
                  <p className="truncate text-xs font-medium text-white">
                    {currentSong ? currentSong.title : heroSong.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (!currentSong) {
                      void playSong(heroSong, heroSongs).then(() => openStage());
                    } else {
                      openStage();
                    }
                  }}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] px-4 py-2 text-xs font-semibold text-[#170c14] shadow-md shadow-rose-500/25 active:scale-95"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>{t('stage3d')}</span>
                </button>
              </div>
            ) : null}

            {/* Section 1: Recently Played (3-up square cards) */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-[16px] font-bold tracking-tight text-white">{t('recentlyPlayed')}</h2>
                <Link href="/songs" className="text-xs font-semibold text-rose-400">
                  {t('seeAll')}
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
                        <AutoText text={song.title} />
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
                  <h2 className="text-[16px] font-bold tracking-tight text-white">{t('navArtists')}</h2>
                  <Link href="/artists" className="text-xs font-semibold text-rose-400">
                    {t('seeAll')}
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
                <h2 className="text-[16px] font-bold tracking-tight text-white">{t('mostPlayed')}</h2>
                <Link href="/songs" className="text-xs font-semibold text-rose-400">
                  {t('seeAll')}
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
                        <AutoText text={song.title} />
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
                <h2 className="text-[16px] font-bold tracking-tight text-white">{t('topSongs')}</h2>
                <Link href="/songs" className="text-xs font-semibold text-rose-400">
                  {t('seeAll')}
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
                          <AutoText text={song.title} />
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

          {/* ==================== DESKTOP & IPAD VIEW (md+): Spatial VisionOS Bento Layout ==================== */}
          <div className="hidden space-y-8 md:block">
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-[296px_minmax(0,1fr)] xl:grid-cols-[316px_minmax(0,1fr)]">
              {/* LEFT BENTO RAIL (New Releases + Continue Listening glass boxes) */}
              <div className="flex flex-col gap-5">
                {/* Panel 1: New Releases */}
                <section className="glass-panel relative overflow-hidden rounded-[28px] p-5">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-rose-200/30 to-transparent"
                  />
                  <div className="mb-4 flex items-center justify-between px-0.5">
                    <h2 className="text-sm font-semibold tracking-tight text-white">
                      {t('newReleases')}
                    </h2>
                    <Link
                      href="/songs"
                      className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-rose-100/65 transition hover:bg-rose-400/20 hover:text-rose-100"
                    >
                      {t('today')}
                    </Link>
                  </div>

                  <div className="space-y-3.5">
                    {feed.newReleases.slice(0, 2).map((song) => {
                      const active = currentSong?.id === song.id && isPlaying;
                      return (
                        <motion.div
                          key={song.id}
                          whileHover={{ y: -2 }}
                          whileTap={{ scale: 0.98 }}
                          onClick={() => void playSong(song, feed.newReleases)}
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              void playSong(song, feed.newReleases);
                            }
                          }}
                          className="media-overlay-card group relative h-[140px] cursor-pointer overflow-hidden rounded-2xl border border-white/12 bg-[#151019] shadow-lg transition hover:border-rose-300/40"
                        >
                          {song.coverUrl ? (
                            <CoverMedia
                              src={song.coverUrl}
                              mediaType={song.coverMediaType}
                              alt={song.title}
                              className="h-full w-full object-cover transition duration-700 group-hover:scale-108"
                            />
                          ) : null}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#06040a]/95 via-[#08050d]/35 to-transparent" />
                          <div className="absolute bottom-3 left-3.5 right-14">
                            <p className="truncate text-sm font-semibold text-white">
                              <AutoText text={song.title} />
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-rose-100/75">
                              {song.artist.name}
                            </p>
                          </div>
                          <span
                            className={cn(
                              'absolute bottom-3 right-3 flex h-9 w-9 items-center justify-center rounded-full shadow-lg transition duration-300',
                              active
                                ? 'bg-[#f8c1cf] text-[#150c13] shadow-[0_0_20px_rgba(244,114,182,0.55)]'
                                : 'bg-white/95 text-[#150c13] group-hover:scale-110 group-hover:bg-[#f8c1cf]',
                            )}
                          >
                            {active ? (
                              <Pause className="h-4 w-4 fill-current" />
                            ) : (
                              <Play className="ml-0.5 h-4 w-4 fill-current" />
                            )}
                          </span>
                        </motion.div>
                      );
                    })}
                  </div>
                </section>

                {/* Panel 2: Continue Listening */}
                <section className="glass-panel relative flex-1 overflow-hidden rounded-[28px] p-5">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-rose-200/30 to-transparent"
                  />
                  <div className="mb-3.5 flex items-center justify-between px-0.5">
                    <h2 className="text-sm font-semibold tracking-tight text-white">
                      {t('continueListening')}
                    </h2>
                    <Link
                      href="/history"
                      className="rounded-full bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-rose-100/65 transition hover:bg-rose-400/20 hover:text-rose-100"
                    >
                      {t('navHistory')}
                    </Link>
                  </div>

                  <div className="space-y-1.5">
                    {feed.trendingSongs.slice(0, 4).map((song) => {
                      const isCurrent = currentSong?.id === song.id;
                      const active = isCurrent && isPlaying;
                      return (
                        <motion.button
                          key={song.id}
                          whileHover={{ x: 3 }}
                          type="button"
                          onClick={() => void playSong(song, feed.trendingSongs)}
                          className={cn(
                            'group flex w-full items-center gap-3 rounded-2xl p-2 text-left transition',
                            isCurrent
                              ? 'bg-rose-400/16 ring-1 ring-rose-300/30'
                              : 'hover:bg-white/[0.06]',
                          )}
                        >
                          <div className="h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[#1a131f] shadow-sm ring-1 ring-white/10">
                            {song.coverUrl ? (
                              <CoverMedia
                                src={song.coverUrl}
                                mediaType={song.coverMediaType}
                                alt={song.title}
                                className="h-full w-full object-cover transition duration-500 group-hover:scale-108"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-rose-300">
                                <Music2 className="h-4 w-4" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p
                              className={cn(
                                'truncate text-[13px] font-semibold',
                                isCurrent ? 'text-rose-200' : 'text-white',
                              )}
                            >
                              <AutoText text={song.title} />
                            </p>
                            <p className="mt-0.5 truncate text-[11px] text-rose-100/55">
                              {song.artist.name} · {formatDuration(song.durationSeconds)}
                            </p>
                          </div>
                          <span
                            className={cn(
                              'flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition duration-200',
                              active
                                ? 'bg-[#f8c1cf] text-[#150c13] shadow-[0_0_16px_rgba(244,114,182,0.5)]'
                                : 'bg-white/[0.09] text-white/90 ring-1 ring-white/12 group-hover:scale-105 group-hover:bg-[#f8c1cf] group-hover:text-[#150c13]',
                            )}
                          >
                            {active ? (
                              <Pause className="h-3.5 w-3.5 fill-current" />
                            ) : (
                              <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
                            )}
                          </span>
                        </motion.button>
                      );
                    })}
                  </div>
                </section>
              </div>

              {/* RIGHT MAIN STAGE (Full-Bleed Cinematic Hero Banner + "You Might Like" Poster Cards) */}
              <div className="flex min-w-0 flex-col gap-6">
                {/* Full-Bleed Cinematic Hero Showcase */}
                {heroSong ? (
                  <section className="media-overlay-card glass-panel relative h-[340px] overflow-hidden rounded-[28px] lg:h-[385px]">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={heroSong.id}
                        initial={{ opacity: 0, scale: 1.04 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.55, ease: easeLuxury }}
                        className="absolute inset-0"
                      >
                        {heroSong.coverUrl ? (
                          <CoverMedia
                            src={heroSong.coverUrl}
                            mediaType={heroSong.coverMediaType}
                            alt={heroSong.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full bg-gradient-to-br from-rose-900/50 via-[#1a101d] to-[#0a070d]" />
                        )}
                      </motion.div>
                    </AnimatePresence>

                    {/* Rich cinematic multi-directional dark rose scrim */}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#08050b] via-[#0b070f]/45 to-black/20" />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#09060d]/90 via-[#0b070f]/40 to-transparent" />

                    {/* Top-Left Trending Glass Pill */}
                    <div className="absolute left-6 top-6 z-10 flex items-center gap-2">
                      <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-white">
                        <span className="h-1.5 w-1.5 rounded-full bg-rose-400 shadow-[0_0_8px_#fb7185]" />
                        <span>{isHeroPlaying ? t('nowPlaying') : t('trending')}</span>
                      </span>
                    </div>

                    {/* Bottom Content Overlay */}
                    <div className="absolute inset-x-6 bottom-6 z-10 flex items-end justify-between gap-6">
                      <div className="max-w-xl">
                        {/* Genre & Artist Frosted Pills */}
                        <div className="mb-3 flex flex-wrap items-center gap-2">
                          {heroSong.genre ? (
                            <span className="glass-pill rounded-full px-3 py-1 text-[11px] font-medium text-rose-50">
                              {getGenreLabel(heroSong.genre, locale)}
                            </span>
                          ) : null}
                          <Link
                            href={`/artists/${heroSong.artist.slug}`}
                            className="glass-pill rounded-full px-3 py-1 text-[11px] font-medium text-rose-100/90 transition hover:bg-white/20"
                          >
                            {heroSong.artist.name}
                          </Link>
                        </div>

                        <motion.h1
                          key={`title-${heroSong.id}`}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ duration: 0.4, ease: easeLuxury }}
                          className="font-editorial text-4xl font-semibold tracking-tight text-white drop-shadow-md lg:text-5xl"
                        >
                          <AutoText text={heroSong.title} />
                        </motion.h1>

                        <p className="mt-2.5 line-clamp-2 max-w-lg text-xs leading-relaxed text-rose-50/75 sm:text-[13px]">
                          <AutoText text={HERO_DESCRIPTIONS[heroIndex % HERO_DESCRIPTIONS.length]} />
                        </p>

                        {/* Action Pills Row */}
                        <div className="mt-5 flex flex-wrap items-center gap-2.5">
                          <motion.button
                            whileHover={{ scale: 1.04 }}
                            whileTap={{ scale: 0.95 }}
                            type="button"
                            onClick={() => void playSong(heroSong, heroSongs)}
                            className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-[#150b12] shadow-[0_10px_30px_rgba(255,255,255,0.2)] transition hover:bg-[#f8c1cf]"
                          >
                            {isHeroPlaying ? (
                              <>
                                <Pause className="h-4 w-4 fill-current" />
                                <span>{t('pause')}</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-4 w-4 fill-current" />
                                <span>{t('listen')}</span>
                              </>
                            )}
                          </motion.button>

                          <motion.button
                            whileHover={{ scale: 1.03 }}
                            whileTap={{ scale: 0.95 }}
                            type="button"
                            onClick={() => {
                              if (!currentSong) {
                                void playSong(heroSong, heroSongs).then(() => openStage());
                              } else {
                                openStage();
                              }
                            }}
                            className="glass-pill inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-medium text-white transition hover:bg-white/18"
                          >
                            <Sparkles className="h-4 w-4 text-rose-300" />
                            <span>{t('stage3d')}</span>
                          </motion.button>

                          {user ? (
                            <motion.button
                              whileHover={{ scale: 1.08 }}
                              whileTap={{ scale: 0.88 }}
                              type="button"
                              onClick={() => void handleToggleFav(heroSong.id)}
                              aria-label="Favorite featured song"
                              className={cn(
                                'glass-pill flex h-10 w-10 items-center justify-center rounded-full transition',
                                favMap[heroSong.id]
                                  ? 'border-rose-400/60 bg-rose-500/25 text-rose-300'
                                  : 'text-white/85 hover:bg-white/20',
                              )}
                            >
                              <Heart
                                className={cn(
                                  'h-4 w-4',
                                  favMap[heroSong.id] && 'fill-rose-400 text-rose-400',
                                )}
                              />
                            </motion.button>
                          ) : null}
                        </div>
                      </div>

                      {/* Bottom-Right Hero Carousel Prev/Next Glass Arrows */}
                      {heroSongs.length > 1 ? (
                        <div className="hidden items-center gap-2 sm:flex">
                          <motion.button
                            whileHover={{ scale: 1.08 }}
                            whileTap={{ scale: 0.9 }}
                            type="button"
                            onClick={() => cycleHero(-1)}
                            aria-label="Previous featured song"
                            className="glass-pill flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:bg-white/20"
                          >
                            <ArrowLeft className="h-4 w-4" />
                          </motion.button>
                          <motion.button
                            whileHover={{ scale: 1.08 }}
                            whileTap={{ scale: 0.9 }}
                            type="button"
                            onClick={() => cycleHero(1)}
                            aria-label="Next featured song"
                            className="glass-pill flex h-10 w-10 items-center justify-center rounded-full text-white transition hover:bg-white/20"
                          >
                            <ArrowRight className="h-4 w-4" />
                          </motion.button>
                        </div>
                      ) : null}
                    </div>
                  </section>
                ) : null}

                {/* "You Might Like" — 4 Full-Bleed Cinematic Poster Cards */}
                <section className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="text-xl font-semibold tracking-tight text-white">
                      {t('youMightLike')}
                    </h2>
                    <Link
                      href="/songs"
                      className="glass-pill rounded-full px-4 py-1.5 text-xs font-medium text-rose-100/85 transition hover:bg-white/18 hover:text-white"
                    >
                      {t('seeAll')}
                    </Link>
                  </div>

                  <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                    {feed.trendingSongs.slice(0, 4).map((song, idx) => {
                      const active = currentSong?.id === song.id && isPlaying;
                      return (
                        <motion.div
                          key={song.id}
                          initial={{ opacity: 0, y: 16 }}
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
                          className="media-overlay-card group relative h-[236px] cursor-pointer overflow-hidden rounded-[26px] border border-white/12 bg-[#161019] shadow-[0_18px_42px_rgba(0,0,0,0.5)] transition duration-300 hover:border-rose-300/45 hover:shadow-[0_24px_52px_-12px_rgba(244,114,182,0.34)] xl:h-[256px]"
                        >
                          {song.coverUrl ? (
                            <CoverMedia
                              src={song.coverUrl}
                              mediaType={song.coverMediaType}
                              alt={song.title}
                              className="h-full w-full object-cover transition duration-700 ease-out group-hover:scale-110"
                            />
                          ) : null}
                          <div className="absolute inset-0 bg-gradient-to-t from-[#06040a]/96 via-[#08050d]/42 to-black/15" />

                          {/* Sleek single-line Genre badge pinned top-left so it never wraps or crowds title */}
                          {song.genre ? (
                            <span className="glass-pill absolute left-3.5 top-3.5 max-w-[calc(100%-28px)] truncate whitespace-nowrap rounded-full px-3 py-1 text-[10px] font-medium tracking-wide text-rose-50">
                              {getGenreLabel(song.genre, locale)}
                            </span>
                          ) : null}

                          <div className="absolute bottom-4 left-4 right-[58px]">
                            <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-white drop-shadow-sm">
                              <AutoText text={song.title} />
                            </p>
                            <p className="mt-1 truncate text-[11px] font-medium text-rose-100/75">
                              {song.artist.name}
                            </p>
                          </div>

                          <span
                            aria-label={`Play ${song.title}`}
                            className={cn(
                              'absolute bottom-4 right-3.5 flex h-9 w-9 items-center justify-center rounded-full shadow-xl transition duration-300',
                              active
                                ? 'scale-105 bg-[#f8c1cf] text-[#140b12] shadow-[0_0_22px_rgba(244,114,182,0.55)]'
                                : 'bg-white/95 text-[#140b12] group-hover:scale-110 group-hover:bg-[#f8c1cf]',
                            )}
                          >
                            {active ? (
                              <Pause className="h-4 w-4 fill-current" />
                            ) : (
                              <Play className="ml-0.5 h-4 w-4 fill-current" />
                            )}
                          </span>
                        </motion.div>
                      );
                    })}
                  </div>
                </section>
              </div>
            </div>

            {/* Featured Artists Strip below the spatial bento */}
            {feed.featuredArtists.length > 0 ? (
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold tracking-tight text-white">
                    {t('featuredArtists')}
                  </h2>
                  <Link
                    href="/artists"
                    className="glass-pill rounded-full px-4 py-1.5 text-xs font-medium text-rose-100/85 transition hover:bg-white/18"
                  >
                    {t('seeAll')}
                  </Link>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {feed.featuredArtists.map((artist) => (
                    <Link
                      key={artist.id}
                      href={`/artists/${artist.slug}`}
                      className="glass-panel group relative flex items-center gap-4 overflow-hidden rounded-[26px] p-4 transition duration-300 hover:-translate-y-1 hover:border-rose-300/40 hover:shadow-[0_18px_40px_-14px_rgba(244,114,182,0.28)]"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-rose-200/25 to-transparent"
                      />
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-full bg-[#19121e] shadow-md ring-2 ring-rose-300/35 transition duration-300 group-hover:scale-105 group-hover:ring-rose-300/65">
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
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[15px] font-semibold text-white transition group-hover:text-rose-200">
                          {artist.name}
                        </p>
                        {artist.bio ? (
                          <p className="mt-0.5 line-clamp-1 text-xs text-rose-100/55">
                            <AutoText text={artist.bio} />
                          </p>
                        ) : null}
                        <div className="mt-2 inline-flex items-center gap-2">
                          <span className="rounded-full bg-rose-400/15 px-2.5 py-0.5 text-[10px] font-medium text-rose-200">
                            {artist.songCount ?? 0} {t('tracks')}
                          </span>
                          {artist.albumCount ? (
                            <span className="rounded-full bg-white/[0.06] px-2.5 py-0.5 text-[10px] font-medium text-rose-100/65">
                              {artist.albumCount} {t('albumsCount')}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        </>
      )}
    </div>
  );
}
