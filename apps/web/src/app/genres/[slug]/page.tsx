'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { SongRow } from '@/components/SongRow';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { api } from '@/lib/api';
import type { Genre, Song } from '@/lib/types';

export default function GenreDetailPage() {
  const params = useParams<{ slug: string }>();
  const [genre, setGenre] = useState<(Genre & { songs: Song[] }) | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!params?.slug) return;
    setLoading(true);
    api
      .getGenre(params.slug)
      .then(setGenre)
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load genre.'))
      .finally(() => setLoading(false));
  }, [params?.slug]);

  if (loading) return <LoadingGrid count={4} />;
  if (error) return <ErrorBanner message={error} />;
  if (!genre) return <EmptyState title="Genre not found" description="This genre does not exist." />;

  return (
    <div className="space-y-6">
      <Link href="/genres" className="inline-flex items-center gap-1.5 text-xs text-rose-300 hover:underline">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Genres
      </Link>

      <div className="rounded-3xl border border-rose-500/20 bg-[#17111a] p-6">
        <span
          className="inline-block h-2.5 w-12 rounded-full"
          style={{ backgroundColor: genre.accentHex }}
        />
        <h1 className="mt-3 text-2xl font-bold text-white">{genre.name}</h1>
        <p className="mt-1 text-xs text-rose-100/60">{genre.songs.length} tracks</p>
      </div>

      {genre.songs.length === 0 ? (
        <EmptyState title="No songs in this genre" description="Check back soon for new tracks." />
      ) : (
        <div className="space-y-2.5">
          {genre.songs.map((song) => (
            <SongRow key={song.id} song={song} queue={genre.songs} />
          ))}
        </div>
      )}
    </div>
  );
}
