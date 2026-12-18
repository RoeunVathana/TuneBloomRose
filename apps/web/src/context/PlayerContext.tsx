'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { api } from '@/lib/api';
import type { Song } from '@/lib/types';

export type RepeatMode = 'off' | 'all' | 'one';

const isPlayableInApp = (song: Song) =>
  song.sourceType !== 'YOUTUBE' && song.sourceType !== 'TIKTOK' && !song.externalUrl;

interface PlayerContextValue {
  currentSong: Song | null;
  activeVideoStream: string | null;
  activeExternalEmbed: string | null;
  isEmbedDockOpen: boolean;
  queue: Song[];
  currentIndex: number;
  isPlaying: boolean;
  isLoadingAudio: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeatMode: RepeatMode;
  isStageOpen: boolean;
  isQueueOpen: boolean;
  error: string | null;
  playSong: (song: Song, queueSongs?: Song[]) => Promise<void>;
  jumpToIndex: (index: number) => Promise<void>;
  playNext: (song: Song) => void;
  addToQueue: (song: Song) => void;
  togglePlayPause: () => Promise<void>;
  seekTo: (seconds: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  nextTrack: () => Promise<void>;
  previousTrack: () => Promise<void>;
  openStage: () => void;
  closeStage: () => void;
  toggleStage: () => void;
  toggleQueue: () => void;
  toggleEmbedDock: () => void;
  openEmbedDock: () => void;
  clearError: () => void;
}

interface PlayerTimeContextValue {
  currentTime: number;
  duration: number;
}

const PlayerContext = createContext<PlayerContextValue | undefined>(undefined);
const PlayerTimeContext = createContext<PlayerTimeContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [queue, setQueue] = useState<Song[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(-1);
  const [isPlaying, setIsPlaying] = useState(false);
  const [hasPlayableSource, setHasPlayableSource] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeatMode, setRepeatMode] = useState<RepeatMode>('off');
  const [isStageOpen, setIsStageOpen] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [activeVideoStream, setActiveVideoStream] = useState<string | null>(null);
  const [activeExternalEmbed, setActiveExternalEmbed] = useState<string | null>(null);
  const [isEmbedDockOpen, setIsEmbedDockOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const currentSong = currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;

  useEffect(() => {
    try {
      const storedVolume = window.localStorage.getItem('tbr_player_volume');
      const parsedVolume = storedVolume === null ? NaN : Number(storedVolume);
      if (Number.isFinite(parsedVolume) && parsedVolume >= 0 && parsedVolume <= 1) {
        setVolumeState(parsedVolume);
        if (audioRef.current) audioRef.current.volume = parsedVolume;
      }
    } catch {
      // Browser storage can be disabled; playback still uses the in-memory volume.
    }
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem('tbr_player_volume', String(volume));
    } catch {
      // A storage failure should not interrupt playback.
    }
  }, [volume]);

  const loadAndPlayIndex = useCallback(
    async (targetQueue: Song[], idx: number) => {
      const song = targetQueue[idx];
      const audio = audioRef.current;
      if (!song || !audio) return;

      setQueue(targetQueue);
      setCurrentIndex(idx);
      setIsLoadingAudio(true);
      setError(null);
      setCurrentTime(0);
      setDuration(song.durationSeconds || 0);
      setIsPlaying(false);
      setHasPlayableSource(false);
      setActiveVideoStream(null);
      setActiveExternalEmbed(null);
      setIsEmbedDockOpen(false);
      audio.pause();
      audio.removeAttribute('src');
      audio.load();

      try {
        const openExternalTrack = (embedUrl: string | null | undefined) => {
          if (embedUrl) {
            setActiveExternalEmbed(embedUrl);
            setIsEmbedDockOpen(true);
            return;
          }
          setError('This link cannot be embedded. Open the original YouTube or TikTok link to play it.');
        };

        if (!isPlayableInApp(song)) {
          try {
            const res = await api.getSongStream(song.id);
            openExternalTrack(res.embedUrl || song.embedUrl);
          } catch {
            openExternalTrack(song.embedUrl);
          }
          return;
        }

        const res = await api.getSongStream(song.id);

        if (res.sourceType === 'YOUTUBE' || res.sourceType === 'TIKTOK') {
          openExternalTrack(res.embedUrl || song.embedUrl);
          return;
        }

        if (!res.streamUrl) {
          throw new Error('No playable stream URL available for this track.');
        }

        if (res.mediaType === 'video') {
          setActiveVideoStream(res.streamUrl);
          setIsEmbedDockOpen(true);
        } else {
          setActiveVideoStream(null);
          setIsEmbedDockOpen(false);
        }

        audio.src = res.streamUrl;
        audio.volume = isMuted ? 0 : volume;
        await audio.play();
        setHasPlayableSource(true);
        setIsPlaying(true);
      } catch (err) {
        setIsPlaying(false);
        const errorName = err instanceof DOMException ? err.name : '';
        const needsUserGesture = errorName === 'NotAllowedError';
        if (needsUserGesture) {
          // Mobile Safari can drop the initial tap while the stream URL is being fetched.
          // Keep the loaded source so the next Play tap can start it directly from a gesture.
          setHasPlayableSource(Boolean(audio.src));
        } else {
          audio.pause();
          audio.removeAttribute('src');
          audio.load();
          setHasPlayableSource(false);
        }
        setError(
          needsUserGesture
            ? 'Tap Play once more to start listening.'
            : err instanceof Error
              ? err.message
              : 'Unable to stream this track. Check your connection or try another song.',
        );
      } finally {
        setIsLoadingAudio(false);
      }
    },
    [isMuted, volume],
  );

