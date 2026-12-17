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
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Your Playlists</h1>
        <p className="text-sm text-rose-100/60">Create and curate personal collections.</p>
      </div>

      <form
        onSubmit={handleCreate}
        className="flex flex-col gap-3 rounded-2xl border border-rose-500/20 bg-[#17111a] p-4 sm:flex-row sm:items-end"
      >
        <div className="flex-1">
          <label htmlFor="pl-name" className="mb-1 block text-xs text-rose-100/70">
            Playlist Name
          </label>
          <input
            id="pl-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Morning Bloom"
            className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-sm text-white focus:border-rose-400 focus:outline-none"
          />
        </div>
        <div className="flex-1">
          <label htmlFor="pl-desc" className="mb-1 block text-xs text-rose-100/70">
            Description (optional)
          </label>
          <input
            id="pl-desc"
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Gentle tracks for focus"
            className="w-full rounded-xl border border-rose-500/20 bg-[#110c14] px-3 py-2 text-sm text-white focus:border-rose-400 focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={creating}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 px-4 py-2 text-sm font-semibold text-white"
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
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {playlists.map((pl) => (
            <div
              key={pl.id}
              className="flex items-start justify-between gap-3 rounded-2xl border border-white/10 bg-[#17111a] p-5 transition hover:border-rose-400/35"
            >
              <Link href={`/playlists/${pl.id}`} className="min-w-0 flex-1">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
                  <ListMusic className="h-5 w-5" />
                </div>
                <h2 className="truncate font-semibold text-white hover:text-rose-300">{pl.name}</h2>
                {pl.description ? (
                  <p className="mt-1 line-clamp-2 text-xs text-rose-100/60">{pl.description}</p>
                ) : null}
                <p className="mt-2 text-xs text-rose-200/50">{pl.songCount} songs</p>
              </Link>
              <button
                type="button"
                onClick={() => void handleDelete(pl.id)}
                aria-label={`Delete ${pl.name}`}
                className="rounded-lg p-1.5 text-rose-100/40 transition hover:bg-rose-500/15 hover:text-rose-400"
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
