'use client';

import React, { useCallback, useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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
  Plus,
  SkipForward,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { AutoText } from '@/components/AutoText';
import { CoverMedia } from '@/components/CoverMedia';
import { usePlayer } from '@/context/PlayerContext';
import { usePreferences } from '@/context/PreferencesContext';
import { api } from '@/lib/api';
import { getGenreLabel } from '@/lib/i18n';
import type { PlaylistSummary, Song } from '@/lib/types';
import { cn, formatDuration } from '@/lib/utils';

interface SongRowProps {
  song: Song;
  queue?: Song[];
  onFavoriteChanged?: (songId: string, isFavorite: boolean) => void;
  playlists?: PlaylistSummary[];
  onPlaylistCreated?: (playlist: PlaylistSummary) => void;
  rightAction?: React.ReactNode;
}

export const SongRow = React.memo(function SongRow({
  song,
  queue,
  onFavoriteChanged,
  playlists,
  onPlaylistCreated,
  rightAction,
}: SongRowProps) {
  const menuInstanceId = useId();
  const menuAnchorRef = useRef<HTMLDivElement | null>(null);
  const menuPanelRef = useRef<HTMLDivElement | null>(null);
  const { user } = useAuth();
  const { locale } = usePreferences();
  const { currentSong, isPlaying, playSong, playNext, addToQueue } = usePlayer();
  const [isFav, setIsFav] = useState(Boolean(song.isFavorite));
  const [favLoading, setFavLoading] = useState(false);
  const [showActionMenu, setShowActionMenu] = useState(false);
  const [showPlaylistCreator, setShowPlaylistCreator] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [playlistCreateError, setPlaylistCreateError] = useState<string | null>(null);
  const [desktopMenuPosition, setDesktopMenuPosition] = useState<{ top: number; left: number } | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Ensure only ONE song action menu can be open at a time, and close on Escape / outside click
  useEffect(() => {
    const onCloseOthers = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (detail !== menuInstanceId) {
        setShowActionMenu(false);
      }
    };
    window.addEventListener('tbr:open-song-menu', onCloseOthers);
    return () => window.removeEventListener('tbr:open-song-menu', onCloseOthers);
  }, [menuInstanceId]);

  useEffect(() => {
    if (!showActionMenu) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowActionMenu(false);
    };
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        !menuAnchorRef.current?.contains(target) &&
        !menuPanelRef.current?.contains(target)
      ) {
        // Desktop outside click closes popover (mobile backdrop handles mobile taps)
        if (window.innerWidth >= 768) {
          setShowActionMenu(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, [showActionMenu]);

  const repositionDesktopMenu = useCallback(() => {
    const anchor = menuAnchorRef.current;
    if (!anchor || typeof window === 'undefined') return;
    const rect = anchor.getBoundingClientRect();
    const width = 208;
    const height = Math.min(menuPanelRef.current?.offsetHeight || 260, window.innerHeight - 24);
    const top =
      rect.bottom + height + 8 > window.innerHeight
        ? Math.max(12, rect.top - height - 8)
        : rect.bottom + 8;
    const left = Math.min(window.innerWidth - width - 12, Math.max(12, rect.right - width));
    setDesktopMenuPosition({ top, left });
  }, []);

  useEffect(() => {
    if (!showActionMenu || window.innerWidth < 768) return;
    repositionDesktopMenu();
    window.addEventListener('resize', repositionDesktopMenu);
    window.addEventListener('scroll', repositionDesktopMenu, true);
    return () => {
      window.removeEventListener('resize', repositionDesktopMenu);
      window.removeEventListener('scroll', repositionDesktopMenu, true);
    };
  }, [repositionDesktopMenu, showActionMenu]);

  const toggleActionMenu = () => {
    const next = !showActionMenu;
    if (next && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('tbr:open-song-menu', { detail: menuInstanceId }));
      if (window.innerWidth >= 768) repositionDesktopMenu();
    }
    setShowActionMenu(next);
  };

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

  const handleCreatePlaylist = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newPlaylistName.trim();
    if (!user || !name || creatingPlaylist) return;

    setCreatingPlaylist(true);
    setPlaylistCreateError(null);
    try {
      const created = await api.createPlaylist({ name });
      let songAdded = false;
      try {
        await api.addSongToPlaylist(created.id, song.id);
        songAdded = true;
      } catch {
        // Keep the new playlist available even if adding this song fails.
      }

      const playlist = { ...created, songCount: songAdded ? 1 : created.songCount };
      onPlaylistCreated?.(playlist);
      window.dispatchEvent(new CustomEvent('tbr:playlist-created', { detail: playlist }));
      setNewPlaylistName('');
      setShowPlaylistCreator(false);
      flashStatus(songAdded ? 'Playlist created and song added' : 'Playlist created; song not added');
    } catch (err) {
      setPlaylistCreateError(err instanceof Error ? err.message : 'Could not create playlist.');
    } finally {
      setCreatingPlaylist(false);
    }
  };

  return (
    <motion.div
      whileHover={{ x: 3 }}
      transition={{ type: 'spring', stiffness: 420, damping: 32 }}
      className={cn(
        'tbr-song-row group relative flex items-center gap-3.5 rounded-2xl border px-3.5 py-3 transition-colors duration-200 sm:gap-4 sm:px-5 sm:py-3.5',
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
            <AutoText text={song.title} />
          </p>
          {song.sourceType === 'YOUTUBE' ? (
            <span title="Link only; upload audio to play in BloomRose" className="rounded-full border border-red-400/30 bg-red-500/15 px-2 py-0.5 text-[10px] font-medium text-red-200">
              Link only
            </span>
          ) : song.sourceType === 'TIKTOK' ? (
            <span title="Link only; upload audio to play in BloomRose" className="rounded-full border border-fuchsia-400/30 bg-fuchsia-500/15 px-2 py-0.5 text-[10px] font-medium text-fuchsia-200">
              Link only
            </span>
          ) : song.mediaType === 'video' ? (
            <span className="rounded-full border border-rose-300/30 bg-rose-500/15 px-2 py-0.5 text-[10px] font-medium text-rose-200">
              MP4
            </span>
          ) : null}
          {song.genre ? (
            <span className="hidden rounded-full border border-rose-300/20 bg-rose-400/10 px-2 py-0.5 text-[10px] font-medium text-rose-200/85 sm:inline-block">
              {getGenreLabel(song.genre, locale)}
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
                <AutoText text={song.album.title} />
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

        <span className="hidden w-10 text-right text-xs tabular-nums text-rose-100/50 md:inline">
          {formatDuration(song.durationSeconds)}
        </span>

        {/* Signature Mume circular rose Play/Pause button on mobile */}
        <motion.button
          whileTap={{ scale: 0.9 }}
          type="button"
          onClick={() => void playSong(song, queue)}
          aria-label={isThisPlaying ? `Pause ${song.title}` : `Play ${song.title}`}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-tr from-[#f48ca8] to-[#fbc2d2] text-[#170c14] shadow-[0_0_16px_rgba(244,114,182,0.35)] md:hidden"
        >
          {isThisPlaying ? (
            <Pause className="h-3.5 w-3.5 fill-current" />
          ) : (
            <Play className="ml-0.5 h-3.5 w-3.5 fill-current" />
          )}
        </motion.button>

        {/* 3-Dot Action Sheet Menu (Desktop dropdown + Portaled Mobile Bottom Sheet) */}
        <div ref={menuAnchorRef} className="relative">
          <button
            type="button"
            onClick={toggleActionMenu}
            aria-label={`More actions for ${song.title}`}
            className="rounded-full p-1.5 text-rose-100/45 transition hover:bg-white/[0.07] hover:text-white"
          >
            <MoreVertical className="h-4 w-4" />
          </button>

          {/* Desktop Popover is portaled so list/card overflow cannot clip it. */}
          {typeof document !== 'undefined'
            ? createPortal(
                <AnimatePresence>
                  {showActionMenu && desktopMenuPosition ? (
              <motion.div
                ref={menuPanelRef}
                initial={{ opacity: 0, scale: 0.94, y: -6 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.94, y: -6 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                style={{ position: 'fixed', top: desktopMenuPosition.top, left: desktopMenuPosition.left }}
                className="z-[80] hidden max-h-[70vh] w-52 origin-top-right overflow-y-auto rounded-2xl border border-white/12 bg-[#17121c]/95 p-1.5 shadow-2xl backdrop-blur-2xl md:block"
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

                {user ? (
                  <div className="mt-1 border-t border-white/[0.08] pt-1">
                    <p className="flex items-center gap-1.5 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-rose-200/50">
                      <ListPlus className="h-3 w-3" /> Add to playlist
                    </p>
                    {playlists?.length ? (
                      playlists.map((pl) => (
                        <button
                          key={pl.id}
                          type="button"
                          onClick={() => void handleAddToPlaylist(pl.id)}
                          className="block w-full truncate rounded-lg px-2.5 py-1.5 text-left text-xs text-rose-100/85 transition hover:bg-rose-400/15"
                        >
                          {pl.name}
                        </button>
                      ))
                    ) : (
                      <p className="px-2.5 py-1 text-xs text-rose-100/45">No playlists yet</p>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setShowActionMenu(false);
                        setPlaylistCreateError(null);
                        setShowPlaylistCreator(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-rose-200 transition hover:bg-rose-400/15"
                    >
                      <Plus className="h-3.5 w-3.5" /> Create playlist
                    </button>
                  </div>
                ) : null}
              </motion.div>
                  ) : null}
                </AnimatePresence>,
                document.body,
              )
            : null}

          {/* Mobile Mume-style Slide-Up Bottom Action Sheet — portaled to document.body */}
          {typeof document !== 'undefined'
            ? createPortal(
                <AnimatePresence>
                  {showActionMenu ? (
                    <div className="media-overlay-card fixed inset-0 z-[70] flex items-end md:hidden">
                      <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setShowActionMenu(false)}
                        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
                      />
                      <motion.div
                        initial={{ y: '100%' }}
                        animate={{ y: 0 }}
                        exit={{ y: '100%' }}
                        transition={{ type: 'spring', stiffness: 360, damping: 34 }}
                        className="pb-safe relative z-10 w-full rounded-t-[28px] border-t border-white/12 bg-[#141019] px-5 pt-3 pb-6 shadow-2xl"
                      >
                        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/20" />

                        <div className="mb-4 flex items-center gap-3.5 border-b border-white/[0.08] pb-4">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-[#1f1726]">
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
                            <p className="truncate text-sm font-semibold text-white">{song.title}</p>
                            <p className="truncate text-xs text-rose-100/55">
                              {song.artist.name} &nbsp;|&nbsp; {formatDuration(song.durationSeconds)}
                            </p>
                          </div>
                          {user ? (
                            <button
                              type="button"
                              onClick={() => void handleToggleFav()}
                              className="rounded-full p-2 text-rose-300"
                            >
                              <Heart className={cn('h-5 w-5', isFav && 'fill-rose-400 text-rose-400')} />
                            </button>
                          ) : null}
                        </div>

                        <div className="space-y-1">
                          <button
                            type="button"
                            onClick={() => {
                              playNext(song);
                              flashStatus('Up next');
                            }}
                            className="flex w-full items-center gap-3.5 rounded-2xl px-3 py-3 text-left text-sm text-white active:bg-white/[0.06]"
                          >
                            <SkipForward className="h-4.5 w-4.5 text-rose-300" />
                            <span>Play Next</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              addToQueue(song);
                              flashStatus('Queued');
                            }}
                            className="flex w-full items-center gap-3.5 rounded-2xl px-3 py-3 text-left text-sm text-white active:bg-white/[0.06]"
                          >
                            <ListEnd className="h-4.5 w-4.5 text-rose-300" />
                            <span>Add to Playing Queue</span>
                          </button>
                          <Link
                            href={`/artists/${song.artist.slug}`}
                            onClick={() => setShowActionMenu(false)}
                            className="flex w-full items-center gap-3.5 rounded-2xl px-3 py-3 text-left text-sm text-white active:bg-white/[0.06]"
                          >
                            <Mic2 className="h-4.5 w-4.5 text-rose-300" />
                            <span>Go to Artist</span>
                          </Link>
                          {song.album ? (
                            <Link
                              href={`/albums/${song.album.slug}`}
                              onClick={() => setShowActionMenu(false)}
                              className="flex w-full items-center gap-3.5 rounded-2xl px-3 py-3 text-left text-sm text-white active:bg-white/[0.06]"
                            >
                              <Disc3 className="h-4.5 w-4.5 text-rose-300" />
                              <span>Go to Album</span>
                            </Link>
                          ) : null}
                          {user ? (
                            <div className="mt-2 border-t border-white/[0.08] pt-2">
                              <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-rose-200/50">
                                Add to Playlist
                              </p>
                              {playlists?.length ? (
                                playlists.map((pl) => (
                                  <button
                                    key={pl.id}
                                    type="button"
                                    onClick={() => void handleAddToPlaylist(pl.id)}
                                    className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm text-rose-100 active:bg-rose-400/15"
                                  >
                                    <ListPlus className="h-4 w-4 text-rose-300" />
                                    <span className="truncate">{pl.name}</span>
                                  </button>
                                ))
                              ) : (
                                <p className="px-3 py-1 text-xs text-rose-100/45">No playlists yet</p>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setShowActionMenu(false);
                                  setPlaylistCreateError(null);
                                  setShowPlaylistCreator(true);
                                }}
                                className="flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-medium text-rose-200 active:bg-rose-400/15"
                              >
                                <Plus className="h-4 w-4" />
                                <span>Create playlist</span>
                              </button>
                            </div>
                          ) : null}
                        </div>
                      </motion.div>
                    </div>
                  ) : null}
                </AnimatePresence>,
                document.body,
              )
            : null}
        </div>

        {rightAction}
      </div>
      {showPlaylistCreator && typeof document !== 'undefined'
        ? createPortal(
            <div
              className="fixed inset-0 z-[100] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget && !creatingPlaylist) {
                  setShowPlaylistCreator(false);
                }
              }}
            >
              <form
                role="dialog"
                aria-modal="true"
                aria-labelledby={`playlist-creator-${menuInstanceId}`}
                onSubmit={(event) => void handleCreatePlaylist(event)}
                className="w-full max-w-md rounded-3xl border border-white/10 bg-[#17121c] p-6 shadow-2xl"
              >
                <h2 id={`playlist-creator-${menuInstanceId}`} className="text-lg font-semibold text-white">
                  Create playlist
                </h2>
                <p className="mt-1 text-sm text-rose-100/60">
                  We’ll add “{song.title}” to this playlist.
                </p>
                <label htmlFor={`playlist-name-${menuInstanceId}`} className="mt-5 block text-xs font-medium text-rose-100/75">
                  Playlist name
                </label>
                <input
                  id={`playlist-name-${menuInstanceId}`}
                  autoFocus
                  required
                  maxLength={80}
                  value={newPlaylistName}
                  onChange={(event) => setNewPlaylistName(event.target.value)}
                  placeholder="My playlist"
                  className="mt-2 w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-3 text-sm text-white placeholder:text-rose-100/35 focus:border-rose-300/50 focus:outline-none"
                />
                {playlistCreateError ? (
                  <p role="alert" className="mt-3 text-xs text-rose-300">{playlistCreateError}</p>
                ) : null}
                <div className="mt-5 flex justify-end gap-2">
                  <button
                    type="button"
                    disabled={creatingPlaylist}
                    onClick={() => setShowPlaylistCreator(false)}
                    className="rounded-full border border-white/10 px-4 py-2 text-sm text-rose-100/75 transition hover:bg-white/[0.06] disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={creatingPlaylist || !newPlaylistName.trim()}
                    className="rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] px-4 py-2 text-sm font-semibold text-[#170c14] disabled:opacity-50"
                  >
                    {creatingPlaylist ? 'Creating…' : 'Create and add song'}
                  </button>
                </div>
              </form>
            </div>,
            document.body,
          )
        : null}
    </motion.div>
  );
});