  const playSong = useCallback(
    async (song: Song, queueSongs?: Song[]) => {
      const nextQueue = queueSongs && queueSongs.length > 0 ? queueSongs : [song];
      const foundIndex = nextQueue.findIndex((s) => s.id === song.id);
      const targetIndex = foundIndex >= 0 ? foundIndex : 0;

      if (currentSong?.id === song.id && audioRef.current?.src && hasPlayableSource) {
        if (audioRef.current.paused) {
          try {
            await audioRef.current.play();
            setIsPlaying(true);
          } catch (err) {
            setIsPlaying(false);
            setError(
              err instanceof DOMException && err.name === 'NotAllowedError'
                ? 'Tap Play once more to start listening.'
                : 'Unable to resume this track. Please tap Play to try again.',
            );
          }
        } else {
          audioRef.current.pause();
          setIsPlaying(false);
        }
        return;
      }

      await loadAndPlayIndex(nextQueue, targetIndex);
    },
    [currentSong?.id, hasPlayableSource, loadAndPlayIndex],
  );

  const jumpToIndex = useCallback(
    async (index: number) => {
      if (index < 0 || index >= queue.length) return;
      await loadAndPlayIndex(queue, index);
    },
    [loadAndPlayIndex, queue],
  );

  const playNext = useCallback(
    (song: Song) => {
      setQueue((prev) => {
        if (prev.length === 0 || currentIndex < 0) return [song];
        const filtered = prev.filter((s, idx) => idx === currentIndex || s.id !== song.id);
        const curPos = filtered.findIndex((s) => s.id === prev[currentIndex]?.id);
        const insertAt = curPos >= 0 ? curPos + 1 : filtered.length;
        const copy = [...filtered];
        copy.splice(insertAt, 0, song);
        return copy;
      });
    },
    [currentIndex],
  );

  const addToQueue = useCallback((song: Song) => {
    setQueue((prev) => {
      if (prev.some((s) => s.id === song.id)) return prev;
      return [...prev, song];
    });
  }, []);

