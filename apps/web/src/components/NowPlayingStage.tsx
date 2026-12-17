'use client';

import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ChevronDown,
  Flower2,
  Loader2,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  RotateCw,
  Shuffle,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { CoverMedia, isVideoCover } from '@/components/CoverMedia';
import { cn, formatDuration } from '@/lib/utils';

const EQ_HEIGHTS = [35, 70, 50, 95, 60, 85, 40, 75, 55, 90, 45, 65];

export function NowPlayingStage() {
  const {
    currentSong,
    queue,
    currentIndex,
    isPlaying,
    isLoadingAudio,
    currentTime,
    duration,
    shuffle,
    repeatMode,
    isStageOpen,
    closeStage,
    jumpToIndex,
    togglePlayPause,
    seekTo,
    toggleShuffle,
    cycleRepeatMode,
    nextTrack,
    previousTrack,
  } = usePlayer();

  const maxDuration = duration > 0 ? duration : currentSong?.durationSeconds || 1;
  const progressPct = Math.min(100, Math.max(0, (currentTime / maxDuration) * 100));

  const offsets = [-2, -1, 0, 1, 2];
  const visibleCards =
    currentSong && queue.length > 0
      ? (offsets
          .map((offset) => {
            if (queue.length === 1 && offset !== 0) return null;
            if (queue.length < 3 && Math.abs(offset) > 1) return null;
            const idx = (currentIndex + offset + queue.length * 10) % queue.length;
            if (offset !== 0 && idx === currentIndex) return null;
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
          initial={{ opacity: 0, y: 36 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 36 }}
          transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
          className="media-overlay-card fixed inset-0 z-50 flex flex-col justify-between overflow-hidden bg-[#060509] px-4 py-6 text-white sm:px-8"
        >
          {/* Crossfading dynamic blurred cover background */}
          <AnimatePresence mode="wait">
            {currentSong.coverUrl ? (
              <motion.div
                key={currentSong.coverUrl}
                initial={{ opacity: 0, scale: 1.18 }}
                animate={{ opacity: 0.28, scale: 1.25 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.8 }}
                className="pointer-events-none absolute inset-0 h-full w-full blur-[95px]"
              >
                {isVideoCover(currentSong.coverUrl, currentSong.coverMediaType) ? (
                  <CoverMedia
                    src={currentSong.coverUrl}
                    mediaType="video"
                    alt=""
                    ariaHidden
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <CoverMedia
                    src={currentSong.coverUrl}
                    mediaType="image"
                    alt=""
                    ariaHidden
                    className="h-full w-full object-cover"
                  />
                )}
              </motion.div>
            ) : null}
          </AnimatePresence>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0a070f]/80 via-[#09060c]/55 to-[#060508]/95" />

          {/* Top Bar */}
          <div className="relative z-10 mx-auto flex w-full max-w-5xl items-center justify-between">
            <motion.button
              whileHover={{ scale: 1.06 }}
              whileTap={{ scale: 0.92 }}
              type="button"
              onClick={closeStage}
              aria-label="Close stage view"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/[0.07] text-rose-100 ring-1 ring-white/12 transition hover:bg-white/14"
            >
              <ChevronDown className="h-5 w-5" />
            </motion.button>

            <div className="flex items-center gap-2 text-rose-100/90">
              <Flower2 className="h-4.5 w-4.5 text-rose-400" />
              <span className="text-xs font-semibold tracking-[0.28em]">TUNEBLOOMROSE</span>
            </div>

            <div className="w-10" />
          </div>

          {/* Mobile Mume-style Full-Screen Player (<768px) */}
          <div className="relative z-10 mx-auto flex w-full max-w-sm flex-1 flex-col items-center justify-center gap-6 md:hidden">
            <div className="relative w-[78vw] max-w-[320px]">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -inset-4 rounded-[36px] bg-gradient-to-tr from-rose-500/35 via-pink-400/20 to-transparent blur-2xl"
              />
              <div className="relative aspect-square w-full overflow-hidden rounded-[28px] bg-[#1a1320] shadow-[0_24px_70px_rgba(0,0,0,0.75)] ring-1 ring-white/15">
                {currentSong.coverUrl ? (
                  <CoverMedia
                    src={currentSong.coverUrl}
                    mediaType={currentSong.coverMediaType}
                    alt={currentSong.title}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-500/35 to-pink-600/20">
                    <Music2 className="h-16 w-16 text-rose-300" />
                  </div>
                )}
              </div>
            </div>

            <div className="w-full text-center">
              <h2 className="font-editorial truncate text-2xl font-medium text-white">
                {currentSong.title}
              </h2>
              <p className="mt-1 truncate text-sm text-rose-200/75">{currentSong.artist.name}</p>
            </div>
          </div>

          {/* Center: Spring-Physics 3D Perspective Coverflow Carousel (iPad & Desktop md+) */}
          <div
            className="relative z-10 mx-auto hidden w-full max-w-5xl flex-1 items-center justify-center py-6 md:flex"
            style={{ perspective: '1300px' }}
          >
            <div className="relative flex h-[320px] w-full items-center justify-center sm:h-[420px]">
              {visibleCards.map(({ offset, idx, song }) => {
                const isCenter = offset === 0;
                const translateX = offset * 170;
                const scale = isCenter ? 1 : Math.abs(offset) === 1 ? 0.8 : 0.64;
                const rotateY = offset === 0 ? 0 : offset < 0 ? 24 : -24;
                const zIndex = 30 - Math.abs(offset) * 10;
                const opacity = isCenter ? 1 : Math.abs(offset) === 1 ? 0.72 : 0.4;

                return (
                  <motion.button
                    key={song.id}
                    type="button"
                    animate={{
                      x: translateX,
                      scale,
                      rotateY,
                      opacity,
                      zIndex,
                    }}
                    whileHover={isCenter ? { scale: 1.02 } : { scale: scale * 1.05, opacity: 0.92 }}
                    transition={{ type: 'spring', stiffness: 260, damping: 28, mass: 0.9 }}
                    onClick={() => {
                      if (isCenter) {
                        void togglePlayPause();
                      } else {
                        void jumpToIndex(idx);
                      }
                    }}
                    className={cn(
                      'absolute flex w-[268px] flex-col overflow-hidden rounded-[28px] border bg-[#110d15]/95 p-3.5 text-left sm:w-[298px] sm:p-4',
                      isCenter
                        ? 'border-rose-300/40 shadow-[0_30px_100px_rgba(244,114,182,0.34)]'
                        : 'hidden border-white/10 md:flex',
                    )}
                  >
                    <div className="relative aspect-square w-full overflow-hidden rounded-2xl bg-[#1b1420] ring-1 ring-white/10">
                      {song.coverUrl ? (
                        <CoverMedia
                          src={song.coverUrl}
                          mediaType={song.coverMediaType}
                          alt={song.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-500/35 to-pink-600/20">
                          <Music2 className="h-14 w-14 text-rose-300" />
                        </div>
                      )}
                    </div>

                    <div className="mt-4 px-1">
                      <p className="font-editorial truncate text-xl font-semibold text-white">
                        {song.title}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-rose-200/75">{song.artist.name}</p>
                      <div className="mt-3 flex items-center gap-1.5 text-[10px] text-rose-200/50">
                        <Flower2 className="h-3 w-3 text-rose-400" />
                        <span>TuneBloomRose</span>
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>
          </div>

          {/* Bottom: Floating Glass Track Pill + Waveform + Controls */}
          <div className="relative z-10 mx-auto w-full max-w-xl space-y-5 pb-2">
            <div className="glass-pill rounded-3xl px-4 py-3 shadow-2xl">
              <div className="mb-2 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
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
                    <p className="truncate text-xs font-semibold text-white">{currentSong.title}</p>
                    <p className="truncate text-[11px] text-rose-100/55">{currentSong.artist.name}</p>
                  </div>
                </div>

                {/* Animated waveform indicator */}
                <div className="hidden items-end gap-[3px] sm:flex" aria-hidden="true">
                  {EQ_HEIGHTS.map((h, i) => (
                    <span
                      key={i}
                      style={{
                        height: `${Math.round((h / 100) * 18)}px`,
                        animationDelay: `${i * 0.08}s`,
                      }}
                      className={cn(
                        'w-[2px] rounded-full bg-rose-300/85',
                        isPlaying ? 'eq-bar-active' : 'opacity-35',
                      )}
                    />
                  ))}
                </div>

                <span className="shrink-0 text-[11px] tabular-nums text-rose-100/65">
                  {formatDuration(currentTime)} / {formatDuration(maxDuration)}
                </span>
              </div>

              <div className="relative flex items-center">
                <div className="pointer-events-none absolute left-0 right-0 h-1 overflow-hidden rounded-full bg-white/[0.14]">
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

            {/* Tactile Circular Controls (+10s / -10s on Phone like Mume!) */}
            <div className="flex items-center justify-center gap-4 sm:gap-7">
              <motion.button
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={toggleShuffle}
                aria-label="Shuffle"
                className={cn(
                  'hidden rounded-full p-2 transition md:inline-flex',
                  shuffle ? 'text-rose-300' : 'text-rose-100/50 hover:text-white',
                )}
              >
                <Shuffle className="h-5 w-5" />
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={() => void previousTrack()}
                aria-label="Previous"
                className="rounded-full p-2 text-rose-100/85 transition hover:bg-white/10 hover:text-white"
              >
                <SkipBack className="h-6 w-6 fill-current" />
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={() => seekTo(Math.max(0, currentTime - 10))}
                aria-label="Rewind 10 seconds"
                className="rounded-full p-2 text-rose-100/80 transition hover:bg-white/10 hover:text-white md:hidden"
              >
                <RotateCcw className="h-5 w-5" />
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.07 }}
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={() => void togglePlayPause()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-tr from-[#f48ca8] to-[#fbd0dc] text-[#170c14] shadow-[0_0_48px_rgba(244,114,182,0.45)] transition md:border md:border-rose-300/45 md:bg-white/[0.09] md:bg-none md:text-white md:backdrop-blur-xl md:hover:bg-rose-400/20"
              >
                {isLoadingAudio ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="h-6 w-6 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-6 w-6 fill-current" />
                )}
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={() => seekTo(Math.min(maxDuration, currentTime + 10))}
                aria-label="Forward 10 seconds"
                className="rounded-full p-2 text-rose-100/80 transition hover:bg-white/10 hover:text-white md:hidden"
              >
                <RotateCw className="h-5 w-5" />
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={() => void nextTrack()}
                aria-label="Next"
                className="rounded-full p-2 text-rose-100/85 transition hover:bg-white/10 hover:text-white"
              >
                <SkipForward className="h-6 w-6 fill-current" />
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.85 }}
                type="button"
                onClick={cycleRepeatMode}
                aria-label="Repeat"
                className={cn(
                  'hidden rounded-full p-2 transition md:inline-flex',
                  repeatMode !== 'off' ? 'text-rose-300' : 'text-rose-100/50 hover:text-white',
                )}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="h-5 w-5" />
                ) : (
                  <Repeat className="h-5 w-5" />
                )}
              </motion.button>
            </div>

            {/* Secondary Mobile Row: Shuffle & Repeat */}
            <div className="flex items-center justify-center gap-10 md:hidden">
              <button
                type="button"
                onClick={toggleShuffle}
                aria-label="Shuffle mobile"
                className={cn(
                  'rounded-full p-2 transition',
                  shuffle ? 'text-[#f6a6bc]' : 'text-rose-100/50',
                )}
              >
                <Shuffle className="h-4.5 w-4.5" />
              </button>
              <button
                type="button"
                onClick={cycleRepeatMode}
                aria-label="Repeat mobile"
                className={cn(
                  'rounded-full p-2 transition',
                  repeatMode !== 'off' ? 'text-[#f6a6bc]' : 'text-rose-100/50',
                )}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="h-4.5 w-4.5" />
                ) : (
                  <Repeat className="h-4.5 w-4.5" />
                )}
              </button>
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
