import React from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { PersistentPlayer } from './PersistentPlayer';

const mockUsePlayer = vi.fn();

vi.mock('@/context/PlayerContext', () => ({
  usePlayer: () => mockUsePlayer(),
  usePlayerTime: () => null,
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ user: null, loading: false }),
}));

vi.mock('@/context/PreferencesContext', () => ({
  usePreferences: () => ({
    locale: 'en',
    theme: 'dark',
    setLocale: vi.fn(),
    toggleLocale: vi.fn(),
    setTheme: vi.fn(),
    toggleTheme: vi.fn(),
    t: (k: string) =>
      k === 'selectSongPrompt'
        ? 'Select any song to start listening'
        : k === 'tagline'
          ? 'Listen · Discover · Bloom'
          : k,
  }),
}));

const basePlayerState = {
  activeEmbed: null,
  activeVideoStream: null,
  isEmbedDockOpen: false,
  queue: [],
  currentIndex: -1,
  isPlaying: false,
  isLoadingAudio: false,
  currentTime: 0,
  duration: 0,
  volume: 0.8,
  isMuted: false,
  shuffle: false,
  repeatMode: 'off',
  isStageOpen: false,
  isQueueOpen: false,
  error: null,
  togglePlayPause: vi.fn(),
  seekTo: vi.fn(),
  setVolume: vi.fn(),
  toggleMute: vi.fn(),
  toggleShuffle: vi.fn(),
  cycleRepeatMode: vi.fn(),
  nextTrack: vi.fn(),
  previousTrack: vi.fn(),
  openStage: vi.fn(),
  closeStage: vi.fn(),
  toggleStage: vi.fn(),
  toggleQueue: vi.fn(),
  toggleEmbedDock: vi.fn(),
  jumpToIndex: vi.fn(),
  clearError: vi.fn(),
};

describe('PersistentPlayer', () => {
  it('renders idle prompt when no song is selected', () => {
    mockUsePlayer.mockReturnValue({
      ...basePlayerState,
      currentSong: null,
    });

    render(<PersistentPlayer />);
    expect(screen.getByText(/Select any song to start listening/i)).toBeInTheDocument();
  });

  it('renders playback, shuffle, repeat, and stage controls when a song is loaded', () => {
    const song = {
      id: 's1',
      title: 'Morning Dew Prelude',
      slug: 'morning-dew-prelude',
      durationSeconds: 180,
      playCount: 10,
      licenseInfo: 'Public Domain',
      coverUrl: null,
      createdAt: '2026-12-17T00:00:00.000Z',
      artist: { id: 'a1', name: 'Clara Velvet', slug: 'clara-velvet' },
      album: null,
      genre: null,
    };

    mockUsePlayer.mockReturnValue({
      ...basePlayerState,
      currentSong: song,
      queue: [song],
      currentIndex: 0,
      isPlaying: true,
      currentTime: 30,
      duration: 180,
    });

    render(<PersistentPlayer />);
    expect(screen.getByText('Morning Dew Prelude')).toBeInTheDocument();
    expect(screen.getByLabelText('Pause')).toBeInTheDocument();
    expect(screen.getByLabelText('Next track')).toBeInTheDocument();
    expect(screen.getByLabelText('Previous track')).toBeInTheDocument();
    expect(screen.getByLabelText('Toggle shuffle')).toBeInTheDocument();
    expect(screen.getByLabelText('Seek audio position')).toBeInTheDocument();
    expect(screen.getByLabelText('Volume')).toBeInTheDocument();
    expect(screen.getByLabelText('Expand 3D stage')).toBeInTheDocument();
  });
});
