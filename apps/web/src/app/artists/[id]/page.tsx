'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, Play } from 'lucide-react';
import { SongRow } from '@/components/SongRow';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { usePlayer } from '@/context/PlayerContext';
import { api } from '@/lib/api';
import type { AlbumSummary, ArtistSummary, Song } from '@/lib/types';

export default function ArtistDetailPage() {
  const params = useParams<{ id: string }>();
  const { playSong } = usePlayer();
  const [artist, setArtist] = useState<(ArtistSummary & { albums: AlbumSummary[]; songs: Song[] }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.id) return;
    setLoading(true);
    api
      .getArtist(params.id)
      .then(setArtist)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load artist.'))
      .finally(() => setLoading(false));
  }, [params?.id]);

  if (loading) return <LoadingGrid count={4} />;
  if (error) return <ErrorBanner message={error} />;
  if (!artist) return <EmptyState title="Artist not found" description="This artist could not be found." />;

  return (
    <div className="space-y-8">
      <Link href="/artists" className="inline-flex items-center gap-1.5 text-xs text-rose-300 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Artists
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-rose-500/20 bg-[#17111a] p-6">
        <div className="flex items-center gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-full bg-gradient-to-br from-rose-500 to-pink-600 text-2xl font-bold text-white ring-2 ring-rose-300/30">
            {artist.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={artist.imageUrl} alt={artist.name} className="h-full w-full object-cover" />
            ) : (
              artist.name.slice(0, 1).toUpperCase()
            )}
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white sm:text-3xl">{artist.name}</h1>
            {artist.bio ? <p className="mt-1 max-w-2xl text-sm text-rose-100/70">{artist.bio}</p> : null}
          </div>
        </div>

        {artist.songs.length > 0 ? (
          <button
            type="button"
            onClick={() => void playSong(artist.songs[0], artist.songs)}
            className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-rose-500 to-pink-500 px-5 py-2.5 text-sm font-semibold text-white"
          >
            <Play className="h-4 w-4 fill-white" /> Play All
          </button>
        ) : null}
      </div>

      {artist.albums.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-lg font-bold text-white">Albums</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {artist.albums.map((album) => (
              <Link
                key={album.id}
                href={`/albums/${album.slug}`}
                className="rounded-2xl border border-white/10 bg-[#17111a] p-4 transition hover:border-rose-400/35"
              >
                <p className="font-semibold text-white">{album.title}</p>
                <p className="mt-0.5 text-xs text-rose-100/55">{album.releaseYear || 'Release'}</p>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <h2 className="text-lg font-bold text-white">Songs</h2>
        {artist.songs.length === 0 ? (
          <EmptyState title="No songs" description="This artist has no published songs yet." />
        ) : (
          <div className="space-y-2.5">
            {artist.songs.map((song) => (
              <SongRow key={song.id} song={song} queue={artist.songs} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
