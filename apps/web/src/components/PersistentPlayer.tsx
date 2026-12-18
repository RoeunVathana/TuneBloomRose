'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { AutoText } from '@/components/AutoText';
import { CoverMedia } from '@/components/CoverMedia';
import { usePlayer, usePlayerTime } from '@/context/PlayerContext';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import { cn, formatDuration } from '@/lib/utils';

const popoverSpring = {
  type: 'spring' as const,
  stiffness: 380,
  damping: 30,
};

export function PersistentPlayer() {
  const { user } = useAuth();
  const { t } = usePreferences();
  const timeState = usePlayerTime();
  const {
    currentSong,
    activeVideoStream,
    activeExternalEmbed,
    isEmbedDockOpen,
    queue,
    isPlaying,
    isLoadingAudio,
    currentTime: fallbackTime,
    duration: fallbackDuration,
    volume,
    isMuted,
    shuffle,
    repeatMode,
    error,
    togglePlayPause,
    seekTo,
    setVolume,
    toggleMute,
    toggleShuffle,
    cycleRepeatMode,
    nextTrack,
    previousTrack,
    openStage,
    toggleQueue,
    toggleEmbedDock,
    openEmbedDock,
    isQueueOpen,
    jumpToIndex,
    currentIndex,
    clearError,
  } = usePlayer();

  const currentTime = timeState?.currentTime ?? fallbackTime;
  const duration = timeState?.duration ?? fallbackDuration;

  const [favOverride, setFavOverride] = useState<Record<string, boolean>>({});
  const previewVideoRef = useRef<HTMLVideoElement | null>(null);

  // Keep muted visual MP4 video dock synced with the master audio playback & seek position
  useEffect(() => {
    const vid = previewVideoRef.current;
    if (!vid || !activeVideoStream) return;
    if (Math.abs(vid.currentTime - currentTime) > 0.6) {
      vid.currentTime = currentTime;
    }
    if (isPlaying && vid.paused) {
      void vid.play().catch(() => undefined);
    } else if (!isPlaying && !vid.paused) {
      vid.pause();
    }
  }, [activeVideoStream, currentTime, isPlaying, isEmbedDockOpen]);

  if (!currentSong) {
    return (
      <footer className="tbr-player fixed bottom-3 left-[102px] right-4 z-30 hidden rounded-3xl border border-white/[0.08] bg-[#120d16]/88 px-6 py-3 shadow-xl backdrop-blur-2xl md:block xl:bottom-0 xl:left-64 xl:right-0 xl:rounded-none xl:border-x-0 xl:border-b-0 xl:px-8">
        <div className="flex w-full items-center justify-between text-xs text-rose-100/55">
          <div className="flex items-center gap-2.5">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-rose-400 shadow-[0_0_10px_#fb7185]" />
            <span className="tracking-wide">BloomRose — {t('tagline')}</span>
          </div>
          <span>{t('selectSongPrompt')}</span>
        </div>
      </footer>
    );
  }

  const maxDuration = duration > 0 ? duration : currentSong.durationSeconds || 1;
  const isExternalTrack =
    currentSong.sourceType === 'YOUTUBE' || currentSong.sourceType === 'TIKTOK' || Boolean(currentSong.externalUrl);
  const progressPct = Math.min(100, Math.max(0, (currentTime / maxDuration) * 100));
  const volumePct = isMuted ? 0 : Math.min(100, Math.max(0, volume * 100));
  const isFav =
    favOverride[currentSong.id] !== undefined
      ? favOverride[currentSong.id]
      : Boolean(currentSong.isFavorite);

  const handleToggleFav = async () => {
    if (!user) return;
    try {
      const res = await api.toggleFavorite(currentSong.id);
      setFavOverride((prev) => ({ ...prev, [currentSong.id]: res.isFavorite }));
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* Uploaded video preview dock */}
      <AnimatePresence>
        {activeVideoStream && isEmbedDockOpen ? (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.95 }}
            transition={popoverSpring}
            className="fixed bottom-32 left-4 z-40 w-[340px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-rose-300/25 bg-[#120d16]/95 shadow-[0_24px_70px_rgba(0,0,0,0.75)] backdrop-blur-2xl md:bottom-24"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-3.5 py-2">
              <div className="flex items-center gap-2 text-xs font-medium text-rose-100">
                <Video className="h-3.5 w-3.5 text-rose-400" />
                <span>Uploaded video</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={toggleEmbedDock}
                  aria-label="Hide media dock"
                  className="rounded-lg p-1 text-rose-100/50 hover:bg-white/5 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            <div className="aspect-video w-full bg-black">
              <video
                ref={previewVideoRef}
                src={activeVideoStream}
                muted
                playsInline
                className="h-full w-full object-contain"
              />
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Official YouTube/TikTok player for link-only tracks */}
      <AnimatePresence>
        {activeExternalEmbed && isEmbedDockOpen ? (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.95 }}
            transition={popoverSpring}
            className="fixed bottom-32 left-4 z-40 w-[360px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl border border-rose-300/25 bg-[#120d16]/95 shadow-[0_24px_70px_rgba(0,0,0,0.75)] backdrop-blur-2xl md:bottom-24"
          >
            <div className="flex items-center justify-between border-b border-white/[0.08] px-3.5 py-2">
              <span className="text-xs font-medium text-rose-100">
                Official {currentSong.sourceType === 'YOUTUBE' ? 'YouTube' : 'TikTok'} player
              </span>
              <div className="flex items-center gap-2">
                {currentSong.externalUrl ? (
                  <a
                    href={currentSong.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[11px] text-rose-200/70 underline-offset-2 hover:text-rose-100 hover:underline"
                  >
                    Open source
                  </a>
                ) : null}
                <button
                  type="button"
                  onClick={toggleEmbedDock}
                  aria-label="Hide external player"
                  className="rounded-lg p-1 text-rose-100/50 hover:bg-white/5 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
            <div className="aspect-video min-h-[200px] w-full bg-black">
              <iframe
                key={activeExternalEmbed}
                src={activeExternalEmbed}
                title={`${currentSong.sourceType === 'YOUTUBE' ? 'YouTube' : 'TikTok'} player for ${currentSong.title}`}
                allow="autoplay; encrypted-media; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                className="h-full w-full border-0"
              />
            </div>
            <p className="px-3.5 py-2 text-[11px] leading-relaxed text-rose-100/55">
              Use the video’s controls to play. Upload licensed audio in Admin for lock-screen playback.
            </p>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Up Next Queue Popover */}
      <AnimatePresence>
        {isQueueOpen ? (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 14, scale: 0.96 }}
            transition={popoverSpring}
            className="fixed bottom-32 right-4 z-40 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-white/12 bg-[#140f17]/95 p-4 shadow-[0_24px_70px_rgba(0,0,0,0.8)] backdrop-blur-2xl md:bottom-24"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-rose-200/70">
                Playing Queue ({queue.length})
              </h3>
              <button
                type="button"
                onClick={toggleQueue}
                aria-label="Close queue"
                className="rounded-lg p-1 text-rose-100/50 hover:bg-white/5 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="max-h-64 space-y-1.5 overflow-y-auto pr-1">
              {queue.map((song, idx) => {
                const active = idx === currentIndex;
                return (
                  <button
                    key={`${song.id}-${idx}`}
                    type="button"
                    onClick={() => void jumpToIndex(idx)}
                    className={cn(
                      'flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left transition',
                      active
                        ? 'bg-rose-400/18 ring-1 ring-rose-300/30'
                        : 'hover:bg-white/[0.05]',
                    )}
                  >
                    <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-[#1f1723]">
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
                      <p className={cn('truncate text-xs font-medium', active ? 'text-rose-200' : 'text-white')}>
                        <AutoText text={song.title} />
                      </p>
                      <p className="truncate text-[11px] text-rose-100/50">{song.artist.name}</p>
                    </div>
                    <span className="text-[10px] tabular-nums text-rose-100/45">
                      {formatDuration(song.durationSeconds)}
                    </span>
                  </button>
                );
              })}
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Persistent Glass Player Bar: Floating Capsule on Phone & iPad, Flush Main-Column Bar on Desktop */}
      <motion.footer
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        aria-label="Music player"
        className="tbr-player glass-panel fixed bottom-[62px] left-2.5 right-2.5 z-30 overflow-hidden rounded-2xl px-3.5 py-2 shadow-[0_14px_40px_rgba(0,0,0,0.8)] md:bottom-3 md:left-[102px] md:right-4 md:rounded-3xl md:px-6 md:py-3 xl:bottom-0 xl:left-64 xl:right-0 xl:rounded-none xl:border-x-0 xl:border-b-0 xl:px-8 xl:py-3"
      >
        {/* Glowing rose progress hairline along the bottom edge on phone */}
        <div className={cn('absolute bottom-0 left-3 right-3 h-[2.5px] overflow-hidden rounded-full bg-white/[0.06] md:hidden', isExternalTrack && 'hidden')}>
          <div
            className="h-full rounded-full bg-gradient-to-r from-rose-400 via-pink-300 to-rose-200 transition-[width] duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {error ? (
          <div className="mb-2 flex w-full items-center justify-between rounded-xl bg-rose-950/75 px-3 py-1.5 text-xs text-rose-200">
            <span>{error}</span>
            <button type="button" onClick={clearError} aria-label="Dismiss player error">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        <div className="flex w-full items-center justify-between gap-3 sm:gap-6">
          {/* Left: Track artwork + info + favorite */}
          <div className="flex min-w-0 flex-1 items-center gap-3 md:w-[28%] md:flex-none">
            <motion.button
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.95 }}
              type="button"
              onClick={openStage}
              aria-label="Open full-screen player stage"
              className="group relative h-11 w-11 shrink-0 overflow-hidden rounded-xl bg-[#1c1520] shadow-md ring-1 ring-white/12 sm:h-12 sm:w-12"
            >
              {currentSong.coverUrl ? (
                <CoverMedia
                  src={currentSong.coverUrl}
                  mediaType={currentSong.coverMediaType}
                  alt={currentSong.title}
                  className="h-full w-full object-cover transition duration-500 group-hover:scale-110"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-500/30 to-pink-600/20">
                  <Music2 className="h-5 w-5 text-rose-300" />
                </div>
              )}
              <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition group-hover:opacity-100">
                <Maximize2 className="h-3.5 w-3.5 text-white" />
              </span>
            </motion.button>

            <div className="min-w-0">
              <button
                type="button"
                onClick={openStage}
                className="block max-w-full truncate text-left text-[13px] font-semibold text-white transition hover:text-rose-200"
              >
                <AutoText text={currentSong.title} />
              </button>
              <Link
                href={`/artists/${currentSong.artist.slug}`}
                className="block truncate text-[11px] text-rose-100/55 transition hover:text-rose-300"
              >
                {currentSong.artist.name}
              </Link>
            </div>

            {user ? (
              <motion.button
                whileTap={{ scale: 0.78 }}
                type="button"
                onClick={() => void handleToggleFav()}
                aria-label={isFav ? 'Remove current song from favorites' : 'Like current song'}
                className={cn(
                  'hidden rounded-full p-1.5 transition sm:inline-flex',
                  isFav ? 'text-rose-400' : 'text-rose-100/40 hover:text-rose-200',
                )}
              >
                <Heart className={cn('h-4 w-4', isFav && 'fill-rose-400')} />
              </motion.button>
            ) : null}
          </div>

          {/* Center: Shuffle, Prev, Play/Pause, Next, Repeat + Glowing Scrubber */}
          <div className="flex items-center gap-3 md:flex-1 md:flex-col md:gap-1">
            {isExternalTrack ? (
              <div className="flex flex-col items-center gap-1 text-center">
                {activeExternalEmbed ? (
                  <button
                    type="button"
                    onClick={openEmbedDock}
                    className="rounded-full border border-rose-200/20 bg-rose-300/10 px-3 py-1.5 text-xs font-medium text-rose-100 transition hover:bg-rose-300/20"
                  >
                    Show official player
                  </button>
                ) : currentSong.externalUrl ? (
                  <a
                    href={currentSong.externalUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded-full border border-rose-200/20 bg-rose-300/10 px-3 py-1.5 text-xs font-medium text-rose-100 transition hover:bg-rose-300/20"
                  >
                    Open original source
                  </a>
                ) : (
                  <span className="text-xs text-rose-100/60">External player unavailable</span>
                )}
                <span className="hidden text-[10px] text-rose-100/45 md:block">
                  Use the video controls; lock-screen playback needs an audio upload.
                </span>
              </div>
            ) : (
              <>
            <div className="flex items-center gap-2 sm:gap-4">
              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                onClick={toggleShuffle}
                aria-label="Toggle shuffle"
                className={cn(
                  'hidden rounded-full p-1.5 transition sm:inline-flex',
                  shuffle ? 'text-rose-300' : 'text-rose-100/45 hover:text-white',
                )}
              >
                <Shuffle className="h-3.5 w-3.5" />
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                onClick={() => void previousTrack()}
                aria-label="Previous track"
                className="rounded-full p-1.5 text-rose-100/75 transition hover:bg-white/5 hover:text-white"
              >
                <SkipBack className="h-4 w-4 fill-current" />
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.08 }}
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={() => void togglePlayPause()}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-[#f49cb3] to-[#fbd0dc] text-[#170c14] shadow-[0_0_28px_rgba(244,114,182,0.42)] transition"
              >
                {isLoadingAudio ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isPlaying ? (
                  <Pause className="h-4.5 w-4.5 fill-current" />
                ) : (
                  <Play className="ml-0.5 h-4.5 w-4.5 fill-current" />
                )}
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                onClick={() => void nextTrack()}
                aria-label="Next track"
                className="rounded-full p-1.5 text-rose-100/75 transition hover:bg-white/5 hover:text-white"
              >
                <SkipForward className="h-4 w-4 fill-current" />
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.88 }}
                type="button"
                onClick={cycleRepeatMode}
                aria-label={`Repeat mode: ${repeatMode}`}
                className={cn(
                  'hidden rounded-full p-1.5 transition sm:inline-flex',
                  repeatMode !== 'off' ? 'text-rose-300' : 'text-rose-100/45 hover:text-white',
                )}
              >
                {repeatMode === 'one' ? (
                  <Repeat1 className="h-3.5 w-3.5" />
                ) : (
                  <Repeat className="h-3.5 w-3.5" />
                )}
              </motion.button>
            </div>

            <div className="hidden w-full max-w-lg items-center gap-2.5 md:flex">
              <span className="w-9 text-right text-[11px] tabular-nums text-rose-100/50">
                {formatDuration(currentTime)}
              </span>
              <div className="relative flex flex-1 items-center">
                <div className="pointer-events-none absolute left-0 right-0 h-1 overflow-hidden rounded-full bg-white/[0.12]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-400 via-pink-300 to-rose-200 transition-[width] duration-150"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
                <input
                  type="range"
                  aria-label="Seek audio position"
                  min={0}
                  max={maxDuration}
                  step={0.5}
                  value={Math.min(currentTime, maxDuration)}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  className="rose-slider relative z-10 w-full"
                />
              </div>
              <span className="w-9 text-[11px] tabular-nums text-rose-100/50">
                {formatDuration(maxDuration)}
              </span>
            </div>
              </>
            )}
          </div>

          {/* Right: Volume + Embed Dock + Queue + Expand Stage */}
          <div className="hidden items-center justify-end gap-2 md:flex md:w-[28%]">
            {!isExternalTrack ? (
              <>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute' : 'Mute'}
              className="rounded-lg p-1.5 text-rose-100/60 transition hover:bg-white/5 hover:text-white"
            >
              {isMuted || volume === 0 ? (
                <VolumeX className="h-4 w-4 text-rose-400" />
              ) : (
                <Volume2 className="h-4 w-4" />
              )}
            </button>
            <div className="relative flex w-24 items-center" title="Website volume is separate from your device volume">
              <div className="pointer-events-none absolute left-0 right-0 h-1 overflow-hidden rounded-full bg-white/[0.14]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-400 to-rose-200 transition-[width] duration-100"
                  style={{ width: `${volumePct}%` }}
                />
              </div>
              <input
                type="range"
                aria-label={`Website volume ${Math.round(volumePct)} percent; device volume is separate`}
                min={0}
                max={1}
                step={0.02}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolume(Number(e.target.value))}
                className="rose-slider relative z-10 w-full"
              />
            </div>
            <span className="w-8 text-right text-[10px] tabular-nums text-rose-100/50" aria-hidden="true">
              {Math.round(volumePct)}%
            </span>
              </>
            ) : null}
            {activeVideoStream ? (
              <motion.button
                whileTap={{ scale: 0.9 }}
                type="button"
                onClick={toggleEmbedDock}
                aria-label="Toggle video player"
                className={cn(
                  'rounded-lg p-1.5 transition',
                  isEmbedDockOpen
                    ? 'bg-rose-400/20 text-rose-300'
                    : 'text-rose-100/60 hover:bg-white/5 hover:text-white',
                )}
              >
                <Video className="h-4 w-4" />
              </motion.button>
            ) : null}
            <motion.button
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={toggleQueue}
              aria-label="Toggle queue"
              className={cn(
                'rounded-lg p-1.5 transition',
                isQueueOpen
                  ? 'bg-rose-400/18 text-rose-300'
                  : 'text-rose-100/60 hover:bg-white/5 hover:text-white',
              )}
            >
              <ListMusic className="h-4 w-4" />
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.9 }}
              type="button"
              onClick={openStage}
              aria-label="Expand 3D stage"
              className="rounded-lg p-1.5 text-rose-100/60 transition hover:bg-white/5 hover:text-white"
            >
              <Maximize2 className="h-4 w-4" />
            </motion.button>
          </div>
        </div>
      </motion.footer>
    </>
  );
}