  const togglePlayPause = useCallback(async () => {
    if (!currentSong) return;
    if (!isPlayableInApp(currentSong)) {
      if (activeExternalEmbed) {
        setError(null);
        setIsEmbedDockOpen(true);
      } else {
        setError('This link cannot be embedded. Open the original YouTube or TikTok link to play it.');
      }
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;

    if (!hasPlayableSource) {
      if (!isLoadingAudio) {
        setError('This song has no playable audio file yet. Upload a licensed audio file in Admin.');
      }
      return;
    }

    if (audio.paused) {
      try {
        await audio.play();
        setIsPlaying(true);
      } catch {
        setError('Tap Play once more to start listening.');
      }
    } else {
      audio.pause();
      setIsPlaying(false);
    }
  }, [activeExternalEmbed, currentSong, hasPlayableSource, isLoadingAudio]);

  const seekTo = useCallback(
    (seconds: number) => {
      const audio = audioRef.current;
      if (!audio) return;
      const clamped = Math.max(0, Math.min(seconds, audio.duration || duration || 0));
      audio.currentTime = clamped;
      setCurrentTime(clamped);
    },
    [duration],
  );

  const setVolume = useCallback((vol: number) => {
    const clamped = Math.max(0, Math.min(1, vol));
    setVolumeState(clamped);
    setIsMuted(clamped === 0);
    if (audioRef.current) {
      audioRef.current.volume = clamped;
    }
  }, []);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const nextMuted = !prev;
      if (audioRef.current) {
        audioRef.current.volume = nextMuted ? 0 : volume;
      }
      return nextMuted;
    });
  }, [volume]);

  const toggleShuffle = useCallback(() => {
    setShuffle((prev) => !prev);
  }, []);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => (prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off'));
  }, []);

  const nextTrack = useCallback(async () => {
    if (queue.length === 0) return;

    if (shuffle && queue.length > 1) {
      const candidates = queue
        .map((song, index) => ({ song, index }))
        .filter(({ song, index }) => index !== currentIndex && isPlayableInApp(song));
      if (candidates.length > 0) {
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        await loadAndPlayIndex(queue, pick.index);
        return;
      }
    }

    const queuedNext = queue.findIndex(
      (song, index) => index > currentIndex && isPlayableInApp(song),
    );
    if (queuedNext >= 0) {
      await loadAndPlayIndex(queue, queuedNext);
      return;
    }

    if (repeatMode === 'all' && !shuffle) {
      const wrappedNext = queue.findIndex(isPlayableInApp);
      if (wrappedNext >= 0) {
        await loadAndPlayIndex(queue, wrappedNext);
        return;
      }
    }

    try {
      const recommendations = await api.getSongs();
      const queuedIds = new Set(queue.map((song) => song.id));
      const newSongs = recommendations.filter(
        (song) => isPlayableInApp(song) && !queuedIds.has(song.id),
      );

      if (newSongs.length > 0) {
        const firstAddedIndex = queue.length;
        const expandedQueue = [...queue, ...newSongs];
        await loadAndPlayIndex(expandedQueue, firstAddedIndex);
        return;
      }

      setIsPlaying(false);
      setCurrentTime(0);
    } catch {
      setIsPlaying(false);
      setError('Could not load another song. Please try again.');
    }
  }, [currentIndex, loadAndPlayIndex, queue, repeatMode, shuffle]);

  const previousTrack = useCallback(async () => {
    if (queue.length === 0) return;
    if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      setCurrentTime(0);
      return;
    }

    for (let offset = 1; offset <= queue.length; offset += 1) {
      const prevIdx = (currentIndex - offset + queue.length) % queue.length;
      if (!isPlayableInApp(queue[prevIdx])) continue;
      await loadAndPlayIndex(queue, prevIdx);
      return;
    }
  }, [currentIndex, loadAndPlayIndex, queue]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const mediaSession = navigator.mediaSession;
    if (!currentSong || !hasPlayableSource || typeof MediaMetadata === 'undefined') {
      mediaSession.metadata = null;
      mediaSession.playbackState = 'none';
      return;
    }

    const artworkUrl = new URL(
      currentSong.coverUrl && currentSong.coverMediaType !== 'video'
        ? currentSong.coverUrl
        : '/logo.png',
      window.location.origin,
    ).href;
    mediaSession.metadata = new MediaMetadata({
      title: currentSong.title,
      artist: currentSong.artist.name,
      album: currentSong.album?.title || 'BloomRose',
      artwork: [{ src: artworkUrl }],
    });
  }, [currentSong, hasPlayableSource]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const mediaSession = navigator.mediaSession;
    mediaSession.playbackState = !hasPlayableSource ? 'none' : isPlaying ? 'playing' : 'paused';
  }, [hasPlayableSource, isPlaying]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !hasPlayableSource) {
      return;
    }
    const mediaSession = navigator.mediaSession;
    const handlers: Array<[MediaSessionAction, MediaSessionActionHandler]> = [
      [
        'play',
        () => {
          const audio = audioRef.current;
          if (audio?.paused) {
            void audio.play().catch(() => {
              setError('Tap Play in BloomRose to resume this song.');
            });
          }
        },
      ],
      ['pause', () => audioRef.current?.pause()],
      ['previoustrack', () => void previousTrack()],
      ['nexttrack', () => void nextTrack()],
      [
        'seekbackward',
        (details) =>
          seekTo(Math.max(0, (audioRef.current?.currentTime ?? 0) - (details.seekOffset ?? 10))),
      ],
      [
        'seekforward',
        (details) =>
          seekTo((audioRef.current?.currentTime ?? 0) + (details.seekOffset ?? 10)),
      ],
      [
        'seekto',
        (details) => {
          if (details.seekTime !== undefined) seekTo(details.seekTime);
        },
      ],
    ];

    for (const [action, handler] of handlers) {
      try {
        mediaSession.setActionHandler(action, handler);
      } catch {
        // Some browsers expose Media Session but support only a subset of actions.
      }
    }

    return () => {
      for (const [action] of handlers) {
        try {
          mediaSession.setActionHandler(action, null);
        } catch {
          // Ignore unsupported actions while cleaning up.
        }
      }
    };
  }, [hasPlayableSource, nextTrack, previousTrack, seekTo]);

  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    const mediaSession = navigator.mediaSession;
    if (!hasPlayableSource || duration <= 0 || typeof mediaSession.setPositionState !== 'function') {
      return;
    }
    try {
      mediaSession.setPositionState({
        duration,
        playbackRate: audioRef.current?.playbackRate || 1,
        position: Math.min(currentTime, duration),
      });
    } catch {
      // Position state is optional and may be unsupported by the current browser.
    }
  }, [currentTime, duration, hasPlayableSource]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const lastEmitRef = { t: -1 };
    const onTimeUpdate = () => {
      const now = audio.currentTime;
      if (Math.abs(now - lastEmitRef.t) >= 0.25 || now === 0) {
        lastEmitRef.t = now;
        setCurrentTime(now);
      }
    };
    const onLoadedMetadata = () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setDuration(audio.duration);
      }
    };
    const onPlay = () => {
      setIsPlaying(true);
    };
    const onPause = () => {
      setIsPlaying(false);
    };
    const onEnded = () => {
      if (repeatMode === 'one') {
        audio.currentTime = 0;
        void audio.play();
        return;
      }
      void nextTrack();
    };
    const onError = () => {
      setIsPlaying(false);
      setHasPlayableSource(false);
      setError('Audio stream interrupted or unavailable.');
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('play', onPlay);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('play', onPlay);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('ended', onEnded);
      audio.removeEventListener('error', onError);
    };
  }, [currentIndex, nextTrack, queue.length, repeatMode, shuffle]);

  const openStage = useCallback(() => setIsStageOpen(true), []);
  const closeStage = useCallback(() => setIsStageOpen(false), []);
  const toggleStage = useCallback(() => setIsStageOpen((v) => !v), []);
  const toggleQueue = useCallback(() => setIsQueueOpen((v) => !v), []);
  const toggleEmbedDock = useCallback(() => setIsEmbedDockOpen((v) => !v), []);
  const openEmbedDock = useCallback(() => setIsEmbedDockOpen(true), []);
  const clearError = useCallback(() => setError(null), []);

  // Memoize main player context WITHOUT currentTime/duration so Home, AppShell, and SongRow
  // never re-render 4 times per second while audio plays!
  const playerValue = useMemo<PlayerContextValue>(
    () => ({
      currentSong,
      activeVideoStream,
      activeExternalEmbed,
      isEmbedDockOpen,
      queue,
      currentIndex,
      isPlaying,
      isLoadingAudio,
      currentTime: 0,
      duration: currentSong?.durationSeconds || 0,
      volume,
      isMuted,
      shuffle,
      repeatMode,
      isStageOpen,
      isQueueOpen,
      error,
      playSong,
      jumpToIndex,
      playNext,
      addToQueue,
      togglePlayPause,
      seekTo,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeatMode,
      nextTrack,
      previousTrack,
      openStage,
      closeStage,
      toggleStage,
      toggleQueue,
      toggleEmbedDock,
      openEmbedDock,
      clearError,
    }),
    [
      currentSong,
      activeVideoStream,
      activeExternalEmbed,
      isEmbedDockOpen,
      queue,
      currentIndex,
      isPlaying,
      isLoadingAudio,
      volume,
      isMuted,
      shuffle,
      repeatMode,
      isStageOpen,
      isQueueOpen,
      error,
      playSong,
      jumpToIndex,
      playNext,
      addToQueue,
      togglePlayPause,
      seekTo,
      setVolume,
      toggleMute,
      toggleShuffle,
      cycleRepeatMode,
      nextTrack,
      previousTrack,
      openStage,
      closeStage,
      toggleStage,
      toggleQueue,
      toggleEmbedDock,
      openEmbedDock,
      clearError,
    ],
  );

  const timeValue = useMemo<PlayerTimeContextValue>(
    () => ({ currentTime, duration }),
    [currentTime, duration],
  );

  return (
    <PlayerContext.Provider value={playerValue}>
      <PlayerTimeContext.Provider value={timeValue}>
        <audio ref={audioRef} preload="metadata" />
        {children}
      </PlayerTimeContext.Provider>
    </PlayerContext.Provider>
  );
}

export function usePlayer(): PlayerContextValue {
  const ctx = useContext(PlayerContext);
  if (!ctx) {
    throw new Error('usePlayer must be used within PlayerProvider');
  }
  return ctx;
}

export function usePlayerTime(): PlayerTimeContextValue | null {
  return useContext(PlayerTimeContext);
}
