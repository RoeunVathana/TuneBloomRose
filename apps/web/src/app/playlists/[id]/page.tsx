'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Play, Trash2 } from 'lucide-react';
import { SongRow } from '@/components/SongRow';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { usePlayer } from '@/context/PlayerContext';
import { api } from '@/lib/api';
import type { PlaylistDetail } from '@/lib/types';

export default function PlaylistDetailPage() {
  const params = useParams<{ id: string }>();
  const { playSong } = usePlayer();
  const [playlist, setPlaylist] = useState<PlaylistDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.id) return;
    setLoading(true);
    api
      .getPlaylist(params.id)
      .then(setPlaylist)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load playlist.'))
      .finally(() => setLoading(false));
  }, [params?.id]);

  const handleRemove = async (songId: string) => {
    if (!playlist) return;
    try {
      await api.removeSongFromPlaylist(playlist.id, songId);
      setPlaylist((prev) =>
        prev ? { ...prev, songs: prev.songs.filter((s) => s.id !== songId) } : prev,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to remove song.');
    }
  };

  if (loading) return <LoadingGrid count={4} />;
  if (error) return <ErrorBanner message={error} />;
  if (!playlist) return <EmptyState title="Playlist not found" description="This playlist does not exist." />;

  return (
    <div className="space-y-6">
      <Link href="/playlists" className="inline-flex items-center gap-1.5 text-xs text-rose-300 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Playlists
      </Link>

      <div className="glass-panel flex flex-wrap items-center justify-between gap-5 rounded-3xl p-6 sm:p-8">
        <div>
          <h1 className="font-editorial text-3xl font-medium text-white sm:text-4xl">
            {playlist.name}
          </h1>
          {playlist.description ? (
            <p className="mt-1.5 text-sm text-rose-100/70">{playlist.description}</p>
          ) : null}
          <p className="mt-2 text-xs text-rose-100/50">{playlist.songs.length} tracks</p>
        </div>

        {playlist.songs.length > 0 ? (
          <button
            type="button"
            onClick={() => void playSong(playlist.songs[0], playlist.songs)}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] px-6 py-2.5 text-sm font-semibold text-[#170c14] shadow-lg shadow-rose-500/25 transition hover:brightness-105"
          >
            <Play className="h-4 w-4 fill-current" /> Play All
          </button>
        ) : null}
      </div>

      {playlist.songs.length === 0 ? (
        <EmptyState
          title="This playlist is empty"
          description="Browse songs and click the + button to add tracks here."
          action={
            <Link
              href="/songs"
              className="rounded-full border border-rose-400/30 px-4 py-2 text-xs font-semibold text-rose-200"
            >
              Browse songs
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {playlist.songs.map((song) => (
            <SongRow
              key={song.id}
              song={song}
              queue={playlist.songs}
              rightAction={
                playlist.isOwner ? (
                  <button
                    type="button"
                    onClick={() => void handleRemove(song.id)}
                    aria-label={`Remove ${song.title} from playlist`}
                    className="rounded-lg p-1.5 text-rose-100/40 hover:bg-rose-500/15 hover:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                ) : null
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
