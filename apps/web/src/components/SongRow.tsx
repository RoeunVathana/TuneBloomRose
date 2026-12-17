'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Disc3,
  Heart,
  ListEnd,
  ListPlus,
  Mic2,
  MoreVertical,
  Music2,
  Pause,
  Play,
  SkipForward,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { CoverMedia } from '@/components/CoverMedia';
import { usePlayer } from '@/context/PlayerContext';
import { api } from '@/lib/api';
import type { PlaylistSummary, Song } from '@/lib/types';
import { cn, formatDuration } from '@/lib/utils';

interface SongRowProps {
  song: Song;
  queue?: Song[];
  onFavoriteChanged?: (songId: string, isFavorite: boolean) => void;
  playlists?: PlaylistSummary[];
  rightAction?: React.ReactNode;
}

export function SongRow({
  song,
  queue,
  onFavoriteChanged,
  playlists,
  rightAction,
}: SongRowProps) {
  const { user } = useAuth();
  const { currentSong, isPlaying, playSong, playNext, addToQueue } = usePlayer();
  const [isFav, setIsFav] = useState(Boolean(song.isFavorite));
  const [favLoading, setFavLoading] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const isCurrent = currentSong?.id === song.id;
  const isThisPlaying = isCurrent && isPlaying;

  const flashStatus = (msg: string) => {
    setStatusMsg(msg);
    setShowActionMenu(false);
    setTimeout(() => setStatusMsg(null), 2000);
  };

  const handleToggleFav = async () => {
    if (!user || favLoading) return;
    setFavLoading(true);
    try {
      const res = await api.toggleFavorite(song.id);
      setIsFav(res.isFavorite);
      onFavoriteChanged?.(song.id, res.isFavorite);
    } catch {
      // ignore
    } finally {
      setFavLoading(false);
    }
  };

  const handleAddToPlaylist = async (playlistId: string) => {
    try {
      await api.addSongToPlaylist(playlistId, song.id);
      flashStatus('Added');
    } catch {
      flashStatus('In list');
    }
  };

  return (
    <motion.div
      whileHover={{ x: 3 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className={cn(
        'group relative flex items-center gap-3.5 rounded-2xl border px-3.5 py-3 transition-colors duration-200 sm:gap-4 sm:px-5 sm:py-3.5',
        isCurrent
          ? 'border-rose-300/35 bg-rose-400/12 shadow-[0_8px_28px_rgba(244,114,182,0.12)]'
          : 'border-white/[0.07] bg-[#130f17]/85 hover:border-rose-300/25 hover:bg-[#1a1320]',
      )}
    >
      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.94 }}
        type="button"
        onClick={() => void playSong(song, queue)}
        aria-label={isThisPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
        className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gradient-to-br from-rose-500/25 to-pink-600/15 text-rose-200 ring-1 ring-white/10"
      >
        {song.coverUrl ? (
          <CoverMedia
            src={song.coverUrl}
            mediaType={song.coverMediaType}
            alt={song.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <Music2 className="h-5 w-5 text-rose-300" />
        )}
        <span
          className={cn(
            'absolute inset-0 flex items-center justify-center bg-black/50 transition-opacity duration-200',
            isThisPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100',
          )}
        >
          {isThisPlaying ? (
            <Pause className="h-5 w-5 fill-white text-white" />
          ) : (
            <Play className="ml-0.5 h-5 w-5 fill-white text-white" />
          )}
        </span>
      </motion.button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          {isThisPlaying ? (
            <span className="flex h-3 shrink-0 items-end gap-[2px]" aria-hidden="true">
              <span className="eq-bar-active h-2.5 w-[2px] rounded-full bg-rose-300" />
              <span
                className="eq-bar-active h-3 w-[2px] rounded-full bg-rose-400"
                style={{ animationDelay: '0.16s' }}
              />
              <span
                className="eq-bar-active h-2 w-[2px] rounded-full bg-rose-300"
                style={{ animationDelay: '0.32s' }}
              />
            </span>
          ) : null}
          <p className={cn('truncate text-sm font-semibold', isCurrent ? 'text-rose-200' : 'text-white')}>
            {song.title}
          </p>
          {song.sourceType === 'YOUTUBE' ? (
            <span className="rounded-full border border-red-400/30 bg-red-500/15 px-2 py-0.5 text-[10px] font-medium text-red-200">
              YouTube
            </span>
          ) : song.sourceType === 'TIKTOK' ? (
            <span className="rounded-full border border-fuchsia-400/30 bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-medium text-fuchsia-200">
              TikTok
            </span>
          ) : null}
          {song.genre ? (
            <span className="hidden rounded-full border border-rose-300/20 bg-rose-400/10 px-2 py-0.5 text-[10px] font-medium text-rose-200/85 sm:inline-block">
              {song.genre.name}
            </span>
          ) : null}
        </div>
        <div className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-rose-100/55">
          <Link href={`/artists/${song.artist.slug}`} className="hover:text-rose-200 hover:underline">
            {song.artist.name}
          </Link>
          {song.album ? (
            <>
              <span>•</span>
              <Link href={`/albums/${song.album.slug}`} className="truncate hover:text-rose-200 hover:underline">
                {song.album.title}
              </Link>
            </>
          ) : null}
        </div>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2.5">
        <AnimatePresence>
          {statusMsg ? (
            <motion.span
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              className="rounded-full bg-rose-400/18 px-2.5 py-0.5 text-[10px] font-medium text-rose-200"
            >
              {statusMsg}
            </motion.span>
          ) : null}
        </AnimatePresence>

        {user ? (
          <motion.button
            whileTap={{ scale: 0.78 }}
            type="button"
            onClick={() => void handleToggleFav()}
            disabled={favLoading}
            aria-label={isFav ? 'Remove from favorites' : 'Add to favorites'}
            className={cn(
              'rounded-full p-1.5 transition',
              isFav ? 'text-rose-400 hover:bg-rose-500/15' : 'text-rose-100/40 hover:text-rose-200',
            )}
          >
            <Heart className={cn('h-4 w-4', isFav && 'fill-rose-400')} />
          </motion.button>
        ) : null}

        <span className="w-10 text-right text-xs tabular-nums text-rose-100/50">
          {formatDuration(song.durationSeconds)}
        </span>

        {/* 3-Dot Action Sheet Menu with spring AnimatePresence */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowActionMenu((v) => !v)}
            aria-label={`More actions for ${song.title}`}
            className="rounded-full p-1.5 text-rose-100/45 transition hover:bg-white/[0.07] hover:text-white"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          <AnimatePresence>
            {showActionMenu ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: -6 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="absolute right-0 top-9 z-30 w-52 origin-top-right rounded-2xl border border-white/12 bg-[#17121c]/95 p-1.5 shadow-2xl backdrop-blur-2xl"
              >
                <button
                  type="button"
                  onClick={() => {
                    playNext(song);
                    flashStatus('Up next');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-rose-50 transition hover:bg-white/[0.07]"
                >
                  <SkipForward className="h-3.5 w-3.5 text-rose-300" />
                  <span>Play Next</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    addToQueue(song);
                    flashStatus('Queued');
                  }}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-rose-50 transition hover:bg-white/[0.07]"
                >
                  <ListEnd className="h-3.5 w-3.5 text-rose-300" />
                  <span>Add to Playing Queue</span>
                </button>

                <Link
                  href={`/artists/${song.artist.slug}`}
                  onClick={() => setShowActionMenu(false)}
                  className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-rose-50 transition hover:bg-white/[0.07]"
                >
                  <Mic2 className="h-3.5 w-3.5 text-rose-300" />
                  <span>Go to Artist</span>
                </Link>

                {song.album ? (
                  <Link
                    href={`/albums/${song.album.slug}`}
                    onClick={() => setShowActionMenu(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs text-rose-50 transition hover:bg-white/[0.07]"
                  >
                    <Disc3 className="h-3.5 w-3.5 text-rose-300" />
                    <span>Go to Album</span>
                  </Link>
                ) : null}

                {user && playlists && playlists.length > 0 ? (
                  <div className="mt-1 border-t border-white/[0.08] pt-1">
                    <p className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-rose-200/50">
                      <ListPlus className="h-3 w-3" /> Add to playlist
                    </p>
                    {playlists.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        onClick={() => void handleAddToPlaylist(pl.id)}
                        className="block w-full truncate rounded-lg px-2.5 py-1.5 text-left text-xs text-rose-100/85 transition hover:bg-rose-400/15"
                      >
                        {pl.name}
                      </button>
                    ))}
                  </div>
                ) : null}
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>

        {rightAction}
      </div>
    </motion.div>
  );
}
