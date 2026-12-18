'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AnimatePresence, motion, type PanInfo } from 'framer-motion';
import {
  Check,
  ChevronDown,
  Disc3,
  Heart,
  History,
  Home,
  ListMusic,
  Loader2,
  Menu,
  Mic2,
  Music,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Search,
  Share2,
  ShieldCheck,
  Shuffle,
  SkipBack,
  SkipForward,
  Sparkles,
  User as UserIcon,
  X,
} from 'lucide-react';
import { AutoText } from '@/components/AutoText';
import { BrandLogo } from '@/components/BrandLogo';
import { CoverMedia, isVideoCover } from '@/components/CoverMedia';
import { useAuth } from '@/context/AuthContext';
import { usePlayer, usePlayerTime } from '@/context/PlayerContext';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import type { TranslationKey } from '@/lib/i18n';
import { cn, formatDuration } from '@/lib/utils';

const EQ_HEIGHTS = [35, 72, 48, 95, 62, 88, 42, 78, 56, 92, 46, 68];

const STAGE_NAV: { href: string; labelKey: TranslationKey; icon: React.ComponentType<{ className?: string }> }[] = [
  { href: '/', labelKey: 'navHome', icon: Home },
  { href: '/songs', labelKey: 'navSongs', icon: Music },
  { href: '/search', labelKey: 'navSearch', icon: Search },
  { href: '/favorites', labelKey: 'navLiked', icon: Heart },
  { href: '/playlists', labelKey: 'navPlaylists', icon: ListMusic },
  { href: '/albums', labelKey: 'navAlbums', icon: Disc3 },
  { href: '/artists', labelKey: 'navArtists', icon: Mic2 },
  { href: '/genres', labelKey: 'navGenres', icon: Sparkles },
  { href: '/history', labelKey: 'navHistory', icon: History },
];

