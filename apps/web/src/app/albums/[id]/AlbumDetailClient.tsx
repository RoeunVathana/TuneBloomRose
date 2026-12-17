'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Disc3, Play, Shuffle } from 'lucide-react';
import { SongRow } from '@/components/SongRow';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { usePlayer } from '@/context/PlayerContext';
import { api } from '@/lib/api';
import type { AlbumSummary, Song } from '@/lib/types';

type AlbumDetail = AlbumSummary & { songs: Song[] };

export default function AlbumDetailPage({ initialAlbum }: { initialAlbum: AlbumDetail | null }) {
  const params = useParams<{ id: string }>();
  const { playSong } = usePlayer();
  const [album, setAlbum] = useState<AlbumDetail | null>(initialAlbum);
  const [loading, setLoading] = useState(initialAlbum === null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialAlbum) {
      setAlbum(initialAlbum);
      setError(null);
      setLoading(false);
      // Refresh after hydration so signed-in listeners get their favorite state.
      api.getAlbum(params.id).then(setAlbum).catch(() => undefined);
      return;
    }
    if (!params?.id) return;
    setLoading(true);
    api
      .getAlbum(params.id)
      .then(setAlbum)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load album.'))
      .finally(() => setLoading(false));
  }, [params?.id, initialAlbum]);

  if (loading) return <LoadingGrid count={4} />;
  if (error) return <ErrorBanner message={error} />;
  if (!album) return <EmptyState title="Album not found" description="This album could not be found." />;

  return (
    <div className="space-y-6">
      <Link href="/albums" className="inline-flex items-center gap-1.5 text-xs text-rose-300 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Albums
      </Link>

      <div className="glass-panel flex flex-col items-center gap-5 rounded-3xl p-6 text-center md:flex-row md:justify-between md:p-8 md:text-left">
        <div className="flex flex-col items-center gap-4 md:flex-row md:gap-5">
          <div className="flex h-40 w-40 shrink-0 items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-br from-rose-500/35 to-pink-600/25 ring-1 ring-white/15 md:h-24 md:w-24 md:rounded-2xl">
            {album.coverUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={album.coverUrl} alt={album.title} className="h-full w-full object-cover" />
            ) : (
              <Disc3 className="h-12 w-12 text-rose-300" />
            )}
          </div>
          <div>
            <h1 className="font-editorial text-3xl font-medium text-white sm:text-4xl">{album.title}</h1>
            <p className="mt-1.5 text-sm text-rose-100/70">
              {album.artist?.name} {album.releaseYear ? `• ${album.releaseYear}` : ''} &nbsp;|&nbsp;{' '}
              {album.songs.length} Songs
            </p>
          </div>
        </div>

        {album.songs.length > 0 ? (
          <div className="flex w-full items-center gap-3 md:w-auto">
            <button
              type="button"
              onClick={() => {
                const shuffled = [...album.songs].sort(() => Math.random() - 0.5);
                void playSong(shuffled[0], shuffled);
              }}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] px-6 py-2.5 text-sm font-semibold text-[#170c14] shadow-lg shadow-rose-500/25 transition hover:brightness-105 md:flex-none"
            >
              <Shuffle className="h-4 w-4" /> Shuffle
            </button>
            <button
              type="button"
              onClick={() => void playSong(album.songs[0], album.songs)}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-6 py-2.5 text-sm font-semibold text-rose-100 transition hover:bg-white/12 md:flex-none"
            >
              <Play className="h-4 w-4 fill-current" /> Play
            </button>
          </div>
        ) : null}
      </div>

      {album.songs.length === 0 ? (
        <EmptyState title="Empty album" description="No tracks have been added to this album yet." />
      ) : (
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-2">
          {album.songs.map((song) => (
            <SongRow key={song.id} song={song} queue={album.songs} />
          ))}
        </div>
      )}
    </div>
  );
}
