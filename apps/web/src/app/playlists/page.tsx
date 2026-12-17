'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ListMusic, Plus, Trash2 } from 'lucide-react';
import { EmptyState, ErrorBanner, LoadingGrid } from '@/components/StateViews';
import { useAuth } from '@/context/AuthContext';
import { api } from '@/lib/api';
import type { PlaylistSummary } from '@/lib/types';

export default function PlaylistsPage() {
  const { user, loading: authLoading } = useAuth();
  const [playlists, setPlaylists] = useState<PlaylistSummary[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      setPlaylists(await api.getPlaylists());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load playlists.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setLoading(false);
      return;
    }
    void load();
  }, [authLoading, user]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || creating) return;
    setCreating(true);
    setError(null);
    try {
      const created = await api.createPlaylist({
        name: name.trim(),
        description: description.trim() || undefined,
      });
      setPlaylists((prev) => [created, ...prev]);
      setName('');
      setDescription('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create playlist.');
    } finally {
      setCreating(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.deletePlaylist(id);
      setPlaylists((prev) => prev.filter((p) => p.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete playlist.');
    }
  };

  if (!authLoading && !user) {
    return (
      <EmptyState
        title="Sign in to manage playlists"
        description="Create custom playlists and organize your favorite music."
        action={
          <Link
            href="/login"
            className="rounded-full bg-gradient-to-r from-rose-500 to-pink-500 px-5 py-2 text-sm font-semibold text-white"
          >
            Sign in
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-7">
      <div>
        <h1 className="font-editorial text-3xl font-medium text-white">Your Playlists</h1>
        <p className="mt-1 text-sm text-rose-100/60">Create and curate personal collections.</p>
      </div>

      <form
        onSubmit={handleCreate}
        className="glass-panel flex flex-col gap-4 rounded-3xl p-5 sm:flex-row sm:items-end sm:p-6"
      >
        <div className="flex-1">
          <label htmlFor="pl-name" className="mb-2 block text-xs font-medium text-rose-100/75">
            Playlist Name
          </label>
          <input
            id="pl-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Morning Bloom"
            className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-3 text-sm text-white placeholder:text-rose-100/35 focus:border-rose-300/50 focus:outline-none"
          />
        </div>
        <div className="flex-1">
          <label htmlFor="pl-desc" className="mb-2 block text-xs font-medium text-rose-100/75">
            Description (optional)
          </label>
          <input
            id="pl-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Gentle tracks for focus"
            className="w-full rounded-2xl border border-white/10 bg-[#100b14] px-4 py-3 text-sm text-white placeholder:text-rose-100/35 focus:border-rose-300/50 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={creating}
          className="inline-flex h-[46px] items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-[#f8c1cf] to-[#f49db4] px-6 text-sm font-semibold text-[#170c14] shadow-md shadow-rose-500/20 transition hover:brightness-105"
        >
          <Plus className="h-4 w-4" />
          <span>{creating ? 'Creating...' : 'Create'}</span>
        </button>
      </form>

      {error ? <ErrorBanner message={error} onRetry={() => void load()} /> : null}

      {loading ? (
        <LoadingGrid count={3} />
      ) : playlists.length === 0 ? (
        <EmptyState
          title="No playlists yet"
          description="Use the form above to create your first playlist."
        />
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {playlists.map((pl) => (
            <div
              key={pl.id}
              className="glass-panel flex items-start justify-between gap-4 rounded-3xl p-6 transition duration-300 hover:-translate-y-1 hover:border-rose-300/35"
            >
              <Link href={`/playlists/${pl.id}`} className="min-w-0 flex-1">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-400/15 text-rose-300 ring-1 ring-rose-300/25">
                  <ListMusic className="h-5 w-5" />
                </div>
                <h2 className="truncate text-base font-semibold text-white transition hover:text-rose-200">
                  {pl.name}
                </h2>
                {pl.description ? (
                  <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-rose-100/60">
                    {pl.description}
                  </p>
                ) : null}
                <p className="mt-3 text-xs text-rose-200/50">{pl.songCount} songs</p>
              </Link>
              <button
                type="button"
                onClick={() => void handleDelete(pl.id)}
                aria-label={`Delete ${pl.name}`}
                className="rounded-xl p-2 text-rose-100/40 transition hover:bg-rose-500/15 hover:text-rose-400"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