export function NowPlayingStage() {
  const router = useRouter();
  const { user } = useAuth();
  const { t } = usePreferences();
  const timeState = usePlayerTime();
  const {
    currentSong,
    activeExternalEmbed,
    queue,
    currentIndex,
    isPlaying,
    isLoadingAudio,
    currentTime: fallbackTime,
    duration: fallbackDuration,
    shuffle,
    repeatMode,
    isStageOpen,
    closeStage,
    openEmbedDock,
    jumpToIndex,
    togglePlayPause,
    seekTo,
    toggleShuffle,
    cycleRepeatMode,
    nextTrack,
    previousTrack,
  } = usePlayer();

  const currentTime = timeState?.currentTime ?? fallbackTime;
  const duration = timeState?.duration ?? fallbackDuration;

  const [dragOffset, setDragOffset] = useState(0);
  const [sheetTab, setSheetTab] = useState<'menu' | 'queue' | null>(null);
  const [isFavorite, setIsFavorite] = useState(false);
  const [favBusy, setFavBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const swipedRef = useRef(false);

  // Sync favorite state when active song changes
  useEffect(() => {
    setIsFavorite(Boolean(currentSong?.isFavorite));
  }, [currentSong?.id, currentSong?.isFavorite]);

  // Close sheet when stage closes; allow Escape key to close sheet or stage
  useEffect(() => {
    if (!isStageOpen) {
      setSheetTab(null);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (sheetTab) setSheetTab(null);
        else closeStage();
      } else if (e.key === 'ArrowRight') {
        void nextTrack();
      } else if (e.key === 'ArrowLeft') {
        void previousTrack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isStageOpen, sheetTab, closeStage, nextTrack, previousTrack]);

  const handleToggleFavorite = async () => {
    if (!currentSong || favBusy) return;
    if (!user) {
      closeStage();
      router.push('/login');
      return;
    }
    const prev = isFavorite;
    setIsFavorite(!prev);
    setFavBusy(true);
    try {
      const res = await api.toggleFavorite(currentSong.id);
      setIsFavorite(res.isFavorite);
    } catch {
      setIsFavorite(prev);
    } finally {
      setFavBusy(false);
    }
  };

  const handleShare = async () => {
    if (!currentSong || typeof window === 'undefined') return;
    const shareUrl = `${window.location.origin}/songs?track=${encodeURIComponent(currentSong.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${currentSong.title} — ${currentSong.artist.name}`,
          text: `Listen to ${currentSong.title} on BloomRose`,
          url: shareUrl,
        });
        return;
      }
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore user-cancelled native share sheet
    }
  };

  const handleNavigate = (href: string) => {
    setSheetTab(null);
    closeStage();
    router.push(href);
  };

  const handlePan = (_event: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
    if (queue.length <= 1) return;
    const clamped = Math.max(-130, Math.min(130, info.offset.x * 0.65));
    setDragOffset(clamped);
  };

  const handlePanEnd = (_event: PointerEvent | MouseEvent | TouchEvent, info: PanInfo) => {
    setDragOffset(0);
    if (queue.length <= 1) return;
    if (info.offset.x < -55 || info.velocity.x < -280) {
      swipedRef.current = true;
      void nextTrack();
      setTimeout(() => {
        swipedRef.current = false;
      }, 240);
    } else if (info.offset.x > 55 || info.velocity.x > 280) {
      swipedRef.current = true;
      void previousTrack();
      setTimeout(() => {
        swipedRef.current = false;
      }, 240);
    }
  };

  const maxDuration = duration > 0 ? duration : currentSong?.durationSeconds || 1;
  const isExternalTrack =
    currentSong?.sourceType === 'YOUTUBE' || currentSong?.sourceType === 'TIKTOK' || Boolean(currentSong?.externalUrl);
  const progressPct = Math.min(100, Math.max(0, (currentTime / maxDuration) * 100));

  // Build deduplicated visible cards keyed by stable queue index + song id so Framer Motion glides smoothly!
  const offsets = [-2, -1, 0, 1, 2];
  const seenIdx = new Set<number>();
  const visibleCards =
    currentSong && queue.length > 0
      ? (offsets
          .map((offset) => {
            if (queue.length === 1 && offset !== 0) return null;
            if (queue.length < 3 && Math.abs(offset) > 1) return null;
            const idx = (currentIndex + offset + queue.length * 10) % queue.length;
            if (seenIdx.has(idx)) return null;
            seenIdx.add(idx);
            return { offset, idx, song: queue[idx] };
          })
          .filter(Boolean) as { offset: number; idx: number; song: NonNullable<typeof currentSong> }[])
      : [];

  return (
    <AnimatePresence>
      {isStageOpen && currentSong ? (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-label="Now Playing 3D Stage"
          initial={{ opacity: 0, y: 48, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 48, scale: 0.98 }}
          transition={{ type: 'spring', stiffness: 280, damping: 30 }}
          className="media-overlay-card fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#060509] px-4 py-5 text-white sm:px-8 sm:py-6"
        >
          {/* Crossfading dynamic blurred cover background */}
          <AnimatePresence mode="wait">
            {currentSong.coverUrl ? (
              <motion.div
                key={currentSong.coverUrl}
                initial={{ opacity: 0, scale: 1.15 }}
                animate={{ opacity: 0.34, scale: 1.24 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                className="pointer-events-none absolute inset-0 h-full w-full blur-[95px]"
              >
                <CoverMedia
                  src={currentSong.coverUrl}
                  mediaType={isVideoCover(currentSong.coverUrl, currentSong.coverMediaType) ? 'video' : 'image'}
                  alt=""
                  ariaHidden
                  className="h-full w-full object-cover"
                />
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Animated breathing rose/fuchsia stage spotlight aura */}
          <motion.div
            aria-hidden="true"
            animate={
              isPlaying
                ? {
                    scale: [1, 1.16, 1],
                    opacity: [0.22, 0.38, 0.22],
                  }
                : { scale: 1, opacity: 0.16 }
            }
            transition={{ duration: 4.4, repeat: Infinity, ease: 'easeInOut' }}
            className="pointer-events-none absolute left-1/2 top-[42%] h-[340px] w-[340px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-tr from-rose-500/45 via-pink-400/30 to-fuchsia-500/35 blur-[90px] sm:h-[460px] sm:w-[460px]"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0a070f]/82 via-[#09060c]/48 to-[#060508]/96" />

          {/* Top Bar: Minimize + Brand + Visible Menu Button */}
          <div className="relative z-20 mx-auto flex w-full max-w-5xl items-center justify-between">
            <motion.button
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={closeStage}
              aria-label="Close stage view"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.08] text-rose-100 ring-1 ring-white/15 backdrop-blur-md transition hover:bg-white/15"
            >
              <ChevronDown className="h-5 w-5" />
            </motion.button>

            <div className="flex items-center gap-2 text-rose-100/95">
              <BrandLogo className="h-6 w-6" />
              <span className="text-xs font-semibold tracking-[0.26em]">BLOOMROSE</span>
            </div>

            <motion.button
              whileHover={{ scale: 1.07 }}
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={() => setSheetTab((prev) => (prev === 'menu' ? null : 'menu'))}
              aria-label={t('menu')}
              className={cn(
                'flex h-10 w-10 items-center justify-center rounded-full ring-1 backdrop-blur-md transition',
                sheetTab === 'menu'
                  ? 'bg-rose-400/25 text-rose-200 ring-rose-300/45'
                  : 'bg-white/[0.08] text-rose-100 ring-white/15 hover:bg-white/15',
              )}
            >
              <Menu className="h-5 w-5" />
            </motion.button>
          </div>

          {/* Center: True 3D Perspective Spring Coverflow Carousel with Touch Swipe */}
          <motion.div
            onPan={handlePan}
            onPanEnd={handlePanEnd}
            className="relative z-10 mx-auto flex w-full max-w-5xl flex-1 touch-pan-y select-none items-center justify-center py-2 sm:py-4"
            style={{ perspective: '1250px' }}
          >
            <div
              className="relative flex h-[340px] w-full items-center justify-center sm:h-[420px]"
              style={{ transformStyle: 'preserve-3d' }}
            >
              {/* Soft reflective floor glow beneath the active 3D card */}
              <motion.div
                aria-hidden="true"
                animate={isPlaying ? { opacity: [0.35, 0.65, 0.35], scaleX: [0.95, 1.08, 0.95] } : { opacity: 0.25, scaleX: 0.92 }}
                transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                className="pointer-events-none absolute bottom-2 h-8 w-52 rounded-full bg-rose-400/35 blur-2xl sm:w-64"
              />

              <AnimatePresence initial={false}>
                {visibleCards.map(({ offset, idx, song }) => {
                  const isCenter = offset === 0;
                  const absOff = Math.abs(offset);
                  const baseX = offset === 0 ? 0 : Math.sign(offset) * (absOff === 1 ? 152 : 258);
                  const translateX = baseX + dragOffset * (isCenter ? 0.95 : 0.6);
                  const translateZ = isCenter ? 45 : absOff === 1 ? -115 : -230;
                  const rotateY =
                    (offset === 0 ? 0 : offset < 0 ? (absOff === 1 ? 34 : 46) : absOff === 1 ? -34 : -46) +
                    dragOffset * 0.1;
                  const scale = isCenter ? 1 : absOff === 1 ? 0.8 : 0.64;
                  const zIndex = 30 - absOff * 10;
                  const opacity = isCenter ? 1 : absOff === 1 ? 0.78 : 0.42;

                  return (
                    <motion.button
                      key={`${idx}-${song.id}`}
                      type="button"
                      initial={{
                        x: offset >= 0 ? 320 : -320,
                        z: -260,
                        rotateY: offset >= 0 ? -52 : 52,
                        scale: 0.56,
                        opacity: 0,
                      }}
                      animate={{
                        x: translateX,
                        y: isCenter && isPlaying ? [0, -5, 0] : 0,
                        z: translateZ,
                        scale,
                        rotateY,
                        opacity,
                        zIndex,
                      }}
                      exit={{
                        x: offset >= 0 ? 320 : -320,
                        z: -260,
                        rotateY: offset >= 0 ? -52 : 52,
                        scale: 0.56,
                        opacity: 0,
                      }}
                      whileHover={isCenter ? { scale: 1.025 } : { scale: scale * 1.05, opacity: 0.92 }}
                      whileTap={{ scale: scale * 0.97 }}
                      transition={{
                        x: { type: 'spring', stiffness: 220, damping: 26, mass: 0.88 },
                        z: { type: 'spring', stiffness: 220, damping: 26 },
                        rotateY: { type: 'spring', stiffness: 220, damping: 26 },
                        scale: { type: 'spring', stiffness: 240, damping: 24 },
                        opacity: { duration: 0.28 },
                        y:
                          isCenter && isPlaying
                            ? { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }
                            : { duration: 0.35 },
                      }}
                      onClick={() => {
                        if (swipedRef.current) return;
                        if (isCenter) {
                          void togglePlayPause();
                        } else {
                          void jumpToIndex(idx);
                        }
                      }}
                      style={{ transformStyle: 'preserve-3d' }}
                      className={cn(
                        'absolute flex w-[232px] flex-col overflow-hidden rounded-[28px] border bg-[#120d17]/95 p-3 text-left backdrop-blur-xl sm:w-[274px] sm:p-4 md:w-[300px]',
                        isCenter
                          ? 'border-rose-300/50 shadow-[0_32px_95px_-12px_rgba(244,114,182,0.44),0_0_0_1px_rgba(255,228,236,0.12)_inset]'
                          : absOff === 1
                            ? 'flex border-white/14 shadow-[0_24px_60px_rgba(0,0,0,0.65)]'
                            : 'hidden border-white/10 md:flex',
                      )}
                    >
                      {/* Glossy specular top highlight */}
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent via-rose-200/60 to-transparent"
                      />

                      <div className="relative aspect-square w-full overflow-hidden rounded-[20px] bg-[#1b1420] ring-1 ring-white/12">
                        {song.coverUrl ? (
                          <CoverMedia
                            src={song.coverUrl}
                            mediaType={song.coverMediaType}
                            alt={song.title}
                            className={cn(
                              'h-full w-full object-cover transition-transform duration-700',
                              isCenter && isPlaying && 'scale-[1.03]',
                            )}
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-500/35 to-pink-600/20">
                            <Music2 className="h-14 w-14 text-rose-300" />
                          </div>
                        )}

                        {/* Live playing pulse badge on center card */}
                        {isCenter && isPlaying ? (
                          <span className="absolute right-2.5 top-2.5 flex items-end gap-[2.5px] rounded-full bg-black/55 px-2.5 py-1.5 backdrop-blur-md ring-1 ring-rose-300/30">
                            <span className="eq-bar-active h-2.5 w-[2.5px] rounded-full bg-rose-300" />
                            <span
                              className="eq-bar-active h-3.5 w-[2.5px] rounded-full bg-pink-300"
                              style={{ animationDelay: '0.15s' }}
                            />
                            <span
                              className="eq-bar-active h-2 w-[2.5px] rounded-full bg-rose-200"
                              style={{ animationDelay: '0.3s' }}
                            />
                          </span>
                        ) : null}

                        {/* Depth dimming scrim on side cards for dramatic 3D contrast */}
                        {!isCenter ? (
                          <div className="pointer-events-none absolute inset-0 bg-black/28" />
                        ) : null}
                      </div>

                      <div className="mt-3.5 px-1">
                        <p className="font-editorial truncate text-lg font-semibold text-white sm:text-xl">
                          <AutoText text={song.title} />
                        </p>
                        <p className="mt-0.5 truncate text-xs text-rose-200/75">{song.artist.name}</p>
                        <div className="mt-2.5 flex items-center justify-between text-[10px] text-rose-200/55">
                          <span className="flex items-center gap-1.5">
                            <BrandLogo className="h-4 w-4" />
                            <span>BloomRose</span>
                          </span>
                          {isCenter ? (
                            <span className="tabular-nums text-rose-200/50">
                              {currentIndex + 1} / {queue.length}
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </motion.button>
                  );
                })}
              </AnimatePresence>
            </div>
          </motion.div>

          {/* Bottom: Floating Glass Track Pill + Live Waveform + Tactile Controls + Action Bar */}
          <div className="relative z-20 mx-auto w-full max-w-xl space-y-4 pb-1">
            {isExternalTrack ? (
              <div className="glass-pill rounded-3xl px-5 py-6 text-center shadow-2xl">
                <p className="text-sm font-semibold text-white">
                  Use the official {currentSong.sourceType === 'YOUTUBE' ? 'YouTube' : 'TikTok'} player to listen.
                </p>
                <p className="mt-2 text-xs leading-relaxed text-rose-100/55">
                  Lock-screen playback needs a licensed audio upload in Admin.
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  {activeExternalEmbed ? (
                    <button
                      type="button"
                      onClick={() => {
                        closeStage();
                        openEmbedDock();
                      }}
                      className="rounded-full bg-gradient-to-r from-[#f49cb3] to-[#fbd0dc] px-4 py-2 text-xs font-semibold text-[#170c14]"
                    >
                      Show official player
                    </button>
                  ) : null}
                  {currentSong.externalUrl ? (
                    <a
                      href={currentSong.externalUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-white/12 px-4 py-2 text-xs font-medium text-rose-100/75 hover:bg-white/[0.06]"
                    >
                      Open original source
                    </a>
                  ) : null}
                </div>
              </div>
            ) : (
              <>
            <div className="glass-pill rounded-3xl px-4 py-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between gap-2.5">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-[#1c1522] ring-1 ring-white/12">
                    {currentSong.coverUrl ? (
                      <CoverMedia
                        src={currentSong.coverUrl}
                        mediaType={currentSong.coverMediaType}
                        alt={currentSong.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-rose-300">
                        <Music2 className="h-4 w-4" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-white">
                      <AutoText text={currentSong.title} />
                    </p>
                    <p className="truncate text-[11px] text-rose-100/60">{currentSong.artist.name}</p>
                  </div>
                </div>

                {/* Live animated equalizer waveform (visible on BOTH Phone and Desktop!) */}
                <div className="flex items-end gap-[2.5px] sm:gap-[3px]" aria-hidden="true">
                  {EQ_HEIGHTS.map((h, i) => (
                    <span
                      key={i}
                      style={{
                        height: `${Math.round((h / 100) * 18)}px`,
                        animationDelay: `${i * 0.08}s`,
                      }}
                      className={cn(
                        'w-[2px] rounded-full bg-gradient-to-t from-rose-400 to-pink-200',
                        i >= 7 && 'hidden sm:inline-block',
                        isPlaying ? 'eq-bar-active' : 'opacity-35',
                      )}
                    />
                  ))}
                </div>

                <span className="shrink-0 text-[11px] tabular-nums text-rose-100/70">
                  {formatDuration(currentTime)} / {formatDuration(maxDuration)}
                </span>
              </div>

              <div className="relative flex items-center">
                <div className="pointer-events-none absolute left-0 right-0 h-1 overflow-hidden rounded-full bg-white/[0.15]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-400 via-pink-300 to-rose-200 transition-[width] duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  aria-label="Stage seek slider"
                  min={0}
                  max={maxDuration}
                  step={0.5}
                  value={Math.min(currentTime, maxDuration)}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  className="rose-slider relative z-10 w-full"
                />
              </div>
            </div>

            {/* Primary Playback Controls */}
            <div className="flex items-center justify-center gap-4 sm:gap-7">
              <motion.button
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={() => void previousTrack()}
                aria-label="Previous"
                className="rounded-full p-2.5 text-rose-100/85 transition hover:bg-white/10 hover:text-white"
              >
                <SkipBack className="h-6 w-6 fill-current" />
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={() => seekTo(Math.max(0, currentTime - 10))}
                aria-label="Rewind 10 seconds"
                className="rounded-full p-2 text-rose-100/75 transition hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-5 w-5" />
              </motion.button>

              <div className="relative flex items-center justify-center">
                {isPlaying ? (
                  <motion.span
                    aria-hidden="true"
                    animate={{ scale: [1, 1.38], opacity: [0.45, 0] }}
                    transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }}
                    className="pointer-events-none absolute inset-0 rounded-full border border-rose-300/60"
                  />
                ) : null}
                <motion.button
                  whileHover={{ scale: 1.07 }}
                  whileTap={{ scale: 0.9 }}
                  type="button"
                  onClick={() => void togglePlayPause()}
                  aria-label={isPlaying ? 'Pause' : 'Play'}
                  className="relative z-10 flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-tr from-[#f43f5e] via-[#fb7185] to-[#fbcfe8] text-white shadow-[0_0_42px_rgba(244,63,94,0.52)] transition"
                >
                  {isLoadingAudio ? (
                    <Loader2 className="h-6 w-6 animate-spin" />
                  ) : isPlaying ? (
                    <Pause className="h-6 w-6 fill-current" />
                  ) : (
                    <Play className="ml-0.5 h-6 w-6 fill-current" />
                  )}
                </motion.button>
              </div>

              <motion.button
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={() => seekTo(Math.min(maxDuration, currentTime + 10))}
                aria-label="Forward 10 seconds"
                className="rounded-full p-2 text-rose-100/75 transition hover:bg-white/10 hover:text-white"
              >
                <RotateCw className="h-5 w-5" />
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={() => void nextTrack()}
                aria-label="Next"
                className="rounded-full p-2.5 text-rose-100/85 transition hover:bg-white/10 hover:text-white"
              >
                <SkipForward className="h-6 w-6 fill-current" />
              </motion.button>
            </div>
              </>
            )}

            {/* Bottom Utility Dock: Shuffle • Favorite • Queue • Menu • Repeat */}
            <div className="flex items-center justify-around rounded-2xl border border-white/[0.08] bg-white/[0.04] px-2 py-2 backdrop-blur-xl">
              <motion.button
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={toggleShuffle}
                aria-label="Shuffle"
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-full transition',
                  shuffle ? 'bg-rose-400/20 text-rose-300' : 'text-rose-100/55 hover:text-white',
                )}
              >
                <Shuffle className="h-4.5 w-4.5" />
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.82 }}
                type="button"
                onClick={() => void handleToggleFavorite()}
                aria-label="Favorite song"
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-full transition',
                  isFavorite ? 'bg-rose-500/20 text-rose-400' : 'text-rose-100/60 hover:text-white',
                )}
              >
                <Heart className={cn('h-4.5 w-4.5', isFavorite && 'fill-current')} />
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                onClick={() => setSheetTab((prev) => (prev === 'queue' ? null : 'queue'))}
                aria-label={t('upNext')}
                className={cn(
                  'flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition',
                  sheetTab === 'queue'
                    ? 'bg-rose-400/25 text-rose-200 ring-1 ring-rose-300/35'
                    : 'text-rose-100/70 hover:bg-white/10 hover:text-white',
                )}
              >
                <ListMusic className="h-4 w-4" />
                <span>{t('upNext')}</span>
                <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] tabular-nums">
                  {queue.length}
                </span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                onClick={() => setSheetTab((prev) => (prev === 'menu' ? null : 'menu'))}
                aria-label={t('menu')}
                className={cn(
                  'flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-medium transition',
                  sheetTab === 'menu'
                    ? 'bg-rose-400/25 text-rose-200 ring-1 ring-rose-300/35'
                    : 'text-rose-100/70 hover:bg-white/10 hover:text-white',
                )}
              >
                <Menu className="h-4 w-4" />
                <span>{t('menu')}</span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={cycleRepeatMode}
                aria-label="Repeat"
                className={cn(
                  'flex h-10 w-10 items-center justify-center rounded-full transition',
                  repeatMode !== 'off' ? 'bg-rose-400/20 text-rose-300' : 'text-rose-100/55 hover:text-white',
                )}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="h-4.5 w-4.5" />
                ) : (
                  <Repeat className="h-4.5 w-4.5" />
                )}
              </motion.button>
            </div>
          </div>

          {/* Slide-Up Frosted Glass Menu & Up Next Sheet */}
          <AnimatePresence>
            {sheetTab ? (
              <div className="fixed inset-0 z-40 flex items-end justify-center">
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  onClick={() => setSheetTab(null)}
                  className="absolute inset-0 bg-black/65 backdrop-blur-sm"
                />

                <motion.div
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ type: 'spring', stiffness: 320, damping: 32 }}
                  className="relative z-10 flex max-h-[76vh] w-full max-w-xl flex-col overflow-hidden rounded-t-[32px] border-t border-white/15 bg-[#120d17]/96 px-5 pb-7 pt-3 shadow-2xl backdrop-blur-2xl"
                >
                  <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />

                  <div className="mb-4 flex items-center justify-between gap-3">
                    <div className="inline-flex rounded-full border border-white/10 bg-white/[0.05] p-1">
                      <button
                        type="button"
                        onClick={() => setSheetTab('menu')}
                        className={cn(
                          'relative rounded-full px-4 py-1.5 text-xs font-semibold transition',
                          sheetTab === 'menu' ? 'bg-rose-500 text-white' : 'text-rose-100/65 hover:text-white',
                        )}
                      >
                        {t('menu')}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSheetTab('queue')}
                        className={cn(
                          'relative rounded-full px-4 py-1.5 text-xs font-semibold transition',
                          sheetTab === 'queue' ? 'bg-rose-500 text-white' : 'text-rose-100/65 hover:text-white',
                        )}
                      >
                        {t('upNext')} ({queue.length})
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setSheetTab(null)}
                      aria-label="Close sheet"
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-white/[0.08] text-rose-100 hover:bg-white/15"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {sheetTab === 'menu' ? (
                    <div className="space-y-4 overflow-y-auto pr-1">
                      {/* Quick Track Actions */}
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                        <button
                          type="button"
                          onClick={() => handleNavigate(`/artists/${currentSong.artist.slug}`)}
                          className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.05] px-3.5 py-3 text-left text-xs font-medium text-rose-50 transition hover:bg-white/10"
                        >
                          <Mic2 className="h-4 w-4 shrink-0 text-rose-300" />
                          <span className="truncate">{t('goToArtist')}</span>
                        </button>

                        {currentSong.album ? (
                          <button
                            type="button"
                            onClick={() => handleNavigate(`/albums/${currentSong.album!.slug}`)}
                            className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.05] px-3.5 py-3 text-left text-xs font-medium text-rose-50 transition hover:bg-white/10"
                          >
                            <Disc3 className="h-4 w-4 shrink-0 text-rose-300" />
                            <span className="truncate">{t('goToAlbum')}</span>
                          </button>
                        ) : null}

                        <button
                          type="button"
                          onClick={() => void handleShare()}
                          className="flex items-center gap-2.5 rounded-2xl border border-white/10 bg-white/[0.05] px-3.5 py-3 text-left text-xs font-medium text-rose-50 transition hover:bg-white/10"
                        >
                          {copied ? (
                            <Check className="h-4 w-4 shrink-0 text-emerald-300" />
                          ) : (
                            <Share2 className="h-4 w-4 shrink-0 text-rose-300" />
                          )}
                          <span className="truncate">{copied ? t('linkCopied') : t('shareSong')}</span>
                        </button>
                      </div>

                      {/* App Navigation Grid */}
                      <div className="border-t border-white/10 pt-3">
                        <div className="grid grid-cols-3 gap-2">
                          {STAGE_NAV.map((item) => {
                            const Icon = item.icon;
                            return (
                              <button
                                key={item.href}
                                type="button"
                                onClick={() => handleNavigate(item.href)}
                                className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/[0.07] bg-white/[0.04] px-2 py-3 text-[11px] font-medium text-rose-100/85 transition hover:border-rose-300/35 hover:bg-rose-400/15 hover:text-white"
                              >
                                <Icon className="h-4.5 w-4.5 text-rose-300" />
                                <span className="truncate">{t(item.labelKey)}</span>
                              </button>
                            );
                          })}

                          {user ? (
                            <button
                              type="button"
                              onClick={() => handleNavigate('/profile')}
                              className="flex flex-col items-center gap-1.5 rounded-2xl border border-white/[0.07] bg-white/[0.04] px-2 py-3 text-[11px] font-medium text-rose-100/85 transition hover:border-rose-300/35 hover:bg-rose-400/15 hover:text-white"
                            >
                              <UserIcon className="h-4.5 w-4.5 text-rose-300" />
                              <span className="truncate">{t('navProfile')}</span>
                            </button>
                          ) : null}

                          {user?.role === 'ADMIN' ? (
                            <button
                              type="button"
                              onClick={() => handleNavigate('/admin')}
                              className="flex flex-col items-center gap-1.5 rounded-2xl border border-rose-400/30 bg-rose-500/15 px-2 py-3 text-[11px] font-medium text-rose-100 transition hover:bg-rose-500/25"
                            >
                              <ShieldCheck className="h-4.5 w-4.5 text-rose-300" />
                              <span className="truncate">{t('navAdmin')}</span>
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5 overflow-y-auto pr-1">
                      {queue.map((song, idx) => {
                        const active = idx === currentIndex;
                        return (
                          <button
                            key={`${idx}-${song.id}`}
                            type="button"
                            onClick={() => {
                              void jumpToIndex(idx);
                              setSheetTab(null);
                            }}
                            className={cn(
                              'flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition',
                              active
                                ? 'bg-rose-500/20 ring-1 ring-rose-300/35'
                                : 'hover:bg-white/[0.06]',
                            )}
                          >
                            <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl bg-[#1c1522] ring-1 ring-white/10">
                              {song.coverUrl ? (
                                <CoverMedia
                                  src={song.coverUrl}
                                  mediaType={song.coverMediaType}
                                  alt={song.title}
                                  className="h-full w-full object-cover"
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
                                  'truncate text-sm font-medium',
                                  active ? 'text-rose-200' : 'text-white',
                                )}
                              >
                                <AutoText text={song.title} />
                              </p>
                              <p className="truncate text-xs text-rose-100/55">{song.artist.name}</p>
                            </div>
                            <span className="text-xs tabular-nums text-rose-100/45">
                              {formatDuration(song.durationSeconds)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              </div>
            ) : null}
          </AnimatePresence>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
